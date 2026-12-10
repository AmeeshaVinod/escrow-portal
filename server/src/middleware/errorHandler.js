module.exports = (err, req, res, next) => {
  if (err.code === 11000) {
    return res.status(409).json({ message: 'Duplicate value' });
  }

  // Only trust err.status if it's a real HTTP error code
  const status =
    Number.isInteger(err.status) && err.status >= 400 && err.status <= 599
      ? err.status
      : 500;

  if (status === 500) console.error('UNHANDLED ERROR:', err);

  res.status(status).json({
    message: status === 500 ? 'Internal server error' : err.message,
    ...(err.details && { details: err.details }),
  });
};