// End to end tests. Starts NetCheck against a temporary database and a
// simulated network file, then runs every test case from the design.
const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawn } = require('child_process');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'netcheck-'));
const simFile = path.join(tmp, 'sim.json');
const dbFile = path.join(tmp, 'test.db');
const PORT = 3111;
const BASE = 'http://localhost:' + PORT;

function setSim(hosts, arp) { fs.writeFileSync(simFile, JSON.stringify({ hosts: hosts, arp: arp })); }
setSim({}, {});

const env = Object.assign({}, process.env, { PORT: PORT, NETCHECK_DB: dbFile, NETCHECK_SIM: simFile, AUTO_SCAN: '0' });
const results = [];
let cookie = '';

function record(id, test, expected, actual, pass) {
  results.push({ id: id, test: test, expected: expected, actual: actual, pass: pass });
  console.log((pass ? 'PASS ' : 'FAIL ') + id + ' ' + test + ' | ' + actual);
}

async function call(method, url, body, useCookie) {
  const headers = { 'Content-Type': 'application/json' };
  if (useCookie !== false && cookie) headers.Cookie = cookie;
  const r = await fetch(BASE + url, { method: method, headers: headers, body: body ? JSON.stringify(body) : undefined });
  let data = null;
  try { data = await r.json(); } catch (e) {}
  const sc = r.headers.get('set-cookie');
  return { status: r.status, data: data, setCookie: sc };
}

async function loginAs(u, p) {
  const r = await call('POST', '/api/login', { username: u, password: p }, false);
  if (r.status === 200 && r.setCookie) cookie = r.setCookie.split(';')[0];
  return r;
}

async function statusOf(name) {
  const r = await call('GET', '/api/status');
  return r.data.devices.filter(function (d) { return d.name === name; })[0];
}

async function main() {
  // Create the users with the seed script.
  await new Promise(function (resolve) {
    const s = spawn('node', ['seed.js'], { env: env, stdio: 'ignore' });
    s.on('close', resolve);
  });
  const server = spawn('node', ['server.js'], { env: env, stdio: 'ignore' });
  await new Promise(function (r) { setTimeout(r, 1500); });

  try {
    // T1 login and access control
    let r = await call('GET', '/api/devices', null, false);
    record('T1', 'Request without logging in', 'Refused (401)', 'Status ' + r.status, r.status === 401);
    r = await loginAs('admin', 'wrong-password');
    record('T2', 'Login with a wrong password', 'Refused (401)', 'Status ' + r.status, r.status === 401);
    r = await loginAs('admin', 'NetCheck#2026');
    record('T3', 'Login with the correct details', 'Accepted (200)', 'Status ' + r.status, r.status === 200);

    // T4 device register
    r = await call('POST', '/api/devices', { name: 'Test-PC', type: 'PC', location: 'Lab', expected_ip: '10.0.0.11', mac_address: 'aa:bb:cc:00:00:11', switch_name: 'SW-T', switch_port: 1 });
    const pcId = r.data && r.data.id;
    record('T4', 'Add a device', 'Created (201)', 'Status ' + r.status, r.status === 201);
    r = await call('POST', '/api/devices', { name: 'Bad', type: 'PC', expected_ip: '999.1.1.1' });
    record('T5', 'Add a device with an invalid IP', 'Refused (400)', 'Status ' + r.status, r.status === 400);
    r = await call('POST', '/api/devices', { name: 'Dup', type: 'PC', expected_ip: '10.0.0.11' });
    record('T6', 'Add a device with an IP already in use', 'Refused (409)', 'Status ' + r.status, r.status === 409);
    r = await call('PUT', '/api/devices/' + pcId, { name: 'Test-PC-Renamed', type: 'PC', location: 'Lab', expected_ip: '10.0.0.11', mac_address: 'aa:bb:cc:00:00:11', switch_name: 'SW-T', switch_port: 1 });
    record('T7', 'Edit a device', 'Name updated', 'Name is ' + (r.data && r.data.name), r.status === 200 && r.data.name === 'Test-PC-Renamed');

    // T8 healthy device
    setSim({ '10.0.0.11': { up: true, ms: 2.5 } }, { '10.0.0.11': 'aa:bb:cc:00:00:11' });
    await call('POST', '/api/scan');
    let d = await statusOf('Test-PC-Renamed');
    record('T8', 'Scan a connected device', 'Healthy with a response time', d.status + ', ' + d.response_ms + ' ms', d.status === 'OK' && d.response_ms === 2.5);

    // T9 offline
    setSim({}, {});
    await call('POST', '/api/scan');
    d = await statusOf('Test-PC-Renamed');
    let faults = (await call('GET', '/api/faults?status=open')).data;
    record('T9', 'Unplug a device and scan', 'Flagged offline and a fault logged', d.status + ', open faults: ' + faults.length + ' (' + (faults[0] && faults[0].fault_type) + ')',
      d.status === 'OFFLINE' && faults.length === 1 && faults[0].fault_type === 'OFFLINE');

    // T10 scanning twice does not log the same fault twice
    await call('POST', '/api/scan');
    faults = (await call('GET', '/api/faults?status=open')).data;
    record('T10', 'Scan again while the fault remains', 'No duplicate fault', 'Open faults: ' + faults.length, faults.length === 1);

    // T11 wrong IP, device found elsewhere
    setSim({ '10.0.0.99': { up: true, ms: 3 } }, { '10.0.0.99': 'aa:bb:cc:00:00:11' });
    await call('POST', '/api/scan');
    d = await statusOf('Test-PC-Renamed');
    faults = (await call('GET', '/api/faults?status=open')).data;
    record('T11', 'Device answers on a different IP', 'Flagged wrong IP, old fault closed', d.status + ' at ' + d.detected_ip + ', open: ' + faults.map(function (f) { return f.fault_type; }).join(','),
      d.status === 'WRONG_IP' && d.detected_ip === '10.0.0.99' && faults.length === 1 && faults[0].fault_type === 'WRONG_IP');

    // T12 another device on the expected IP
    setSim({ '10.0.0.11': { up: true, ms: 3 } }, { '10.0.0.11': 'de:ad:be:ef:00:01' });
    await call('POST', '/api/scan');
    d = await statusOf('Test-PC-Renamed');
    faults = (await call('GET', '/api/faults?status=open')).data;
    record('T12', 'A different device takes the expected IP', 'Flagged wrong IP, fault details updated', d.status + ', details mention de:ad:be:ef:00:01: ' + (faults[0] && faults[0].details.indexOf('de:ad:be:ef:00:01') >= 0),
      d.status === 'WRONG_IP' && faults.length === 1 && faults[0].details.indexOf('de:ad:be:ef:00:01') >= 0);

    // T13 slow
    setSim({ '10.0.0.11': { up: true, ms: 250 } }, { '10.0.0.11': 'aa:bb:cc:00:00:11' });
    await call('POST', '/api/scan');
    d = await statusOf('Test-PC-Renamed');
    record('T13', 'Response time above the limit', 'Flagged slow', d.status + ', ' + d.response_ms + ' ms', d.status === 'SLOW');

    // T14 recovery auto-resolves
    setSim({ '10.0.0.11': { up: true, ms: 2 } }, { '10.0.0.11': 'aa:bb:cc:00:00:11' });
    await call('POST', '/api/scan');
    d = await statusOf('Test-PC-Renamed');
    faults = (await call('GET', '/api/faults?status=open')).data;
    const resolved = (await call('GET', '/api/faults?status=resolved')).data;
    record('T14', 'Device recovers and is scanned', 'Healthy, faults closed with a resolved time', d.status + ', open: ' + faults.length + ', resolved: ' + resolved.length,
      d.status === 'OK' && faults.length === 0 && resolved.length === 3 && resolved.every(function (f) { return f.resolved_time && f.resolved_by === 'auto'; }));

    // T15 manual resolve
    setSim({}, {});
    await call('POST', '/api/scan');
    faults = (await call('GET', '/api/faults?status=open')).data;
    r = await call('POST', '/api/faults/' + faults[0].id + '/resolve');
    record('T15', 'Mark a fault as resolved by hand', 'Resolved time and officer recorded', 'Resolved by ' + (r.data && r.data.resolved_by),
      r.status === 200 && !!r.data.resolved_time && r.data.resolved_by === 'admin');

    // T16 permissions
    await call('POST', '/api/logout');
    cookie = '';
    await loginAs('tech', 'Tech#Pass2026');
    r = await call('DELETE', '/api/devices/' + pcId);
    record('T16', 'Technician tries to delete a device', 'Refused (403)', 'Status ' + r.status, r.status === 403);

    // T17 delete as admin
    await call('POST', '/api/logout');
    cookie = '';
    await loginAs('admin', 'NetCheck#2026');
    r = await call('DELETE', '/api/devices/' + pcId);
    record('T17', 'Admin deletes a device', 'Deleted (200)', 'Status ' + r.status, r.status === 200);

    // T18 lockout
    for (let i = 0; i < 5; i++) await call('POST', '/api/login', { username: 'tech', password: 'bad' }, false);
    r = await call('POST', '/api/login', { username: 'tech', password: 'Tech#Pass2026' }, false);
    record('T18', 'Five wrong passwords, then the right one', 'Account locked (429)', 'Status ' + r.status, r.status === 429);
  } finally {
    server.kill();
  }

  const passed = results.filter(function (x) { return x.pass; }).length;
  console.log('\n' + passed + ' of ' + results.length + ' tests passed');
  fs.writeFileSync(path.join(__dirname, 'results.json'), JSON.stringify(results, null, 2));
  process.exit(passed === results.length ? 0 : 1);
}

main().catch(function (e) { console.error(e); process.exit(1); });
