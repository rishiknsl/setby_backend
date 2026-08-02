'use strict';

const router = require('express').Router();
const { adminAuth, superAdminOnly } = require('../middleware/adminAuth');
const { authLimiter } = require('../middleware/rateLimiter');
const { validate, validateQuery } = require('../middleware/validate');
const ctrl = require('../controllers/admin.controller');
const {
  adminLoginSchema, createSubAdminSchema, updateSubAdminSchema,
  cmsPageSchema, faqSchema, updateFaqSchema,
} = require('../validators/admin.validator');
const { z } = require('zod');

// ─── Auth ─────────────────────────────────────────────────────────────────────
router.post('/auth/login',  authLimiter, validate(adminLoginSchema), ctrl.login);
router.post('/auth/logout', adminAuth, ctrl.logout);
router.get('/auth/me',      adminAuth, ctrl.getMe);

// ─── Sub-admin management (super_admin only) ──────────────────────────────────
router.get('/',        adminAuth, superAdminOnly, ctrl.listAdmins);
router.post('/',       adminAuth, superAdminOnly, validate(createSubAdminSchema), ctrl.createSubAdmin);
router.patch('/:id',   adminAuth, superAdminOnly, validate(updateSubAdminSchema), ctrl.updateSubAdmin);
router.delete('/:id',  adminAuth, superAdminOnly, ctrl.deleteSubAdmin);

// ─── User management ──────────────────────────────────────────────────────────
router.get('/users',     adminAuth, validateQuery(z.object({ search: z.string().optional(), page: z.coerce.number().default(1), pageSize: z.coerce.number().default(20) })), ctrl.listUsers);
router.get('/users/:id', adminAuth, ctrl.getUser);

// ─── Goals ────────────────────────────────────────────────────────────────────
router.get('/goals',     adminAuth, validateQuery(z.object({ status: z.string().optional(), type: z.string().optional(), search: z.string().optional(), page: z.coerce.number().default(1), pageSize: z.coerce.number().default(20) })), ctrl.listGoals);
router.get('/goals/:id', adminAuth, ctrl.getGoal);

// ─── Transactions ─────────────────────────────────────────────────────────────
router.get('/transactions', adminAuth, validateQuery(z.object({ status: z.string().optional(), date_from: z.string().optional(), date_to: z.string().optional(), page: z.coerce.number().default(1), pageSize: z.coerce.number().default(50) })), ctrl.listTransactions);

// ─── Analytics ────────────────────────────────────────────────────────────────
router.get('/analytics/overview',    adminAuth, ctrl.overview);
router.get('/analytics/user-growth', adminAuth, ctrl.userGrowth);
router.get('/analytics/goals',       adminAuth, ctrl.goalStats);
router.get('/analytics/emis',        adminAuth, ctrl.emiStats);

// ─── CMS ─────────────────────────────────────────────────────────────────────
router.get('/cms',           adminAuth, ctrl.listPages);
router.get('/cms/:slug',     adminAuth, ctrl.getPage);
router.put('/cms/:slug',     adminAuth, validate(cmsPageSchema), ctrl.upsertPage);
router.get('/faqs',          adminAuth, ctrl.listFaqs);
router.post('/faqs',         adminAuth, validate(faqSchema), ctrl.createFaq);
router.patch('/faqs/:id',    adminAuth, validate(updateFaqSchema), ctrl.updateFaq);
router.delete('/faqs/:id',   adminAuth, ctrl.deleteFaq);

module.exports = router;
