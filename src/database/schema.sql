PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS employees (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL CHECK(length(trim(name)) >= 2),
  title TEXT NOT NULL,
  team TEXT NOT NULL,
  location TEXT NOT NULL DEFAULT 'Fernhill',
  email TEXT NOT NULL UNIQUE,
  phone TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Working' CHECK(status IN ('Working','In meeting','On break','Offline','On leave')),
  avatar_color TEXT NOT NULL DEFAULT '#161616',
  initials TEXT NOT NULL,
  hours_today REAL NOT NULL DEFAULT 0 CHECK(hours_today >= 0 AND hours_today <= 24),
  hours_period REAL NOT NULL DEFAULT 0 CHECK(hours_period >= 0),
  manager_name TEXT DEFAULT 'Tomás Vidal',
  is_active INTEGER NOT NULL DEFAULT 1 CHECK(is_active IN (0,1)),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS projects (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL CHECK(length(trim(name)) >= 2),
  client TEXT NOT NULL,
  color TEXT NOT NULL DEFAULT '#3d6b57',
  status TEXT NOT NULL DEFAULT 'Active' CHECK(status IN ('Active','Paused','Completed')),
  budget_hours REAL NOT NULL DEFAULT 200 CHECK(budget_hours > 0),
  tracked_hours REAL NOT NULL DEFAULT 0 CHECK(tracked_hours >= 0),
  lead_employee_id INTEGER REFERENCES employees(id) ON DELETE SET NULL,
  due_date TEXT,
  description TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS time_entries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  employee_id INTEGER NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  project_id INTEGER REFERENCES projects(id) ON DELETE SET NULL,
  task_title TEXT NOT NULL CHECK(length(trim(task_title)) >= 2),
  entry_date TEXT NOT NULL,
  start_time TEXT NOT NULL DEFAULT '09:00',
  duration_minutes INTEGER NOT NULL CHECK(duration_minutes > 0 AND duration_minutes <= 1440),
  category TEXT NOT NULL DEFAULT 'Productive' CHECK(category IN ('Productive','Idle','Meeting','Break')),
  status TEXT NOT NULL DEFAULT 'Draft' CHECK(status IN ('Draft','Pending','Approved','Declined')),
  notes TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS active_timers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  employee_id INTEGER NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  project_id INTEGER REFERENCES projects(id) ON DELETE SET NULL,
  task_title TEXT NOT NULL,
  started_at TEXT NOT NULL DEFAULT (datetime('now')),
  is_running INTEGER NOT NULL DEFAULT 1 CHECK(is_running IN (0,1))
);

CREATE TABLE IF NOT EXISTS attendance_records (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  employee_id INTEGER NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  record_date TEXT NOT NULL,
  shift_name TEXT NOT NULL DEFAULT 'Day Shift (09:00–17:30)',
  check_in TEXT,
  check_out TEXT,
  mode TEXT NOT NULL DEFAULT 'Office' CHECK(mode IN ('Office','Remote')),
  status TEXT NOT NULL CHECK(status IN ('On time','Late','Remote','On leave','Absent')),
  notes TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(employee_id, record_date)
);

CREATE TABLE IF NOT EXISTS tasks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL CHECK(length(trim(title)) >= 2),
  project_id INTEGER REFERENCES projects(id) ON DELETE SET NULL,
  assignee_id INTEGER REFERENCES employees(id) ON DELETE SET NULL,
  column_status TEXT NOT NULL DEFAULT 'To do' CHECK(column_status IN ('To do','In progress','Review','Done')),
  priority TEXT NOT NULL DEFAULT 'Medium' CHECK(priority IN ('Low','Medium','High','Urgent')),
  estimate_hours REAL NOT NULL DEFAULT 2 CHECK(estimate_hours >= 0),
  due_date TEXT,
  description TEXT DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS office_resources (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kind TEXT NOT NULL CHECK(kind IN ('desk','room','equipment')),
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  zone TEXT NOT NULL CHECK(zone IN ('North','South','Quiet')),
  capacity INTEGER NOT NULL DEFAULT 1 CHECK(capacity >= 1),
  status TEXT NOT NULL DEFAULT 'Free' CHECK(status IN ('Free','Taken','Yours','Maintenance')),
  occupant_id INTEGER REFERENCES employees(id) ON DELETE SET NULL,
  notes TEXT DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS leave_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  employee_id INTEGER NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  leave_type TEXT NOT NULL CHECK(leave_type IN ('Annual','Sick','Personal','Parental','Unpaid')),
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  days_count REAL NOT NULL CHECK(days_count > 0),
  reason TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Pending' CHECK(status IN ('Pending','Approved','Declined')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS holidays (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  holiday_date TEXT NOT NULL UNIQUE,
  region TEXT NOT NULL DEFAULT 'All offices',
  kind TEXT NOT NULL DEFAULT 'Public'
);

CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'info' CHECK(category IN ('info','time','leave','task','system')),
  is_read INTEGER NOT NULL DEFAULT 0 CHECK(is_read IN (0,1)),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS bookmarks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  entity_type TEXT NOT NULL CHECK(entity_type IN ('page','project','employee','task')),
  entity_id TEXT NOT NULL,
  label TEXT NOT NULL,
  route TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(entity_type, entity_id)
);

CREATE TABLE IF NOT EXISTS workspace_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_time_entries_date ON time_entries(entry_date);
CREATE INDEX IF NOT EXISTS idx_time_entries_employee ON time_entries(employee_id);
CREATE INDEX IF NOT EXISTS idx_time_entries_status ON time_entries(status);
CREATE INDEX IF NOT EXISTS idx_attendance_date ON attendance_records(record_date);
CREATE INDEX IF NOT EXISTS idx_tasks_status ON tasks(column_status);
CREATE INDEX IF NOT EXISTS idx_tasks_assignee ON tasks(assignee_id);
CREATE INDEX IF NOT EXISTS idx_leave_status ON leave_requests(status);
CREATE INDEX IF NOT EXISTS idx_projects_status ON projects(status);
CREATE INDEX IF NOT EXISTS idx_office_kind_zone ON office_resources(kind, zone);
