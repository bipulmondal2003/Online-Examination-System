const User     = require('../models/User');
const Exam     = require('../models/Exam');
const Result   = require('../models/Result');
const Question = require('../models/Question');
const Activity = require('../models/Activity');
const jwt      = require('jsonwebtoken');

// ── Dashboard Stats ──────────────────────────────────────────────────────────
exports.getDashboardStats = async (req, res) => {
  try {
    const [
      totalUsers, totalTeachers, totalStudents,
      totalExams, activeExams, totalResults,
      pendingTeachers, recentActivity
    ] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ role: 'teacher' }),
      User.countDocuments({ role: 'student' }),
      Exam.countDocuments(),
      Exam.countDocuments({ status: { $in: ['active', 'published'] } }),
      Result.countDocuments(),
      User.countDocuments({ role: 'teacher', status: 'pending' }),
      Activity.find().sort({ createdAt: -1 }).limit(15).populate('userId', 'name role')
    ]);

    const passCount = await Result.countDocuments({ isPassed: true });
    const passRate  = totalResults ? Math.round((passCount / totalResults) * 100) : 0;

    // Monthly exam attempts (last 6 months)
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
    const monthlyData = await Result.aggregate([
      { $match: { submittedAt: { $gte: sixMonthsAgo } } },
      { $group: { _id: { year: { $year: '$submittedAt' }, month: { $month: '$submittedAt' } }, count: { $sum: 1 } } },
      { $sort: { '_id.year': 1, '_id.month': 1 } }
    ]);

    res.json({
      success: true,
      stats: { totalUsers, totalTeachers, totalStudents, totalExams, activeExams, totalResults, pendingTeachers, passRate },
      recentActivity,
      monthlyData
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ── User Management ──────────────────────────────────────────────────────────
exports.getAllUsers = async (req, res) => {
  try {
    const { role, status, search, page = 1, limit = 50 } = req.query;
    const filter = {};
    if (role)   filter.role   = role;
    if (status) filter.status = status;
    if (search) filter.$or = [
      { name: new RegExp(search, 'i') },
      { email: new RegExp(search, 'i') }
    ];

    const users = await User.find(filter)
      .select('-password')
      .sort({ createdAt: -1 })
      .limit(parseInt(limit))
      .skip((page - 1) * parseInt(limit));

    const total = await User.countDocuments(filter);
    res.json({ success: true, users, total, page: parseInt(page) });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.getUser = async (req, res) => {
  try {
    const user = await User.findById(req.params.id).select('-password');
    if (!user) return res.status(404).json({ success: false, message: 'User not found.' });
    // Get user's exam stats
    const resultCount = await Result.countDocuments({ userId: user._id });
    const examCount   = user.role === 'teacher' ? await Exam.countDocuments({ createdBy: user._id }) : 0;
    res.json({ success: true, user: user.toSafe(), stats: { resultCount, examCount } });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// Approve teacher
exports.approveTeacher = async (req, res) => {
  try {
    const teacher = await User.findOne({ _id: req.params.id, role: 'teacher' });
    if (!teacher) return res.status(404).json({ success: false, message: 'Teacher not found.' });

    teacher.status     = 'approved';
    teacher.isActive   = true;
    teacher.approvedBy = req.user._id;
    teacher.approvedAt = new Date();
    await teacher.save();

    Activity.create({
      userId: req.user._id, userName: req.user.name, userRole: 'admin',
      action: 'TEACHER_APPROVED', details: `Approved teacher: ${teacher.name}`
    }).catch(() => {});

    res.json({ success: true, message: `Teacher "${teacher.name}" approved successfully.`, user: teacher.toSafe() });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// Reject teacher
exports.rejectTeacher = async (req, res) => {
  try {
    const teacher = await User.findOne({ _id: req.params.id, role: 'teacher' });
    if (!teacher) return res.status(404).json({ success: false, message: 'Teacher not found.' });

    teacher.status         = 'rejected';
    teacher.rejectedReason = req.body.reason || 'Not specified';
    await teacher.save();

    Activity.create({
      userId: req.user._id, userName: req.user.name, userRole: 'admin',
      action: 'TEACHER_REJECTED', details: `Rejected teacher: ${teacher.name}`
    }).catch(() => {});

    res.json({ success: true, message: `Teacher "${teacher.name}" rejected.` });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// Toggle active status
exports.toggleUserStatus = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ success: false, message: 'User not found.' });
    if (user.role === 'admin') return res.status(400).json({ success: false, message: 'Cannot modify admin status.' });

    user.isActive = !user.isActive;
    await user.save({ validateBeforeSave: false });
    res.json({ success: true, message: `User ${user.isActive ? 'activated' : 'deactivated'}.`, isActive: user.isActive });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// Delete user
exports.deleteUser = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ success: false, message: 'User not found.' });
    if (user.role === 'admin') return res.status(400).json({ success: false, message: 'Cannot delete admin.' });

    await Promise.all([
      User.findByIdAndDelete(req.params.id),
      Result.deleteMany({ userId: req.params.id }),
      // If teacher, orphan their exams (don't delete)
    ]);

    res.json({ success: true, message: 'User deleted.' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// Create user (admin can create any role)
exports.createUser = async (req, res) => {
  try {
    const { name, email, password, role } = req.body;
    const exists = await User.findOne({ email });
    if (exists) return res.status(409).json({ success: false, message: 'Email already exists.' });

    const user = await User.create({ name, email, password, role, status: 'approved', isActive: true });
    res.status(201).json({ success: true, user: user.toSafe() });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ── Exam Management ──────────────────────────────────────────────────────────
exports.getAllExams = async (req, res) => {
  try {
    const exams = await Exam.find()
      .populate('createdBy', 'name email role')
      .sort({ createdAt: -1 });

    const examsWithCount = await Promise.all(exams.map(async (e) => {
      const [qCount, rCount] = await Promise.all([
        Question.countDocuments({ examId: e._id }),
        Result.countDocuments({ examId: e._id })
      ]);
      return { ...e.toObject(), questionCount: qCount, attemptCount: rCount };
    }));

    res.json({ success: true, exams: examsWithCount });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.updateExamStatus = async (req, res) => {
  try {
    const { status } = req.body;
    const exam = await Exam.findByIdAndUpdate(req.params.id, { status }, { new: true });
    if (!exam) return res.status(404).json({ success: false, message: 'Exam not found.' });
    res.json({ success: true, exam, message: `Exam status changed to ${status}.` });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.deleteExam = async (req, res) => {
  try {
    await Exam.findByIdAndDelete(req.params.id);
    await Question.deleteMany({ examId: req.params.id });
    await Result.deleteMany({ examId: req.params.id });
    res.json({ success: true, message: 'Exam and all related data deleted.' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// Assign teacher to exam
exports.assignTeacher = async (req, res) => {
  try {
    const { teacherId } = req.body;
    const exam = await Exam.findByIdAndUpdate(
      req.params.id,
      { $addToSet: { assignedTo: teacherId } },
      { new: true }
    ).populate('assignedTo', 'name email');
    res.json({ success: true, exam });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ── Results Overview ─────────────────────────────────────────────────────────
exports.getAllResults = async (req, res) => {
  try {
    const { examId } = req.query;
    const filter = examId ? { examId } : {};
    const results = await Result.find(filter)
      .populate('userId', 'name email studentProfile')
      .populate('examId', 'title subject')
      .sort({ submittedAt: -1 })
      .limit(200);
    res.json({ success: true, results });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ── Activity Log ─────────────────────────────────────────────────────────────
exports.getActivityLog = async (req, res) => {
  try {
    const logs = await Activity.find()
      .sort({ createdAt: -1 })
      .limit(100)
      .populate('userId', 'name role');
    res.json({ success: true, logs });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ── Impersonate (generate token for another user — admin only) ───────────────
exports.impersonateUser = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ success: false, message: 'User not found.' });
    const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET || 'fallback', { expiresIn: '1h' });
    Activity.create({
      userId: req.user._id, userName: req.user.name, userRole: 'admin',
      action: 'IMPERSONATE', details: `Admin impersonated user: ${user.name}`
    }).catch(() => {});
    res.json({ success: true, token, user: user.toSafe() });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};
