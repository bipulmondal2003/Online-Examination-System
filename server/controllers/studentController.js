const Exam     = require('../models/Exam');
const Question = require('../models/Question');
const Result   = require('../models/Result');

// ── Dashboard ────────────────────────────────────────────────────────────────
exports.getDashboardStats = async (req, res) => {
  try {
    const results = await Result.find({ userId: req.user._id })
      .populate('examId', 'title subject totalMarks passingMarks');

    const availableExams = await Exam.countDocuments({ status: { $in: ['published', 'active'] } });
    const avgScore  = results.length ? Math.round(results.reduce((s, r) => s + r.percentage, 0) / results.length) : 0;
    const passCount = results.filter(r => r.isPassed).length;

    const recentResults = results
      .sort((a, b) => new Date(b.submittedAt) - new Date(a.submittedAt))
      .slice(0, 5);

    res.json({
      success: true,
      stats: {
        availableExams,
        attempted: results.length,
        avgScore,
        passCount,
        failCount: results.length - passCount
      },
      recentResults
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ── Get published exams ──────────────────────────────────────────────────────
exports.getAvailableExams = async (req, res) => {
  try {
    const exams = await Exam.find({ status: { $in: ['published', 'active'] } })
      .populate('createdBy', 'name teacherProfile')
      .sort({ createdAt: -1 });

    // Mark which ones the student has attempted
    const attempted = await Result.find({ userId: req.user._id }).select('examId');
    const attemptedIds = new Set(attempted.map(r => r.examId.toString()));

    const enriched = await Promise.all(exams.map(async (e) => {
      const qc  = await Question.countDocuments({ examId: e._id });
      const obj = e.toObject();
      obj.questionCount = qc;
      obj.isAttempted   = attemptedIds.has(e._id.toString());
      return obj;
    }));

    res.json({ success: true, exams: enriched });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ── Get single exam (student view) ──────────────────────────────────────────
exports.getExam = async (req, res) => {
  try {
    const exam = await Exam.findOne({ _id: req.params.id, status: { $in: ['published', 'active'] } })
      .populate('createdBy', 'name teacherProfile');
    if (!exam) return res.status(404).json({ success: false, message: 'Exam not found or not available.' });

    const qc = await Question.countDocuments({ examId: exam._id });
    res.json({ success: true, exam: { ...exam.toObject(), questionCount: qc } });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ── Get questions (stripped of correct answers) ──────────────────────────────
exports.getExamQuestions = async (req, res) => {
  try {
    const exam = await Exam.findOne({ _id: req.params.examId, status: { $in: ['published', 'active'] } });
    if (!exam) return res.status(403).json({ success: false, message: 'Exam not available.' });

    // Check already attempted
    const done = await Result.findOne({ userId: req.user._id, examId: req.params.examId });
    if (done) return res.status(409).json({ success: false, message: 'Already attempted.', resultId: done._id });

    let questions = await Question.find({ examId: req.params.examId }).sort({ order: 1 });

    // Randomize if needed
    if (exam.settings?.randomizeQuestions) {
      for (let i = questions.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [questions[i], questions[j]] = [questions[j], questions[i]];
      }
    }

    // Strip correct answers
    const safe = questions.map(q => {
      const o = q.toObject();
      delete o.correctAnswer;
      delete o.explanation;
      return o;
    });

    res.json({ success: true, questions: safe, exam });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ── Submit exam ──────────────────────────────────────────────────────────────
exports.submitExam = async (req, res) => {
  try {
    const { examId, answers, timeTaken, tabSwitchCount, autoSubmitted } = req.body;

    const exam = await Exam.findOne({ _id: examId, status: { $in: ['published', 'active'] } });
    if (!exam) return res.status(404).json({ success: false, message: 'Exam not found.' });

    const existing = await Result.findOne({ userId: req.user._id, examId });
    if (existing) return res.status(409).json({ success: false, message: 'Already submitted.', resultId: existing._id });

    const questions  = await Question.find({ examId });
    const answerMap  = {};
    (answers || []).forEach(a => { answerMap[a.questionId] = a.givenAnswer; });

    let score = 0;
    let hasDescriptive = false;

    const evaluated = questions.map(q => {
      const given     = (answerMap[q._id.toString()] || '').trim();
      let isCorrect   = false;
      let awarded     = 0;
      let needsEval   = false;

      if (q.questionType === 'descriptive') {
        hasDescriptive = true;
        needsEval      = !!given;
      } else if (given) {
        isCorrect = given.toLowerCase() === q.correctAnswer.toLowerCase();
        awarded   = isCorrect ? q.marks : (exam.settings?.negativeMarking && given ? -(q.negativeMarks || 0) : 0);
        score    += awarded;
      }

      return {
        questionId:      q._id,
        questionType:    q.questionType,
        givenAnswer:     given,
        correctAnswer:   q.correctAnswer,
        isCorrect,
        marksAwarded:    awarded,
        maxMarks:        q.marks,
        needsEvaluation: needsEval
      };
    });

    const totalMarks  = questions.reduce((s, q) => s + q.marks, 0);
    const percentage  = totalMarks > 0 ? Math.round((score / totalMarks) * 100) : 0;
    const isPassed    = score >= (exam.passingMarks || 0);
    const evalStatus  = hasDescriptive ? 'pending' : 'complete';

    const result = await Result.create({
      userId: req.user._id,
      examId,
      answers: evaluated,
      score,
      totalMarks,
      percentage,
      isPassed,
      timeTaken:      timeTaken || 0,
      tabSwitchCount: tabSwitchCount || 0,
      autoSubmitted:  autoSubmitted || false,
      evaluationStatus: evalStatus
    });

    // Compute rank
    const better   = await Result.countDocuments({ examId, score: { $gt: score } });
    result.rank    = better + 1;
    await result.save();

    res.status(201).json({
      success: true,
      result: {
        _id: result._id, score, totalMarks, percentage, isPassed,
        rank: result.rank, timeTaken: result.timeTaken,
        hasDescriptive, evaluationStatus: evalStatus
      }
    });
  } catch (err) {
    if (err.code === 11000) return res.status(409).json({ success: false, message: 'Already submitted.' });
    res.status(500).json({ success: false, message: err.message });
  }
};

// ── My results ───────────────────────────────────────────────────────────────
exports.getMyResults = async (req, res) => {
  try {
    const results = await Result.find({ userId: req.user._id })
      .populate('examId', 'title subject duration totalMarks passingMarks createdBy')
      .sort({ submittedAt: -1 });
    res.json({ success: true, results });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.getResult = async (req, res) => {
  try {
    const result = await Result.findById(req.params.id)
      .populate('userId', 'name email studentProfile')
      .populate('examId', 'title subject duration totalMarks passingMarks settings');

    if (!result) return res.status(404).json({ success: false, message: 'Result not found.' });
    if (result.userId._id.toString() !== req.user._id.toString())
      return res.status(403).json({ success: false, message: 'Access denied.' });

    const qIds      = result.answers.map(a => a.questionId).filter(Boolean);
    const questions = await Question.find({ _id: { $in: qIds } });
    const qMap      = {};
    questions.forEach(q => { qMap[q._id.toString()] = q; });

    const detailed = result.answers.map(a => ({
      ...a.toObject?.() || a,
      questionText: qMap[a.questionId?.toString()]?.questionText || '',
      options:      qMap[a.questionId?.toString()]?.options || [],
      explanation:  qMap[a.questionId?.toString()]?.explanation || '',
      difficulty:   qMap[a.questionId?.toString()]?.difficulty || ''
    }));

    res.json({ success: true, result: { ...result.toObject(), answers: detailed } });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.checkAttempt = async (req, res) => {
  try {
    const result = await Result.findOne({ userId: req.user._id, examId: req.params.examId });
    res.json({ success: true, attempted: !!result, resultId: result?._id || null });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};
