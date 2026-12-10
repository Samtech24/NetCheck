var devices = [];
var me = null;

function field(id) { return document.getElementById(id); }

function clearForm() {
  var ids = ['f-id', 'f-name', 'f-location', 'f-ip', 'f-mac', 'f-switch', 'f-port'];
  for (var i = 0; i < ids.length; i++) field(ids[i]).value = '';
  field('f-type').selectedIndex = 0;
  field('save').innerHTML = 'Add device';
}

function showMsg(text, ok) {
  field('msg').className = 'msg ' + (ok ? 'ok' : 'err');
  field('msg').innerHTML = esc(text);
}

function editDevice(id) {
  for (var i = 0; i < devices.length; i++) {
    if (devices[i].id === id) {
      var d = devices[i];
      field('f-id').value = d.id; field('f-name').value = d.name; field('f-location').value = d.location || '';
      field('f-ip').value = d.expected_ip; field('f-mac').value = d.mac_address || '';
      field('f-switch').value = d.switch_name || ''; field('f-port').value = d.switch_port || '';
      var sel = field('f-type');
      for (var k = 0; k < sel.options.length; k++) if (sel.options[k].text === d.type) sel.selectedIndex = k;
      field('save').innerHTML = 'Save changes';
      window.scrollTo(0, 0);
    }
  }
}

function deleteDevice(id) {
  if (!window.confirm('Delete this device and its history?')) return;
  api('DELETE', '/api/devices/' + id, null, function (st, data) {
    if (st === 200) { showMsg('Device deleted.', true); load(); }
    else showMsg(data && data.error ? data.error : 'Could not delete.', false);
  });
}

function render() {
  if (!devices.length) { field('list').innerHTML = '<div class="empty">No devices yet.</div>'; return; }
  var html = '<table><tr><th>Name</th><th>Type</th><th>Location</th><th>Expected IP</th><th>MAC</th><th>Switch / port</th><th>Status</th><th></th></tr>';
  for (var i = 0; i < devices.length; i++) {
    var d = devices[i];
    html += '<tr><td>' + esc(d.name) + '</td><td>' + esc(d.type) + '</td><td>' + esc(d.location) + '</td><td>' + esc(d.expected_ip) +
      '</td><td>' + esc(d.mac_address) + '</td><td>' + esc(d.switch_name) + (d.switch_port ? ' / ' + d.switch_port : '') + '</td>' +
      '<td><span class="badge s-' + d.status + '">' + STATUS_TEXT[d.status] + '</span></td><td>' +
      '<button class="small" onclick="editDevice(' + d.id + ')">Edit</button> ' +
      (me.role === 'admin' ? '<button class="small danger" onclick="deleteDevice(' + d.id + ')">Delete</button>' : '') + '</td></tr>';
  }
  field('list').innerHTML = html + '</table>';
}

function load() {
  api('GET', '/api/status', null, function (st, data) { if (st === 200) { devices = data.devices; render(); } });
}

requireLogin('devices', function (user) {
  me = user;
  field('clear').onclick = function () { clearForm(); showMsg('', true); };
  field('save').onclick = function () {
    var body = { name: field('f-name').value, type: field('f-type').value, location: field('f-location').value,
      expected_ip: field('f-ip').value, mac_address: field('f-mac').value, switch_name: field('f-switch').value, switch_port: field('f-port').value };
    var id = field('f-id').value;
    api(id ? 'PUT' : 'POST', id ? '/api/devices/' + id : '/api/devices', body, function (st, data) {
      if (st === 200 || st === 201) { showMsg(id ? 'Device updated.' : 'Device added.', true); clearForm(); load(); }
      else showMsg(data && data.error ? data.error : 'Could not save.', false);
    });
  };
  load();
});
