const express = require('express');
const router = express.Router();
const {
  getAllClasses, createClass, updateClass, deleteClass,
  getAllSections, createSection, updateSection, deleteSection,
} = require('../controllers/classController');
const { protect, authorize } = require('../middleware/auth');

router.use(protect);

// Section routes must come BEFORE /:id so Express doesn't treat "sections" as a class ID
router.get('/sections',        authorize('Super Admin', 'Branch Admin'), getAllSections);
router.post('/sections',       authorize('Super Admin', 'Branch Admin'), createSection);
router.put('/sections/:id',    authorize('Super Admin', 'Branch Admin'), updateSection);
router.delete('/sections/:id', authorize('Super Admin', 'Branch Admin'), deleteSection);

// Class routes
router.get('/',       authorize('Super Admin', 'Branch Admin'), getAllClasses);
router.post('/',      authorize('Super Admin', 'Branch Admin'), createClass);
router.put('/:id',    authorize('Super Admin', 'Branch Admin'), updateClass);
router.delete('/:id', authorize('Super Admin', 'Branch Admin'), deleteClass);

module.exports = router;
