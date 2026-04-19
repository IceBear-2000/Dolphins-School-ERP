const express = require('express');
const router = express.Router();
const { login, getMe, changePassword } = require('../controllers/authController');
const { protect } = require('../middleware/auth');

// Login route
router.post('/login', login);

// Get current user — token chahiye
router.get('/me', protect, getMe);

// Change password
router.put('/change-password', protect, changePassword);

module.exports = router;