const express = require('express');
const labBookingController = require('../controllers/labBookingController');
const { requireAuth } = require('../middleware/auth');
const {
  bookingIdValidator,
  createLabBookingValidator,
  labAvailabilityValidator,
  listBookingsQueryValidator,
} = require('../validators/bookingValidator');

const router = express.Router();

router.use(requireAuth);

router.get('/availability', labAvailabilityValidator, labBookingController.getLabAvailability);
router.get('/my', listBookingsQueryValidator, labBookingController.listMyLabBookings);
router.post('/', createLabBookingValidator, labBookingController.createLabBooking);
router.patch('/:id/cancel', bookingIdValidator, labBookingController.cancelMyLabBooking);

module.exports = router;
