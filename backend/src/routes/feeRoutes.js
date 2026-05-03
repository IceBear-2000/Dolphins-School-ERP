const express = require('express');
const router = express.Router();
const { authenticate, authorize } = require('../middleware/auth');
const feeTypeController = require('../controllers/feeTypeController');

// Fee Types routes
router.get('/types', authenticate, feeTypeController.getFeeTypes);
router.post('/types', authenticate, authorize('fee', 'create'), feeTypeController.createFeeType);
router.put('/types/:id', authenticate, authorize('fee', 'edit'), feeTypeController.updateFeeType);
router.delete('/types/:id', authenticate, authorize('fee', 'delete'), feeTypeController.deleteFeeType);

module.exports = router;
