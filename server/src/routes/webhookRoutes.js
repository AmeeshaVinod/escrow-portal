const router = require('express').Router();
const { z } = require('zod');
const asyncHandler = require('../utils/asyncHandler');
const validate = require('../middleware/validate');
const AppError = require('../utils/AppError');
const depositService = require('../services/depositService');

const checkSecret = (req, res, next) => {
  if (req.headers['x-webhook-secret'] !== process.env.WEBHOOK_SECRET) {
    return next(new AppError(401, 'Invalid webhook secret'));
  }
  next();
};

const schema = z.object({
  email: z.string().email(),
  amount: z.number().int().positive(),
  bankReferenceId: z.string().min(3),
});

router.post(
  '/deposit',
  checkSecret,
  validate(schema),
  asyncHandler(async (req, res) => {
    const result = await depositService.credit(req.body);
    res.status(200).json({ ok: true, ...result });
  })
);

module.exports = router;