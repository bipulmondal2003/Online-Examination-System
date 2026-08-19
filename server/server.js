const express  = require('express');
const mongoose = require('mongoose');
const cors     = require('cors');
const path     = require('path');
require('dotenv').config();

const app = express();

// ── Middleware ────────────────────────────────────────────────────────────────
app.use(cors({ origin: process.env.CLIENT_URL || '*', credentials: true }));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, '../client')));

// ── API Routes ────────────────────────────────────────────────────────────────
const { authRouter } = require('./routes/auth');
app.use('/api/auth',    authRouter);
app.use('/api/admin',   require('./routes/admin'));
app.use('/api/teacher', require('./routes/teacher'));
app.use('/api/student', require('./routes/student'));

// Health check
app.get('/api/health', (req, res) => res.json({ ok: true, time: new Date() }));

// ── Serve Frontend ────────────────────────────────────────────────────────────
app.get('*', (req, res) => {
  if (!req.path.startsWith('/api')) {
    res.sendFile(path.join(__dirname, '../client/index.html'));
  }
});

// ── Error Handler ─────────────────────────────────────────────────────────────
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(err.status || 500).json({ success: false, message: err.message || 'Server Error' });
});

// ── Seed Admin ────────────────────────────────────────────────────────────────
async function seedAdmin() {
  if (process.env.SEED_ADMIN !== 'true') return;
  const User = require('./models/User');
  const exists = await User.findOne({ role: 'admin' });
  if (!exists) {
    await User.create({
      name:     process.env.ADMIN_NAME     || 'Super Admin',
      email:    process.env.ADMIN_EMAIL    || 'admin@oes.com',
      password: process.env.ADMIN_PASSWORD || 'Admin@123',
      role:     'admin',
      status:   'active',
      isActive: true
    });
    console.log('✅ Default admin created:', process.env.ADMIN_EMAIL || 'admin@oes.com');
    console.log('   Password:', process.env.ADMIN_PASSWORD || 'Admin@123');
  }
}

// ── Start ─────────────────────────────────────────────────────────────────────
const PORT      = process.env.PORT     || 5000;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/oes_v2';

mongoose.connect(MONGO_URI)
  .then(async () => {
    console.log('✅ MongoDB connected');
    await seedAdmin();
    app.listen(PORT, () => console.log(`🚀 Server → http://localhost:${PORT}`));
  })
  .catch(err => { console.error('❌ MongoDB error:', err.message); process.exit(1); });

module.exports = app;
