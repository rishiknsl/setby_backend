'use strict';

const router = require('express').Router();
const controller = require('../controllers/preferences.controller');
const auth = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { updatePreferencesSchema } = require('../validators/preferences.validator');

router.get('/',   auth, controller.get);
router.patch('/', auth, validate(updatePreferencesSchema), controller.update);

module.exports = router;
