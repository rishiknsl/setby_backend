'use strict';

const { AppError } = require('../utils/errors');
const logger = require('../config/logger');

// eslint-disable-next-line no-unused-vars
module.exports = (err, req, res, _next) => {
  if (err instanceof AppError && err.isOperational) {
    if (err.retryAfter) res.setHeader('Retry-After', err.retryAfter);

    return res.status(err.statusCode).json({
      error: {
        code: err.code,
        message: err.message,
        details: err.details,
        request_id: req.requestId,
      },
    });
  }

  // Zod validation errors surfaced as 400
  if (err.name === 'ZodError') {
    const details = err.errors.map((e) => ({
      field: e.path.join('.'),
      issue: e.message,
    }));
    return res.status(400).json({
      error: {
        code: 'VALIDATION_FAILED',
        message: 'One or more fields failed validation.',
        details,
        request_id: req.requestId,
      },
    });
  }

  // Prisma known errors
  if (err.code === 'P2002') {
    return res.status(409).json({
      error: {
        code: 'CONFLICT',
        message: 'Resource already exists.',
        details: [],
        request_id: req.requestId,
      },
    });
  }

  logger.error('Unhandled error', {
    message: err.message,
    stack: err.stack,
    request_id: req.requestId,
  });

  return res.status(500).json({
    error: {
      code: 'INTERNAL',
      message: 'An unexpected error occurred. Please try again.',
      details: [],
      request_id: req.requestId,
    },
  });
};
