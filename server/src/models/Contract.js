const mongoose = require('mongoose');

const milestoneSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true },
  amount: {
    type: Number,
    required: true,
    min: 1,
    validate: { validator: Number.isInteger, message: 'amount must be integer paise' },
  },
  status: {
    type: String,
    enum: ['PENDING', 'FUNDED', 'RELEASED', 'REFUNDED'],
    default: 'PENDING',
  },
});

const contractSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    client: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    vendor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    subVendor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    subVendorPercent: { type: Number, min: 1, max: 40, default: null },
    milestones: {
      type: [milestoneSchema],
      validate: {
        validator: (m) => m.length >= 1 && m.length <= 3,
        message: 'A contract needs 1 to 3 milestones',
      },
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Contract', contractSchema);