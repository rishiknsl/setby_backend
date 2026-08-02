'use strict';

require('dotenv').config();

const app = require('./app');
const env = require('./config/env');
const logger = require('./config/logger');
const supabase = require('./config/database');
const { startJobs } = require('./jobs/index');

const server = app.listen(env.PORT, async () => {
  // Verify Supabase connectivity with a lightweight ping
  const { error } = await supabase.from('users').select('id').limit(1);
  if (error && error.code !== 'PGRST116') {
    logger.error('Supabase connection failed', { error: error.message });
    process.exit(1);
  }

  logger.info('Supabase connected');

  // Seed super admin on first boot
  try {
    await require('./services/admin.service').seedSuperAdmin();
  } catch (e) {
    logger.warn(`Admin seed skipped (run migration 20260531000001_admin_cms.sql first): ${e.message}`);
  }

  startJobs();
  logger.info(`SetBy API running on port ${env.PORT} [${env.NODE_ENV}]`);
  logger.info(`Base path: ${env.API_BASE_PATH}`);
});

const shutdown = (signal) => {
  logger.info(`${signal} received — shutting down gracefully`);
  server.close(() => {
    logger.info('Server closed');
    process.exit(0);
  });
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT',  () => shutdown('SIGINT'));

process.on('unhandledRejection', (reason) => {
  logger.error('Unhandled rejection', { reason: String(reason) });
});

module.exports = server;
