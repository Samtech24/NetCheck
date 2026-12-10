const deviceModel = require('../models/deviceModel');

exports.list = function (req, res) {
  res.json(deviceModel.all());
};

exports.create = function (req, res) {
  const err = deviceModel.validate(req.body || {});
  if (err) return res.status(400).json({ error: err });
  try {
    res.status(201).json(deviceModel.create(req.body));
  } catch (e) {
    if (/UNIQUE/.test(e.message)) return res.status(409).json({ error: 'A device with that IP address is already registered.' });
    throw e;
  }
};

exports.update = function (req, res) {
  const id = Number(req.params.id);
  if (!deviceModel.get(id)) return res.status(404).json({ error: 'Device not found.' });
  const err = deviceModel.validate(req.body || {});
  if (err) return res.status(400).json({ error: err });
  try {
    res.json(deviceModel.update(id, req.body));
  } catch (e) {
    if (/UNIQUE/.test(e.message)) return res.status(409).json({ error: 'A device with that IP address is already registered.' });
    throw e;
  }
};

exports.remove = function (req, res) {
  const id = Number(req.params.id);
  if (!deviceModel.get(id)) return res.status(404).json({ error: 'Device not found.' });
  deviceModel.remove(id);
  res.json({ ok: true });
};
