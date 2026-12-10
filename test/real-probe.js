// Checks the real ping and ARP path (no simulation) using this computer's own network.
process.env.NETCHECK_DB = require('path').join(require('os').tmpdir(), 'netcheck-real-' + Date.now() + '.db');
process.env.NETCHECK_SIM = '';
const deviceModel = require('../models/deviceModel');
const scanModel = require('../models/scanModel');
const scanner = require('../scanner/scanner');
const probe = require('../scanner/netprobe');

(async function () {
  const up = await probe.ping('127.0.0.1');
  const down = await probe.ping('10.255.255.254'); // an address with no device behind it
  console.log('ping 127.0.0.1  ->', JSON.stringify(up));
  console.log('ping 10.255.255.254  ->', JSON.stringify(down));
  const arp = await probe.arpTable();
  console.log('ARP entries read:', Object.keys(arp).length);

  deviceModel.create({ name: 'Local-Loopback', type: 'PC', expected_ip: '127.0.0.1', mac_address: '' });
  deviceModel.create({ name: 'Unreachable-Test', type: 'PC', expected_ip: '10.255.255.254', mac_address: '' });
  const summary = await scanner.runScan();
  console.log('Scan summary:', JSON.stringify(summary));
  deviceModel.all().forEach(function (d) {
    const s = scanModel.historyFor(d.id, 1)[0];
    console.log(d.name, '->', s.status, s.response_ms === null ? '' : s.response_ms + ' ms');
  });
})();
