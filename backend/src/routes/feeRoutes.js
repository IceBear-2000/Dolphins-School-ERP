const express = require('express');
const router = express.Router();
const { authenticate, authorize } = require('../middleware/auth');
const feeTypeController      = require('../controllers/feeTypeController');
const feeStructureController = require('../controllers/feeStructureController');
const transportController    = require('../controllers/transportController');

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

// Transport routes
router.get('/transport/slabs',                authenticate,                              transportController.getTransportSlabs);
router.post('/transport/slabs',               authenticate, authorize('fee', 'create'),  transportController.createTransportSlab);
router.put('/transport/slabs/:id',            authenticate, authorize('fee', 'edit'),    transportController.updateTransportSlab);
router.delete('/transport/slabs/:id',         authenticate, authorize('fee', 'delete'),  transportController.deleteTransportSlab);
router.get('/transport/students',             authenticate,                              transportController.getTransportStudents);
router.post('/transport/assign',              authenticate, authorize('fee', 'edit'),    transportController.assignStudentTransport);
router.delete('/transport/students/:student_id', authenticate, authorize('fee', 'edit'), transportController.removeStudentTransport);

module.exports = router;
