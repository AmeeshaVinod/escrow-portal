const router = require('express').Router();
const User = require('../models/User');
const asyncHandler = require('../utils/asyncHandler');
const { protect } = require('../middleware/auth');

router.get(
  '/vendors',
  protect,
  asyncHandler(async (req, res) => {
    const vendors = await User.find({ role: 'VENDOR' }).select('name email');
    res.json({ vendors });
  })
);

module.exports = router;