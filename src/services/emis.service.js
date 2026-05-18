'use strict';

const supabase = require('../config/database');
const { Errors } = require('../utils/errors');
const auditService = require('./audit.service');
const notificationService = require('./notification.service');

const markComplete = async (userId, goalId, emiId, markedVia = 'app', ipHash) => {
  const { data: goal } = await supabase
    .from('goals')
    .select('id, status, saved_amount_minor, target_amount_minor, target_currency')
    .eq('id', goalId)
    .eq('user_id', userId)
    .is('deleted_at', null)
    .single();

  if (!goal) throw Errors.notFound('Goal');
  if (goal.status === 'pending_payment') throw Errors.stateConflict('Pay the first EMI to activate this goal.');
  if (goal.status === 'paused') throw Errors.stateConflict('Cannot mark EMI on a paused goal.');
  if (goal.status === 'completed') throw Errors.stateConflict('Goal is already completed.');

  const { data: emi } = await supabase
    .from('emi_schedule')
    .select('id, amount_minor, status')
    .eq('id', emiId)
    .eq('goal_id', goalId)
    .single();

  if (!emi) throw Errors.notFound('EMI');
  if (emi.status === 'completed') throw Errors.stateConflict('EMI is already marked as done.');

  const now = new Date().toISOString();

  await supabase.from('emi_schedule').update({ status: 'completed', marked_at: now, marked_via: markedVia }).eq('id', emiId);

  const newSaved = Number(goal.saved_amount_minor) + Number(emi.amount_minor);
  const isGoalComplete = newSaved >= Number(goal.target_amount_minor);

  await supabase.from('goals').update({
    saved_amount_minor: newSaved,
    ...(isGoalComplete ? { status: 'completed', completed_at: now } : {}),
  }).eq('id', goalId);

  // Record in the transaction ledger
  await supabase.from('emi_transactions').insert({
    goal_id: goalId,
    emi_schedule_id: emiId,
    user_id: userId,
    amount_minor: Number(emi.amount_minor),
    currency: goal.target_currency ?? 'INR',
    status: 'completed',
    paid_at: now,
  });

  const { data: user } = await supabase.from('users').select('first_name, last_name, email').eq('id', userId).single();

  await auditService.log({
    userId,
    actorDisplay: `${user.first_name} ${user.last_name}`,
    action: 'emi.completed',
    targetType: 'emi',
    targetId: emiId,
    goalId,
    metadata: { amount_minor: Number(emi.amount_minor), marked_via: markedVia },
    ipHash,
  });

  if (isGoalComplete) {
    await auditService.log({ userId, actorDisplay: `${user.first_name} ${user.last_name}`, action: 'goal.completed', targetType: 'goal', targetId: goalId, goalId, ipHash });
    const { data: updatedGoal } = await supabase.from('goals').select('name').eq('id', goalId).single();
    notificationService.notifyGoalCompleted(user, updatedGoal).catch(() => {});
  }

  const progressPct = Math.min(100, Math.round((newSaved / Number(goal.target_amount_minor)) * 100));

  return {
    emi_id: emiId,
    status: 'completed',
    marked_at: now,
    marked_via: markedVia,
    saved_amount_minor: newSaved,
    progress_pct: progressPct,
    goal_status: isGoalComplete ? 'completed' : goal.status,
  };
};

module.exports = { markComplete };
