'use strict';

const axios = require('axios');
const sgMail = require('@sendgrid/mail');
const supabase = require('../config/database');
const env = require('../config/env');
const logger = require('../config/logger');

if (env.SENDGRID_API_KEY) sgMail.setApiKey(env.SENDGRID_API_KEY);

// ─── OTP ──────────────────────────────────────────────────────────────────────

const sendOtp = async (phoneE164, otp) => {
  if (!env.MSG91_AUTH_KEY) {
    logger.info(`[DEV] OTP for ${phoneE164.slice(0, 6)}****: ${otp}`);
    return;
  }
  try {
    await axios.post(
      'https://control.msg91.com/api/v5/otp',
      { template_id: env.MSG91_OTP_TEMPLATE_ID, mobile: phoneE164.replace('+', ''), otp },
      { headers: { authkey: env.MSG91_AUTH_KEY, 'Content-Type': 'application/json' } }
    );
    await _log({ type: 'sms', template: 'otp', provider: 'msg91' });
  } catch (err) {
    logger.error('Failed to send OTP SMS', { error: err.message });
  }
};

// ─── Email ────────────────────────────────────────────────────────────────────

const sendEmail = async ({ to, subject, text, html, userId = null, goalId = null, template = 'generic' }) => {
  if (!env.SENDGRID_API_KEY) {
    logger.info(`[DEV] Email to ${to}: ${subject}`);
    return;
  }
  try {
    const res = await sgMail.send({
      to,
      from: { email: env.SENDGRID_FROM_EMAIL, name: env.SENDGRID_FROM_NAME },
      subject,
      text,
      html,
    });
    const msgId = res?.[0]?.headers?.['x-message-id'];
    await _log({ type: 'email', template, provider: 'sendgrid', providerMsgId: msgId, userId, goalId });
  } catch (err) {
    logger.error('Failed to send email', { error: err.message, to });
  }
};

// ─── Push ─────────────────────────────────────────────────────────────────────

const sendPush = async ({ to, title, body, data = {}, userId = null, goalId = null, template = 'generic' }) => {
  if (!env.EXPO_ACCESS_TOKEN || !to) {
    logger.info(`[DEV] Push: ${title} — ${body}`);
    return;
  }
  try {
    const res = await axios.post(
      'https://exp.host/--/api/v2/push/send',
      { to, title, body, data, sound: 'default' },
      { headers: { Authorization: `Bearer ${env.EXPO_ACCESS_TOKEN}`, 'Content-Type': 'application/json' } }
    );
    const msgId = res.data?.data?.id;
    await _log({ type: 'push', template, provider: 'expo', providerMsgId: msgId, userId, goalId });
  } catch (err) {
    logger.error('Failed to send push', { error: err.message });
  }
};

// ─── Goal event helpers ───────────────────────────────────────────────────────

const notifyGoalCreated = async (user, goal) => {
  const amount = `₹${(Number(goal.target_amount_minor) / 100).toLocaleString('en-IN')}`;
  await sendPush({ to: null, title: 'Goal created! 🎯', body: `${goal.name} — ${amount} in ${goal.duration_days} days`, userId: user.id, goalId: goal.id, template: 'goal_created' });
};

const notifyEmiDue = async (user, goal, emi) => {
  const amount = `₹${(Number(emi.amount_minor) / 100).toLocaleString('en-IN')}`;
  await Promise.all([
    sendPush({ to: null, title: 'EMI Due Today 💰', body: `${goal.name}: ${amount} due today`, userId: user.id, goalId: goal.id, template: 'emi_reminder' }),
    sendEmail({ to: user.email, subject: `EMI Reminder: ${goal.name}`, text: `Your EMI of ${amount} for "${goal.name}" is due today.`, html: `<p>Your EMI of <b>${amount}</b> for <b>${goal.name}</b> is due today.</p>`, userId: user.id, goalId: goal.id, template: 'emi_reminder' }),
  ]);
};

const notifyGoalCompleted = async (user, goal) => {
  await Promise.all([
    sendPush({ to: null, title: '🎉 Goal Achieved!', body: `You reached your goal: ${goal.name}`, userId: user.id, goalId: goal.id, template: 'goal_completed' }),
    sendEmail({ to: user.email, subject: `🎉 You achieved your goal: ${goal.name}`, text: `Congratulations! You have successfully completed your savings goal "${goal.name}".`, html: `<h2>Congratulations! 🎉</h2><p>You completed <b>${goal.name}</b>.</p>`, userId: user.id, goalId: goal.id, template: 'goal_completed' }),
  ]);
};

// ─── Internal log ─────────────────────────────────────────────────────────────

const _log = async ({ type, template, provider, providerMsgId = null, userId = null, goalId = null }) => {
  const { error } = await supabase.from('notifications').insert({
    user_id: userId,
    goal_id: goalId,
    type,
    template,
    provider,
    provider_msg_id: providerMsgId,
    status: 'sent',
    sent_at: new Date().toISOString(),
  });
  if (error) logger.warn('Failed to log notification', { error: error.message });
};

module.exports = { sendOtp, sendEmail, sendPush, notifyGoalCreated, notifyEmiDue, notifyGoalCompleted };
