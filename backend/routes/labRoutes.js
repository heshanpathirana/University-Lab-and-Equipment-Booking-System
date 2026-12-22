const express = require('express');
const labController = require('../controllers/labController');
const { requireAuth, requireRole } = require('../middleware/auth');
const {
  idParamValidator,
  listLabsQueryValidator,
  labBodyValidator,
  updateLabStatusValidator,
} = require('../validators/resourceValidator');

const router = express.Router();

// All laboratory endpoints require authentication
router.use(requireAuth);

router.get('/departments', labController.getDepartments);
router.get('/', listLabsQueryValidator, labController.listLabs);
router.get('/:id', idParamValidator, labController.getLabById);

// Admin-only laboratory management
router.post('/', requireRole('admin'), labBodyValidator, labController.createLab);
router.put('/:id', requireRole('admin'), idParamValidator, labBodyValidator, labController.updateLab);
router.patch('/:id/status', requireRole('admin'), updateLabStatusValidator, labController.updateLabStatus);
router.delete('/:id', requireRole('admin'), idParamValidator, labController.deactivateLab);

module.exports = router;
