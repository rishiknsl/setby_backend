'use strict';

const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { Errors } = require('../utils/errors');

module.exports = (req, _res, next) => {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return next(Errors.unauthenticated());
  }

  const token = header.slice(7);
  try {
    const payload = jwt.verify(token, env.JWT_SECRET);
    req.user = { id: payload.sub, email: payload.email };
    next();
  } catch {
    next(Errors.unauthenticated());
  }
};
