const express = require('express');
const router = express.Router();
const { login, getMe, changePassword, unlockUser } = require('../controllers/authController');
const { protect, authorize } = require('../middleware/auth');

// Login route
router.post('/login', login);

// Get current user — token chahiye
router.get('/me', protect, getMe);

// Change password
router.put('/change-password', protect, changePassword);

// Unlock user account
router.patch('/unlock/:id', protect, authorize('Super Admin', 'Branch Admin'), unlockUser);

module.exports = router;