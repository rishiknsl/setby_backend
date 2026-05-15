'use strict';

const rateLimit = require('express-rate-limit');
const env = require('../config/env');
const { Errors } = require('../utils/errors');

const handler = (req, res, next, options) => {
  const err = Errors.rateLimited(Math.ceil(options.windowMs / 1000));
  res.setHeader('Retry-After', err.retryAfter);
  res.status(429).json({
    error: {
      code: err.code,
      message: err.message,
      request_id: req.requestId,
    },
  });
};

// Default limiter — 100 req/min per user
const defaultLimiter = rateLimit({
  windowMs: env.RATE_LIMIT_WINDOW_MS,
  max: env.RATE_LIMIT_MAX,
  keyGenerator: (req) => req.user?.id || req.ip,
  handler,
  standardHeaders: true,
  legacyHeaders: false,
});

// Strict limiter for auth endpoints — 10 req/min per IP
const authLimiter = rateLimit({
  windowMs: env.RATE_LIMIT_WINDOW_MS,
  max: env.AUTH_RATE_LIMIT_MAX,
  keyGenerator: (req) => req.ip,
  handler,
  standardHeaders: true,
  legacyHeaders: false,
});

module.exports = { defaultLimiter, authLimiter };
