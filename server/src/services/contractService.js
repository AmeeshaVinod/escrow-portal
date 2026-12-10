const mongoose = require('mongoose');
const Contract = require('../models/Contract');
const User = require('../models/User');
const AppError = require('../utils/AppError');

exports.createContract = async (clientId, data) => {
  const { title, vendorId, subVendorId, subVendorPercent, milestones } = data;

  const vendor = await User.findOne({ _id: vendorId, role: 'VENDOR' });
  if (!vendor) throw new AppError(404, 'Vendor not found');

  let subVendor = null;
  if (subVendorId) {
    subVendor = await User.findOne({ _id: subVendorId, role: 'VENDOR' });
    if (!subVendor) throw new AppError(404, 'Sub-vendor not found');
  }

  return Contract.create({
    title,
    client: clientId,
    vendor: vendor._id,
    subVendor: subVendor ? subVendor._id : null,
    subVendorPercent: subVendor ? subVendorPercent : null,
    milestones: milestones.map((m) => ({ title: m.title, amount: m.amount })),
  });
};

exports.listContracts = async (user) => {
  const filter =
    user.role === 'CLIENT'
      ? { client: user._id }
      : { $or: [{ vendor: user._id }, { subVendor: user._id }] };

  return Contract.find(filter)
    .populate('client vendor subVendor', 'name email')
    .sort({ createdAt: -1 });
};

exports.getContract = async (user, contractId) => {
  if (!mongoose.isValidObjectId(contractId)) throw new AppError(400, 'Invalid contract id');

  const contract = await Contract.findById(contractId).populate(
    'client vendor subVendor',
    'name email'
  );
  if (!contract) throw new AppError(404, 'Contract not found');

  const uid = user._id.toString();
  const allowed = [contract.client, contract.vendor, contract.subVendor]
    .filter(Boolean)
    .some((u) => u._id.toString() === uid);
  if (!allowed) throw new AppError(403, 'Not your contract');

  return contract;
};