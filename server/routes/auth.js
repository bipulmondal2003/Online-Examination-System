// ── routes/auth.js ────────────────────────────────────────────────────────────
const express  = require('express');
const authRouter = express.Router();
const authCtrl = require('../controllers/authController');
const { protect } = require('../middleware/auth');

authRouter.post('/register',       authCtrl.register);
authRouter.post('/login',          authCtrl.login);
authRouter.get('/me',              protect, authCtrl.getMe);
authRouter.put('/profile',         protect, authCtrl.updateProfile);
authRouter.put('/change-password', protect, authCtrl.changePassword);

module.exports = { authRouter };
