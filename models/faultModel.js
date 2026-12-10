const db = require('./db');

module.exports = {
  openFor(deviceId) {
    return db.prepare('SELECT * FROM faults WHERE device_id = ? AND resolved_time IS NULL').all(deviceId);
  },
  create(deviceId, type, details) {
    const r = db.prepare('INSERT INTO faults (device_id, fault_type, details, detected_time) VALUES (?, ?, ?, ?)')
      .run(deviceId, type, details, new Date().toISOString());
    return r.lastInsertRowid;
  },
  updateDetails(id, details) {
    return db.prepare('UPDATE faults SET details = ? WHERE id = ? AND resolved_time IS NULL').run(details, id);
  },
  resolve(id, by) {
    return db.prepare('UPDATE faults SET resolved_time = ?, resolved_by = ? WHERE id = ? AND resolved_time IS NULL')
      .run(new Date().toISOString(), by, id);
  },
  get(id) {
    return db.prepare('SELECT * FROM faults WHERE id = ?').get(id);
  },
  list(filter, q) {
    let sql = `SELECT f.*, d.name AS device_name, d.type AS device_type, d.expected_ip
      FROM faults f JOIN devices d ON d.id = f.device_id WHERE 1=1`;
    const args = [];
    if (filter === 'open') sql += ' AND f.resolved_time IS NULL';
    if (filter === 'resolved') sql += ' AND f.resolved_time IS NOT NULL';
    if (q) {
      sql += ' AND (d.name LIKE ? OR d.type LIKE ? OR f.fault_type LIKE ? OR f.details LIKE ?)';
      const like = '%' + q + '%';
      args.push(like, like, like, like);
    }
    sql += ' ORDER BY f.id DESC';
    return db.prepare(sql).all(...args);
  }
};
