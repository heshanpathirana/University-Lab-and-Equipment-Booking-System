const express = require('express');
const equipmentBookingController = require('../controllers/equipmentBookingController');
const { requireAuth } = require('../middleware/auth');
const {
  bookingIdValidator,
  createEquipmentBookingValidator,
  equipmentAvailabilityValidator,
  listBookingsQueryValidator,
} = require('../validators/bookingValidator');

const router = express.Router();

router.use(requireAuth);

router.get('/availability', equipmentAvailabilityValidator, equipmentBookingController.getEquipmentAvailability);
router.get('/my', listBookingsQueryValidator, equipmentBookingController.listMyEquipmentBookings);
router.post('/', createEquipmentBookingValidator, equipmentBookingController.createEquipmentBooking);
router.patch('/:id/cancel', bookingIdValidator, equipmentBookingController.cancelMyEquipmentBooking);

module.exports = router;
