'use strict';

const { z } = require('zod');

const updatePreferencesSchema = z
  .object({
    email_enabled:        z.boolean().optional(),
    push_enabled:         z.boolean().optional(),
    email_emi_reminder:   z.boolean().optional(),
    email_emi_missed:     z.boolean().optional(),
    email_goal_completed: z.boolean().optional(),
    push_emi_reminder:    z.boolean().optional(),
    push_emi_missed:      z.boolean().optional(),
    push_goal_completed:  z.boolean().optional(),
  })
  .refine((d) => Object.keys(d).length > 0, { message: 'At least one preference field must be provided' });

module.exports = { updatePreferencesSchema };
