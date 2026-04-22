const express = require('express');
const router = express.Router();
const { getActivityLogs } = require('../controllers/activityLogsController');
const { protect, authorize } = require('../middleware/auth');

router.use(protect);

router.get('/', authorize('Super Admin', 'Branch Admin'), getActivityLogs);

module.exports = router;
