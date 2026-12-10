const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const AppError = require('../utils/AppError');

const CLIENT_START_BALANCE = 5000000; // Rs 50,000 in paise

const signToken = (user) =>
  jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, { expiresIn: '7d' });

const publicUser = (u) => ({
  id: u._id,
  name: u.name,
  email: u.email,
  role: u.role,
  availableBalance: u.availableBalance,
  lockedBalance: u.lockedBalance,
});

exports.register = async ({ name, email, password, role }) => {
  const exists = await User.findOne({ email });
  if (exists) throw new AppError(409, 'Email already registered');

  const passwordHash = await bcrypt.hash(password, 10);
  const user = await User.create({
    name,
    email,
    passwordHash,
    role,
    availableBalance: role === 'CLIENT' ? CLIENT_START_BALANCE : 0,
    lockedBalance: 0,
  });
  return { user: publicUser(user), token: signToken(user) };
};

exports.login = async ({ email, password }) => {
  const user = await User.findOne({ email });
  const ok = user && (await bcrypt.compare(password, user.passwordHash));
  if (!ok) throw new AppError(401, 'Invalid email or password');
  return { user: publicUser(user), token: signToken(user) };
};

exports.publicUser = publicUser;