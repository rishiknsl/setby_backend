'use strict';

const supabase = require('../config/database');
const env = require('../config/env');
const logger = require('../config/logger');

module.exports = async (req, res, next) => {
  const key = req.headers['idempotency-key'];
  if (!key || !req.user) return next();

  const userId = req.user.id;
  const endpoint = `${req.method}:${req.route?.path || req.path}`;

  try {
    const { data: existing } = await supabase
      .from('idempotency_keys')
      .select('response, status_code')
      .eq('user_id', userId)
      .eq('endpoint', endpoint)
      .eq('key', key)
      .gt('expires_at', new Date().toISOString())
      .maybeSingle();

    if (existing) {
      return res.status(existing.status_code).json(existing.response);
    }

    const originalJson = res.json.bind(res);
    res.json = async (body) => {
      try {
        const expiresAt = new Date(Date.now() + env.IDEMPOTENCY_TTL_HOURS * 3600 * 1000).toISOString();
        await supabase.from('idempotency_keys').insert({
          user_id: userId,
          endpoint,
          key,
          response: body,
          status_code: res.statusCode,
          expires_at: expiresAt,
        });
      } catch (err) {
        logger.warn('Failed to store idempotency key', { error: err.message });
      }
      return originalJson(body);
    };

    next();
  } catch (err) {
    logger.error('Idempotency middleware error', { error: err.message });
    next();
  }
};
