'use strict';

const cron = require('node-cron');
const logger = require('../config/logger');
const emiReminderJob = require('./emiReminder.job');
const emiMissedJob = require('./emiMissed.job');

const startJobs = () => {
  // Daily at 09:00 AM — send EMI reminders
  cron.schedule('0 9 * * *', async () => {
    await emiReminderJob.run();
  });

  // Daily at 23:55 — mark missed EMIs and overdue goals
  cron.schedule('55 23 * * *', async () => {
    await emiMissedJob.run();
  });

  logger.info('Background jobs scheduled: emiReminder (09:00), emiMissed (23:55)');
};

module.exports = { startJobs };
