'use strict';

const router = require('express').Router();
const controller = require('../controllers/users.controller');
const auth = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { updateUserSchema } = require('../validators/users.validator');

router.get('/',  auth, controller.getMe);
router.patch('/', auth, validate(updateUserSchema), controller.updateMe);

module.exports = router;
