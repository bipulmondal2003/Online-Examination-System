const jwt      = require('jsonwebtoken');
const User     = require('../models/User');
const Activity = require('../models/Activity');

exports.protect = async (req, res, next) => {
  try {
    let token;
    if (req.headers.authorization?.startsWith('Bearer '))
      token = req.headers.authorization.split(' ')[1];

    if (!token)
      return res.status(401).json({ success: false, message: 'Not authorized. Please log in.' });

    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'fallback');
    const user    = await User.findById(decoded.id).select('-password');

    if (!user)       return res.status(401).json({ success: false, message: 'User no longer exists.' });
    if (!user.isActive) return res.status(403).json({ success: false, message: 'Account is deactivated.' });
    if (user.role === 'teacher' && user.status === 'pending')
      return res.status(403).json({ success: false, message: 'Your teacher account is pending admin approval.' });
    if (user.role === 'teacher' && user.status === 'rejected')
      return res.status(403).json({ success: false, message: `Registration rejected. Reason: ${user.rejectedReason || 'Contact admin.'}` });

    req.user = user;
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError')
      return res.status(401).json({ success: false, message: 'Session expired.' });
    return res.status(401).json({ success: false, message: 'Invalid token.' });
  }
};

exports.authorize = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user.role))
    return res.status(403).json({ success: false, message: `Access denied. Requires: ${roles.join(' or ')}` });
  next();
};

// Log user activity (non-blocking)
exports.logActivity = (action, details = '') => async (req, res, next) => {
  try {
    if (req.user) {
      Activity.create({
        userId:   req.user._id,
        userName: req.user.name,
        userRole: req.user.role,
        action,
        details:  typeof details === 'function' ? details(req) : details,
        ip:       req.ip,
        userAgent: req.headers['user-agent']?.slice(0, 100)
      }).catch(() => {});
    }
  } catch {}
  next();
};
