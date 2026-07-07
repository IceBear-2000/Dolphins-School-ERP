const express = require('express');
const router = express.Router();
const {
  getAllUsers,
  getUser,
  createUser,
  updateUser,
  suspendUser,
  activateUser,
  requestDeleteUser,
  approveDeleteUser,
  rejectDeleteUser,
  getDeleteRequests
} = require('../controllers/userController');
const { protect, superAdminOnly, authorize } = require('../middleware/auth');

// Sab routes pe login zaroori
router.use(protect);

// Users list aur create
router.get('/', authorize('Super Admin', 'Branch Admin'), getAllUsers);
router.get('/delete-requests', superAdminOnly, getDeleteRequests);
router.get('/:id', authorize('Super Admin', 'Branch Admin'), getUser);
router.post('/', authorize('Super Admin', 'Branch Admin'), createUser);
router.put('/:id', authorize('Super Admin', 'Branch Admin'), updateUser);

// User actions
router.patch('/:id/suspend', authorize('Super Admin', 'Branch Admin'), suspendUser);
router.patch('/:id/activate', authorize('Super Admin', 'Branch Admin'), activateUser);
router.patch('/:id/delete-request', authorize('Super Admin', 'Branch Admin'), requestDeleteUser);
router.patch('/:id/approve-delete', superAdminOnly, approveDeleteUser);
router.patch('/:id/reject-delete', superAdminOnly, rejectDeleteUser);

module.exports = router;