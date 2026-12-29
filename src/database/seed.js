'use strict';

const { getDb } = require('./db');

const EMPLOYEES = [
  ['Tomás Vidal', 'Operations Lead', 'Operations', 'Fernhill', 'tomas@fernhill.studio', '+1 (555) 201-4401', 'Working', '#161616', 'TV', 5.1, 148.5, 'Board'],
  ['Elena Navarro', 'Design Director', 'Design', 'Fernhill', 'elena@fernhill.studio', '+1 (555) 201-4402', 'Working', '#3d6b57', 'EN', 6.4, 152.0, 'Tomás Vidal'],
  ['Marcus Chen', 'Staff Engineer', 'Engineering', 'Remote', 'marcus@fernhill.studio', '+1 (555) 201-4403', 'In meeting', '#2d587a', 'MC', 5.8, 161.2, 'Tomás Vidal'],
  ['Priya Patel', 'Product Manager', 'Product', 'Fernhill', 'priya@fernhill.studio', '+1 (555) 201-4404', 'Working', '#8b3a20', 'PP', 6.2, 144.8, 'Tomás Vidal'],
  ['David Okafor', 'Frontend Engineer', 'Engineering', 'Fernhill', 'david@fernhill.studio', '+1 (555) 201-4405', 'Working', '#4a5568', 'DO', 6.0, 156.4, 'Marcus Chen'],
  ['Sofia Lindqvist', 'UX Researcher', 'Design', 'Remote', 'sofia@fernhill.studio', '+1 (555) 201-4406', 'Working', '#7c5c2e', 'SL', 5.4, 139.0, 'Elena Navarro'],
  ['Liam Gallagher', 'Backend Engineer', 'Engineering', 'Fernhill', 'liam@fernhill.studio', '+1 (555) 201-4407', 'On break', '#355c7d', 'LG', 4.2, 149.5, 'Marcus Chen'],
  ['Amina Yusuf', 'QA Lead', 'Engineering', 'Fernhill', 'amina@fernhill.studio', '+1 (555) 201-4408', 'Working', '#4f6d5a', 'AY', 5.9, 142.0, 'Marcus Chen'],
  ['Noah Alvarez', 'Motion Designer', 'Design', 'Fernhill', 'noah@fernhill.studio', '+1 (555) 201-4409', 'Working', '#6b4c3b', 'NA', 4.8, 128.4, 'Elena Navarro'],
  ['Claire Dubois', 'Finance Partner', 'Operations', 'Remote', 'claire@fernhill.studio', '+1 (555) 201-4410', 'In meeting', '#465362', 'CD', 5.3, 136.2, 'Tomás Vidal'],
  ['Kenji Takahashi', 'Systems Architect', 'Engineering', 'Remote', 'kenji@fernhill.studio', '+1 (555) 201-4411', 'Working', '#2f4858', 'KT', 6.7, 168.0, 'Marcus Chen'],
  ['Hannah Brooks', 'People Operations', 'Operations', 'Fernhill', 'hannah@fernhill.studio', '+1 (555) 201-4412', 'Working', '#704e2e', 'HB', 5.6, 134.5, 'Tomás Vidal'],
  ['Mateo Silva', 'Product Designer', 'Design', 'Fernhill', 'mateo@fernhill.studio', '+1 (555) 201-4413', 'Working', '#5c4b51', 'MS', 5.1, 141.6, 'Elena Navarro'],
  ['Rania Haddad', 'Data Analyst', 'Product', 'Remote', 'rania@fernhill.studio', '+1 (555) 201-4414', 'Working', '#3c6e71', 'RH', 6.3, 146.9, 'Priya Patel'],
  ['Owen Wright', 'DevOps Engineer', 'Engineering', 'Fernhill', 'owen@fernhill.studio', '+1 (555) 201-4415', 'Working', '#2b4162', 'OW', 5.9, 151.0, 'Kenji Takahashi'],
  ['Mei-Ling Zhou', 'Content Strategist', 'Product', 'Remote', 'meiling@fernhill.studio', '+1 (555) 201-4416', 'Working', '#7f5539', 'MZ', 4.9, 122.0, 'Priya Patel'],
  ['Lucas Meyer', 'iOS Engineer', 'Engineering', 'Fernhill', 'lucas@fernhill.studio', '+1 (555) 201-4417', 'In meeting', '#3a5a40', 'LM', 5.5, 138.7, 'Marcus Chen'],
  ['Zara Ahmed', 'Brand Designer', 'Design', 'Fernhill', 'zara@fernhill.studio', '+1 (555) 201-4418', 'Working', '#8a5a44', 'ZA', 5.2, 130.3, 'Elena Navarro'],
  ['Ethan Cole', 'Support Engineer', 'Operations', 'Remote', 'ethan@fernhill.studio', '+1 (555) 201-4419', 'Offline', '#555b6e', 'EC', 0.0, 118.5, 'Tomás Vidal'],
  ['Grace Kim', 'Frontend Engineer', 'Engineering', 'Fernhill', 'grace@fernhill.studio', '+1 (555) 201-4420', 'Working', '#386641', 'GK', 6.1, 145.2, 'Marcus Chen'],
  ['Jonas Berg', 'Security Engineer', 'Engineering', 'Remote', 'jonas@fernhill.studio', '+1 (555) 201-4421', 'Offline', '#3d405b', 'JB', 0.0, 112.4, 'Kenji Takahashi'],
  ['Fatima Noor', 'Growth Analyst', 'Product', 'Fernhill', 'fatima@fernhill.studio', '+1 (555) 201-4422', 'Working', '#6d597a', 'FN', 4.7, 120.8, 'Priya Patel'],
  ['Daniel Park', 'Operations Coordinator', 'Operations', 'Fernhill', 'daniel@fernhill.studio', '+1 (555) 201-4423', 'On leave', '#52796f', 'DP', 0.0, 96.0, 'Tomás Vidal'],
  ['Chloe Bennett', 'Accessibility Specialist', 'Design', 'Remote', 'chloe@fernhill.studio', '+1 (555) 201-4424', 'Offline', '#4a4e69', 'CB', 0.0, 108.9, 'Elena Navarro'],
  ['Samuel Reyes', 'Solutions Engineer', 'Engineering', 'Fernhill', 'samuel@fernhill.studio', '+1 (555) 201-4425', 'Offline', '#606c38', 'SR', 0.0, 98.4, 'Marcus Chen']
];

const PROJECTS = [
  ['Northstar Web Platform', 'Northstar Labs', '#1f4a3a', 'Active', 680, 542, 2, '2027-01-18', 'Complete redesign of the customer portal and analytics workflow.'],
  ['Harbour Mobile v3', 'Harbour Financial', '#1c3d63', 'Active', 520, 446, 3, '2027-01-10', 'Native iOS/Android release with offline sync and faster navigation.'],
  ['Fernhill Brand System', 'Internal', '#8b3a20', 'Active', 420, 318, 2, '2027-01-25', 'Design token architecture, motion specs, and documentation site.'],
  ['Kestrel Data Pipeline', 'Kestrel Analytics', '#5e430f', 'Active', 600, 498, 11, '2027-01-14', 'Real-time ingestion pipeline and automated daily aggregation jobs.'],
  ['Vendra Checkout Flow', 'Vendra Commerce', '#3c6e71', 'Active', 480, 392, 4, '2027-01-22', 'Frictionless single-page checkout with multi-currency pricing.'],
  ['Solstice Design Audit', 'Solstice Health', '#6d597a', 'Active', 320, 286, 6, '2027-01-08', 'WCAG AA accessibility audit and interaction polish pass.'],
  ['Atlas Cloud Migration', 'Atlas Logistics', '#4a5568', 'Active', 540, 416, 15, '2027-02-04', 'Zero-downtime database and container orchestration migration.'],
  ['Quarto Onboarding Kit', 'Quarto Studio', '#7f5539', 'Paused', 280, 180, 12, '2027-02-19', 'Interactive workspace templates and video walkthrough scripts.']
];

const HOLIDAYS = [
  ['New Year\'s Day', '2027-01-01', 'All offices', 'Public'],
  ['Winter Studio Day', '2027-01-18', 'Fernhill', 'Company'],
  ['Spring Equinox Break', '2027-03-20', 'All offices', 'Company'],
  ['May Day', '2027-05-01', 'EU / Remote', 'Public'],
  ['Memorial Day', '2027-05-31', 'US offices', 'Public'],
  ['Summer Recharge Day', '2027-07-02', 'All offices', 'Company'],
  ['Autumn Studio Retreat', '2027-10-15', 'Fernhill', 'Company'],
  ['Year-End Break', '2027-12-24', 'All offices', 'Company']
];

function seedDatabase(force = false) {
  const db = getDb();
  const countRow = db.prepare('SELECT COUNT(*) AS count FROM employees').get();
  if (!force && countRow && countRow.count > 0) {
    return { seeded: false, employees: countRow.count };
  }

  const runSeed = () => {
    const insEmp = db.prepare(`
      INSERT OR IGNORE INTO employees
        (name, title, team, location, email, phone, status, avatar_color, initials, hours_today, hours_period, manager_name)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const emp of EMPLOYEES) insEmp.run(...emp);

    const insProj = db.prepare(`
      INSERT INTO projects
        (name, client, color, status, budget_hours, tracked_hours, lead_employee_id, due_date, description)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const existingProj = db.prepare('SELECT COUNT(*) AS c FROM projects').get();
    if (existingProj.c === 0) {
      for (const proj of PROJECTS) insProj.run(...proj);
    }

    const existingEntries = db.prepare('SELECT COUNT(*) AS c FROM time_entries').get();
    if (existingEntries.c === 0) {
      const insEntry = db.prepare(`
        INSERT INTO time_entries
          (employee_id, project_id, task_title, entry_date, start_time, duration_minutes, category, status, notes)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      const sampleEntries = [
        [1, 3, 'Weekly studio capacity planning', '2026-12-30', '09:00', 120, 'Productive', 'Approved', 'Aligned Q1 sprint allocations across 4 teams.'],
        [2, 1, 'Navigation hierarchy polish', '2026-12-30', '09:15', 180, 'Productive', 'Draft', 'Refined spacing tokens and sidebar active states.'],
        [3, 2, 'Offline queue conflict resolver', '2026-12-30', '08:45', 210, 'Productive', 'Pending', 'Added idempotency keys for mobile sync replay.'],
        [4, 5, 'Checkout drop-off analysis', '2026-12-29', '10:00', 150, 'Productive', 'Pending', 'Identified mobile address field friction.'],
        [5, 1, 'Data table keyboard navigation', '2026-12-29', '09:30', 240, 'Productive', 'Pending', 'Full arrow-key & Enter row focus support.'],
        [6, 6, 'Screen reader audit pass', '2026-12-29', '11:00', 135, 'Productive', 'Pending', 'Checked ARIA landmarks on reports and settings.'],
        [7, 4, 'Streaming worker memory tune', '2026-12-29', '09:00', 195, 'Productive', 'Pending', 'Reduced peak RSS by 28% on large batches.'],
        [8, 2, 'Regression test suite update', '2026-12-28', '09:15', 180, 'Productive', 'Pending', 'Added boundary checks for timer endpoints.'],
        [9, 3, 'Chart hover transition specs', '2026-12-28', '13:00', 110, 'Productive', 'Pending', 'Cubic-bezier easing curves documented.'],
        [10, 5, 'Vendor invoice reconciliation', '2026-12-28', '10:30', 95, 'Meeting', 'Pending', 'Reviewed December contractor timesheets.'],
        [11, 7, 'PostgreSQL read-replica failover', '2026-12-28', '08:30', 270, 'Productive', 'Pending', 'Dry-run completed under 40s cutover.'],
        [12, 8, 'Onboarding checklist templates', '2026-12-27', '09:00', 120, 'Productive', 'Pending', 'Drafted Day-1 through Week-4 guide.'],
        [1, 3, 'Design token contrast review', '2026-12-29', '14:00', 90, 'Productive', 'Draft', 'Verified light/dark AA ratios.'],
        [1, 1, 'Client status sync', '2026-12-28', '15:00', 60, 'Meeting', 'Draft', 'Walked through January milestones.'],
        [1, 4, 'Idle benchmark review', '2026-12-27', '11:00', 75, 'Idle', 'Draft', 'Awaiting updated ETL export window.'],
        [13, 1, 'Card grid responsive QA', '2026-12-29', '10:00', 165, 'Productive', 'Approved', 'Tested 375px through 1440px viewports.'],
        [14, 4, 'Cohort retention SQL query', '2026-12-28', '09:45', 190, 'Productive', 'Approved', 'Validated week-over-week delta calculations.'],
        [15, 7, 'CI container cache optimization', '2026-12-27', '09:00', 150, 'Productive', 'Approved', 'Cut build runtime from 7m to 3m.']
      ];
      // Add 10 more drafts for Tomás Vidal's week view
      for (let d = 1; d <= 10; d++) {
        sampleEntries.push([
          1,
          (d % 7) + 1,
          `Timesheet draft review #${d}`,
          `2026-12-${String(Math.max(15, 30 - (d % 5))).padStart(2, '0')}`,
          '16:00',
          45 + (d % 3) * 15,
          d % 4 === 0 ? 'Idle' : 'Productive',
          'Draft',
          'Auto-logged draft entry ready for submission.'
        ]);
      }
      for (const e of sampleEntries) insEntry.run(...e);
    }

    const existingTimer = db.prepare('SELECT COUNT(*) AS c FROM active_timers').get();
    if (existingTimer.c === 0) {
      const started = new Date(Date.now() - 47 * 60 * 1000).toISOString();
      db.prepare(`
        INSERT INTO active_timers (employee_id, project_id, task_title, started_at, is_running)
        VALUES (1, 3, 'Design token contrast & motion audit', ?, 1)
      `).run(started);
    }

    const existingAtt = db.prepare('SELECT COUNT(*) AS c FROM attendance_records').get();
    if (existingAtt.c === 0) {
      const insAtt = db.prepare(`
        INSERT OR IGNORE INTO attendance_records
          (employee_id, record_date, shift_name, check_in, check_out, mode, status, notes)
        VALUES (?, '2026-12-30', ?, ?, ?, ?, ?, ?)
      `);
      for (let i = 1; i <= 25; i++) {
        let status = 'On time';
        let checkIn = '08:55';
        let mode = i % 3 === 0 ? 'Remote' : 'Office';
        if (i === 7 || i === 16) { status = 'Late'; checkIn = '09:38'; }
        else if (i % 3 === 0 && i <= 18) { status = 'Remote'; checkIn = '09:02'; }
        else if (i === 23) { status = 'On leave'; checkIn = null; }
        else if (i === 19 || i === 21 || i === 24 || i === 25) { status = 'Absent'; checkIn = null; }
        insAtt.run(i, i % 5 === 0 ? 'Flex Shift (10:00–18:30)' : 'Day Shift (09:00–17:30)', checkIn, null, mode, status, '');
      }
    }

    const existingTasks = db.prepare('SELECT COUNT(*) AS c FROM tasks').get();
    if (existingTasks.c === 0) {
      const insTask = db.prepare(`
        INSERT INTO tasks (title, project_id, assignee_id, column_status, priority, estimate_hours, due_date, description, sort_order)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      const tasks = [
        ['Finalize sidebar collapse animation', 3, 2, 'To do', 'High', 4, '2027-01-03', 'Smooth width transition honoring prefers-reduced-motion.', 1],
        ['Add CSV export header escaping', 4, 11, 'To do', 'Urgent', 2, '2027-01-02', 'Guard spreadsheet formula injection on exported cells.', 2],
        ['Audit mobile tab bar tap targets', 1, 5, 'To do', 'Medium', 3, '2027-01-05', 'Ensure every tab button meets 44x44px hit target.', 3],
        ['Draft January client report template', 5, 4, 'To do', 'Medium', 5, '2027-01-06', 'Include productive vs idle ratio breakdown.', 4],
        ['Verify dark mode chart legend contrast', 3, 18, 'To do', 'Low', 2, '2027-01-08', 'Confirm muted labels remain readable on #1b1b1a.', 5],
        ['Configure shift swap request notes', 8, 12, 'To do', 'Low', 3, '2027-01-09', 'Allow managers to leave approval rationale.', 6],
        ['Document API validation error format', 7, 15, 'To do', 'Medium', 2, '2027-01-10', 'Standardize 400 field error JSON shape.', 7],
        ['Prepare onboarding video script', 8, 16, 'To do', 'Low', 4, '2027-01-12', 'Three-minute walkthrough of live timer and approvals.', 8],
        ['Build weekly attendance bar chart', 1, 5, 'In progress', 'High', 6, '2027-01-02', 'Compare this week vs last week attendance percentages.', 1],
        ['Optimize SQLite index coverage', 4, 11, 'In progress', 'High', 4, '2027-01-03', 'Profile date-range and status filter queries.', 2],
        ['Interactive floor plan desk drawer', 3, 13, 'In progress', 'Medium', 5, '2027-01-04', 'Click any desk to view or reassign occupant.', 3],
        ['Mobile checkout address stepper', 5, 17, 'In progress', 'High', 6, '2027-01-05', 'Reduce validation errors on small screens.', 4],
        ['Refine leave allowance calculator', 8, 14, 'In progress', 'Medium', 3, '2027-01-06', 'Track used, pending, and remaining annual days.', 5],
        ['Keyboard shortcut command palette', 3, 20, 'In progress', 'Medium', 4, '2027-01-07', 'Instant Ctrl/Cmd+K lookup for people and projects.', 6],
        ['WCAG AA contrast verification', 6, 6, 'Review', 'High', 3, '2027-01-02', 'Double-check every badge and pill foreground.', 1],
        ['Timesheet batch approval flow', 1, 8, 'Review', 'High', 4, '2027-01-03', 'Confirm SQLite updates persist cleanly.', 2],
        ['Budget overrun amber threshold', 5, 22, 'Review', 'Medium', 2, '2027-01-04', 'Trigger warning badge past 80% budget burn.', 3],
        ['Zero-downtime backup script', 7, 15, 'Review', 'Medium', 3, '2027-01-05', 'Schedule WAL checkpoint before archive.', 4],
        ['Set up Graphite light/dark tokens', 3, 2, 'Done', 'High', 3, '2026-12-26', 'Shipped exact CSS custom properties.', 1],
        ['Normalize project foreign keys', 4, 11, 'Done', 'Medium', 2, '2026-12-27', 'Verified PRAGMA foreign_keys = ON.', 2],
        ['Seed 25 Fernhill team profiles', 8, 12, 'Done', 'Low', 2, '2026-12-28', 'Realistic names, roles, and hourly totals.', 3]
      ];
      for (const t of tasks) insTask.run(...t);
    }

    const existingOffice = db.prepare('SELECT COUNT(*) AS c FROM office_resources').get();
    if (existingOffice.c === 0) {
      const insRes = db.prepare(`
        INSERT INTO office_resources (kind, code, name, zone, capacity, status, occupant_id, notes)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `);
      for (let i = 1; i <= 11; i++) {
        const status = i === 1 ? 'Yours' : i <= 7 ? 'Taken' : 'Free';
        const occ = i <= 7 ? i : null;
        insRes.run('desk', `N-${String(i).padStart(2, '0')}`, `Desk N-${String(i).padStart(2, '0')}`, 'North', 1, status, occ, '27-inch USB-C display');
      }
      for (let i = 1; i <= 7; i++) {
        const status = i <= 5 ? 'Taken' : 'Free';
        const occ = i <= 5 ? i + 7 : null;
        insRes.run('desk', `S-${String(i).padStart(2, '0')}`, `Desk S-${String(i).padStart(2, '0')}`, 'South', 1, status, occ, 'Dual monitor dock');
      }
      for (let i = 1; i <= 4; i++) {
        const status = i === 1 ? 'Taken' : 'Free';
        const occ = i === 1 ? 13 : null;
        insRes.run('desk', `Q-${String(i).padStart(2, '0')}`, `Quiet Pod Q-${i}`, 'Quiet', 1, status, occ, 'Acoustic booth');
      }
      insRes.run('room', 'RM-01', 'Cedar Boardroom', 'North', 12, 'Taken', 3, '4K video bar & whiteboard');
      insRes.run('room', 'RM-02', 'Maple Studio', 'South', 6, 'Free', null, 'Design critique wall');
      insRes.run('room', 'RM-03', 'Focus Room A', 'Quiet', 2, 'Free', null, '1-on-1 booth');
      insRes.run('room', 'RM-04', 'Focus Room B', 'Quiet', 2, 'Taken', 10, 'Call booth');
      insRes.run('equipment', 'EQ-01', 'MacBook Pro 16" Loaner', 'North', 1, 'Free', null, 'M3 Max · 36GB RAM');
      insRes.run('equipment', 'EQ-02', 'Studio Display 27"', 'South', 1, 'Taken', 2, 'Color-calibrated');
      insRes.run('equipment', 'EQ-03', 'Sony Alpha Camera Kit', 'North', 1, 'Free', null, 'Tripod + mic');
      insRes.run('equipment', 'EQ-04', 'iPad Pro Test Device', 'Quiet', 1, 'Maintenance', null, 'OS update scheduled');
    }

    const existingLeave = db.prepare('SELECT COUNT(*) AS c FROM leave_requests').get();
    if (existingLeave.c === 0) {
      const insLeave = db.prepare(`
        INSERT INTO leave_requests (employee_id, leave_type, start_date, end_date, days_count, reason, status)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `);
      const leaves = [
        [4, 'Annual', '2027-01-11', '2027-01-13', 3, 'Family winter trip to Lisbon.', 'Pending'],
        [6, 'Personal', '2027-01-08', '2027-01-08', 1, 'Home inspection appointment.', 'Pending'],
        [9, 'Annual', '2027-01-18', '2027-01-22', 5, 'Extended holiday visit.', 'Pending'],
        [17, 'Sick', '2027-01-04', '2027-01-05', 2, 'Dental recovery.', 'Pending'],
        [23, 'Annual', '2026-12-28', '2027-01-01', 4, 'Year-end rest week.', 'Approved'],
        [2, 'Annual', '2026-12-14', '2026-12-16', 3, 'Short ski break.', 'Approved'],
        [3, 'Personal', '2026-12-09', '2026-12-09', 1, 'Moving apartment.', 'Approved'],
        [5, 'Sick', '2026-12-04', '2026-12-04', 1, 'Flu recovery.', 'Approved'],
        [8, 'Annual', '2026-11-26', '2026-11-28', 3, 'Thanksgiving travel.', 'Approved'],
        [11, 'Annual', '2026-11-18', '2026-11-20', 3, 'Kyoto trip.', 'Approved'],
        [13, 'Personal', '2026-11-12', '2026-11-12', 1, 'Passport renewal.', 'Approved'],
        [14, 'Annual', '2026-11-05', '2026-11-06', 2, 'Long weekend.', 'Approved'],
        [18, 'Sick', '2026-11-03', '2026-11-03', 1, 'Migraine day.', 'Approved'],
        [1, 'Annual', '2026-10-12', '2026-10-15', 4, 'Autumn hiking trip.', 'Approved'],
        [19, 'Unpaid', '2026-12-01', '2026-12-03', 3, 'Overlap with release freeze.', 'Declined']
      ];
      for (const l of leaves) insLeave.run(...l);
    }

    const existingHol = db.prepare('SELECT COUNT(*) AS c FROM holidays').get();
    if (existingHol.c === 0) {
      const insHol = db.prepare('INSERT OR IGNORE INTO holidays (name, holiday_date, region, kind) VALUES (?, ?, ?, ?)');
      for (const h of HOLIDAYS) insHol.run(...h);
    }

    const existingNotif = db.prepare('SELECT COUNT(*) AS c FROM notifications').get();
    if (existingNotif.c === 0) {
      const insNotif = db.prepare('INSERT INTO notifications (title, body, category, is_read) VALUES (?, ?, ?, ?)');
      insNotif.run('10 timesheets awaiting approval', 'Engineering and Design submitted entries for review.', 'time', 0);
      insNotif.run('4 leave requests pending', 'Priya, Sofia, Noah, and Lucas requested upcoming dates.', 'leave', 0);
      insNotif.run('Harbour Mobile v3 near budget', 'Project reached 85.8% of its 520h allocated budget.', 'task', 0);
      insNotif.run('Attendance report ready', 'December weekly punctuality summary is ready to export.', 'system', 1);
      insNotif.run('New desk assignment', 'Mateo Silva reserved Quiet Pod Q-1 for today.', 'info', 1);
    }

    const existingBookmarks = db.prepare('SELECT COUNT(*) AS c FROM bookmarks').get();
    if (existingBookmarks.c === 0) {
      const insBm = db.prepare('INSERT OR IGNORE INTO bookmarks (entity_type, entity_id, label, route) VALUES (?, ?, ?, ?)');
      insBm.run('page', 'time-approvals', 'Timesheet Approvals', '/time');
      insBm.run('project', '1', 'Northstar Web Platform', '/projects');
      insBm.run('page', 'leave', 'Leave Requests', '/leave');
    }

    const defaults = {
      profile_name: 'Tomás Vidal',
      profile_title: 'Operations Lead',
      profile_email: 'tomas@fernhill.studio',
      profile_phone: '+1 (555) 201-4401',
      workspace_name: 'Fernhill Studio',
      workspace_timezone: 'UTC+06:00 (Asia/Dhaka)',
      workspace_week_start: 'Monday',
      workspace_workday_hours: '8',
      notif_approvals: 'true',
      notif_leave: 'true',
      notif_budget: 'true',
      notif_digest: 'false',
      theme: 'light',
      palette: 'graphite',
      bg_preset: 'paper',
      accent_custom: '#161616',
      accent2_custom: '#d2d2cd',
      heading_font: 'Urbanist',
      text_scale: '1',
      radius: '16',
      density: 'comfortable',
      style_mode: 'solid',
      motion: 'full',
      glow: '0',
      focus_ring: '2'
    };
    const insSet = db.prepare('INSERT OR IGNORE INTO workspace_settings (key, value) VALUES (?, ?)');
    for (const [k, v] of Object.entries(defaults)) insSet.run(k, v);
  };

  db.transaction(runSeed)();
  return { seeded: true, employees: EMPLOYEES.length };
}

if (require.main === module) {
  const result = seedDatabase(process.argv.includes('--force'));
  console.log('Seed complete:', result);
}

module.exports = { seedDatabase };
