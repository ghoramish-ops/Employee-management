'use strict';

const express = require('../utils/httpCompat');
const { getDb } = require('../database/db');

const router = express.Router();

router.get('/', (req, res) => {
  const db = getDb();
  const today = new Date();
  const todayIso = today.toISOString().slice(0, 10);
  const weekStart = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));
  weekStart.setUTCDate(weekStart.getUTCDate() - ((weekStart.getUTCDay() + 6) % 7));
  const weekEnd = new Date(weekStart); weekEnd.setUTCDate(weekEnd.getUTCDate() + 6);
  const previousWeekStart = new Date(weekStart); previousWeekStart.setUTCDate(previousWeekStart.getUTCDate() - 7);
  const iso = (date) => date.toISOString().slice(0, 10);
  const totalTrackedRow = db.prepare('SELECT COALESCE(SUM(tracked_hours), 0) AS total FROM projects').get();
  const empCount = db.prepare('SELECT COUNT(*) AS c FROM employees WHERE is_active = 1').get();
  const workingNow = db.prepare("SELECT COUNT(*) AS c FROM employees WHERE is_active = 1 AND status IN ('Working','In meeting')").get();
  const doneTasks = db.prepare("SELECT COUNT(*) AS c FROM tasks WHERE column_status IN ('Review','Done')").get();
  const pendingApprovals = db.prepare("SELECT COUNT(*) AS c FROM time_entries WHERE status = 'Pending'").get();
  const pendingLeaves = db.prepare("SELECT COUNT(*) AS c FROM leave_requests WHERE status = 'Pending'").get();
  const attStats = db.prepare(`
    SELECT status, COUNT(*) AS count
    FROM attendance_records
    WHERE record_date = ?
    GROUP BY status
  `).all(todayIso);

  const attMap = { 'On time': 0, 'Late': 0, 'Remote': 0, 'On leave': 0, 'Absent': 0 };
  for (const r of attStats) attMap[r.status] = r.count;
  const totalAtt = Object.values(attMap).reduce((a, b) => a + b, 0);
  const onTimePct = totalAtt ? (((attMap['On time'] + attMap['Remote']) / totalAtt) * 100).toFixed(1) : '0.0';

  const activeTimer = db.prepare(`
    SELECT t.*, e.name AS employee_name, p.name AS project_name, p.color AS project_color
    FROM active_timers t
    JOIN employees e ON e.id = t.employee_id
    LEFT JOIN projects p ON p.id = t.project_id
    WHERE t.is_running = 1
    ORDER BY t.id DESC
    LIMIT 1
  `).get();

  const recentEntries = db.prepare(`
    SELECT te.*, e.name AS employee_name, e.initials AS employee_initials, e.avatar_color,
           p.name AS project_name, p.color AS project_color
    FROM time_entries te
    JOIN employees e ON e.id = te.employee_id
    LEFT JOIN projects p ON p.id = te.project_id
    ORDER BY te.entry_date DESC, te.id DESC
    LIMIT 6
  `).all();

  const teamActivity = db.prepare(`
    SELECT id, name, title, team, status, initials, avatar_color, hours_today
    FROM employees
    WHERE is_active = 1 AND status IN ('Working','In meeting','On break')
    ORDER BY hours_today DESC
    LIMIT 6
  `).all();

  const projectDistribution = db.prepare(`
    SELECT id, name, client, color, tracked_hours, budget_hours, status
    FROM projects
    ORDER BY tracked_hours DESC
  `).all();

  const leavePreview = db.prepare(`
    SELECT lr.*, e.name AS employee_name, e.initials, e.avatar_color, e.team
    FROM leave_requests lr
    JOIN employees e ON e.id = lr.employee_id
    WHERE lr.status = 'Pending'
    ORDER BY lr.start_date ASC
    LIMIT 4
  `).all();

  const upcomingTasks = db.prepare(`
    SELECT t.*, p.name AS project_name, p.color AS project_color, e.name AS assignee_name, e.initials
    FROM tasks t
    LEFT JOIN projects p ON p.id = t.project_id
    LEFT JOIN employees e ON e.id = t.assignee_id
    WHERE t.column_status != 'Done'
    ORDER BY CASE t.priority WHEN 'Urgent' THEN 1 WHEN 'High' THEN 2 WHEN 'Medium' THEN 3 ELSE 4 END, t.due_date ASC
    LIMIT 5
  `).all();

  const catTotals = db.prepare(`
    SELECT category, COALESCE(SUM(duration_minutes), 0) AS mins
    FROM time_entries
    GROUP BY category
  `).all();
  const catMap = { Productive: 0, Idle: 0, Meeting: 0, Break: 0 };
  for (const c of catTotals) catMap[c.category] = c.mins;
  const totalMins = Object.values(catMap).reduce((a, b) => a + b, 0) || 1;
  const prodPct = Math.round(((catMap.Productive + catMap.Meeting) / totalMins) * 100);
  const idlePct = Math.round((catMap.Idle / totalMins) * 100);
  const offlinePct = Math.max(0, 100 - prodPct - idlePct);

  const settingsRows = db.prepare('SELECT key, value FROM workspace_settings').all();
  const settings = Object.fromEntries(settingsRows.map((r) => [r.key, r.value]));

  const dailyRows = db.prepare(`
    SELECT entry_date,
      SUM(CASE WHEN category IN ('Productive','Meeting') THEN duration_minutes ELSE 0 END) AS productive,
      SUM(CASE WHEN category IN ('Idle','Break') THEN duration_minutes ELSE 0 END) AS idle,
      COUNT(DISTINCT employee_id) AS employees
    FROM time_entries WHERE entry_date BETWEEN ? AND ? GROUP BY entry_date
  `).all(iso(weekStart), iso(weekEnd));
  const dailyMap = new Map(dailyRows.map((row) => [row.entry_date, row]));
  const weeklySeries = Array.from({ length: 7 }, (_, i) => {
    const date = new Date(weekStart); date.setUTCDate(date.getUTCDate() + i);
    const row = dailyMap.get(iso(date)) || {};
    return { label: ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'][i],
      productive: row.productive || 0, idle: row.idle || 0, employees: row.employees || 0 };
  });
  const attendanceRows = db.prepare(`
    SELECT record_date, status, COUNT(*) AS count FROM attendance_records
    WHERE record_date BETWEEN ? AND ? GROUP BY record_date, status
  `).all(iso(previousWeekStart), iso(weekEnd));
  const attendanceMap = new Map();
  for (const row of attendanceRows) {
    if (!attendanceMap.has(row.record_date)) attendanceMap.set(row.record_date, { present: 0, total: 0 });
    const day = attendanceMap.get(row.record_date);
    day.total += row.count;
    if (row.status === 'On time' || row.status === 'Remote') day.present += row.count;
  }
  const attendanceForWeek = (startDate) => Array.from({ length: 5 }, (_, i) => {
    const date = new Date(startDate); date.setUTCDate(date.getUTCDate() + i);
    const day = attendanceMap.get(iso(date));
    return day && day.total ? Math.round(day.present / day.total * 100) : 0;
  });
  const attendanceWeekly = {
    thisWeek: attendanceForWeek(weekStart),
    lastWeek: attendanceForWeek(previousWeekStart),
    days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri']
  };

  res.json({
    profileName: settings.profile_name || 'Tomás Vidal',
    workspaceName: settings.workspace_name || 'Fernhill Studio',
    kpis: {
      totalTrackedHours: Math.round(totalTrackedRow.total),
      activeEmployees: empCount.c,
      workingNow: workingNow.c,
      completedTasks: doneTasks.c,
      onTimeAttendancePct: Number(onTimePct),
      pendingApprovals: pendingApprovals.c,
      pendingLeaves: pendingLeaves.c
    },
    productivity: { productive: prodPct, idle: idlePct, offline: offlinePct },
    weeklySeries,
    attendanceWeekly,
    activeTimer: activeTimer || null,
    recentEntries,
    teamActivity,
    projectDistribution,
    leavePreview,
    upcomingTasks
  });
});

module.exports = router;
