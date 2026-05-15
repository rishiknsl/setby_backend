'use strict';

const { z } = require('zod');

const phoneE164 = z
  .string()
  .regex(/^\+[1-9]\d{6,14}$/, 'Must be a valid E.164 phone number (e.g. +919876543210)');

const password = z
  .string()
  .min(12, 'Password must be at least 12 characters')
  .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
  .regex(/[0-9]/, 'Password must contain at least one digit')
  .regex(/[^A-Za-z0-9]/, 'Password must contain at least one special character');

const signupSchema = z
  .object({
    first_name: z.string().min(2).max(100).regex(/^[a-zA-Z\s'-]+$/, 'Only letters allowed'),
    last_name: z.string().min(2).max(100).regex(/^[a-zA-Z\s'-]+$/, 'Only letters allowed'),
    phone_e164: phoneE164,
    email: z.string().email(),
    password,
    confirm_password: z.string(),
  })
  .refine((d) => d.password === d.confirm_password, {
    message: 'Passwords do not match',
    path: ['confirm_password'],
  });

const otpSendSchema = z.object({
  phone_e164: phoneE164,
});

const otpVerifySchema = z.object({
  phone_e164: phoneE164,
  otp: z.string().length(6).regex(/^\d{6}$/, 'OTP must be 6 digits'),
  device_fingerprint: z.string().optional(),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
  device_fingerprint: z.string().optional(),
});

const refreshSchema = z.object({
  refresh_token: z.string().min(1),
});

module.exports = { signupSchema, otpSendSchema, otpVerifySchema, loginSchema, refreshSchema };
