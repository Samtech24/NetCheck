const db = require('./db');

const IP_RE = /^((25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(25[0-5]|2[0-4]\d|1?\d?\d)$/;
const MAC_RE = /^([0-9a-f]{2}[:-]){5}[0-9a-f]{2}$/i;

function normaliseMac(mac) {
  return mac ? mac.trim().toLowerCase().replace(/-/g, ':') : null;
}

// Returns an error message, or null when the device data is valid.
function validate(d) {
  if (!d.name || !String(d.name).trim()) return 'Device name is required.';
  if (!d.type || !String(d.type).trim()) return 'Device type is required.';
  if (!d.expected_ip || !IP_RE.test(String(d.expected_ip).trim())) return 'Enter a valid IP address, for example 192.168.10.50.';
  if (d.mac_address && !MAC_RE.test(String(d.mac_address).trim())) return 'Enter the MAC address like aa:bb:cc:dd:ee:ff.';
  if (d.switch_port !== undefined && d.switch_port !== null && d.switch_port !== '') {
    const p = Number(d.switch_port);
    if (!Number.isInteger(p) || p < 1 || p > 96) return 'Switch port must be a number from 1 to 96.';
  }
  return null;
}

function clean(d) {
  return {
    name: String(d.name).trim(),
    type: String(d.type).trim(),
    location: d.location ? String(d.location).trim() : null,
    expected_ip: String(d.expected_ip).trim(),
    mac_address: normaliseMac(d.mac_address),
    switch_name: d.switch_name ? String(d.switch_name).trim() : null,
    switch_port: d.switch_port === '' || d.switch_port === undefined || d.switch_port === null ? null : Number(d.switch_port)
  };
}

module.exports = {
  validate,
  all() {
    return db.prepare('SELECT * FROM devices ORDER BY switch_name, switch_port, name').all();
  },
  get(id) {
    return db.prepare('SELECT * FROM devices WHERE id = ?').get(id);
  },
  create(d) {
    const c = clean(d);
    const r = db.prepare(`INSERT INTO devices (name, type, location, expected_ip, mac_address, switch_name, switch_port)
      VALUES (@name, @type, @location, @expected_ip, @mac_address, @switch_name, @switch_port)`).run(c);
    return this.get(r.lastInsertRowid);
  },
  update(id, d) {
    const c = clean(d);
    c.id = id;
    db.prepare(`UPDATE devices SET name=@name, type=@type, location=@location, expected_ip=@expected_ip,
      mac_address=@mac_address, switch_name=@switch_name, switch_port=@switch_port WHERE id=@id`).run(c);
    return this.get(id);
  },
  remove(id) {
    return db.prepare('DELETE FROM devices WHERE id = ?').run(id);
  }
};
