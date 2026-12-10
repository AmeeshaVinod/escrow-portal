const Transaction = require('../models/Transaction');
const Contract = require('../models/Contract');

exports.list = async (user, q) => {
  const filter = {};
  if (user.role === 'CLIENT') {
    // client sees own rows + every row on their contracts (including platform fee)
    const ids = await Contract.find({ client: user._id }).distinct('_id');
    filter.$or = [{ user: user._id }, { contract: { $in: ids } }];
  } else {
    filter.user = user._id;
  }
  if (q.type) filter.type = q.type;
  if (q.contractId) filter.contract = q.contractId;
  if (q.from || q.to) {
    filter.createdAt = {};
    if (q.from) filter.createdAt.$gte = q.from;
    if (q.to) filter.createdAt.$lte = q.to;
  }

  const [items, total] = await Promise.all([
    Transaction.find(filter)
      .sort({ createdAt: -1 })
      .skip((q.page - 1) * q.limit)
      .limit(q.limit)
      .lean(),
    Transaction.countDocuments(filter),
  ]);
  return { items, page: q.page, limit: q.limit, total, totalPages: Math.ceil(total / q.limit) };
};