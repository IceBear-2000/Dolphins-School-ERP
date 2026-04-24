const express = require('express');
const router = express.Router();
const {
  getAllStudents, getStudent, createStudent, updateStudent, updateStudentStatus
} = require('../controllers/studentController');
const { protect, authorize } = require('../middleware/auth');

router.use(protect);

router.get('/',       authorize('Super Admin', 'Branch Admin', 'Teacher'), getAllStudents);
router.get('/:id',    authorize('Super Admin', 'Branch Admin', 'Teacher'), getStudent);
router.post('/',      authorize('Super Admin', 'Branch Admin'), createStudent);
router.put('/:id',    authorize('Super Admin', 'Branch Admin'), updateStudent);
router.patch('/:id/status', authorize('Super Admin', 'Branch Admin'), updateStudentStatus);

module.exports = router;
