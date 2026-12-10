const Database = require('better-sqlite3');
const config = require('../config');

const db = new Database(config.dbFile);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'technician'
);
CREATE TABLE IF NOT EXISTS devices (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  type TEXT NOT NULL,
  location TEXT,
  expected_ip TEXT NOT NULL UNIQUE,
  mac_address TEXT,
  switch_name TEXT,
  switch_port INTEGER
);
CREATE TABLE IF NOT EXISTS scans (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  device_id INTEGER NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
  status TEXT NOT NULL,
  response_ms REAL,
  detected_ip TEXT,
  scan_time TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS faults (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  device_id INTEGER NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
  fault_type TEXT NOT NULL,
  details TEXT,
  detected_time TEXT NOT NULL,
  resolved_time TEXT,
  resolved_by TEXT
);
CREATE INDEX IF NOT EXISTS idx_scans_device ON scans(device_id, id);
CREATE INDEX IF NOT EXISTS idx_faults_device ON faults(device_id, resolved_time);
`);

module.exports = db;
