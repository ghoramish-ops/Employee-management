'use strict';

const path = require('node:path');
const express = require('./src/utils/httpCompat');
const config = require('./src/config');
const { getDb } = require('./src/database/db');
const { seedDatabase } = require('./src/database/seed');
const { securityHeaders } = require('./src/middleware/security');
const { rateLimiter } = require('./src/middleware/rateLimit');
const { accessControl } = require('./src/middleware/accessControl');
const { csrfProtection, issueCsrfToken, getCookieToken } = require('./src/middleware/csrf');
const { notFoundHandler, errorHandler } = require('./src/middleware/errors');

if (config.nodeEnv === 'production' && !config.accessPassword) throw new Error('ACCESS_PASSWORD is required in production (minimum 16 characters).');
if (config.accessPassword && config.accessPassword.length < 16) throw new Error('ACCESS_PASSWORD must be at least 16 characters.');

// Initialize SQLite schema and idempotent seed
const db = getDb();
const seedResult = seedDatabase(false);

const app = express();
app.disable('x-powered-by');

try {
  const cookieParser = require('cookie-parser');
  app.use(cookieParser());
} catch (_) {
  // Handled by httpCompat built-in cookie parser when offline
}

app.use(securityHeaders);
app.use(express.json({ limit: '1mb' }));
app.use(rateLimiter);
app.use(accessControl);
app.use(csrfProtection);

// Health & anonymous CSRF bootstrap endpoints (NO auth!)
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    app: 'horalo-clone',
    loginRequired: Boolean(config.accessPassword),
    dbDriver: db.driver,
    timestamp: new Date().toISOString()
  });
});

app.get('/api/csrf-token', (req, res) => {
  const existing = getCookieToken(req);
  const token = existing || issueCsrfToken(res);
  res.json({ csrfToken: token });
});

// Mount resource API routes
app.use('/api/dashboard', require('./src/routes/dashboard'));
app.use('/api/time', require('./src/routes/time'));
app.use('/api/attendance', require('./src/routes/attendance'));
app.use('/api/employees', require('./src/routes/employees'));
app.use('/api/projects', require('./src/routes/projects'));
app.use('/api/tasks', require('./src/routes/tasks'));
app.use('/api/office', require('./src/routes/office'));
app.use('/api/leave', require('./src/routes/leave'));
app.use('/api/reports', require('./src/routes/reports'));
app.use('/api/settings', require('./src/routes/settings'));
app.use('/api/notifications', require('./src/routes/notifications'));
app.use('/api/search', require('./src/routes/search'));
app.use('/api/bookmarks', require('./src/routes/bookmarks'));

// Static assets
app.use(express.static(config.publicDir));

// Direct SPA routes (ALL accessible without credentials!)
const SPA_ROUTES = [
  '/',
  '/dashboard',
  '/time',
  '/attendance',
  '/employees',
  '/projects',
  '/tasks',
  '/office',
  '/leave',
  '/reports',
  '/settings',
  '/settings/profile',
  '/settings/workspace',
  '/settings/notifications',
  '/settings/appearance',
  '/settings/data'
];

const indexHtml = path.join(config.publicDir, 'index.html');
for (const route of SPA_ROUTES) {
  app.get(route, (_req, res) => res.sendFile(indexHtml));
}

app.use(notFoundHandler);
app.use(errorHandler);

if (require.main === module) {
  const server = app.listen(config.port, config.host, () => {
    console.log(`[horalo-clone] Listening on http://${config.host}:${config.port}`);
    console.log(`[horalo-clone] DB driver: ${db.driver} | Seeded: ${seedResult.seeded} (${seedResult.employees} employees)`);
    console.log('[horalo-clone] Access protection: ' + (config.accessPassword ? 'enabled' : 'disabled (local development only)'));
  });

  const shutdown = () => {
    server.close(() => {
      db.close();
      process.exit(0);
    });
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

module.exports = app;
