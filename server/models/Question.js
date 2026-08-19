const mongoose = require('mongoose');

const questionSchema = new mongoose.Schema(
  {
    examId:       { type: mongoose.Schema.Types.ObjectId, ref: 'Exam', required: true, index: true },
    createdBy:    { type: mongoose.Schema.Types.ObjectId, ref: 'User' },

    questionText: { type: String, required: true, trim: true },
    questionType: { type: String, enum: ['mcq', 'truefalse', 'descriptive', 'fillblank'], default: 'mcq' },

    options: [{
      label: String,
      text:  String
    }],

    correctAnswer:  { type: String, default: '' },
    marks:          { type: Number, required: true, min: 0 },
    negativeMarks:  { type: Number, default: 0 },
    explanation:    { type: String, default: '' },
    difficulty:     { type: String, enum: ['easy', 'medium', 'hard'], default: 'medium' },
    order:          { type: Number, default: 0 },
    imageUrl:       { type: String, default: '' }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Question', questionSchema);
