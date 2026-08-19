const jwt      = require('jsonwebtoken');
const User     = require('../models/User');
const Activity = require('../models/Activity');

const signToken = (id) =>
  jwt.sign({ id }, process.env.JWT_SECRET || 'fallback', { expiresIn: process.env.JWT_EXPIRE || '7d' });

// POST /api/auth/register
exports.register = async (req, res) => {
  try {
    const { name, email, password, role, teacherProfile, studentProfile } = req.body;

    if (!name || !email || !password)
      return res.status(400).json({ success: false, message: 'Name, email and password are required.' });
    if (password.length < 6)
      return res.status(400).json({ success: false, message: 'Password must be at least 6 characters.' });

    const exists = await User.findOne({ email: email.toLowerCase() });
    if (exists) return res.status(409).json({ success: false, message: 'Email already registered.' });

    // Admin role cannot be self-registered
    const allowedRole = ['teacher', 'student'].includes(role) ? role : 'student';

    const userData = { name, email, password, role: allowedRole };
    if (allowedRole === 'teacher' && teacherProfile)  userData.teacherProfile = teacherProfile;
    if (allowedRole === 'student' && studentProfile)  userData.studentProfile = studentProfile;

    const user = await User.create(userData);

    // Don't issue token for pending teachers
    if (user.role === 'teacher' && user.status === 'pending') {
      return res.status(201).json({
        success: true,
        pending: true,
        message: 'Registration successful! Your account is pending admin approval. You will be notified once approved.'
      });
    }

    Activity.create({ userId: user._id, userName: user.name, userRole: user.role, action: 'REGISTER', details: 'New account created' }).catch(() => {});

    const token = signToken(user._id);
    res.status(201).json({ success: true, token, user: user.toSafe() });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/auth/login
exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password)
      return res.status(400).json({ success: false, message: 'Email and password are required.' });

    const user = await User.findOne({ email: email.toLowerCase() }).select('+password');
    if (!user || !(await user.comparePassword(password)))
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });

    if (!user.isActive)
      return res.status(403).json({ success: false, message: 'Account has been deactivated. Contact admin.' });
    if (user.role === 'teacher' && user.status === 'pending')
      return res.status(403).json({ success: false, message: 'Your account is pending admin approval.', pending: true });
    if (user.role === 'teacher' && user.status === 'rejected')
      return res.status(403).json({ success: false, message: `Registration rejected: ${user.rejectedReason || 'Contact admin.'}`, rejected: true });

    user.lastLogin  = new Date();
    user.loginCount = (user.loginCount || 0) + 1;
    await user.save({ validateBeforeSave: false });

    Activity.create({ userId: user._id, userName: user.name, userRole: user.role, action: 'LOGIN', details: 'User logged in' }).catch(() => {});

    const token = signToken(user._id);
    res.json({ success: true, token, user: user.toSafe() });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/auth/me
exports.getMe = async (req, res) => {
  const user = await User.findById(req.user._id);
  res.json({ success: true, user: user.toSafe() });
};

// PUT /api/auth/profile
exports.updateProfile = async (req, res) => {
  try {
    const allowed = ['name', 'teacherProfile', 'studentProfile'];
    const updates = {};
    allowed.forEach(k => { if (req.body[k] !== undefined) updates[k] = req.body[k]; });

    const user = await User.findByIdAndUpdate(req.user._id, updates, { new: true, runValidators: true });
    res.json({ success: true, user: user.toSafe() });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// PUT /api/auth/change-password
exports.changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const user = await User.findById(req.user._id).select('+password');
    if (!(await user.comparePassword(currentPassword)))
      return res.status(401).json({ success: false, message: 'Current password is incorrect.' });
    user.password = newPassword;
    await user.save();
    res.json({ success: true, message: 'Password updated.' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};
