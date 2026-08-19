const express = require('express');
const router  = express.Router();
const ctrl    = require('../controllers/adminController');
const { protect, authorize } = require('../middleware/auth');

router.use(protect, authorize('admin'));

router.get('/dashboard',                  ctrl.getDashboardStats);
router.get('/users',                      ctrl.getAllUsers);
router.get('/users/:id',                  ctrl.getUser);
router.post('/users',                     ctrl.createUser);
router.post('/users/:id/approve',         ctrl.approveTeacher);
router.post('/users/:id/reject',          ctrl.rejectTeacher);
router.patch('/users/:id/toggle',         ctrl.toggleUserStatus);
router.delete('/users/:id',               ctrl.deleteUser);
router.post('/users/:id/impersonate',     ctrl.impersonateUser);

router.get('/exams',                      ctrl.getAllExams);
router.patch('/exams/:id/status',         ctrl.updateExamStatus);
router.delete('/exams/:id',               ctrl.deleteExam);
router.post('/exams/:id/assign-teacher',  ctrl.assignTeacher);

router.get('/results',                    ctrl.getAllResults);
router.get('/activity',                   ctrl.getActivityLog);

module.exports = router;
