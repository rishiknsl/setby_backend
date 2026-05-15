'use strict';

const supabase = require('../config/database');
const { Errors } = require('../utils/errors');
const { generateEmiSchedule } = require('../utils/emi');
const auditService = require('./audit.service');
const notificationService = require('./notification.service');

// ─── Serializer ───────────────────────────────────────────────────────────────

const _fmt = (goal) => ({
  id: goal.id,
  name: goal.name,
  type: goal.type,
  status: goal.status,
  target_amount_minor: Number(goal.target_amount_minor),
  target_currency: goal.target_currency,
  saved_amount_minor: Number(goal.saved_amount_minor),
  emi_amount_minor: Number(goal.emi_amount_minor),
  emi_frequency: goal.emi_frequency,
  emi_days: goal.emi_days,
  start_date: goal.start_date,
  end_date: goal.end_date,
  duration_days: goal.duration_days,
  progress_pct: _progress(goal),
  paused_at: goal.paused_at,
  completed_at: goal.completed_at,
  created_at: goal.created_at,
  updated_at: goal.updated_at,
});

const _fmtEmi = (e) => ({
  id: e.id,
  due_date: e.due_date,
  amount_minor: Number(e.amount_minor),
  status: e.status,
  marked_at: e.marked_at,
  marked_via: e.marked_via,
});

const _progress = (g) => {
  const target = Number(g.target_amount_minor);
  if (!target) return 0;
  return Math.min(100, Math.round((Number(g.saved_amount_minor) / target) * 100));
};

const _nextEmiDate = (schedule) => {
  const today = new Date().toISOString().split('T')[0];
  const next = schedule?.find((e) => e.status === 'pending' && e.due_date >= today);
  return next?.due_date ?? null;
};

// ─── List ─────────────────────────────────────────────────────────────────────

const list = async (userId, { status, limit, cursor }) => {
  let query = supabase
    .from('goals')
    .select('*')
    .eq('user_id', userId)
    .is('deleted_at', null)
    .order('created_at', { ascending: false })
    .limit(limit + 1);

  if (status) query = query.eq('status', status);
  if (cursor) query = query.lt('created_at', cursor);

  const { data: items, error } = await query;
  if (error) throw error;

  const hasMore = items.length > limit;
  const page = hasMore ? items.slice(0, limit) : items;
  const nextCursor = hasMore ? page[page.length - 1].created_at : null;

  return {
    data: page.map(_fmt),
    meta: { cursor: nextCursor, has_more: hasMore, count: page.length },
  };
};

// ─── Create ───────────────────────────────────────────────────────────────────

const create = async (userId, body, ipHash) => {
  const {
    name, type, target_amount_minor, target_currency = 'INR',
    duration_days, emi_frequency, emi_days, start_date,
  } = body;

  const startDate = start_date ? new Date(start_date) : new Date();
  startDate.setHours(0, 0, 0, 0);

  const endDate = new Date(startDate);
  endDate.setDate(endDate.getDate() + duration_days);

  const schedule = generateEmiSchedule({
    startDate,
    durationDays: duration_days,
    emiFrequency: emi_frequency,
    emiDays: emi_days,
    targetAmountMinor: target_amount_minor,
  });

  if (!schedule.length) {
    throw Errors.unprocessable('Could not generate an EMI schedule with the provided parameters.');
  }

  const emiAmountMinor = Number(schedule[0].amount_minor);
  if (emiAmountMinor < 1) {
    throw Errors.unprocessable('EMI amount is less than ₹0.01. Increase the target or reduce duration.');
  }

  // Insert goal
  const { data: goal, error: goalErr } = await supabase
    .from('goals')
    .insert({
      user_id: userId,
      name,
      type,
      target_amount_minor,
      target_currency,
      emi_amount_minor: emiAmountMinor,
      emi_frequency,
      emi_days,
      start_date: startDate.toISOString().split('T')[0],
      end_date: endDate.toISOString().split('T')[0],
      duration_days,
    })
    .select()
    .single();

  if (goalErr) throw goalErr;

  // Insert EMI schedule
  const emiRows = schedule.map((s) => ({
    goal_id: goal.id,
    user_id: userId,
    due_date: s.due_date instanceof Date ? s.due_date.toISOString().split('T')[0] : s.due_date,
    amount_minor: Number(s.amount_minor),
  }));

  const { error: emiErr } = await supabase.from('emi_schedule').insert(emiRows);

  if (emiErr) {
    // Rollback goal on EMI insertion failure
    await supabase.from('goals').delete().eq('id', goal.id);
    throw emiErr;
  }

  const { data: user } = await supabase.from('users').select('first_name, last_name, email').eq('id', userId).single();

  await auditService.log({
    userId,
    actorDisplay: `${user.first_name} ${user.last_name}`,
    action: 'goal.created',
    targetType: 'goal',
    targetId: goal.id,
    goalId: goal.id,
    metadata: { goal_name: name, type },
    ipHash,
  });

  notificationService.notifyGoalCreated(user, goal).catch(() => {});

  return _fmt(goal);
};

// ─── Get one ──────────────────────────────────────────────────────────────────

const getOne = async (userId, goalId) => {
  const { data: goal, error } = await supabase
    .from('goals')
    .select('*, emi_schedule(*)')
    .eq('id', goalId)
    .eq('user_id', userId)
    .is('deleted_at', null)
    .single();

  if (error || !goal) throw Errors.notFound('Goal');

  const schedule = goal.emi_schedule || [];
  schedule.sort((a, b) => a.due_date.localeCompare(b.due_date));

  return {
    ..._fmt(goal),
    next_emi_date: _nextEmiDate(schedule),
    emi_schedule: schedule.map(_fmtEmi),
  };
};

// ─── Update ───────────────────────────────────────────────────────────────────

const update = async (userId, goalId, body, ipHash) => {
  const { data: goal, error } = await supabase
    .from('goals')
    .select('*')
    .eq('id', goalId)
    .eq('user_id', userId)
    .is('deleted_at', null)
    .single();

  if (error || !goal) throw Errors.notFound('Goal');
  if (goal.status === 'completed' || goal.status === 'deleted') {
    throw Errors.stateConflict('Cannot update a completed or deleted goal.');
  }

  const { name, target_amount_minor, duration_days, emi_frequency, emi_days } = body;
  const updates = {};
  if (name !== undefined) updates.name = name;

  const needsRegen = target_amount_minor !== undefined || duration_days !== undefined
    || emi_frequency !== undefined || emi_days !== undefined;

  if (needsRegen) {
    const newTarget = target_amount_minor ?? Number(goal.target_amount_minor);
    const newDuration = duration_days ?? goal.duration_days;
    const newFrequency = emi_frequency ?? goal.emi_frequency;
    const newDays = emi_days ?? goal.emi_days;

    const endDate = new Date(goal.start_date);
    endDate.setDate(endDate.getDate() + newDuration);

    const schedule = generateEmiSchedule({
      startDate: new Date(goal.start_date),
      durationDays: newDuration,
      emiFrequency: newFrequency,
      emiDays: newDays,
      targetAmountMinor: newTarget,
    });

    if (!schedule.length) throw Errors.unprocessable('Could not generate EMI schedule.');

    Object.assign(updates, {
      target_amount_minor: newTarget,
      duration_days: newDuration,
      emi_frequency: newFrequency,
      emi_days: newDays,
      emi_amount_minor: Number(schedule[0].amount_minor),
      end_date: endDate.toISOString().split('T')[0],
    });

    // Delete future pending EMIs and re-insert
    await supabase.from('emi_schedule').delete().eq('goal_id', goalId).eq('status', 'pending');

    const today = new Date().toISOString().split('T')[0];
    const futureRows = schedule
      .filter((s) => {
        const d = s.due_date instanceof Date ? s.due_date.toISOString().split('T')[0] : s.due_date;
        return d >= today;
      })
      .map((s) => ({
        goal_id: goalId,
        user_id: userId,
        due_date: s.due_date instanceof Date ? s.due_date.toISOString().split('T')[0] : s.due_date,
        amount_minor: Number(s.amount_minor),
      }));

    if (futureRows.length) await supabase.from('emi_schedule').insert(futureRows);
  }

  if (Object.keys(updates).length) {
    await supabase.from('goals').update(updates).eq('id', goalId);
  }

  const { data: user } = await supabase.from('users').select('first_name, last_name').eq('id', userId).single();
  await auditService.log({
    userId,
    actorDisplay: `${user.first_name} ${user.last_name}`,
    action: 'goal.updated',
    targetType: 'goal',
    targetId: goalId,
    goalId,
    metadata: { changed_fields: Object.keys(updates) },
    ipHash,
  });

  return getOne(userId, goalId);
};

// ─── Pause ────────────────────────────────────────────────────────────────────

const pause = async (userId, goalId, reason, ipHash) => {
  const { data: goal } = await supabase
    .from('goals').select('id, status').eq('id', goalId).eq('user_id', userId).is('deleted_at', null).single();

  if (!goal) throw Errors.notFound('Goal');
  if (goal.status !== 'active') throw Errors.stateConflict('Only active goals can be paused.');

  const now = new Date().toISOString();
  await supabase.from('goals').update({ status: 'paused', paused_at: now, pause_reason: reason || null }).eq('id', goalId);

  const { data: user } = await supabase.from('users').select('first_name, last_name').eq('id', userId).single();
  await auditService.log({ userId, actorDisplay: `${user.first_name} ${user.last_name}`, action: 'goal.paused', targetType: 'goal', targetId: goalId, goalId, metadata: { reason }, ipHash });

  return { id: goalId, status: 'paused', paused_at: now };
};

// ─── Resume ───────────────────────────────────────────────────────────────────

const resume = async (userId, goalId, ipHash) => {
  const { data: goal } = await supabase
    .from('goals').select('id, status').eq('id', goalId).eq('user_id', userId).is('deleted_at', null).single();

  if (!goal) throw Errors.notFound('Goal');
  if (goal.status !== 'paused') throw Errors.stateConflict('Only paused goals can be resumed.');

  const now = new Date().toISOString();
  await supabase.from('goals').update({ status: 'active', paused_at: null, pause_reason: null }).eq('id', goalId);

  const { data: user } = await supabase.from('users').select('first_name, last_name').eq('id', userId).single();
  await auditService.log({ userId, actorDisplay: `${user.first_name} ${user.last_name}`, action: 'goal.resumed', targetType: 'goal', targetId: goalId, goalId, ipHash });

  return { id: goalId, status: 'active', resumed_at: now };
};

// ─── Delete ───────────────────────────────────────────────────────────────────

const remove = async (userId, goalId, ipHash) => {
  const { data: goal } = await supabase
    .from('goals').select('id').eq('id', goalId).eq('user_id', userId).is('deleted_at', null).single();

  if (!goal) throw Errors.notFound('Goal');

  const now = new Date().toISOString();
  await supabase.from('goals').update({ status: 'deleted', deleted_at: now }).eq('id', goalId);

  const { data: user } = await supabase.from('users').select('first_name, last_name').eq('id', userId).single();
  await auditService.log({ userId, actorDisplay: `${user.first_name} ${user.last_name}`, action: 'goal.deleted', targetType: 'goal', targetId: goalId, goalId, ipHash });
};

module.exports = { list, create, getOne, update, pause, resume, remove };
