const mongoose = require('mongoose');

const answerSchema = new mongoose.Schema({
  questionId:     { type: mongoose.Schema.Types.ObjectId, ref: 'Question' },
  questionType:   { type: String },
  givenAnswer:    { type: String, default: '' },
  correctAnswer:  { type: String, default: '' },
  isCorrect:      { type: Boolean, default: false },
  marksAwarded:   { type: Number, default: 0 },
  maxMarks:       { type: Number, default: 0 },
  // For descriptive
  needsEvaluation:  { type: Boolean, default: false },
  teacherComment:   { type: String, default: '' },
  evaluatedBy:      { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  evaluatedAt:      { type: Date }
}, { _id: false });

const resultSchema = new mongoose.Schema(
  {
    userId:     { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    examId:     { type: mongoose.Schema.Types.ObjectId, ref: 'Exam', required: true },
    answers:    [answerSchema],
    score:      { type: Number, default: 0 },
    totalMarks: { type: Number, default: 0 },
    percentage: { type: Number, default: 0 },
    isPassed:   { type: Boolean, default: false },
    rank:       { type: Number, default: null },
    timeTaken:  { type: Number, default: 0 },   // seconds
    submittedAt:  { type: Date, default: Date.now },
    tabSwitchCount: { type: Number, default: 0 },
    autoSubmitted:  { type: Boolean, default: false },
    evaluationStatus: {
      type: String,
      enum: ['pending', 'partial', 'complete'],
      default: 'pending'
    }
  },
  { timestamps: true }
);

resultSchema.index({ userId: 1, examId: 1 }, { unique: true });

module.exports = mongoose.model('Result', resultSchema);
