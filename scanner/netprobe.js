// Network probes: ping a device and read the ARP table.
// If NETCHECK_SIM is set, answers come from a simulated network file instead,
// which lets the fault logic be tested without a real network.
const { execFile } = require('child_process');
const fs = require('fs');
const os = require('os');
const config = require('../config');

function normMac(m) {
  return m ? m.toLowerCase().replace(/-/g, ':') : null;
}

function readSim() {
  return JSON.parse(fs.readFileSync(config.simFile, 'utf8'));
}

function ping(ip) {
  if (config.simFile) {
    const host = (readSim().hosts || {})[ip];
    return Promise.resolve(host && host.up ? { alive: true, ms: host.ms } : { alive: false, ms: null });
  }
  return new Promise(function (resolve) {
    const win = os.platform() === 'win32';
    const args = win ? ['-n', '1', '-w', '1000', ip] : ['-c', '1', '-W', '1', ip];
    const start = Date.now();
    execFile('ping', args, { timeout: 5000 }, function (err, stdout) {
      if (err) return resolve({ alive: false, ms: null });
      // Windows can exit 0 on "host unreachable", so check for a real reply.
      if (win && !/TTL=/i.test(stdout)) return resolve({ alive: false, ms: null });
      const m = /time[=<]\s*([\d.]+)\s*ms/i.exec(stdout);
      resolve({ alive: true, ms: m ? parseFloat(m[1]) : Date.now() - start });
    });
  });
}

// Returns an object of { ip: mac } for the devices this machine has seen.
function arpTable() {
  if (config.simFile) {
    const arp = readSim().arp || {};
    const out = {};
    Object.keys(arp).forEach(function (ip) { out[ip] = normMac(arp[ip]); });
    return Promise.resolve(out);
  }
  return new Promise(function (resolve) {
    execFile('arp', ['-a'], { timeout: 5000 }, function (err, stdout) {
      const table = {};
      if (err) return resolve(table);
      stdout.split(/\r?\n/).forEach(function (line) {
        const m = /(\d{1,3}(?:\.\d{1,3}){3})\D.*?([0-9a-f]{2}(?:[:-][0-9a-f]{2}){5})/i.exec(line);
        if (m) {
          const mac = normMac(m[2]);
          if (mac !== 'ff:ff:ff:ff:ff:ff' && mac !== '00:00:00:00:00:00') table[m[1]] = mac;
        }
      });
      resolve(table);
    });
  });
}

module.exports = { ping, arpTable };
