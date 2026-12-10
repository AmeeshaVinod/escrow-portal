const router = require('express').Router();
const asyncHandler = require('../utils/asyncHandler');
const { protect, requireRole } = require('../middleware/auth');
const c = require('../controllers/milestoneController');

router.use(protect);
router.post('/:id/fund', requireRole('CLIENT'), asyncHandler(c.fund));
router.post('/:id/release', requireRole('CLIENT'), asyncHandler(c.release));
router.post('/:id/refund', requireRole('CLIENT', 'VENDOR'), asyncHandler(c.refund));

module.exports = router;