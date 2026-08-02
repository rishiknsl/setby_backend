'use strict';

const db = require('../config/database');

const getOverview = async () => {
  const today = new Date().toISOString().slice(0, 10);
  const ago30 = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();

  const [
    { count: totalUsers },
    { count: activeGoals },
    { count: completedGoals },
    { count: emisPendingToday },
    { count: emisCompletedToday },
    { count: emisMissed },
    { count: newUsers30d },
    savingsRes,
  ] = await Promise.all([
    db.from('users').select('id', { count: 'exact', head: true }),
    db.from('goals').select('id', { count: 'exact', head: true }).eq('status', 'active').is('deleted_at', null),
    db.from('goals').select('id', { count: 'exact', head: true }).eq('status', 'completed').is('deleted_at', null),
    db.from('emi_schedule').select('id', { count: 'exact', head: true }).eq('status', 'pending').eq('due_date', today),
    db.from('emi_schedule').select('id', { count: 'exact', head: true }).eq('status', 'completed').gte('marked_at', today),
    db.from('emi_schedule').select('id', { count: 'exact', head: true }).eq('status', 'missed'),
    db.from('users').select('id', { count: 'exact', head: true }).gte('created_at', ago30),
    db.rpc('get_total_savings'),
  ]);

  return {
    total_users:          totalUsers          || 0,
    active_goals:         activeGoals         || 0,
    completed_goals:      completedGoals      || 0,
    emis_pending_today:   emisPendingToday    || 0,
    emis_completed_today: emisCompletedToday  || 0,
    emis_missed:          emisMissed          || 0,
    new_users_30d:        newUsers30d         || 0,
    total_savings_minor:  Number(savingsRes.data || 0),
  };
};

const getUserGrowth = async () => {
  const { data, error } = await db.rpc('get_user_growth');
  if (error) throw error;
  return { monthly: data || [] };
};

const getGoalStats = async () => {
  const [typeRes, statusRes] = await Promise.all([
    db.rpc('get_goal_type_distribution'),
    db.from('goals').select('status').is('deleted_at', null),
  ]);

  const byType = {};
  (typeRes.data || []).forEach(({ type, count }) => { byType[type] = Number(count); });

  const byStatus = { active: 0, paused: 0, completed: 0, overdue: 0, deleted: 0 };
  (statusRes.data || []).forEach((g) => {
    if (byStatus[g.status] !== undefined) byStatus[g.status]++;
  });

  return { by_type: byType, by_status: byStatus };
};

const getEmiStats = async () => {
  const { data, error } = await db.rpc('get_emi_monthly_stats');
  if (error) throw error;
  return { monthly: data || [] };
};

const getTransactions = async ({ status, dateFrom, dateTo, page = 1, pageSize = 50 }) => {
  let q = db
    .from('emi_schedule')
    .select(
      'id, due_date, amount_minor, status, marked_at, marked_via, goal_id, user_id, goals(name, type, target_amount_minor, users(first_name, last_name, email))',
      { count: 'exact' }
    )
    .order('due_date', { ascending: false })
    .range((page - 1) * pageSize, page * pageSize - 1);

  if (status)   q = q.eq('status', status);
  if (dateFrom) q = q.gte('due_date', dateFrom);
  if (dateTo)   q = q.lte('due_date', dateTo);

  const { data, count, error } = await q;
  if (error) throw error;
  return { data: data || [], total: count || 0 };
};

module.exports = { getOverview, getUserGrowth, getGoalStats, getEmiStats, getTransactions };
