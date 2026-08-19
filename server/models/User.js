const mongoose = require('mongoose');
const bcrypt   = require('bcryptjs');

const userSchema = new mongoose.Schema(
  {
    name:       { type: String, required: true, trim: true },
    email:      { type: String, required: true, unique: true, lowercase: true, trim: true },
    password:   { type: String, required: true, minlength: 6, select: false },
    role:       { type: String, enum: ['admin', 'teacher', 'student'], default: 'student' },

    // Teacher-specific
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected', 'active'],
      default: function () {
        return this.role === 'teacher' ? 'pending' : 'active';
      }
    },
    teacherProfile: {
      subject:        { type: String, default: '' },
      qualification:  { type: String, default: '' },
      experience:     { type: String, default: '' },
      bio:            { type: String, default: '' }
    },

    // Student-specific
    studentProfile: {
      rollNumber:  { type: String, default: '' },
      department:  { type: String, default: '' },
      semester:    { type: String, default: '' },
      batch:       { type: String, default: '' }
    },

    isActive:   { type: Boolean, default: true },
    lastLogin:  { type: Date },
    approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    approvedAt: { type: Date },
    rejectedReason: { type: String, default: '' },

    // Activity log
    loginCount: { type: Number, default: 0 }
  },
  { timestamps: true }
);

userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 12);
  next();
});

userSchema.methods.comparePassword = async function (candidate) {
  return bcrypt.compare(candidate, this.password);
};

userSchema.methods.toSafe = function () {
  const o = this.toObject();
  delete o.password;
  return o;
};

module.exports = mongoose.model('User', userSchema);
