const mongoose = require('mongoose');

const activitySchema = new mongoose.Schema(
  {
    userId:    { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    userName:  { type: String },
    userRole:  { type: String },
    action:    { type: String, required: true },
    details:   { type: String, default: '' },
    ip:        { type: String, default: '' },
    userAgent: { type: String, default: '' }
  },
  { timestamps: true }
);

activitySchema.index({ createdAt: -1 });

module.exports = mongoose.model('Activity', activitySchema);
