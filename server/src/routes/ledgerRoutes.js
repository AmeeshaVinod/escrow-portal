const router = require('express').Router();
const { z } = require('zod');
const asyncHandler = require('../utils/asyncHandler');
const AppError = require('../utils/AppError');
const { protect } = require('../middleware/auth');
const ledgerService = require('../services/ledgerService');

const querySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  type: z.enum(['ESCROW_LOCK', 'VENDOR_PAYOUT', 'SUB_VENDOR_PAYOUT', 'PLATFORM_FEE', 'ESCROW_REFUND', 'DEPOSIT']).optional(),
  contractId: z.string().regex(/^[a-f\d]{24}$/i).optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
});

router.get(
  '/',
  protect,
  asyncHandler(async (req, res) => {
    const parsed = querySchema.safeParse(req.query);
    if (!parsed.success) throw new AppError(400, 'Invalid query parameters');
    res.json(await ledgerService.list(req.user, parsed.data));
  })
);

module.exports = router;