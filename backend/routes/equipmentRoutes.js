const express = require('express');
const equipmentController = require('../controllers/equipmentController');
const { requireAuth, requireRole } = require('../middleware/auth');
const {
  idParamValidator,
  listEquipmentQueryValidator,
  equipmentBodyValidator,
  updateEquipmentStatusValidator,
  updateEquipmentQuantityValidator,
} = require('../validators/resourceValidator');

const router = express.Router();

// All equipment endpoints require authentication
router.use(requireAuth);

router.get('/categories', equipmentController.getCategories);
router.get('/', listEquipmentQueryValidator, equipmentController.listEquipment);
router.get('/:id', idParamValidator, equipmentController.getEquipmentById);

// Admin-only equipment management
router.post('/', requireRole('admin'), equipmentBodyValidator, equipmentController.createEquipment);
router.put('/:id', requireRole('admin'), idParamValidator, equipmentBodyValidator, equipmentController.updateEquipment);
router.patch('/:id/status', requireRole('admin'), updateEquipmentStatusValidator, equipmentController.updateEquipmentStatus);
router.patch('/:id/quantity', requireRole('admin'), updateEquipmentQuantityValidator, equipmentController.updateEquipmentQuantity);
router.delete('/:id', requireRole('admin'), idParamValidator, equipmentController.deactivateEquipment);

module.exports = router;
