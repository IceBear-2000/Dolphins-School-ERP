const express = require('express');
const router = express.Router();
const { authenticate, authorize } = require('../middleware/auth');
const feeTypeController = require('../controllers/feeTypeController');
const feeStructureController = require('../controllers/feeStructureController');

// Fee Types routes
router.get('/types', authenticate, feeTypeController.getFeeTypes);
router.post('/types', authenticate, authorize('fee', 'create'), feeTypeController.createFeeType);
router.put('/types/:id', authenticate, authorize('fee', 'edit'), feeTypeController.updateFeeType);
router.delete('/types/:id', authenticate, authorize('fee', 'delete'), feeTypeController.deleteFeeType);

// Fee Structure routes
router.get('/structures', authenticate, feeStructureController.getFeeStructures);
router.post('/structures/upsert', authenticate, authorize('fee', 'edit'), feeStructureController.upsertFeeStructure);
router.post('/structures/bulk', authenticate, authorize('fee', 'edit'), feeStructureController.bulkUpsertFeeStructures);
router.post('/structures/copy-session', authenticate, authorize('fee', 'edit'), feeStructureController.copyFromLastSession);

module.exports = router;
