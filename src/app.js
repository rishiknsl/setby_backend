'use strict';

const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');
const swaggerUi = require('swagger-ui-express');

const env = require('./config/env');
const logger = require('./config/logger');
const requestId = require('./middleware/requestId');
const { defaultLimiter } = require('./middleware/rateLimiter');
const errorHandler = require('./middleware/errorHandler');
const routes = require('./routes/index');
const swaggerSpec = require('./config/swagger');

const app = express();

// ─── API docs (before helmet so Swagger UI assets load correctly) ─────────────
app.use(
  `${env.API_BASE_PATH}/docs`,
  (req, res, next) => {
    // Relax CSP only for the docs route so Swagger UI scripts/styles work
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:"
    );
    next();
  },
  swaggerUi.serve,
  swaggerUi.setup(swaggerSpec, {
    customSiteTitle: 'SetBy API Docs',
    swaggerOptions: { persistAuthorization: true },
  })
);

// ─── Security headers ─────────────────────────────────────────────────────────
app.set('trust proxy', 1);
app.use(helmet());
app.use(
  cors({
    origin: env.CORS_ORIGINS,
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Idempotency-Key'],
    exposedHeaders: ['X-Request-ID', 'Retry-After'],
  })
);

// ─── Request parsing ──────────────────────────────────────────────────────────
app.use(express.json({ limit: '1mb' }));

// ─── Logging ──────────────────────────────────────────────────────────────────
app.use(
  morgan('combined', {
    stream: { write: (msg) => logger.info(msg.trim()) },
    skip: (req) => req.path === `${env.API_BASE_PATH}/health`,
  })
);

// ─── Global middleware ────────────────────────────────────────────────────────
app.use(requestId);
app.use(defaultLimiter);

// ─── Routes ───────────────────────────────────────────────────────────────────
app.use(env.API_BASE_PATH, routes);

// 404 handler for unmatched routes
app.use((_req, res) => {
  res.status(404).json({
    error: { code: 'NOT_FOUND', message: 'The requested endpoint does not exist.' },
  });
});

// ─── Global error handler (must be last) ──────────────────────────────────────
app.use(errorHandler);

module.exports = app;
