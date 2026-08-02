'use strict';

const router = require('express').Router();

router.use('/auth',                        require('./auth.routes'));
router.use('/users/me',                    require('./users.routes'));
router.use('/users/me/preferences',        require('./preferences.routes'));
router.use('/goals',                       require('./goals.routes'));
router.use('/faqs',                        require('./faqs.routes'));
router.use('/content',                     require('./content.routes'));
router.use('/audit',                       require('./audit.routes'));
router.use('/payments',                    require('./payment.routes'));
router.use('/webhooks',                    require('./webhooks.routes'));
router.use('/admin',                       require('./admin.routes'));

// Health check — no auth required
router.get('/health', (_req, res) => res.json({ status: 'ok', ts: new Date().toISOString() }));

module.exports = router;
