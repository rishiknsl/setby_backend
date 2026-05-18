'use strict';

const supabase = require('../config/database');
const auditService = require('../services/audit.service');
const logger = require('../config/logger');

const run = async () => {
  logger.info('[Job] emiMissed started');

  const today = new Date().toISOString().split('T')[0];

  // ── Mark overdue EMIs ────────────────────────────────────────────────────────
  // Only target EMIs belonging to active/overdue goals — pending_payment goals
  // haven't started yet so their schedule should not be penalised.
  const { data: eligibleGoals } = await supabase
    .from('goals')
    .select('id')
    .in('status', ['active', 'overdue']);

  const eligibleIds = (eligibleGoals || []).map((g) => g.id);

  let missedCount = 0;
  let emiErr = null;

  if (eligibleIds.length) {
    const { count, error } = await supabase
      .from('emi_schedule')
      .update({ status: 'missed' })
      .eq('status', 'pending')
      .lt('due_date', today)
      .in('goal_id', eligibleIds)
      .select('id', { count: 'exact', head: true });

    missedCount = count ?? 0;
    emiErr = error;
  }

  if (emiErr) {
    logger.error('[Job] emiMissed — EMI update failed', { error: emiErr.message });
  } else {
    logger.info(`[Job] emiMissed — marked ${missedCount ?? 0} EMIs as missed`);
    if (missedCount) {
      await auditService.log({ userId: null, actorDisplay: 'System', action: 'emi.batch_missed', targetType: 'emi', metadata: { count: missedCount, date: today } });
    }
  }

  // ── Mark overdue goals ───────────────────────────────────────────────────────
  // Fetch active goals past end_date, filter in JS for saved < target
  const { data: pastGoals } = await supabase
    .from('goals')
    .select('id, saved_amount_minor, target_amount_minor')
    .eq('status', 'active')
    .lt('end_date', today);

  const overdueIds = (pastGoals || [])
    .filter((g) => Number(g.saved_amount_minor) < Number(g.target_amount_minor))
    .map((g) => g.id);

  if (overdueIds.length) {
    await supabase.from('goals').update({ status: 'overdue' }).in('id', overdueIds);
    logger.info(`[Job] emiMissed — marked ${overdueIds.length} goals as overdue`);
    await auditService.log({ userId: null, actorDisplay: 'System', action: 'goal.batch_overdue', targetType: 'goal', metadata: { count: overdueIds.length, date: today } });
  }

  // ── Clean up expired idempotency keys ────────────────────────────────────────
  const { count: cleaned } = await supabase
    .from('idempotency_keys')
    .delete()
    .lt('expires_at', new Date().toISOString())
    .select('id', { count: 'exact', head: true });

  if (cleaned) logger.info(`[Job] emiMissed — cleaned ${cleaned} expired idempotency keys`);

  logger.info('[Job] emiMissed completed');
};

module.exports = { run };
