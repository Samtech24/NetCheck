// Creates the admin user. Run with --demo to also add a small sample network.
const bcrypt = require('bcryptjs');
const userModel = require('./models/userModel');
const deviceModel = require('./models/deviceModel');

const password = process.env.NETCHECK_ADMIN_PASSWORD || 'NetCheck#2026';
if (!userModel.findByUsername('admin')) {
  userModel.create('admin', bcrypt.hashSync(password, 10), 'admin');
  console.log('Created user admin. Change the password before real use.');
}
if (!userModel.findByUsername('tech')) {
  userModel.create('tech', bcrypt.hashSync('Tech#Pass2026', 10), 'technician');
  console.log('Created user tech (technician).');
}

if (process.argv.indexOf('--demo') >= 0) {
  const demo = [
    ['Reception-PC', 'PC', 'Floor 1', '192.168.10.11', 'aa:bb:cc:00:10:11', 'SW-F1', 1],
    ['Finance-PC-01', 'PC', 'Floor 1', '192.168.10.12', 'aa:bb:cc:00:10:12', 'SW-F1', 2],
    ['Finance-PC-02', 'PC', 'Floor 1', '192.168.10.13', 'aa:bb:cc:00:10:13', 'SW-F1', 3],
    ['Printer-F1', 'Printer', 'Floor 1', '192.168.10.50', 'aa:bb:cc:00:10:50', 'SW-F1', 4],
    ['AccessPoint-F1', 'Wi-Fi AP', 'Floor 1', '192.168.10.2', 'aa:bb:cc:00:10:02', 'SW-F1', 5],
    ['Claims-PC-01', 'PC', 'Floor 2', '192.168.20.11', 'aa:bb:cc:00:20:11', 'SW-F2', 1],
    ['Claims-PC-02', 'PC', 'Floor 2', '192.168.20.12', 'aa:bb:cc:00:20:12', 'SW-F2', 2],
    ['Printer-F2', 'Printer', 'Floor 2', '192.168.20.50', 'aa:bb:cc:00:20:50', 'SW-F2', 3],
    ['AccessPoint-F2', 'Wi-Fi AP', 'Floor 2', '192.168.20.2', 'aa:bb:cc:00:20:02', 'SW-F2', 4],
    ['IT-Bench-Laptop', 'Laptop', 'Floor 2', '192.168.20.30', 'aa:bb:cc:00:20:30', 'SW-F2', 5],
    ['File-Server', 'Server', 'Server room', '192.168.1.10', 'aa:bb:cc:00:01:10', 'SW-SRV', 1],
    ['Core-Router', 'Router', 'Server room', '192.168.1.1', 'aa:bb:cc:00:01:01', 'SW-SRV', 2]
  ];
  demo.forEach(function (r) {
    try {
      deviceModel.create({ name: r[0], type: r[1], location: r[2], expected_ip: r[3], mac_address: r[4], switch_name: r[5], switch_port: r[6] });
    } catch (e) { /* already added */ }
  });
  console.log('Added the demo network.');
}
