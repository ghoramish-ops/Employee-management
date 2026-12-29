'use strict';

const express = require('../utils/httpCompat');
const { getDb } = require('../database/db');
const { validateTimeEntry, parsePositiveInt } = require('../services/validation');
const { localDateString, localTimeString } = require('../utils/dates');

const router = express.Router();
const ENTRY_STATUSES = ['Draft', 'Pending', 'Approved', 'Declined'];
function recalculateProjectHours(db, ids) {
  for (const id of new Set(ids.filter(Boolean))) {
    db.prepare("UPDATE projects SET tracked_hours = COALESCE((SELECT SUM(duration_minutes) / 60.0 FROM time_entries WHERE project_id = ?), 0), updated_at = datetime('now') WHERE id = ?").run(id, id);
  }
}
function validReferences(db, employeeId, projectId) {
  if (!db.prepare('SELECT id FROM employees WHERE id = ? AND is_active = 1').get(employeeId)) return 'Please select an active employee.';
  if (projectId && !db.prepare('SELECT id FROM projects WHERE id = ?').get(projectId)) return 'Selected project does not exist.';
  return '';
}

function finalizeTimer(db, active) {
  const startedMs = Date.parse(active.started_at);
  const startedAt = Number.isFinite(startedMs) ? new Date(startedMs) : new Date();
  const elapsedMins = Number.isFinite(startedMs)
    ? Math.max(1, Math.min(1440, Math.round((Date.now() - startedMs) / 60000)))
    : 1;
  db.prepare('UPDATE active_timers SET is_running = 0 WHERE id = ?').run(active.id);
  const info = db.prepare(`
    INSERT INTO time_entries (employee_id, project_id, task_title, entry_date, start_time, duration_minutes, category, status, notes)
    VALUES (?, ?, ?, ?, ?, ?, 'Productive', 'Draft', 'Logged from live timer.')
  `).run(active.employee_id, active.project_id, active.task_title,
    localDateString(startedAt), localTimeString(startedAt), elapsedMins);
  if (active.project_id) recalculateProjectHours(db, [active.project_id]);
  return {
    elapsedMinutes: elapsedMins,
    entry: db.prepare('SELECT * FROM time_entries WHERE id = ?').get(info.lastInsertRowid)
  };
}

router.get('/', (req, res) => {
  const db = getDb();
  const { employee_id, status, q, sort = 'entry_date', order = 'desc', page = '1', limit = '25' } = req.query;
  const where = [];
  const params = [];

  if (employee_id && parsePositiveInt(employee_id)) {
    where.push('te.employee_id = ?');
    params.push(Number(employee_id));
  }
  if (status && ['Draft', 'Pending', 'Approved', 'Declined'].includes(status)) {
    where.push('te.status = ?');
    params.push(status);
  }
  if (q && String(q).trim()) {
    const like = `%${String(q).trim()}%`;
    where.push('(te.task_title LIKE ? OR e.name LIKE ? OR p.name LIKE ?)');
    params.push(like, like, like);
  }

  const sortCol = {
    entry_date: 'te.entry_date',
    duration_minutes: 'te.duration_minutes',
    status: 'te.status',
    employee: 'e.name'
  }[sort] || 'te.entry_date';
  const dir = String(order).toLowerCase() === 'asc' ? 'ASC' : 'DESC';

  const pageNum = Math.max(1, Number(page) || 1);
  const pageSize = Math.max(1, Math.min(100, Number(limit) || 25));
  const offset = (pageNum - 1) * pageSize;

  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const totalRow = db.prepare(`
    SELECT COUNT(*) AS c
    FROM time_entries te
    JOIN employees e ON e.id = te.employee_id
    LEFT JOIN projects p ON p.id = te.project_id
    ${whereSql}
  `).get(...params);

  const items = db.prepare(`
    SELECT te.*, e.name AS employee_name, e.initials, e.avatar_color,
           p.name AS project_name, p.color AS project_color
    FROM time_entries te
    JOIN employees e ON e.id = te.employee_id
    LEFT JOIN projects p ON p.id = te.project_id
    ${whereSql}
    ORDER BY ${sortCol} ${dir}, te.id DESC
    LIMIT ? OFFSET ?
  `).all(...params, pageSize, offset);

  const pendingCount = db.prepare("SELECT COUNT(*) AS c FROM time_entries WHERE status = 'Pending'").get().c;
  const draftCount = db.prepare("SELECT COUNT(*) AS c FROM time_entries WHERE status = 'Draft'").get().c;

  res.json({ items, total: totalRow.c, page: pageNum, limit: pageSize, pendingCount, draftCount });
});

router.get('/timer', (_req, res) => {
  const db = getDb();
  const timer = db.prepare(`
    SELECT t.*, e.name AS employee_name, p.name AS project_name, p.color AS project_color
    FROM active_timers t
    JOIN employees e ON e.id = t.employee_id
    LEFT JOIN projects p ON p.id = t.project_id
    WHERE t.is_running = 1
    ORDER BY t.id DESC
    LIMIT 1
  `).get();
  res.json({ timer: timer || null });
});

router.post('/timer/start', (req, res) => {
  const db = getDb();
  const employeeId = parsePositiveInt(req.body.employee_id);
  const projectId = req.body.project_id ? parsePositiveInt(req.body.project_id) : null;
  if (!employeeId) return res.status(400).json({ error: 'Please select an employee before starting the timer.' });
  if (req.body.project_id && !projectId) return res.status(400).json({ error: 'Invalid project ID.' });
  const referenceError = validReferences(db, employeeId, projectId);
  if (referenceError) return res.status(400).json({ error: referenceError });
  const taskTitle = String(req.body.task_title || '').trim().slice(0, 180) || 'Focused studio work';
  const previousTimer = db.prepare('SELECT * FROM active_timers WHERE is_running = 1 ORDER BY id DESC LIMIT 1').get();
  if (previousTimer) finalizeTimer(db, previousTimer);
  const info = db.prepare(`
    INSERT INTO active_timers (employee_id, project_id, task_title, started_at, is_running)
    VALUES (?, ?, ?, ?, 1)
  `).run(employeeId, projectId, taskTitle, new Date().toISOString());
  const timer = db.prepare(`
    SELECT t.*, e.name AS employee_name, p.name AS project_name, p.color AS project_color
    FROM active_timers t
    JOIN employees e ON e.id = t.employee_id
    LEFT JOIN projects p ON p.id = t.project_id
    WHERE t.id = ?
  `).get(info.lastInsertRowid);
  res.status(201).json({ timer });
});

router.post('/timer/stop', (_req, res) => {
  const db = getDb();
  const active = db.prepare('SELECT * FROM active_timers WHERE is_running = 1 ORDER BY id DESC LIMIT 1').get();
  if (!active) return res.status(404).json({ error: 'No active timer is currently running.' });
  const result = finalizeTimer(db, active);
  res.json({ stopped: true, ...result });
});

router.post('/submit-week', (req, res) => {
  const db = getDb();
  const employeeId = parsePositiveInt(req.body.employee_id);
  if (!employeeId) return res.status(400).json({ error: 'Please select an employee.' });
  if (!db.prepare('SELECT id FROM employees WHERE id = ? AND is_active = 1').get(employeeId)) return res.status(404).json({ error: 'Employee not found or inactive.' });
  const info = db.prepare("UPDATE time_entries SET status = 'Pending', updated_at = datetime('now') WHERE employee_id = ? AND status = 'Draft'").run(employeeId);
  res.json({ submitted: info.changes });
});

router.get('/:id', (req, res) => {
  const id = parsePositiveInt(req.params.id);
  if (!id) return res.status(400).json({ error: 'Invalid time entry ID.' });
  const row = getDb().prepare('SELECT * FROM time_entries WHERE id = ?').get(id);
  if (!row) return res.status(404).json({ error: 'Time entry not found.' });
  res.json(row);
});

router.post('/', (req, res) => {
  const check = validateTimeEntry(req.body);
  if (!check.valid) return res.status(400).json({ error: 'Validation failed.', errors: check.errors });
  const d = check.data;
  const db = getDb();
  if (req.body.project_id && !d.project_id) return res.status(400).json({ error: 'Invalid project ID.' });
  const referenceError = validReferences(db, d.employee_id, d.project_id);
  if (referenceError) return res.status(400).json({ error: referenceError });
  const info = db.prepare(`
    INSERT INTO time_entries (employee_id, project_id, task_title, entry_date, start_time, duration_minutes, category, status, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(d.employee_id, d.project_id, d.task_title, d.entry_date, d.start_time, d.duration_minutes, d.category, d.status, d.notes);

  if (d.project_id) recalculateProjectHours(db, [d.project_id]);
  const record = db.prepare(`
    SELECT te.*, e.name AS employee_name, p.name AS project_name, p.color AS project_color
    FROM time_entries te
    JOIN employees e ON e.id = te.employee_id
    LEFT JOIN projects p ON p.id = te.project_id
    WHERE te.id = ?
  `).get(info.lastInsertRowid);
  res.status(201).json(record);
});

router.patch('/:id', (req, res) => {
  const id = parsePositiveInt(req.params.id);
  if (!id) return res.status(400).json({ error: 'Invalid time entry ID.' });
  const db = getDb();
  const existing = db.prepare('SELECT * FROM time_entries WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Time entry not found.' });

  if (req.body.status && Object.keys(req.body).length === 1) {
    if (!['Draft', 'Pending', 'Approved', 'Declined'].includes(req.body.status)) {
      return res.status(400).json({ error: 'Invalid status.' });
    }
    db.prepare("UPDATE time_entries SET status = ?, updated_at = datetime('now') WHERE id = ?").run(req.body.status, id);
    return res.json(db.prepare('SELECT * FROM time_entries WHERE id = ?').get(id));
  }

  const merged = { ...existing, ...req.body };
  const check = validateTimeEntry(merged);
  if (!check.valid) return res.status(400).json({ error: 'Validation failed.', errors: check.errors });
  const d = check.data;
  if (req.body.project_id && !d.project_id) return res.status(400).json({ error: 'Invalid project ID.' });
  const referenceError = validReferences(db, d.employee_id, d.project_id);
  if (referenceError) return res.status(400).json({ error: referenceError });
  db.prepare(`
    UPDATE time_entries
    SET employee_id = ?, project_id = ?, task_title = ?, entry_date = ?, start_time = ?,
        duration_minutes = ?, category = ?, status = ?, notes = ?, updated_at = datetime('now')
    WHERE id = ?
  `).run(d.employee_id, d.project_id, d.task_title, d.entry_date, d.start_time, d.duration_minutes, d.category, d.status, d.notes, id);
  recalculateProjectHours(db, [existing.project_id, d.project_id]);
  res.json(db.prepare('SELECT * FROM time_entries WHERE id = ?').get(id));
});

router.delete('/:id', (req, res) => {
  const id = parsePositiveInt(req.params.id);
  if (!id) return res.status(400).json({ error: 'Invalid time entry ID.' });
  const db = getDb();
  const existing = db.prepare('SELECT project_id FROM time_entries WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Time entry not found.' });
  db.prepare('DELETE FROM time_entries WHERE id = ?').run(id);
  if (existing.project_id) recalculateProjectHours(db, [existing.project_id]);
  res.json({ deleted: true, id });
});

module.exports = router;
