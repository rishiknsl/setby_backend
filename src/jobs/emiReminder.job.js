'use strict';

const supabase = require('../config/database');
const notificationService = require('../services/notification.service');
const auditService = require('../services/audit.service');
const logger = require('../config/logger');

const run = async () => {
  logger.info('[Job] emiReminder started');

  const today = new Date().toISOString().split('T')[0];

  const { data: dueEmis, error } = await supabase
    .from('emi_schedule')
    .select('id, amount_minor, goal_id, goal:goals(id, name, duration_days, target_amount_minor, status, user:users(id, email, first_name, last_name))')
    .eq('status', 'pending')
    .eq('due_date', today)
    .eq('goal.status', 'active');

  if (error) {
    logger.error('[Job] emiReminder — query failed', { error: error.message });
    return;
  }

  // Filter out rows where goal join was null (goal not active)
  const active = (dueEmis || []).filter((e) => e.goal);

  logger.info(`[Job] emiReminder — found ${active.length} EMIs due today`);

  for (const emi of active) {
    const { goal } = emi;
    const { user } = goal;
    try {
      await notificationService.notifyEmiDue(user, goal, emi);
      await auditService.log({
        userId: null,
        actorDisplay: 'System',
        action: 'emi.reminder_sent',
        targetType: 'emi',
        targetId: emi.id,
        goalId: goal.id,
        metadata: { due_date: today, amount_minor: Number(emi.amount_minor) },
      });
    } catch (err) {
      logger.error('[Job] emiReminder — notify failed', { emi_id: emi.id, error: err.message });
    }
  }

  logger.info('[Job] emiReminder completed');
};

module.exports = { run };
