const express = require('express');
const router = express.Router();
const {
  getAllSchools,
  getSchool,
  createSchool,
  updateSchool,
  toggleSchoolStatus
} = require('../controllers/schoolController');
const { protect, superAdminOnly } = require('../middleware/auth');

// Sab routes pe login zaroori
router.use(protect);

// Sirf Super Admin
router.get('/', superAdminOnly, getAllSchools);
router.get('/:id', superAdminOnly, getSchool);
router.post('/', superAdminOnly, createSchool);
router.put('/:id', superAdminOnly, updateSchool);
router.patch('/:id/toggle', superAdminOnly, toggleSchoolStatus);

module.exports = router;