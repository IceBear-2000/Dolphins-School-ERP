const express = require('express');
const router = express.Router();
const {
  getAllRoles,
  createRole,
  updateRole,
  deleteRole,
  getRolePermissions,
  assignRolePermissions
} = require('../controllers/roleController');
const { protect, superAdminOnly, authorize } = require('../middleware/auth');

router.use(protect);

router.get('/', authorize('Super Admin', 'Branch Admin'), getAllRoles);
router.post('/', superAdminOnly, createRole);
router.put('/:id', superAdminOnly, updateRole);
router.delete('/:id', superAdminOnly, deleteRole);
router.get('/:id/permissions', authorize('Super Admin', 'Branch Admin'), getRolePermissions);
router.post('/:id/permissions', superAdminOnly, assignRolePermissions);

module.exports = router;