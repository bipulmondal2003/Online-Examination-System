const express = require('express');
const router  = express.Router();
const ctrl    = require('../controllers/studentController');
const { protect, authorize } = require('../middleware/auth');

router.use(protect, authorize('student'));

router.get('/dashboard',                  ctrl.getDashboardStats);
router.get('/exams',                      ctrl.getAvailableExams);
router.get('/exams/:id',                  ctrl.getExam);
router.get('/exams/:examId/questions',    ctrl.getExamQuestions);
router.get('/exams/:examId/check',        ctrl.checkAttempt);
router.post('/submit',                    ctrl.submitExam);
router.get('/results',                    ctrl.getMyResults);
router.get('/results/:id',                ctrl.getResult);

module.exports = router;
