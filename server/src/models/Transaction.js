const mongoose = require('mongoose');

const transactionSchema = new mongoose.Schema(
  {
    // null user = the platform itself (PLATFORM_FEE)
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    type: {
      type: String,
      required: true,
      enum: ['ESCROW_LOCK', 'VENDOR_PAYOUT', 'SUB_VENDOR_PAYOUT', 'PLATFORM_FEE', 'ESCROW_REFUND', 'DEPOSIT'],
    },
    amount: { type: Number, required: true, min: 1 }, // paise
    contract: { type: mongoose.Schema.Types.ObjectId, ref: 'Contract', default: null },
    milestone: { type: mongoose.Schema.Types.ObjectId, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

// Indexes for the filtered, paginated ledger (Phase 4)
transactionSchema.index({ user: 1, createdAt: -1 });
transactionSchema.index({ user: 1, type: 1, createdAt: -1 });
transactionSchema.index({ contract: 1, createdAt: -1 });

// Ledger rows are immutable: block updates and deletes
const blocked = () => { throw new Error('Ledger entries are immutable'); };
['updateOne', 'updateMany', 'findOneAndUpdate', 'findOneAndDelete', 'deleteOne', 'deleteMany', 'replaceOne']
  .forEach((op) => transactionSchema.pre(op, blocked));

module.exports = mongoose.model('Transaction', transactionSchema);