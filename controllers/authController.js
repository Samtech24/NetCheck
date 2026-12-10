const bcrypt = require('bcryptjs');
const userModel = require('../models/userModel');
const auth = require('../middleware/auth');

// Lock a username for 5 minutes after 5 wrong passwords.
const failures = new Map();
const MAX_FAILS = 5;
const LOCK_MS = 5 * 60 * 1000;

exports.login = function (req, res) {
  const username = String((req.body && req.body.username) || '').trim();
  const password = String((req.body && req.body.password) || '');
  const f = failures.get(username);
  if (f && f.count >= MAX_FAILS && Date.now() - f.last < LOCK_MS) {
    return res.status(429).json({ error: 'Too many wrong attempts. Try again in a few minutes.' });
  }
  const user = userModel.findByUsername(username);
  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    const cur = failures.get(username) || { count: 0, last: 0 };
    failures.set(username, { count: cur.count + 1, last: Date.now() });
    return res.status(401).json({ error: 'Wrong username or password.' });
  }
  failures.delete(username);
  const token = auth.createSession(user);
  res.setHeader('Set-Cookie', 'sid=' + token + '; HttpOnly; Path=/; SameSite=Strict; Max-Age=28800');
  res.json({ username: user.username, role: user.role });
};

exports.logout = function (req, res) {
  auth.destroySession(req.token);
  res.setHeader('Set-Cookie', 'sid=; HttpOnly; Path=/; Max-Age=0');
  res.json({ ok: true });
};

exports.me = function (req, res) {
  res.json({ username: req.user.username, role: req.user.role });
};
