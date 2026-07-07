const express = require('express');
const router = express.Router();
const {
  getAllPermissions,
  grantUserPermission,
  revokeUserPermission,
  getUserPermissions,
  cleanupExpiredPermissions
} = require('../controllers/permissionController');
const { protect, superAdminOnly, authorize } = require('../middleware/auth');

router.use(protect);

router.get('/', authorize('Super Admin', 'Branch Admin'), getAllPermissions);
router.get('/user/:id', authorize('Super Admin', 'Branch Admin'), getUserPermissions);
router.post('/grant', authorize('Super Admin', 'Branch Admin'), grantUserPermission);
router.post('/revoke', authorize('Super Admin', 'Branch Admin'), revokeUserPermission);
router.post('/cleanup', superAdminOnly, cleanupExpiredPermissions);

module.exports = router;