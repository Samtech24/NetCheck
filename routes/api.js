const express = require('express');
const auth = require('../middleware/auth');
const authCtl = require('../controllers/authController');
const deviceCtl = require('../controllers/deviceController');
const scanCtl = require('../controllers/scanController');
const faultCtl = require('../controllers/faultController');

const router = express.Router();

// Wrap async handlers so errors become a clean 500 response.
function safe(fn) {
  return function (req, res, next) {
    Promise.resolve(fn(req, res, next)).catch(function (e) {
      console.error(e);
      res.status(500).json({ error: 'Something went wrong on the server.' });
    });
  };
}

router.post('/login', authCtl.login);
router.post('/logout', auth.requireAuth, authCtl.logout);
router.get('/me', auth.requireAuth, authCtl.me);

router.get('/devices', auth.requireAuth, deviceCtl.list);
router.post('/devices', auth.requireAuth, safe(deviceCtl.create));
router.put('/devices/:id', auth.requireAuth, safe(deviceCtl.update));
router.delete('/devices/:id', auth.requireAuth, auth.requireRole('admin'), safe(deviceCtl.remove));

router.post('/scan', auth.requireAuth, safe(scanCtl.scanAll));
router.post('/scan/:id', auth.requireAuth, safe(scanCtl.scanOne));
router.get('/status', auth.requireAuth, safe(scanCtl.status));

router.get('/faults', auth.requireAuth, safe(faultCtl.list));
router.post('/faults/:id/resolve', auth.requireAuth, safe(faultCtl.resolve));

module.exports = router;
