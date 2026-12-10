// The fault logic. Pings each registered device, reads the ARP table, and
// decides whether the device is healthy, slow, offline or on the wrong IP.
const config = require('../config');
const deviceModel = require('../models/deviceModel');
const scanModel = require('../models/scanModel');
const faultModel = require('../models/faultModel');
const probe = require('./netprobe');

function evaluate(d, p, arp, byMac, slowMs) {
  if (p.alive) {
    const arpMac = arp[d.expected_ip];
    if (d.mac_address && arpMac && arpMac !== d.mac_address) {
      return { status: 'WRONG_IP', ms: p.ms, ip: d.expected_ip, fault: {
        type: 'WRONG_IP',
        details: 'A different device (MAC ' + arpMac + ') is answering at ' + d.expected_ip +
          '. The registered MAC is ' + d.mac_address + '. Check for an IP conflict.' } };
    }
    if (p.ms > slowMs) {
      return { status: 'SLOW', ms: p.ms, ip: d.expected_ip, fault: {
        type: 'SLOW',
        details: 'Response time of ' + p.ms.toFixed(1) + ' ms is above the ' + slowMs + ' ms limit.' } };
    }
    return { status: 'OK', ms: p.ms, ip: d.expected_ip, fault: null };
  }
  const otherIp = d.mac_address ? byMac[d.mac_address] : null;
  if (otherIp && otherIp !== d.expected_ip) {
    return { status: 'WRONG_IP', ms: null, ip: otherIp, fault: {
      type: 'WRONG_IP',
      details: 'Device found at ' + otherIp + ' but it should be at ' + d.expected_ip +
        '. Correct the IP settings on the device.' } };
  }
  return { status: 'OFFLINE', ms: null, ip: null, fault: {
    type: 'OFFLINE',
    details: 'No reply from ' + d.expected_ip + '. Check the cable, switch port, power and IP settings.' } };
}

// Keep the fault list in step with the latest result for a device.
function syncFaults(deviceId, fault) {
  const open = faultModel.openFor(deviceId);
  let hasCurrent = false;
  open.forEach(function (f) {
    if (fault && f.fault_type === fault.type) {
      hasCurrent = true;
      // Same kind of fault, but the cause may have changed, so keep the details current.
      if (f.details !== fault.details) faultModel.updateDetails(f.id, fault.details);
    } else {
      faultModel.resolve(f.id, 'auto');
    }
  });
  if (fault && !hasCurrent) faultModel.create(deviceId, fault.type, fault.details);
}

async function runScan(deviceId) {
  const devices = deviceId ? [deviceModel.get(deviceId)].filter(Boolean) : deviceModel.all();
  const probes = [];
  for (let i = 0; i < devices.length; i += 20) {
    const batch = devices.slice(i, i + 20);
    const results = await Promise.all(batch.map(function (d) { return probe.ping(d.expected_ip); }));
    probes.push.apply(probes, results);
  }
  const arp = await probe.arpTable();
  const byMac = {};
  Object.keys(arp).forEach(function (ip) { byMac[arp[ip]] = ip; });

  const summary = { scanned: devices.length, ok: 0, slow: 0, wrongIp: 0, offline: 0, time: new Date().toISOString() };
  devices.forEach(function (d, i) {
    const r = evaluate(d, probes[i], arp, byMac, config.slowMs);
    scanModel.insert({ device_id: d.id, status: r.status, response_ms: r.ms, detected_ip: r.ip, scan_time: summary.time });
    syncFaults(d.id, r.fault);
    if (r.status === 'OK') summary.ok++;
    else if (r.status === 'SLOW') summary.slow++;
    else if (r.status === 'WRONG_IP') summary.wrongIp++;
    else summary.offline++;
  });
  return summary;
}

module.exports = { runScan, evaluate };
