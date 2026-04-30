const express = require('express');
const router  = express.Router();
const {
  markAttendance, getAttendance, getStudentAttendance,
  getAttendanceSummary, updateAttendance,
  applyLeave, approveLeave, getLeaves,
  getHolidays, addHoliday, addBulkHolidays, deleteHoliday,
} = require('../controllers/attendanceController');
const { protect, authorize } = require('../middleware/auth');

router.use(protect);

router.post('/mark',          authorize('Super Admin', 'Branch Admin', 'Teacher'), markAttendance);
router.get('/',               authorize('Super Admin', 'Branch Admin', 'Teacher'), getAttendance);
router.get('/summary',        authorize('Super Admin', 'Branch Admin', 'Teacher'), getAttendanceSummary);
router.get('/student/:id',    authorize('Super Admin', 'Branch Admin', 'Teacher'), getStudentAttendance);
router.put('/:id',            authorize('Super Admin', 'Branch Admin', 'Teacher'), updateAttendance);

router.post('/leaves',        authorize('Super Admin', 'Branch Admin'),             applyLeave);
router.get('/leaves',         authorize('Super Admin', 'Branch Admin', 'Teacher'), getLeaves);
router.patch('/leaves/:id',   authorize('Super Admin', 'Branch Admin'),             approveLeave);

router.get('/holidays',        authorize('Super Admin', 'Branch Admin', 'Teacher'), getHolidays);
router.post('/holidays/bulk',  authorize('Super Admin', 'Branch Admin'),             addBulkHolidays);
router.post('/holidays',       authorize('Super Admin', 'Branch Admin'),             addHoliday);
router.delete('/holidays/:id', authorize('Super Admin', 'Branch Admin'),             deleteHoliday);

module.exports = router;
