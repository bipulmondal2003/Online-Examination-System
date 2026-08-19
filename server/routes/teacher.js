const express = require('express');
const router  = express.Router();
const ctrl    = require('../controllers/teacherController');
const { protect, authorize } = require('../middleware/auth');

router.use(protect, authorize('teacher'));

router.get('/dashboard',                        ctrl.getDashboardStats);

router.get('/exams',                            ctrl.getMyExams);
router.post('/exams',                           ctrl.createExam);
router.get('/exams/:id',                        ctrl.getExam);
router.put('/exams/:id',                        ctrl.updateExam);
router.delete('/exams/:id',                     ctrl.deleteExam);
router.post('/exams/:id/publish',               ctrl.publishExam);

router.get('/exams/:examId/questions',          ctrl.getQuestions);
router.post('/questions',                       ctrl.addQuestion);
router.post('/questions/bulk',                  ctrl.bulkAddQuestions);
router.put('/questions/:id',                    ctrl.updateQuestion);
router.delete('/questions/:id',                 ctrl.deleteQuestion);

router.get('/exams/:examId/results',            ctrl.getExamResults);
router.get('/exams/:examId/leaderboard',        ctrl.getLeaderboard);
router.get('/evaluations/pending',              ctrl.getPendingEvaluations);
router.post('/evaluations/grade',               ctrl.evaluateAnswer);

module.exports = router;
