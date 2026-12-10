const faultModel = require('../models/faultModel');

exports.list = function (req, res) {
  const filter = ['open', 'resolved'].indexOf(req.query.status) >= 0 ? req.query.status : 'all';
  res.json(faultModel.list(filter, String(req.query.q || '').trim()));
};

exports.resolve = function (req, res) {
  const id = Number(req.params.id);
  const f = faultModel.get(id);
  if (!f) return res.status(404).json({ error: 'Fault not found.' });
  if (f.resolved_time) return res.status(409).json({ error: 'That fault is already resolved.' });
  faultModel.resolve(id, req.user.username);
  res.json(faultModel.get(id));
};
