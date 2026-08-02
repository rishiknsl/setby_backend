'use strict';

const { z } = require('zod');

const createOrderSchema = z.object({
  amount_minor: z.number().int().positive('Amount must be greater than 0'),
  currency: z.string().length(3).default('INR'),
  goal_id: z.string().uuid().optional(),
  emi_id: z.string().uuid().optional(),
  notes: z.record(z.string()).optional(),
});

const verifyPaymentSchema = z.object({
  razorpay_order_id: z.string().min(1),
  razorpay_payment_id: z.string().min(1),
  razorpay_signature: z.string().min(1),
});

const listPaymentsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  cursor: z.string().optional(),
});

module.exports = { createOrderSchema, verifyPaymentSchema, listPaymentsQuerySchema };
