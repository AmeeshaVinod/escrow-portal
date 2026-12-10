const router = require('express').Router();
const asyncHandler = require('../utils/asyncHandler');
const { protect } = require('../middleware/auth');
const c = require('../controllers/milestoneController');

router.get('/', protect, asyncHandler(c.wallet));
module.exports = router;