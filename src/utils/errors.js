'use strict';

class AppError extends Error {
  constructor(statusCode, code, message, details = []) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    this.isOperational = true;
  }
}

const Errors = {
  // 400
  validationFailed: (details = []) =>
    new AppError(400, 'VALIDATION_FAILED', 'One or more fields failed validation.', details),

  // 401
  unauthenticated: () =>
    new AppError(401, 'UNAUTHENTICATED', 'Missing or invalid access token.'),
  invalidCredentials: () =>
    new AppError(401, 'INVALID_CREDENTIALS', 'Incorrect email or password.'),
  otpInvalid: () =>
    new AppError(401, 'OTP_INVALID', 'OTP is incorrect or has already been used.'),

  // 403
  forbidden: () =>
    new AppError(403, 'FORBIDDEN', 'You do not have permission to access this resource.'),

  // 404
  notFound: (resource = 'Resource') =>
    new AppError(404, 'NOT_FOUND', `${resource} does not exist or is not visible to you.`),

  // 409
  conflict: (message = 'Resource already exists.') =>
    new AppError(409, 'CONFLICT', message),
  stateConflict: (message = 'This state transition is not allowed.') =>
    new AppError(409, 'STATE_CONFLICT', message),

  // 410
  otpExpired: () =>
    new AppError(410, 'OTP_EXPIRED', 'OTP has expired. Please request a new one.'),

  // 413
  payloadTooLarge: () =>
    new AppError(413, 'PAYLOAD_TOO_LARGE', 'Request body exceeds the maximum allowed size.'),

  // 422
  unprocessable: (message = 'Semantic validation failed.', details = []) =>
    new AppError(422, 'UNPROCESSABLE', message, details),

  // 429
  rateLimited: (retryAfter = 60) => {
    const err = new AppError(429, 'RATE_LIMITED', 'Too many requests. Please slow down.');
    err.retryAfter = retryAfter;
    return err;
  },

  // 500
  internal: (message = 'An unexpected error occurred. Please try again.') =>
    new AppError(500, 'INTERNAL', message),
};

module.exports = { AppError, Errors };
