// Starts NetCheck on the simulated sample network. No LAN needed. Works on any system.
// It uses its own database (demo.db), so nothing from real scans gets mixed in.
const path = require('path');
process.env.NETCHECK_SIM = path.join(__dirname, 'test', 'simnet-demo.json');
process.env.NETCHECK_DB = path.join(__dirname, 'demo.db');
process.env.AUTO_SCAN = '0';
process.argv.push('--demo');
require('./seed.js');
require('./server.js');
