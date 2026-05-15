'use strict';

const crypto = require('crypto');

const hashIp = (ip) =>
  'sha256:' + crypto.createHash('sha256').update(ip || '').digest('hex');

const randomOtp = () =>
  String(Math.floor(100000 + Math.random() * 900000));

const randomToken = (bytes = 32) =>
  crypto.randomBytes(bytes).toString('hex');

const sha256 = (value) =>
  crypto.createHash('sha256').update(value).digest('hex');

module.exports = { hashIp, randomOtp, randomToken, sha256 };
