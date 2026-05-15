'use strict';

const supabase = require('../config/database');
const logger = require('../config/logger');

const log = async ({ userId, actorDisplay, action, targetType, targetId = null, goalId = null, metadata = {}, ipHash = null }) => {
  const { error } = await supabase.from('audit_logs').insert({
    user_id: userId || null,
    actor_display: actorDisplay,
    action,
    target_type: targetType,
    target_id: targetId || null,
    goal_id: goalId || null,
    metadata,
    ip_hash: ipHash || null,
  });

  if (error) logger.warn('Failed to write audit log', { error: error.message, action });
};

const list = async ({ userId, action, since, limit, cursor }) => {
  let query = supabase
    .from('audit_logs')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(limit + 1); // fetch one extra to determine has_more

  if (action) query = query.eq('action', action);
  if (since) query = query.gte('created_at', new Date(since).toISOString());
  if (cursor) query = query.lt('created_at', cursor); // cursor encodes created_at

  const { data: items, error } = await query;
  if (error) throw error;

  const hasMore = items.length > limit;
  const page = hasMore ? items.slice(0, limit) : items;

  return { items: page, hasMore };
};

module.exports = { log, list };
