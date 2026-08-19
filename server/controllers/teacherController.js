const Exam     = require('../models/Exam');
const Question = require('../models/Question');
const Result   = require('../models/Result');
const User     = require('../models/User');

// ── Dashboard Stats ──────────────────────────────────────────────────────────
exports.getDashboardStats = async (req, res) => {
  try {
    const teacherId = req.user._id;
    const [exams, totalAttempts] = await Promise.all([
      Exam.find({ createdBy: teacherId }),
      Result.countDocuments({ examId: { $in: await Exam.find({ createdBy: teacherId }).distinct('_id') } })
    ]);

    const examIds    = exams.map(e => e._id);
    const results    = await Result.find({ examId: { $in: examIds } });
    const avgScore   = results.length ? Math.round(results.reduce((s, r) => s + r.percentage, 0) / results.length) : 0;
    const passCount  = results.filter(r => r.isPassed).length;
    const pendingEvals = await Result.countDocuments({ examId: { $in: examIds }, evaluationStatus: 'pending' });

    const recentResults = await Result.find({ examId: { $in: examIds } })
      .populate('userId', 'name studentProfile')
      .populate('examId', 'title')
      .sort({ submittedAt: -1 })
      .limit(8);

    res.json({
      success: true,
      stats: {
        totalExams: exams.length,
        publishedExams: exams.filter(e => e.status !== 'draft').length,
        totalAttempts,
        avgScore,
        passCount,
        pendingEvals
      },
      recentResults
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ── Exam CRUD ────────────────────────────────────────────────────────────────
exports.createExam = async (req, res) => {
  try {
    const exam = await Exam.create({ ...req.body, createdBy: req.user._id });
    res.status(201).json({ success: true, exam });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.getMyExams = async (req, res) => {
  try {
    const exams = await Exam.find({ createdBy: req.user._id }).sort({ createdAt: -1 });
    const result = await Promise.all(exams.map(async (e) => {
      const [qc, rc] = await Promise.all([
        Question.countDocuments({ examId: e._id }),
        Result.countDocuments({ examId: e._id })
      ]);
      return { ...e.toObject(), questionCount: qc, attemptCount: rc };
    }));
    res.json({ success: true, exams: result });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.getExam = async (req, res) => {
  try {
    const exam = await Exam.findOne({ _id: req.params.id, createdBy: req.user._id });
    if (!exam) return res.status(404).json({ success: false, message: 'Exam not found.' });
    const qc = await Question.countDocuments({ examId: exam._id });
    res.json({ success: true, exam: { ...exam.toObject(), questionCount: qc } });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.updateExam = async (req, res) => {
  try {
    const exam = await Exam.findOneAndUpdate(
      { _id: req.params.id, createdBy: req.user._id },
      req.body,
      { new: true, runValidators: true }
    );
    if (!exam) return res.status(404).json({ success: false, message: 'Exam not found or unauthorized.' });
    res.json({ success: true, exam });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.deleteExam = async (req, res) => {
  try {
    const exam = await Exam.findOneAndDelete({ _id: req.params.id, createdBy: req.user._id });
    if (!exam) return res.status(404).json({ success: false, message: 'Exam not found.' });
    await Promise.all([
      Question.deleteMany({ examId: req.params.id }),
      Result.deleteMany({ examId: req.params.id })
    ]);
    res.json({ success: true, message: 'Exam deleted.' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.publishExam = async (req, res) => {
  try {
    const exam  = await Exam.findOne({ _id: req.params.id, createdBy: req.user._id });
    if (!exam) return res.status(404).json({ success: false, message: 'Exam not found.' });
    const qCount = await Question.countDocuments({ examId: exam._id });
    if (qCount === 0) return res.status(400).json({ success: false, message: 'Add at least one question before publishing.' });

    const allQ      = await Question.find({ examId: exam._id });
    exam.totalMarks = allQ.reduce((s, q) => s + q.marks, 0);
    exam.status     = exam.status === 'draft' ? 'published' : 'draft';
    await exam.save();

    res.json({ success: true, exam, message: `Exam ${exam.status === 'published' ? 'published' : 'moved to draft'}.` });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ── Questions ────────────────────────────────────────────────────────────────
exports.addQuestion = async (req, res) => {
  try {
    const exam = await Exam.findOne({ _id: req.body.examId, createdBy: req.user._id });
    if (!exam) return res.status(403).json({ success: false, message: 'Not your exam.' });

    const lastQ = await Question.findOne({ examId: req.body.examId }).sort({ order: -1 });
    const q = await Question.create({ ...req.body, createdBy: req.user._id, order: (lastQ?.order || 0) + 1 });

    const allQ = await Question.find({ examId: exam._id });
    exam.totalMarks = allQ.reduce((s, q) => s + q.marks, 0);
    await exam.save();

    res.status(201).json({ success: true, question: q });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.getQuestions = async (req, res) => {
  try {
    const exam = await Exam.findOne({ _id: req.params.examId, createdBy: req.user._id });
    if (!exam) return res.status(403).json({ success: false, message: 'Not your exam.' });
    const questions = await Question.find({ examId: req.params.examId }).sort({ order: 1 });
    res.json({ success: true, questions });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.updateQuestion = async (req, res) => {
  try {
    const q = await Question.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!q) return res.status(404).json({ success: false, message: 'Question not found.' });

    const exam = await Exam.findById(q.examId);
    if (exam) {
      const allQ = await Question.find({ examId: q.examId });
      exam.totalMarks = allQ.reduce((s, q) => s + q.marks, 0);
      await exam.save();
    }
    res.json({ success: true, question: q });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.deleteQuestion = async (req, res) => {
  try {
    const q = await Question.findByIdAndDelete(req.params.id);
    if (!q) return res.status(404).json({ success: false, message: 'Question not found.' });

    const exam = await Exam.findById(q.examId);
    if (exam) {
      const allQ = await Question.find({ examId: q.examId });
      exam.totalMarks = allQ.reduce((s, q) => s + q.marks, 0);
      await exam.save();
    }
    res.json({ success: true, message: 'Question deleted.' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.bulkAddQuestions = async (req, res) => {
  try {
    const { examId, questions } = req.body;
    const exam = await Exam.findOne({ _id: examId, createdBy: req.user._id });
    if (!exam) return res.status(403).json({ success: false, message: 'Not your exam.' });

    const lastQ = await Question.findOne({ examId }).sort({ order: -1 });
    let order   = (lastQ?.order || 0) + 1;
    const docs  = questions.map(q => ({ ...q, examId, createdBy: req.user._id, order: order++ }));
    const created = await Question.insertMany(docs);

    const allQ = await Question.find({ examId });
    exam.totalMarks = allQ.reduce((s, q) => s + q.marks, 0);
    await exam.save();

    res.status(201).json({ success: true, count: created.length });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ── Results for teacher's exams ──────────────────────────────────────────────
exports.getExamResults = async (req, res) => {
  try {
    const exam = await Exam.findOne({ _id: req.params.examId, createdBy: req.user._id });
    if (!exam) return res.status(403).json({ success: false, message: 'Not your exam.' });

    const results = await Result.find({ examId: req.params.examId })
      .populate('userId', 'name email studentProfile')
      .sort({ score: -1 });

    const analytics = {
      total:    results.length,
      passed:   results.filter(r => r.isPassed).length,
      failed:   results.filter(r => !r.isPassed).length,
      avgScore: results.length ? Math.round(results.reduce((s, r) => s + r.percentage, 0) / results.length) : 0,
      highest:  results.length ? Math.max(...results.map(r => r.score)) : 0,
      lowest:   results.length ? Math.min(...results.map(r => r.score)) : 0,
      pending:  results.filter(r => r.evaluationStatus === 'pending').length
    };

    res.json({ success: true, results, analytics, exam });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ── Evaluate descriptive answers ─────────────────────────────────────────────
exports.evaluateAnswer = async (req, res) => {
  try {
    const { resultId, questionId, marksAwarded, teacherComment } = req.body;
    const result = await Result.findById(resultId);
    if (!result) return res.status(404).json({ success: false, message: 'Result not found.' });

    const exam = await Exam.findOne({ _id: result.examId, createdBy: req.user._id });
    if (!exam) return res.status(403).json({ success: false, message: 'Not your exam.' });

    const ansIdx = result.answers.findIndex(a => a.questionId?.toString() === questionId);
    if (ansIdx === -1) return res.status(404).json({ success: false, message: 'Answer not found.' });

    result.answers[ansIdx].marksAwarded  = marksAwarded;
    result.answers[ansIdx].teacherComment = teacherComment || '';
    result.answers[ansIdx].evaluatedBy   = req.user._id;
    result.answers[ansIdx].evaluatedAt   = new Date();
    result.answers[ansIdx].needsEvaluation = false;

    // Recalculate total score
    result.score      = result.answers.reduce((s, a) => s + (a.marksAwarded || 0), 0);
    result.percentage = result.totalMarks > 0 ? Math.round((result.score / result.totalMarks) * 100) : 0;
    result.isPassed   = result.score >= (exam.passingMarks || 0);

    // Check if all descriptive answers are evaluated
    const stillPending = result.answers.some(a => a.needsEvaluation);
    result.evaluationStatus = stillPending ? 'partial' : 'complete';

    await result.save();
    res.json({ success: true, result });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.getPendingEvaluations = async (req, res) => {
  try {
    const myExamIds = await Exam.find({ createdBy: req.user._id }).distinct('_id');
    const results   = await Result.find({ examId: { $in: myExamIds }, evaluationStatus: { $in: ['pending', 'partial'] } })
      .populate('userId', 'name studentProfile')
      .populate('examId', 'title subject');
    res.json({ success: true, results });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.getLeaderboard = async (req, res) => {
  try {
    const exam = await Exam.findOne({ _id: req.params.examId, createdBy: req.user._id });
    if (!exam) return res.status(403).json({ success: false, message: 'Not your exam.' });

    const results = await Result.find({ examId: req.params.examId })
      .populate('userId', 'name studentProfile')
      .sort({ score: -1, timeTaken: 1 })
      .limit(20);

    const lb = results.map((r, i) => ({
      rank:      i + 1,
      name:      r.userId?.name,
      roll:      r.userId?.studentProfile?.rollNumber,
      dept:      r.userId?.studentProfile?.department,
      score:     r.score,
      total:     r.totalMarks,
      pct:       r.percentage,
      time:      r.timeTaken,
      isPassed:  r.isPassed
    }));

    res.json({ success: true, leaderboard: lb, exam });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};
