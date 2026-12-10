// Shared helpers. Written in plain ES5 so it runs in any browser.
function api(method, url, body, cb) {
  var x = new XMLHttpRequest();
  x.open(method, url, true);
  x.setRequestHeader('Content-Type', 'application/json');
  x.onreadystatechange = function () {
    if (x.readyState === 4) {
      var data = null;
      try { data = JSON.parse(x.responseText); } catch (e) {}
      cb(x.status, data);
    }
  };
  x.send(body ? JSON.stringify(body) : null);
}

function esc(s) {
  if (s === null || s === undefined) return '';
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function fmtTime(iso) {
  if (!iso) return '';
  var d = new Date(iso);
  var p = function (n) { return (n < 10 ? '0' : '') + n; };
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
}

var STATUS_TEXT = { OK: 'Healthy', SLOW: 'Slow', WRONG_IP: 'Wrong IP', OFFLINE: 'Offline', UNKNOWN: 'Not scanned' };
var FAULT_TEXT = { OK: 'Healthy', SLOW: 'Slow response', WRONG_IP: 'Wrong IP', OFFLINE: 'Offline' };

function requireLogin(active, cb) {
  api('GET', '/api/me', null, function (st, user) {
    if (st !== 200) { window.location = '/login.html'; return; }
    var pages = [['dashboard', 'Dashboard'], ['devices', 'Devices'], ['faults', 'Fault history']];
    var html = '<span class="brand">NetCheck</span>';
    for (var i = 0; i < pages.length; i++) {
      html += '<a href="/' + pages[i][0] + '.html"' + (pages[i][0] === active ? ' class="active"' : '') + '>' + pages[i][1] + '</a>';
    }
    html += '<span class="user">' + esc(user.username) + ' (' + esc(user.role) + ') <a href="#" id="logout">Log out</a></span>';
    document.getElementById('topbar').innerHTML = html;
    document.getElementById('logout').onclick = function () {
      api('POST', '/api/logout', null, function () { window.location = '/login.html'; });
      return false;
    };
    cb(user);
  });
}
