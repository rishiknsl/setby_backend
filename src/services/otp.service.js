'use strict';

const bcrypt = require('bcryptjs');
const supabase = require('../config/database');
const env = require('../config/env');
const { randomOtp } = require('../utils/crypto');
const { Errors } = require('../utils/errors');
const logger = require('../config/logger');

const send = async (phoneE164) => {
  // const otp = randomOtp();
  const otp = '123456';
  const otpHash = await bcrypt.hash(otp, env.OTP_BCRYPT_ROUNDS);
  const expiresAt = new Date(Date.now() + env.OTP_TTL_SECONDS * 1000).toISOString();

  // Invalidate existing unexpired OTPs for this phone
  await supabase
    .from('otp_requests')
    .update({ expires_at: new Date().toISOString() })
    .eq('phone_e164', phoneE164)
    .is('verified_at', null)
    .gt('expires_at', new Date().toISOString());

  const { data: record, error } = await supabase
    .from('otp_requests')
    .insert({ phone_e164: phoneE164, otp_hash: otpHash, expires_at: expiresAt })
    .select('id')
    .single();

  if (error) throw error;

  // Import here to avoid circular dependency
  const notificationService = require('./notification.service');
  await notificationService.sendOtp(phoneE164, otp);

  logger.info('OTP sent', { phone: phoneE164.slice(0, 6) + '****', otp_ref: record.id });

  return {
    otp_ref: record.id,
    expires_in: env.OTP_TTL_SECONDS,
    resend_after: env.OTP_TTL_SECONDS,
  };
};

const verify = async (phoneE164, otp) => {
  const { data: record } = await supabase
    .from('otp_requests')
    .select('id, otp_hash, attempts')
    .eq('phone_e164', phoneE164)
    .is('verified_at', null)
    .gt('expires_at', new Date().toISOString())
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!record) throw Errors.otpExpired();

  if (record.attempts >= env.OTP_MAX_ATTEMPTS) throw Errors.otpInvalid();

  const isMatch = await bcrypt.compare(otp, record.otp_hash);

  if (!isMatch) {
    await supabase
      .from('otp_requests')
      .update({ attempts: record.attempts + 1 })
      .eq('id', record.id);
    throw Errors.otpInvalid();
  }

  await supabase
    .from('otp_requests')
    .update({ verified_at: new Date().toISOString() })
    .eq('id', record.id);

  return true;
};

module.exports = { send, verify };
