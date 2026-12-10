export const formatPaise = (p) =>
  '₹' + (p / 100).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const rupeesToPaise = (r) => Math.round(parseFloat(r) * 100);

// Must match the backend formula exactly
export const calculateSplit = (amount, subPercent) => {
  const fee = Math.floor((amount * 25) / 1000);
  const net = amount - fee;
  const sub = subPercent ? Math.floor((net * subPercent) / 100) : 0;
  return { fee, sub, primary: net - sub };
};