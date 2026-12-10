const mongoose = require('mongoose');
const Deposit = require('../models/Deposit');
const User = require('../models/User');
const Transaction = require('../models/Transaction');
const AppError = require('../utils/AppError');

exports.credit = async ({ email, amount, bankReferenceId }) => {
  const user = await User.findOne({ email });
  if (!user) throw new AppError(404, 'User not found');

  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      // Insert FIRST. The unique index lets exactly one request through.
      await Deposit.create([{ bankReferenceId, user: user._id, amount }], { session });
      await User.updateOne({ _id: user._id }, { $inc: { availableBalance: amount } }, { session });
      await Transaction.create([{ user: user._id, type: 'DEPOSIT', amount }], { session });
    });
    return { credited: true };
  } catch (err) {
    if (err.code === 11000) return { credited: false }; // replay: already processed
    throw err;
  } finally {
    session.endSession();
  }
};