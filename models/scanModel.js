const db = require('./db');

module.exports = {
  insert(s) {
    db.prepare(`INSERT INTO scans (device_id, status, response_ms, detected_ip, scan_time)
      VALUES (@device_id, @status, @response_ms, @detected_ip, @scan_time)`).run(s);
  },
  // The most recent scan for every device.
  latestPerDevice() {
    return db.prepare(`SELECT s.* FROM scans s
      JOIN (SELECT device_id, MAX(id) AS mid FROM scans GROUP BY device_id) m ON s.id = m.mid`).all();
  },
  historyFor(deviceId, limit) {
    return db.prepare('SELECT * FROM scans WHERE device_id = ? ORDER BY id DESC LIMIT ?').all(deviceId, limit || 20);
  }
};
