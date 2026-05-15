'use strict';

// Validates req.body against a Zod schema. Throws ZodError on failure.
const validate = (schema) => (req, _res, next) => {
  req.body = schema.parse(req.body);
  next();
};

// Validates req.query against a Zod schema.
const validateQuery = (schema) => (req, _res, next) => {
  req.query = schema.parse(req.query);
  next();
};

module.exports = { validate, validateQuery };
