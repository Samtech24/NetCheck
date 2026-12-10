function card(cls, num, label) {
  return '<div class="card ' + cls + '"><div class="num">' + num + '</div><div class="lbl">' + label + '</div></div>';
}

function tileText(d) {
  if (d.status === 'OK') return 'Healthy, ' + d.response_ms.toFixed(1) + ' ms';
  if (d.status === 'SLOW') return 'Slow, ' + d.response_ms.toFixed(0) + ' ms';
  if (d.status === 'WRONG_IP') return d.detected_ip && d.detected_ip !== d.expected_ip ? 'Found at ' + esc(d.detected_ip) : 'IP conflict';
  if (d.status === 'OFFLINE') return 'No reply';
  return 'Not scanned';
}

function render(data) {
  var s = data.summary;
  document.getElementById('cards').innerHTML =
    card('', s.total, 'Devices') + card('c-OK', s.ok, 'Healthy') + card('c-SLOW', s.slow, 'Slow') +
    card('c-WRONG_IP', s.wrongIp, 'Wrong IP') + card('c-OFFLINE', s.offline, 'Offline');
  document.getElementById('last').innerHTML = s.lastScan ? 'Last scan: ' + fmtTime(s.lastScan) : 'No scan yet. Press Scan now.';

  var groups = {}, order = [], i, d, key;
  for (i = 0; i < data.devices.length; i++) {
    d = data.devices[i];
    key = d.switch_name || 'No switch assigned';
    if (!groups[key]) { groups[key] = []; order.push(key); }
    groups[key].push(d);
  }
  var html = '';
  for (i = 0; i < order.length; i++) {
    var list = groups[order[i]];
    html += '<div class="switchbox"><h3>' + esc(order[i]) + ' <span>(' + list.length + ' devices)</span></h3>';
    for (var j = 0; j < list.length; j++) {
      d = list[j];
      html += '<div class="tile s-' + d.status + '" title="' + esc(d.open_fault ? d.open_fault.details : '') + '">' +
        '<div class="port">' + (d.switch_port ? 'Port ' + d.switch_port : 'No port') + (d.location ? ' &middot; ' + esc(d.location) : '') + '</div>' +
        '<div class="dname">' + esc(d.name) + '</div>' +
        '<div class="dtype">' + esc(d.type) + '</div>' +
        '<div class="dip">' + esc(d.expected_ip) + '</div>' +
        '<div class="dstat">' + tileText(d) + '</div></div>';
    }
    html += '</div>';
  }
  document.getElementById('map').innerHTML = html || '<div class="empty">No devices yet. Add some on the Devices page.</div>';
}

function renderFaults(list) {
  if (!list.length) { document.getElementById('faults').innerHTML = '<div class="empty">No open faults.</div>'; return; }
  var html = '<table><tr><th>Device</th><th>Fault</th><th>Details</th><th>Found</th></tr>';
  for (var i = 0; i < list.length; i++) {
    var f = list[i];
    html += '<tr><td>' + esc(f.device_name) + '<br>' + esc(f.expected_ip) + '</td>' +
      '<td><span class="badge s-' + f.fault_type + '">' + FAULT_TEXT[f.fault_type] + '</span></td>' +
      '<td>' + esc(f.details) + '</td><td>' + fmtTime(f.detected_time) + '</td></tr>';
  }
  document.getElementById('faults').innerHTML = html + '</table>';
}

function load() {
  api('GET', '/api/status', null, function (st, data) { if (st === 200) render(data); });
  api('GET', '/api/faults?status=open', null, function (st, data) { if (st === 200) renderFaults(data); });
}

requireLogin('dashboard', function () {
  document.getElementById('scan').onclick = function () {
    var b = this; b.disabled = true; b.innerHTML = 'Scanning...';
    api('POST', '/api/scan', null, function () { b.disabled = false; b.innerHTML = 'Scan now'; load(); });
  };
  load();
  setInterval(load, 30000);
});
