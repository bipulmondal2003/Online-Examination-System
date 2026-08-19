const mongoose = require('mongoose');

const examSchema = new mongoose.Schema(
  {
    title:        { type: String, required: true, trim: true },
    description:  { type: String, default: '' },
    subject:      { type: String, default: '' },
    duration:     { type: Number, required: true, min: 1 },    // minutes
    totalMarks:   { type: Number, default: 0 },
    passingMarks: { type: Number, default: 0 },

    createdBy:    { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    assignedTo:   [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],  // teachers assigned by admin

    scheduledAt:  { type: Date },
    endsAt:       { type: Date },

    status: {
      type: String,
      enum: ['draft', 'published', 'active', 'closed'],
      default: 'draft'
    },

    settings: {
      randomizeQuestions: { type: Boolean, default: false },
      randomizeOptions:   { type: Boolean, default: false },
      showResultImmediately: { type: Boolean, default: true },
      allowReview:        { type: Boolean, default: true },
      maxAttempts:        { type: Number, default: 1 },
      negativeMarking:    { type: Boolean, default: false },
      negativeMarkValue:  { type: Number, default: 0.25 }
    },

    instructions: { type: String, default: '' },
    tags:         [String],

    // Admin control
    isGlobal:    { type: Boolean, default: false },   // admin-created, visible to all
    approvedByAdmin: { type: Boolean, default: false }
  },
  { timestamps: true, toJSON: { virtuals: true } }
);

examSchema.virtual('questions', {
  ref: 'Question',
  localField: '_id',
  foreignField: 'examId'
});

module.exports = mongoose.model('Exam', examSchema);
