const equipmentModel = require('../models/equipmentModel');
const equipmentBookingModel = require('../models/equipmentBookingModel');
const { getTodayIso } = require('../validators/bookingValidator');

async function getEquipmentAvailability(req, res, next) {
  try {
    const equipmentId = Number(req.query.equipment_id);
    const borrowDate = String(req.query.borrow_date).trim();
    const expectedReturnDate = String(req.query.expected_return_date).trim();

    const item = await equipmentModel.getEquipmentById(equipmentId);
    if (!item || item.status === 'inactive') {
      return res.status(404).json({
        success: false,
        message: 'Equipment item not found.',
      });
    }

    const reserved = await equipmentBookingModel.getOverlappingReservedQuantity(
      equipmentId,
      borrowDate,
      expectedReturnDate
    );
    const available = Math.max(Number(item.total_quantity) - reserved, 0);

    return res.status(200).json({
      success: true,
      equipment_id: equipmentId,
      equipment_name: item.equipment_name,
      equipment_status: item.status,
      total_quantity: Number(item.total_quantity),
      reserved_quantity: reserved,
      available_quantity: available,
      borrow_date: borrowDate,
      expected_return_date: expectedReturnDate,
    });
  } catch (err) {
    return next(err);
  }
}

async function createEquipmentBooking(req, res, next) {
  try {
    const {
      equipment_id,
      quantity,
      borrow_date,
      expected_return_date,
      purpose,
      additional_description,
    } = req.body;

    const item = await equipmentModel.getEquipmentById(equipment_id);
    if (!item || item.status === 'inactive') {
      return res.status(404).json({
        success: false,
        message: 'Selected equipment does not exist or is inactive.',
      });
    }
    if (item.status !== 'available') {
      return res.status(400).json({
        success: false,
        message: `This equipment is currently marked as ${item.status} and cannot be borrowed.`,
      });
    }

    const reserved = await equipmentBookingModel.getOverlappingReservedQuantity(
      equipment_id,
      borrow_date,
      expected_return_date
    );
    const available = Math.max(Number(item.total_quantity) - reserved, 0);

    if (quantity > available) {
      return res.status(409).json({
        success: false,
        message: `Only ${available} unit(s) available for the selected date range (total stock: ${item.total_quantity}, already reserved: ${reserved}).`,
      });
    }

    const booking = await equipmentBookingModel.createEquipmentBooking({
      userId: req.user.user_id,
      equipmentId: equipment_id,
      quantity,
      borrowDate: borrow_date,
      expectedReturnDate: expected_return_date,
      purpose,
      additionalDescription: additional_description,
    });

    return res.status(201).json({
      success: true,
      message: 'Equipment borrowing request submitted and is pending administrator approval.',
      booking,
    });
  } catch (err) {
    return next(err);
  }
}

async function listMyEquipmentBookings(req, res, next) {
  try {
    const page = Math.max(Number(req.query.page) || 1, 1);
    const limit = Math.min(Math.max(Number(req.query.limit) || 15, 1), 100);
    const offset = (page - 1) * limit;

    const result = await equipmentBookingModel.listMyEquipmentBookings(req.user.user_id, {
      status: (req.query.status || '').trim(),
      borrowDate: (req.query.date || '').trim(),
      limit,
      offset,
    });

    return res.status(200).json({
      success: true,
      bookings: result.bookings,
      pagination: {
        total: result.total,
        page,
        limit: result.limit,
        totalPages: Math.max(Math.ceil(result.total / result.limit), 1),
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function cancelMyEquipmentBooking(req, res, next) {
  try {
    const bookingId = Number(req.params.id);
    const existing = await equipmentBookingModel.getEquipmentBookingById(bookingId);
    if (!existing) {
      return res.status(404).json({
        success: false,
        message: 'Equipment booking not found.',
      });
    }
    if (existing.user_id !== req.user.user_id && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'You can only cancel your own borrowing requests.',
      });
    }
    if (existing.status !== 'pending') {
      return res.status(400).json({
        success: false,
        message: `Only pending requests can be cancelled (current status: ${existing.status}).`,
      });
    }

    const cancelled = await equipmentBookingModel.cancelEquipmentBooking(bookingId, existing.user_id);
    return res.status(200).json({
      success: true,
      message: 'Equipment borrowing request cancelled.',
      booking: cancelled,
    });
  } catch (err) {
    return next(err);
  }
}

async function adminListEquipmentBookings(req, res, next) {
  try {
    const page = Math.max(Number(req.query.page) || 1, 1);
    const limit = Math.min(Math.max(Number(req.query.limit) || 15, 1), 100);
    const offset = (page - 1) * limit;

    const result = await equipmentBookingModel.listAllEquipmentBookings({
      search: (req.query.search || '').trim(),
      status: (req.query.status || '').trim(),
      borrowDate: (req.query.date || '').trim(),
      overdueOnly: req.query.overdue === 'true',
      limit,
      offset,
    });

    return res.status(200).json({
      success: true,
      bookings: result.bookings,
      pagination: {
        total: result.total,
        page,
        limit: result.limit,
        totalPages: Math.max(Math.ceil(result.total / result.limit), 1),
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function adminGetEquipmentBooking(req, res, next) {
  try {
    const booking = await equipmentBookingModel.getEquipmentBookingById(Number(req.params.id));
    if (!booking) {
      return res.status(404).json({
        success: false,
        message: 'Equipment booking not found.',
      });
    }
    return res.status(200).json({ success: true, booking });
  } catch (err) {
    return next(err);
  }
}

async function adminApproveEquipmentBooking(req, res, next) {
  try {
    const bookingId = Number(req.params.id);
    const existing = await equipmentBookingModel.getEquipmentBookingById(bookingId);
    if (!existing) {
      return res.status(404).json({
        success: false,
        message: 'Equipment booking not found.',
      });
    }
    if (existing.status !== 'pending') {
      return res.status(400).json({
        success: false,
        message: `Only pending requests can be approved (current status: ${existing.status}).`,
      });
    }
    if (existing.equipment_status !== 'available') {
      return res.status(400).json({
        success: false,
        message: `Cannot approve because this equipment is currently ${existing.equipment_status}.`,
      });
    }

    // Recheck overlapping approved quantities right before approval
    const reserved = await equipmentBookingModel.getOverlappingReservedQuantity(
      existing.equipment_id,
      existing.borrow_date,
      existing.expected_return_date,
      bookingId
    );
    const available = Math.max(Number(existing.total_quantity) - reserved, 0);

    if (existing.quantity > available) {
      return res.status(409).json({
        success: false,
        message: `Cannot approve: requested ${existing.quantity} unit(s), but only ${available} unit(s) remain available for this period.`,
      });
    }

    const approved = await equipmentBookingModel.approveEquipmentBooking(bookingId, req.user.user_id);
    return res.status(200).json({
      success: true,
      message: 'Equipment borrowing request approved successfully.',
      booking: approved,
    });
  } catch (err) {
    return next(err);
  }
}

async function adminRejectEquipmentBooking(req, res, next) {
  try {
    const bookingId = Number(req.params.id);
    const existing = await equipmentBookingModel.getEquipmentBookingById(bookingId);
    if (!existing) {
      return res.status(404).json({
        success: false,
        message: 'Equipment booking not found.',
      });
    }
    if (existing.status !== 'pending') {
      return res.status(400).json({
        success: false,
        message: `Only pending requests can be rejected (current status: ${existing.status}).`,
      });
    }

    const rejected = await equipmentBookingModel.rejectEquipmentBooking(
      bookingId,
      req.user.user_id,
      req.body.rejection_reason
    );
    return res.status(200).json({
      success: true,
      message: 'Equipment borrowing request rejected.',
      booking: rejected,
    });
  } catch (err) {
    return next(err);
  }
}

async function adminReturnEquipment(req, res, next) {
  try {
    const bookingId = Number(req.params.id);
    const existing = await equipmentBookingModel.getEquipmentBookingById(bookingId);
    if (!existing) {
      return res.status(404).json({
        success: false,
        message: 'Equipment booking not found.',
      });
    }
    if (existing.status !== 'approved') {
      return res.status(400).json({
        success: false,
        message: `Only approved borrowings can be marked as returned (current status: ${existing.status}).`,
      });
    }

    const actualReturnDate = req.body.actual_return_date || getTodayIso();
    const returned = await equipmentBookingModel.markEquipmentReturned(bookingId, actualReturnDate);
    return res.status(200).json({
      success: true,
      message: 'Equipment return recorded successfully. Available stock has been updated.',
      booking: returned,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getEquipmentAvailability,
  createEquipmentBooking,
  listMyEquipmentBookings,
  cancelMyEquipmentBooking,
  adminListEquipmentBookings,
  adminGetEquipmentBooking,
  adminApproveEquipmentBooking,
  adminRejectEquipmentBooking,
  adminReturnEquipment,
};
