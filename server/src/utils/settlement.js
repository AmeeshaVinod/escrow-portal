// All values are integer paise. fee + sub + primary === amount, always.
exports.calculateSplit = (amount, subPercent) => {
  const fee = Math.floor((amount * 25) / 1000); // 2.5%
  const net = amount - fee;
  const sub = subPercent ? Math.floor((net * subPercent) / 100) : 0;
  const primary = net - sub; // primary absorbs any rounding remainder
  return { fee, sub, primary };
};