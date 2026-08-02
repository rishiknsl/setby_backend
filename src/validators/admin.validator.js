'use strict';

const { z } = require('zod');

const adminLoginSchema = z.object({
  email:    z.string().email(),
  password: z.string().min(1),
});

const createSubAdminSchema = z.object({
  first_name: z.string().min(1).max(100),
  last_name:  z.string().min(1).max(100),
  email:      z.string().email(),
  password:   z.string().min(8).max(64),
  role:       z.enum(['sub_admin']).default('sub_admin'),
});

const updateSubAdminSchema = z.object({
  first_name: z.string().min(1).max(100).optional(),
  last_name:  z.string().min(1).max(100).optional(),
  is_active:  z.boolean().optional(),
  password:   z.string().min(8).max(64).optional(),
});

const cmsPageSchema = z.object({
  title:   z.string().min(1).max(255),
  content: z.string(),
});

const faqSchema = z.object({
  question:   z.string().min(1),
  answer:     z.string().min(1),
  sort_order: z.number().int().min(0).default(0),
  is_active:  z.boolean().default(true),
});

const updateFaqSchema = faqSchema.partial();

module.exports = {
  adminLoginSchema,
  createSubAdminSchema,
  updateSubAdminSchema,
  cmsPageSchema,
  faqSchema,
  updateFaqSchema,
};
