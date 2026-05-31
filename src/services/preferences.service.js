'use strict';

const adminDb = require('../config/database');
const { Errors } = require('../utils/errors');
const logger = require('../config/logger');

const DEFAULTS = {
  email_enabled:        true,
  push_enabled:         true,
  email_emi_reminder:   true,
  email_emi_missed:     true,
  email_goal_completed: true,
  push_emi_reminder:    true,
  push_emi_missed:      true,
  push_goal_completed:  true,
};

const _fmt = (row) => ({
  email_enabled:        row.email_enabled,
  push_enabled:         row.push_enabled,
  email_emi_reminder:   row.email_emi_reminder,
  email_emi_missed:     row.email_emi_missed,
  email_goal_completed: row.email_goal_completed,
  push_emi_reminder:    row.push_emi_reminder,
  push_emi_missed:      row.push_emi_missed,
  push_goal_completed:  row.push_goal_completed,
  updated_at:           row.updated_at,
});

const get = async (userId) => {
  logger.info({ userId }, 'preferences.get: fetching');

  const { data, error } = await adminDb
    .from('notification_preferences')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) {
    logger.error({ userId, error }, 'preferences.get: db error');
    throw Errors.internal('Failed to fetch notification preferences');
  }

  if (!data) {
    logger.info({ userId }, 'preferences.get: no row found, returning defaults');
    return { ...DEFAULTS, updated_at: null };
  }

  return _fmt(data);
};

const upsert = async (userId, updates) => {
  logger.info({ userId, updates }, 'preferences.upsert: saving');

  const { data, error } = await adminDb
    .from('notification_preferences')
    .upsert(
      { user_id: userId, ...updates, updated_at: new Date().toISOString() },
      { onConflict: 'user_id', returning: 'representation' }
    )
    .select('*')
    .maybeSingle();

  if (error) {
    logger.error({ userId, error }, 'preferences.upsert: db error');
    throw Errors.internal('Failed to save notification preferences');
  }

  logger.info({ userId }, 'preferences.upsert: saved');
  return _fmt(data);
};

module.exports = { get, upsert };
