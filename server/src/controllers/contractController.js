const contractService = require('../services/contractService');

exports.create = async (req, res) => {
  const contract = await contractService.createContract(req.user._id, req.body);
  res.status(201).json({ contract });
};

exports.list = async (req, res) => {
  const contracts = await contractService.listContracts(req.user);
  res.json({ contracts });
};

exports.getOne = async (req, res) => {
  const contract = await contractService.getContract(req.user, req.params.id);
  res.json({ contract });
};