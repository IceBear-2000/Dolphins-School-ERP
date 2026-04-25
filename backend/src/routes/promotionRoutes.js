const express = require('express');
const router = express.Router();
const { getPromotionData, promoteStudents, detainStudents } = require('../controllers/promotionController');
const { protect, authorize } = require('../middleware/auth');

router.use(protect);
router.get('/', authorize('Super Admin', 'Branch Admin'), getPromotionData);
router.post('/promote', authorize('Super Admin', 'Branch Admin'), promoteStudents);
router.post('/detain', authorize('Super Admin', 'Branch Admin'), detainStudents);

module.exports = router;
