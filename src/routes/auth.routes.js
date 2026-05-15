'use strict';

const router = require('express').Router();
const controller = require('../controllers/auth.controller');
const { authLimiter } = require('../middleware/rateLimiter');
const { validate } = require('../middleware/validate');
const auth = require('../middleware/auth');
const idempotency = require('../middleware/idempotency');
const {
  signupSchema,
  otpSendSchema,
  otpVerifySchema,
  loginSchema,
  refreshSchema,
} = require('../validators/auth.validator');

router.post('/signup',     authLimiter, validate(signupSchema),    controller.signup);
router.post('/otp/send',   authLimiter, validate(otpSendSchema),   controller.otpSend);
router.post('/otp/verify', authLimiter, validate(otpVerifySchema), idempotency, controller.otpVerify);
router.post('/login',      authLimiter, validate(loginSchema),     controller.login);
router.post('/refresh',    authLimiter, validate(refreshSchema),   controller.refresh);
router.post('/logout',     auth,                                   controller.logout);

module.exports = router;
