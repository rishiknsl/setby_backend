'use strict';

const { z } = require('zod');

const GOAL_TYPES = ['emergency', 'gadget', 'travel', 'education', 'vehicle', 'custom'];
const GOAL_STATUSES = ['pending_payment', 'active', 'paused', 'completed', 'overdue'];

const createGoalSchema = z
  .object({
    name: z.string().min(1).max(60),
    type: z.enum(GOAL_TYPES),
    target_amount_minor: z.number().int().positive('Target amount must be greater than 0'),
    target_currency: z.string().length(3).default('INR'),
    duration_days: z.number().int().min(7, 'Minimum duration is 7 days').max(1095, 'Maximum duration is 3 years'),
    emi_interval_days: z.number().int().min(1, 'EMI interval must be at least 1 day'),
    start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  })
  .refine(
    (d) => d.emi_interval_days < d.duration_days,
    { message: 'EMI interval must be less than the goal duration', path: ['emi_interval_days'] }
  );

const updateGoalSchema = z
  .object({
    name: z.string().min(1).max(60).optional(),
    target_amount_minor: z.number().int().positive().optional(),
    duration_days: z.number().int().min(7).max(1095).optional(),
    emi_interval_days: z.number().int().min(1).optional(),
  })
  .refine((d) => Object.keys(d).length > 0, { message: 'At least one field must be provided' });

const pauseGoalSchema = z.object({
  reason: z.string().max(255).optional(),
});

const listGoalsQuerySchema = z.object({
  status: z.enum(GOAL_STATUSES).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  cursor: z.string().optional(),
});

const markEmiSchema = z.object({
  marked_via: z.enum(['app', 'notification', 'auto']).default('app'),
});

const confirmFirstPaymentSchema = z.object({
  payment_method: z.string().max(50).optional(),
  payment_ref: z.string().optional(),
});

const auditQuerySchema = z.object({
  action: z.string().optional(),
  since: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  cursor: z.string().optional(),
});

module.exports = {
  createGoalSchema,
  updateGoalSchema,
  pauseGoalSchema,
  listGoalsQuerySchema,
  markEmiSchema,
  confirmFirstPaymentSchema,
  auditQuerySchema,
};
