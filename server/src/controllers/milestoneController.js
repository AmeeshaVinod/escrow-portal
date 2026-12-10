const service = require('../services/milestoneService');

exports.fund = async (req, res) => res.json(await service.fund(req.user._id, req.params.id));
exports.release = async (req, res) => res.json(await service.release(req.user._id, req.params.id));
exports.refund = async (req, res) => res.json(await service.refund(req.user._id, req.params.id));
exports.wallet = async (req, res) => res.json({ wallet: await service.getWallet(req.user._id) });