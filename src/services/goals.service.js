'use strict';

const supabase = require('../config/database');
const { Errors } = require('../utils/errors');
const { generateEmiSchedule } = require('../utils/emi');
const auditService = require('./audit.service');
const notificationService = require('./notification.service');
const logger = require('../config/logger');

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
  emi_interval_days: goal.emi_interval_days,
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

const _fmtTxn = (t) => ({
  id: t.id,
  emi_schedule_id: t.emi_schedule_id,
  amount_minor: Number(t.amount_minor),
  currency: t.currency,
  status: t.status,
  payment_method: t.payment_method,
  payment_ref: t.payment_ref,
  paid_at: t.paid_at,
  created_at: t.created_at,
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
    duration_days, emi_interval_days, start_date,
  } = body;

  logger.info('[goal.create] start', { userId, name, type, target_amount_minor, emi_interval_days, duration_days });

  // Always work in UTC so the stored date matches the string the client sent,
  // regardless of the server's local timezone.
  const startStr = start_date ?? new Date().toISOString().split('T')[0];
  const startDate = new Date(`${startStr}T00:00:00Z`);

  const endDate = new Date(startDate);
  endDate.setUTCDate(endDate.getUTCDate() + duration_days);

  const schedule = generateEmiSchedule({
    startDate,
    durationDays: duration_days,
    emiIntervalDays: emi_interval_days,
    targetAmountMinor: target_amount_minor,
  });

  logger.info('[goal.create] schedule generated', { slots: schedule.length, first_due: schedule[0]?.due_date });

  if (!schedule.length) {
    throw Errors.unprocessable('Could not generate an EMI schedule with the provided parameters.');
  }

  const emiAmountMinor = Number(schedule[0].amount_minor);
  if (emiAmountMinor < 1) {
    throw Errors.unprocessable('EMI amount is less than ₹0.01. Increase the target or reduce duration.');
  }

  // Insert goal — starts in pending_payment until first EMI is confirmed
  logger.info('[goal.create] inserting goal row');
  const { data: goal, error: goalErr } = await supabase
    .from('goals')
    .insert({
      user_id: userId,
      name,
      type,
      status: 'pending_payment',
      target_amount_minor,
      target_currency,
      emi_amount_minor: emiAmountMinor,
      emi_interval_days,
      start_date: startDate.toISOString().split('T')[0],
      end_date: endDate.toISOString().split('T')[0],
      duration_days,
    })
    .select()
    .single();

  if (goalErr) {
    logger.error('[goal.create] goal insert failed', { code: goalErr.code, message: goalErr.message, details: goalErr.details });
    throw goalErr;
  }
  if (!goal) {
    logger.error('[goal.create] goal insert returned no data (check RLS or schema)');
    throw Errors.internal('Goal could not be saved. Please try again.');
  }

  logger.info('[goal.create] goal row inserted', { goalId: goal.id });

  // Insert EMI schedule
  const emiRows = schedule.map((s) => ({
    goal_id: goal.id,
    user_id: userId,
    due_date: s.due_date instanceof Date ? s.due_date.toISOString().split('T')[0] : s.due_date,
    amount_minor: Number(s.amount_minor),
  }));

  logger.info('[goal.create] inserting emi_schedule', { rows: emiRows.length });
  const { error: emiErr } = await supabase.from('emi_schedule').insert(emiRows);

  if (emiErr) {
    logger.error('[goal.create] emi_schedule insert failed — rolling back goal', { goalId: goal.id, code: emiErr.code, message: emiErr.message });
    await supabase.from('goals').delete().eq('id', goal.id);
    throw emiErr;
  }

  logger.info('[goal.create] emi_schedule inserted', { goalId: goal.id, rows: emiRows.length });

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

  // Fetch the first scheduled EMI so the client has its ID and due date
  const { data: firstEmi, error: firstEmiErr } = await supabase
    .from('emi_schedule')
    .select('id, due_date, amount_minor')
    .eq('goal_id', goal.id)
    .order('due_date', { ascending: true })
    .limit(1)
    .single();

  if (firstEmiErr) {
    logger.warn('[goal.create] could not fetch first EMI after insert', { goalId: goal.id, code: firstEmiErr.code, message: firstEmiErr.message });
  }

  logger.info('[goal.create] done', { goalId: goal.id, firstEmiId: firstEmi?.id ?? null });

  return {
    ..._fmt(goal),
    first_emi: {
      id: firstEmi?.id ?? null,
      due_date: firstEmi?.due_date ?? schedule[0].due_date,
      amount_minor: emiAmountMinor,
    },
  };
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

  const schedule = (goal.emi_schedule || []).sort((a, b) => a.due_date.localeCompare(b.due_date));
  const today = new Date().toISOString().split('T')[0];

  const nextEmi = schedule.find((e) => e.status === 'pending' && e.due_date >= today) ?? null;
  const overdueEmis = schedule.filter(
    (e) => ['pending', 'missed'].includes(e.status) && e.due_date < today,
  );

  const { data: transactions } = await supabase
    .from('emi_transactions')
    .select('*')
    .eq('goal_id', goalId)
    .order('paid_at', { ascending: false });

  return {
    ..._fmt(goal),
    next_emi: nextEmi ? _fmtEmi(nextEmi) : null,
    overdue_emis: overdueEmis.map(_fmtEmi),
    emi_schedule: schedule.map(_fmtEmi),
    emi_transactions: (transactions || []).map(_fmtTxn),
  };
};

// ─── Confirm first payment ────────────────────────────────────────────────────

const confirmFirstPayment = async (userId, goalId, body, ipHash) => {
  const { payment_method, payment_ref } = body;

  const { data: goal } = await supabase
    .from('goals')
    .select('id, status, saved_amount_minor, target_amount_minor, target_currency')
    .eq('id', goalId)
    .eq('user_id', userId)
    .is('deleted_at', null)
    .single();

  if (!goal) throw Errors.notFound('Goal');
  if (goal.status !== 'pending_payment') {
    throw Errors.stateConflict('Goal is not awaiting first payment.');
  }

  const { data: firstEmi } = await supabase
    .from('emi_schedule')
    .select('id, amount_minor, due_date')
    .eq('goal_id', goalId)
    .order('due_date', { ascending: true })
    .limit(1)
    .single();

  if (!firstEmi) throw Errors.unprocessable('No EMI schedule found for this goal.');

  const now = new Date().toISOString();
  const newSaved = Number(firstEmi.amount_minor);
  const isComplete = newSaved >= Number(goal.target_amount_minor);

  await supabase
    .from('emi_schedule')
    .update({ status: 'completed', marked_at: now, marked_via: 'app' })
    .eq('id', firstEmi.id);

  await supabase
    .from('goals')
    .update({
      status: isComplete ? 'completed' : 'active',
      saved_amount_minor: newSaved,
      ...(isComplete ? { completed_at: now } : {}),
    })
    .eq('id', goalId);

  await supabase.from('emi_transactions').insert({
    goal_id: goalId,
    emi_schedule_id: firstEmi.id,
    user_id: userId,
    amount_minor: Number(firstEmi.amount_minor),
    currency: goal.target_currency,
    status: 'completed',
    payment_method: payment_method ?? null,
    payment_ref: payment_ref ?? null,
    paid_at: now,
  });

  const { data: user } = await supabase.from('users').select('first_name, last_name').eq('id', userId).single();
  await auditService.log({
    userId,
    actorDisplay: `${user.first_name} ${user.last_name}`,
    action: 'goal.activated',
    targetType: 'goal',
    targetId: goalId,
    goalId,
    metadata: { first_emi_amount: Number(firstEmi.amount_minor), payment_method: payment_method ?? null },
    ipHash,
  });

  return getOne(userId, goalId);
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

  const { name, target_amount_minor, duration_days, emi_interval_days } = body;
  const updates = {};
  if (name !== undefined) updates.name = name;

  const needsRegen = target_amount_minor !== undefined || duration_days !== undefined
    || emi_interval_days !== undefined;

  if (needsRegen) {
    const newTarget = target_amount_minor ?? Number(goal.target_amount_minor);
    const newDuration = duration_days ?? goal.duration_days;
    const newInterval = emi_interval_days ?? goal.emi_interval_days;

    const endDate = new Date(`${goal.start_date}T00:00:00Z`);
    endDate.setUTCDate(endDate.getUTCDate() + newDuration);

    const schedule = generateEmiSchedule({
      startDate: new Date(`${goal.start_date}T00:00:00Z`),
      durationDays: newDuration,
      emiIntervalDays: newInterval,
      targetAmountMinor: newTarget,
    });

    if (!schedule.length) throw Errors.unprocessable('Could not generate EMI schedule.');

    Object.assign(updates, {
      target_amount_minor: newTarget,
      duration_days: newDuration,
      emi_interval_days: newInterval,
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

module.exports = { list, create, getOne, update, pause, resume, remove, confirmFirstPayment };
