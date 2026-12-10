const router = require('express').Router();
const { z } = require('zod');
const asyncHandler = require('../utils/asyncHandler');
const validate = require('../middleware/validate');
const { protect, requireRole } = require('../middleware/auth');
const c = require('../controllers/contractController');

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');

const createSchema = z
  .object({
    title: z.string().min(2),
    vendorId: objectId,
    subVendorId: objectId.optional(),
    subVendorPercent: z.number().int().min(1).max(40).optional(),
    milestones: z
      .array(
        z.object({
          title: z.string().min(1),
          amount: z.number().int().positive(), // paise
        })
      )
      .min(1)
      .max(3),
  })
  .superRefine((d, ctx) => {
    if (d.subVendorId && d.subVendorPercent === undefined) {
      ctx.addIssue({ code: 'custom', path: ['subVendorPercent'], message: 'Required when a sub-vendor is set' });
    }
    if (!d.subVendorId && d.subVendorPercent !== undefined) {
      ctx.addIssue({ code: 'custom', path: ['subVendorId'], message: 'Sub-vendor required when percent is set' });
    }
    if (d.subVendorId && d.subVendorId === d.vendorId) {
      ctx.addIssue({ code: 'custom', path: ['subVendorId'], message: 'Sub-vendor must differ from vendor' });
    }
  });

router.use(protect);
router.post('/', requireRole('CLIENT'), validate(createSchema), asyncHandler(c.create));
router.get('/', asyncHandler(c.list));
router.get('/:id', asyncHandler(c.getOne));

module.exports = router;