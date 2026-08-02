'use strict';

const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { Errors } = require('../utils/errors');

/**
 * Verify admin JWT — sets req.admin = { id, email, role }
 */
const adminAuth = (req, _res, next) => {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return next(Errors.unauthenticated());

  const token = header.slice(7);
  try {
    const payload = jwt.verify(token, env.JWT_SECRET);
    if (payload.type !== 'admin') return next(Errors.forbidden());
    req.admin = { id: payload.sub, email: payload.email, role: payload.role };
    next();
  } catch {
    next(Errors.unauthenticated());
  }
};

/**
 * Require super_admin role (use after adminAuth)
 */
const superAdminOnly = (req, _res, next) => {
  if (req.admin?.role !== 'super_admin') return next(Errors.forbidden());
  next();
};

module.exports = { adminAuth, superAdminOnly };
