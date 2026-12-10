const crypto = require('crypto');

const sessions = new Map();
const EIGHT_HOURS = 8 * 60 * 60 * 1000;

function parseCookies(header) {
  const out = {};
  (header || '').split(';').forEach(function (part) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  });
  return out;
}

function createSession(user) {
  const token = crypto.randomBytes(24).toString('hex');
  sessions.set(token, { id: user.id, username: user.username, role: user.role, expires: Date.now() + EIGHT_HOURS });
  return token;
}

function destroySession(token) {
  sessions.delete(token);
}

function requireAuth(req, res, next) {
  const token = parseCookies(req.headers.cookie).sid;
  const s = token && sessions.get(token);
  if (!s || s.expires < Date.now()) {
    if (token) sessions.delete(token);
    return res.status(401).json({ error: 'Please log in.' });
  }
  req.user = s;
  req.token = token;
  next();
}

function requireRole(role) {
  return function (req, res, next) {
    if (req.user.role !== role) return res.status(403).json({ error: 'You do not have permission to do that.' });
    next();
  };
}

module.exports = { createSession, destroySession, requireAuth, requireRole, parseCookies };
