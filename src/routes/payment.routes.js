'use strict';

const router = require('express').Router();
const controller = require('../controllers/payment.controller');
const auth = require('../middleware/auth');
const idempotency = require('../middleware/idempotency');
const { validate, validateQuery } = require('../middleware/validate');
const {
  createOrderSchema,
  verifyPaymentSchema,
  listPaymentsQuerySchema,
} = require('../validators/payment.validator');

// Create a Razorpay order (returns key_id + razorpay_order_id for the client checkout)
router.post('/orders', auth, idempotency, validate(createOrderSchema), controller.createOrder);

// Verify payment after client-side checkout completes
router.post('/verify', auth, idempotency, validate(verifyPaymentSchema), controller.verifyPayment);

// Payment history
router.get('/', auth, validateQuery(listPaymentsQuerySchema), controller.list);
router.get('/:id', auth, controller.getOne);

module.exports = router;
