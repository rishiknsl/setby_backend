'use strict';

const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const supabase = require('../config/database');
const env = require('../config/env');
const { Errors } = require('../utils/errors');
const { sha256, hashIp } = require('../utils/crypto');
const otpService = require('./otp.service');
const auditService = require('./audit.service');

// ─── Token helpers ────────────────────────────────────────────────────────────

const _signAccess = (user) =>
  jwt.sign({ sub: user.id, email: user.email }, env.JWT_SECRET, {
    expiresIn: env.JWT_ACCESS_EXPIRES_IN,
  });

const _issueTokenPair = async (user, deviceFingerprint) => {
  const rawRefresh = uuidv4();
  const tokenHash = sha256(rawRefresh);
  const expiresAt = new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString();

  await supabase.from('refresh_tokens').insert({
    user_id: user.id,
    token_hash: tokenHash,
    device_fingerprint: deviceFingerprint || null,
    expires_at: expiresAt,
  });

  return {
    access_token: _signAccess(user),
    refresh_token: rawRefresh,
    token_type: 'Bearer',
    expires_in: 3600,
  };
};

const _formatUser = (u) => ({
  id: u.id,
  first_name: u.first_name,
  last_name: u.last_name,
  email: u.email,
  phone_e164: u.phone_e164,
});

// ─── Signup ───────────────────────────────────────────────────────────────────

const signup = async ({ first_name, last_name, phone_e164, email, password }) => {
  const { data: existing } = await supabase
    .from('users')
    .select('id, email, phone_e164')
    .or(`email.eq.${email},phone_e164.eq.${phone_e164}`)
    .maybeSingle();

  if (existing) {
    throw existing.email === email
      ? Errors.conflict('Email is already registered.')
      : Errors.conflict('Phone number is already registered.');
  }

  const passwordHash = await bcrypt.hash(password, env.BCRYPT_ROUNDS);

  const { data: user, error } = await supabase
    .from('users')
    .insert({ first_name, last_name, phone_e164, email, password_hash: passwordHash })
    .select()
    .single();

  if (error) throw error;

  await otpService.send(phone_e164);

  await auditService.log({
    userId: user.id,
    actorDisplay: `${first_name} ${last_name}`,
    action: 'user.signup',
    targetType: 'user',
    targetId: user.id,
  });

  return {
    user_id: user.id,
    email: user.email,
    phone_e164: user.phone_e164,
    email_verified: user.email_verified,
    created_at: user.created_at,
  };
};

// ─── OTP login ────────────────────────────────────────────────────────────────

const otpSend = async (phoneE164) => {
  const { data: user } = await supabase
    .from('users')
    .select('id')
    .eq('phone_e164', phoneE164)
    .maybeSingle();

  if (!user) throw Errors.notFound('User with this phone number');

  return otpService.send(phoneE164);
};

const otpVerify = async ({ phone_e164, otp, device_fingerprint }, ipHash) => {
  await otpService.verify(phone_e164, otp);

  const { data: user } = await supabase
    .from('users')
    .select('*')
    .eq('phone_e164', phone_e164)
    .single();

  if (!user) throw Errors.notFound('User');

  if (!user.phone_verified) {
    await supabase.from('users').update({ phone_verified: true }).eq('id', user.id);
  }

  const tokens = await _issueTokenPair(user, device_fingerprint);

  await auditService.log({
    userId: user.id,
    actorDisplay: `${user.first_name} ${user.last_name}`,
    action: 'user.login',
    targetType: 'user',
    targetId: user.id,
    metadata: { method: 'otp' },
    ipHash,
  });

  return { ...tokens, user: _formatUser(user) };
};

// ─── Password login ───────────────────────────────────────────────────────────

const login = async ({ email, password, device_fingerprint }, ipHash) => {
  const { data: user } = await supabase
    .from('users')
    .select('*')
    .eq('email', email)
    .maybeSingle();

  if (!user || !user.password_hash) throw Errors.invalidCredentials();

  const match = await bcrypt.compare(password, user.password_hash);
  if (!match) throw Errors.invalidCredentials();

  const tokens = await _issueTokenPair(user, device_fingerprint);

  await auditService.log({
    userId: user.id,
    actorDisplay: `${user.first_name} ${user.last_name}`,
    action: 'user.login',
    targetType: 'user',
    targetId: user.id,
    metadata: { method: 'password' },
    ipHash,
  });

  return { ...tokens, user: _formatUser(user) };
};

// ─── Refresh ──────────────────────────────────────────────────────────────────

const refresh = async (rawRefreshToken) => {
  const tokenHash = sha256(rawRefreshToken);

  const { data: record } = await supabase
    .from('refresh_tokens')
    .select('id, user_id, device_fingerprint, revoked_at, expires_at')
    .eq('token_hash', tokenHash)
    .maybeSingle();

  if (!record || record.revoked_at || new Date(record.expires_at) < new Date()) {
    throw Errors.unauthenticated();
  }

  // Rotate: revoke old
  await supabase
    .from('refresh_tokens')
    .update({ revoked_at: new Date().toISOString() })
    .eq('id', record.id);

  const { data: user } = await supabase
    .from('users')
    .select('*')
    .eq('id', record.user_id)
    .single();

  if (!user) throw Errors.unauthenticated();

  return _issueTokenPair(user, record.device_fingerprint);
};

// ─── Logout ───────────────────────────────────────────────────────────────────

const logout = async (userId) => {
  await supabase
    .from('refresh_tokens')
    .update({ revoked_at: new Date().toISOString() })
    .eq('user_id', userId)
    .is('revoked_at', null);
};

module.exports = { signup, otpSend, otpVerify, login, refresh, logout };
