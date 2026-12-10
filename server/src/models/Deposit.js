const mongoose = require('mongoose');

const depositSchema = new mongoose.Schema(
  {
    bankReferenceId: { type: String, required: true, unique: true }, // the guarantee
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    amount: { type: Number, required: true, min: 1 },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Deposit', depositSchema);