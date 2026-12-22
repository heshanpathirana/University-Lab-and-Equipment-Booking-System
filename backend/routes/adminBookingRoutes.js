const express = require('express');
const labBookingController = require('../controllers/labBookingController');
const equipmentBookingController = require('../controllers/equipmentBookingController');
const { requireAuth, requireRole } = require('../middleware/auth');
const {
  bookingIdValidator,
  rejectBookingValidator,
  returnEquipmentValidator,
  listBookingsQueryValidator,
} = require('../validators/bookingValidator');

const router = express.Router();

// Every admin booking route strictly enforces administrator role
router.use(requireAuth, requireRole('admin'));

// Laboratory booking approvals
router.get('/lab-bookings', listBookingsQueryValidator, labBookingController.adminListLabBookings);
router.get('/lab-bookings/:id', bookingIdValidator, labBookingController.adminGetLabBooking);
router.patch('/lab-bookings/:id/approve', bookingIdValidator, labBookingController.adminApproveLabBooking);
router.patch('/lab-bookings/:id/reject', rejectBookingValidator, labBookingController.adminRejectLabBooking);

// Equipment booking approvals & returns
router.get('/equipment-bookings', listBookingsQueryValidator, equipmentBookingController.adminListEquipmentBookings);
router.get('/equipment-bookings/:id', bookingIdValidator, equipmentBookingController.adminGetEquipmentBooking);
router.patch('/equipment-bookings/:id/approve', bookingIdValidator, equipmentBookingController.adminApproveEquipmentBooking);
router.patch('/equipment-bookings/:id/reject', rejectBookingValidator, equipmentBookingController.adminRejectEquipmentBooking);
router.patch('/equipment-bookings/:id/return', returnEquipmentValidator, equipmentBookingController.adminReturnEquipment);

module.exports = router;
