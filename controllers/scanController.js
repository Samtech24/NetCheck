const deviceModel = require('../models/deviceModel');
const scanModel = require('../models/scanModel');
const faultModel = require('../models/faultModel');
const scanner = require('../scanner/scanner');

exports.scanAll = async function (req, res) {
  res.json(await scanner.runScan());
};

exports.scanOne = async function (req, res) {
  const id = Number(req.params.id);
  if (!deviceModel.get(id)) return res.status(404).json({ error: 'Device not found.' });
  res.json(await scanner.runScan(id));
};

// Every device with its latest result, plus the totals for the dashboard.
exports.status = function (req, res) {
  const latest = {};
  scanModel.latestPerDevice().forEach(function (s) { latest[s.device_id] = s; });
  const open = {};
  faultModel.list('open').forEach(function (f) { open[f.device_id] = f; });
  const summary = { total: 0, ok: 0, slow: 0, wrongIp: 0, offline: 0, unknown: 0, lastScan: null };
  const devices = deviceModel.all().map(function (d) {
    const s = latest[d.id];
    const status = s ? s.status : 'UNKNOWN';
    summary.total++;
    if (status === 'OK') summary.ok++;
    else if (status === 'SLOW') summary.slow++;
    else if (status === 'WRONG_IP') summary.wrongIp++;
    else if (status === 'OFFLINE') summary.offline++;
    else summary.unknown++;
    if (s && (!summary.lastScan || s.scan_time > summary.lastScan)) summary.lastScan = s.scan_time;
    return Object.assign({}, d, {
      status: status,
      response_ms: s ? s.response_ms : null,
      detected_ip: s ? s.detected_ip : null,
      scan_time: s ? s.scan_time : null,
      open_fault: open[d.id] || null
    });
  });
  res.json({ summary: summary, devices: devices });
};
