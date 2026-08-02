'use strict';

require('dotenv').config();

const required = (key) => {
  const val = process.env[key];
  if (!val) throw new Error(`Missing required env var: ${key}`);
  return val;
};

const optional = (key, fallback) => process.env[key] ?? fallback;

module.exports = {
  NODE_ENV: optional('NODE_ENV', 'development'),
  PORT: parseInt(optional('PORT', '3000'), 10),
  API_BASE_PATH: optional('API_BASE_PATH', '/api/v1'),

  SUPABASE_URL: required('SUPABASE_URL'),
  SUPABASE_ANON_KEY: required('SUPABASE_ANON_KEY'),
  SUPABASE_SERVICE_ROLE_KEY: required('SUPABASE_SERVICE_ROLE_KEY'),

  JWT_SECRET: required('JWT_SECRET'),
  JWT_ACCESS_EXPIRES_IN: optional('JWT_ACCESS_EXPIRES_IN', '1h'),
  JWT_REFRESH_EXPIRES_IN: optional('JWT_REFRESH_EXPIRES_IN', '30d'),

  OTP_TTL_SECONDS: parseInt(optional('OTP_TTL_SECONDS', '60'), 10),
  OTP_MAX_ATTEMPTS: parseInt(optional('OTP_MAX_ATTEMPTS', '3'), 10),
  OTP_BCRYPT_ROUNDS: parseInt(optional('OTP_BCRYPT_ROUNDS', '10'), 10),

  BCRYPT_ROUNDS: parseInt(optional('BCRYPT_ROUNDS', '12'), 10),

  RATE_LIMIT_WINDOW_MS: parseInt(optional('RATE_LIMIT_WINDOW_MS', '60000'), 10),
  RATE_LIMIT_MAX: parseInt(optional('RATE_LIMIT_MAX', '100'), 10),
  AUTH_RATE_LIMIT_MAX: parseInt(optional('AUTH_RATE_LIMIT_MAX', '10'), 10),

  SENDGRID_API_KEY: optional('SENDGRID_API_KEY', ''),
  SENDGRID_FROM_EMAIL: optional('SENDGRID_FROM_EMAIL', 'noreply@setby.app'),
  SENDGRID_FROM_NAME: optional('SENDGRID_FROM_NAME', 'SetBy'),

  MSG91_AUTH_KEY: optional('MSG91_AUTH_KEY', ''),
  MSG91_SENDER_ID: optional('MSG91_SENDER_ID', 'SETBYY'),
  MSG91_OTP_TEMPLATE_ID: optional('MSG91_OTP_TEMPLATE_ID', ''),

  EXPO_ACCESS_TOKEN: optional('EXPO_ACCESS_TOKEN', ''),

  FIREBASE_API_KEY: required('FIREBASE_API_KEY'),
  FIREBASE_AUTH_DOMAIN: required('FIREBASE_AUTH_DOMAIN'),
  FIREBASE_PROJECT_ID: required('FIREBASE_PROJECT_ID'),
  FIREBASE_STORAGE_BUCKET: required('FIREBASE_STORAGE_BUCKET'),
  FIREBASE_MESSAGING_SENDER_ID: required('FIREBASE_MESSAGING_SENDER_ID'),
  FIREBASE_APP_ID: required('FIREBASE_APP_ID'),
  FIREBASE_MEASUREMENT_ID: optional('FIREBASE_MEASUREMENT_ID', ''),

  IDEMPOTENCY_TTL_HOURS: parseInt(optional('IDEMPOTENCY_TTL_HOURS', '24'), 10),

  CORS_ORIGINS: optional('CORS_ORIGINS', 'http://localhost:3000').split(','),

  // Super-admin seed (first boot only)
  SUPER_ADMIN_EMAIL:    optional('SUPER_ADMIN_EMAIL', 'admin@setby.app'),
  SUPER_ADMIN_PASSWORD: optional('SUPER_ADMIN_PASSWORD', 'ChangeMe@123'),

  // Razorpay
  RAZORPAY_KEY_ID:     required('RAZORPAY_KEY_ID'),
  RAZORPAY_KEY_SECRET: required('RAZORPAY_KEY_SECRET'),
  RAZORPAY_WEBHOOK_SECRET: optional('RAZORPAY_WEBHOOK_SECRET', ''),
};
