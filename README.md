# Horalo Clone

Employee time-tracking and team attendance dashboard inspired by Horalo.

## Stack
- Node.js 22.13+
- Express 4
- Vanilla HTML, CSS, and JavaScript
- SQLite via node:sqlite with a Python sqlite3 compatibility fallback

## Local development
Copy .env.example to .env, run npm install, then npm start. Open http://127.0.0.1:3456/dashboard. Local development stays login-free and binds to 127.0.0.1. Set APP_TIME_ZONE to an IANA timezone (default: Asia/Dhaka) so attendance and timer dates follow your workspace's local calendar.

## Production security
Production startup is blocked unless ACCESS_PASSWORD is configured with at least 16 characters. Set NODE_ENV=production, ACCESS_USERNAME (defaults to admin), and ACCESS_PASSWORD. HTTP Basic authentication protects every page and API route. Use HTTPS at the hosting provider or reverse proxy. Do not expose the app publicly without HTTPS and a strong password. Production defaults to HOST=0.0.0.0.

## Database
SQLite is suitable for local development or a single persistent-disk instance. Do not use ephemeral serverless storage for production data. A managed database migration can be planned separately.

## Tests
Run npm test for API smoke tests. Install Chromium with npx playwright install chromium, then run npm run test:e2e. Playwright starts an isolated test server on port 3457 with a separate SQLite file.
