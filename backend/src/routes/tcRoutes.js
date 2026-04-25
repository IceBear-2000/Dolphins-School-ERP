const express = require('express');
const router = express.Router();
const { getAllTCs, issueTC, getTC } = require('../controllers/tcController');
const { protect, authorize } = require('../middleware/auth');

router.use(protect);
router.get('/', authorize('Super Admin', 'Branch Admin'), getAllTCs);
router.post('/', authorize('Super Admin', 'Branch Admin'), issueTC);
router.get('/:id', authorize('Super Admin', 'Branch Admin'), getTC);

module.exports = router;
