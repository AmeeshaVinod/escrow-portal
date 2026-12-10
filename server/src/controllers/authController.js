const authService = require('../services/authService');

exports.register = async (req, res) => {
  const result = await authService.register(req.body);
  res.status(201).json(result);
};

exports.login = async (req, res) => {
  const result = await authService.login(req.body);
  res.json(result);
};

exports.me = async (req, res) => {
  res.json({ user: authService.publicUser(req.user) });
};