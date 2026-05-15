'use strict';

const { z } = require('zod');

const GOAL_TYPES = ['emergency', 'gadget', 'travel', 'education', 'vehicle', 'custom'];
const EMI_FREQUENCIES = ['monthly', 'weekly', 'one_time'];
const GOAL_STATUSES = ['active', 'paused', 'completed', 'overdue'];

const createGoalSchema = z
  .object({
    name: z.string().min(1).max(60),
    type: z.enum(GOAL_TYPES),
    target_amount_minor: z.number().int().positive('Target amount must be greater than 0'),
    target_currency: z.string().length(3).default('INR'),
    duration_days: z.number().int().min(7, 'Minimum duration is 7 days').max(1095, 'Maximum duration is 3 years'),
    emi_frequency: z.enum(EMI_FREQUENCIES),
    emi_days: z
      .array(z.number().int())
      .min(1, 'At least one EMI day is required')
      .max(4, 'Maximum 4 EMI days allowed'),
    start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  })
  .refine(
    (d) => {
      if (d.emi_frequency === 'monthly') {
        return d.emi_days.every((day) => day >= 1 && day <= 28);
      }
      if (d.emi_frequency === 'weekly') {
        return d.emi_days.every((day) => day >= 0 && day <= 6);
      }
      return true;
    },
    {
      message: 'Invalid EMI days for the selected frequency (monthly: 1–28, weekly: 0–6)',
      path: ['emi_days'],
    }
  );

const updateGoalSchema = z
  .object({
    name: z.string().min(1).max(60).optional(),
    target_amount_minor: z.number().int().positive().optional(),
    duration_days: z.number().int().min(7).max(1095).optional(),
    emi_frequency: z.enum(EMI_FREQUENCIES).optional(),
    emi_days: z.array(z.number().int()).min(1).max(4).optional(),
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
  auditQuerySchema,
};
