function resolveFault(id) {
  api('POST', '/api/faults/' + id + '/resolve', null, function () { load(); });
}

function render(list) {
  var box = document.getElementById('list');
  if (!list.length) { box.innerHTML = '<div class="empty">No faults match.</div>'; return; }
  var html = '<table><tr><th>Device</th><th>Fault</th><th>Details</th><th>Found</th><th>Resolved</th><th></th></tr>';
  for (var i = 0; i < list.length; i++) {
    var f = list[i];
    html += '<tr><td>' + esc(f.device_name) + '<br>' + esc(f.expected_ip) + '</td>' +
      '<td><span class="badge s-' + f.fault_type + '">' + FAULT_TEXT[f.fault_type] + '</span></td>' +
      '<td>' + esc(f.details) + '</td><td>' + fmtTime(f.detected_time) + '</td>' +
      '<td>' + (f.resolved_time ? fmtTime(f.resolved_time) + '<br>by ' + esc(f.resolved_by) : 'Open') + '</td>' +
      '<td>' + (f.resolved_time ? '' : '<button class="small" onclick="resolveFault(' + f.id + ')">Mark resolved</button>') + '</td></tr>';
  }
  box.innerHTML = html + '</table>';
}

function load() {
  var url = '/api/faults?status=' + document.getElementById('filter').value + '&q=' + encodeURIComponent(document.getElementById('q').value);
  api('GET', url, null, function (st, data) { if (st === 200) render(data); });
}

requireLogin('faults', function () {
  document.getElementById('go').onclick = load;
  document.getElementById('filter').onchange = load;
  document.getElementById('q').onkeydown = function (e) { if (e.keyCode === 13) load(); };
  load();
});
