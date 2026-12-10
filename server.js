const express = require('express');
const path = require('path');
const config = require('./config');
const api = require('./routes/api');
const scanner = require('./scanner/scanner');

const app = express();
app.use(function (req, res, next) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  next();
});
app.use(express.json());
app.use('/api', api);
app.use(express.static(path.join(__dirname, 'public')));
app.get('/', function (req, res) { res.redirect('/dashboard.html'); });

const server = app.listen(config.port, function () {
  console.log('NetCheck is running at http://localhost:' + config.port);
  if (config.simFile) console.log('Using simulated network file: ' + config.simFile);
});

if (config.autoScan) {
  setInterval(function () {
    scanner.runScan().catch(function (e) { console.error(e); });
  }, config.scanIntervalSec * 1000);
}

module.exports = server;
