'use strict';

const router = require('express').Router();
const controller = require('../controllers/audit.controller');
const auth = require('../middleware/auth');
const { validateQuery } = require('../middleware/validate');
const { auditQuerySchema } = require('../validators/goals.validator');

router.get('/', auth, validateQuery(auditQuerySchema), controller.list);

module.exports = router;
