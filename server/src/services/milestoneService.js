const mongoose = require('mongoose');
const Contract = require('../models/Contract');
const User = require('../models/User');
const Transaction = require('../models/Transaction');
const AppError = require('../utils/AppError');
const { calculateSplit } = require('../utils/settlement');

const toId = (id) => {
  if (!mongoose.isValidObjectId(id)) throw new AppError(400, 'Invalid milestone id');
  return new mongoose.Types.ObjectId(id);
};

// Runs fn inside a transaction. Everything inside commits together or not at all.
async function runInTransaction(fn) {
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await fn(session);
    });
    return result;
  } catch (err) {
    if (err.code === 112 || err.codeName === 'WriteConflict') {
      throw new AppError(409, 'Milestone is being modified by another request');
    }
    throw err;
  } finally {
    session.endSession();
  }
}

const getWallet = async (userId) => {
  const u = await User.findById(userId).select('availableBalance lockedBalance');
  return { availableBalance: u.availableBalance, lockedBalance: u.lockedBalance };
};

exports.fund = (clientId, milestoneIdRaw) => {
  const milestoneId = toId(milestoneIdRaw);
  return runInTransaction(async (session) => {
    // 1. Atomic state flip PENDING -> FUNDED (only one request can win)
    const contract = await Contract.findOneAndUpdate(
      { client: clientId, milestones: { $elemMatch: { _id: milestoneId, status: 'PENDING' } } },
      { $set: { 'milestones.$.status': 'FUNDED' } },
      { session, new: true }
    );
    if (!contract) throw new AppError(409, 'Milestone not found or not in PENDING state');
    const amount = contract.milestones.id(milestoneId).amount;

    // 2. Balance guard: the update only matches if funds are sufficient
    const debit = await User.updateOne(
      { _id: clientId, availableBalance: { $gte: amount } },
      { $inc: { availableBalance: -amount, lockedBalance: amount } },
      { session }
    );
    if (debit.modifiedCount !== 1) throw new AppError(400, 'Insufficient available balance');

    // 3. Ledger
    await Transaction.create(
      [{ user: clientId, type: 'ESCROW_LOCK', amount, contract: contract._id, milestone: milestoneId }],
      { session }
    );
    return contract;
  }).then(async (contract) => ({ contract, wallet: await getWallet(clientId) }));
};

exports.release = (clientId, milestoneIdRaw) => {
  const milestoneId = toId(milestoneIdRaw);
  return runInTransaction(async (session) => {
    // 1. Atomic state flip FUNDED -> RELEASED. This is the double-pay guard.
    const contract = await Contract.findOneAndUpdate(
      { client: clientId, milestones: { $elemMatch: { _id: milestoneId, status: 'FUNDED' } } },
      { $set: { 'milestones.$.status': 'RELEASED' } },
      { session, new: true }
    );
    if (!contract) throw new AppError(409, 'Milestone not found or not in FUNDED state');
    const amount = contract.milestones.id(milestoneId).amount;
    const { fee, sub, primary } = calculateSplit(amount, contract.subVendorPercent);

    // 2. Take the money out of escrow, guarded against going negative
    const debit = await User.updateOne(
      { _id: clientId, lockedBalance: { $gte: amount } },
      { $inc: { lockedBalance: -amount } },
      { session }
    );
    if (debit.modifiedCount !== 1) throw new AppError(409, 'Locked balance inconsistent');

    // 3. Credit the vendors
    await User.updateOne({ _id: contract.vendor }, { $inc: { availableBalance: primary } }, { session });
    const rows = [
      { user: contract.vendor, type: 'VENDOR_PAYOUT', amount: primary },
    ];
    if (sub > 0 && contract.subVendor) {
      await User.updateOne({ _id: contract.subVendor }, { $inc: { availableBalance: sub } }, { session });
      rows.push({ user: contract.subVendor, type: 'SUB_VENDOR_PAYOUT', amount: sub });
    }
    if (fee > 0) rows.push({ user: null, type: 'PLATFORM_FEE', amount: fee });

    // 4. Ledger rows
    await Transaction.create(
      rows.map((r) => ({ ...r, contract: contract._id, milestone: milestoneId })),
      { session, ordered: true }
    );
    return contract;
  }).then(async (contract) => ({ contract, wallet: await getWallet(clientId) }));
};

exports.refund = (userId, milestoneIdRaw) => {
  const milestoneId = toId(milestoneIdRaw);
  return runInTransaction(async (session) => {
    // Client or primary vendor of the contract may refund, and only from FUNDED
    const contract = await Contract.findOneAndUpdate(
      {
        $or: [{ client: userId }, { vendor: userId }],
        milestones: { $elemMatch: { _id: milestoneId, status: 'FUNDED' } },
      },
      { $set: { 'milestones.$.status': 'REFUNDED' } },
      { session, new: true }
    );
    if (!contract) throw new AppError(409, 'Milestone not found or not in FUNDED state');
    const amount = contract.milestones.id(milestoneId).amount;

    const back = await User.updateOne(
      { _id: contract.client, lockedBalance: { $gte: amount } },
      { $inc: { lockedBalance: -amount, availableBalance: amount } },
      { session }
    );
    if (back.modifiedCount !== 1) throw new AppError(409, 'Locked balance inconsistent');

    await Transaction.create(
      [{ user: contract.client, type: 'ESCROW_REFUND', amount, contract: contract._id, milestone: milestoneId }],
      { session }
    );
    return contract;
  }).then(async (contract) => ({ contract, wallet: await getWallet(userId) }));
};

exports.getWallet = getWallet;