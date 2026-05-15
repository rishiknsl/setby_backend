'use strict';

const success = (res, data, statusCode = 200) =>
  res.status(statusCode).json(data);

const paginated = (res, data, meta) =>
  res.status(200).json({ data, meta });

const noContent = (res) => res.status(204).end();

module.exports = { success, paginated, noContent };
