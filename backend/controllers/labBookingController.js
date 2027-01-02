const labModel = require('../models/labModel');
const labBookingModel = require('../models/labBookingModel');
const { normalizeTime } = require('../validators/bookingValidator');

async function getLabAvailability(req, res, next) {
  try {
    const labId = Number(req.query.lab_id);
    const date = String(req.query.date).trim();

    const lab = await labModel.getLabById(labId);
    if (!lab || lab.status === 'inactive') {
      return res.status(404).json({
        success: false,
        message: 'Laboratory not found.',
      });
    }

    const slots = await labBookingModel.getApprovedSlotsForDate(labId, date);
    return res.status(200).json({
      success: true,
      lab_id: labId,
      lab_name: lab.lab_name,
      lab_status: lab.status,
      date,
      booked_slots: slots,
    });
  } catch (err) {
    return next(err);
  }
}

async function createLabBooking(req, res, next) {
  try {
    const { lab_id, booking_date, purpose, additional_description } = req.body;
    const start_time = normalizeTime(req.body.start_time);
    const end_time = normalizeTime(req.body.end_time);

    const lab = await labModel.getLabById(lab_id);
    if (!lab || lab.status === 'inactive') {
      return res.status(404).json({
        success: false,
        message: 'Selected laboratory does not exist or is inactive.',
      });
    }
    if (lab.status !== 'available') {
      return res.status(400).json({
        success: false,
        message: `This laboratory is currently marked as ${lab.status} and cannot be booked.`,
      });
    }

    const conflict = await labBookingModel.hasTimeOverlap(lab_id, booking_date, start_time, end_time);
    if (conflict) {
      return res.status(409).json({
        success: false,
        message: `Selected time conflicts with an already approved booking (${conflict.start_time.slice(0, 5)} – ${conflict.end_time.slice(0, 5)}).`,
      });
    }

    const booking = await labBookingModel.createLabBooking({
      userId: req.user.user_id,
      labId: lab_id,
      bookingDate: booking_date,
      startTime: start_time,
      endTime: end_time,
      purpose,
      additionalDescription: additional_description,
    });

    return res.status(201).json({
      success: true,
      message: 'Laboratory booking request submitted and is pending administrator approval.',
      booking,
    });
  } catch (err) {
    return next(err);
  }
}

async function listMyLabBookings(req, res, next) {
  try {
    const page = Math.max(Number(req.query.page) || 1, 1);
    const limit = Math.min(Math.max(Number(req.query.limit) || 15, 1), 100);
    const offset = (page - 1) * limit;

    const result = await labBookingModel.listMyLabBookings(req.user.user_id, {
      status: (req.query.status || '').trim(),
      bookingDate: (req.query.date || '').trim(),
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

async function cancelMyLabBooking(req, res, next) {
  try {
    const bookingId = Number(req.params.id);
    const existing = await labBookingModel.getLabBookingById(bookingId);
    if (!existing) {
      return res.status(404).json({
        success: false,
        message: 'Laboratory booking not found.',
      });
    }
    if (existing.user_id !== req.user.user_id && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'You can only cancel your own booking requests.',
      });
    }
    if (!['pending', 'approved'].includes(existing.status)) {
      return res.status(400).json({
        success: false,
        message: `Only pending or approved bookings can be cancelled (current status: ${existing.status}).`,
      });
    }

    const cancelled = await labBookingModel.cancelLabBooking(bookingId, existing.user_id);
    return res.status(200).json({
      success: true,
      message: 'Laboratory booking request cancelled.',
      booking: cancelled,
    });
  } catch (err) {
    return next(err);
  }
}

async function adminListLabBookings(req, res, next) {
  try {
    const page = Math.max(Number(req.query.page) || 1, 1);
    const limit = Math.min(Math.max(Number(req.query.limit) || 15, 1), 100);
    const offset = (page - 1) * limit;

    const result = await labBookingModel.listAllLabBookings({
      search: (req.query.search || '').trim(),
      status: (req.query.status || '').trim(),
      bookingDate: (req.query.date || '').trim(),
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

async function adminGetLabBooking(req, res, next) {
  try {
    const booking = await labBookingModel.getLabBookingById(Number(req.params.id));
    if (!booking) {
      return res.status(404).json({
        success: false,
        message: 'Laboratory booking not found.',
      });
    }
    return res.status(200).json({ success: true, booking });
  } catch (err) {
    return next(err);
  }
}

async function adminApproveLabBooking(req, res, next) {
  try {
    const bookingId = Number(req.params.id);
    const existing = await labBookingModel.getLabBookingById(bookingId);
    if (!existing) {
      return res.status(404).json({
        success: false,
        message: 'Laboratory booking not found.',
      });
    }
    if (existing.status !== 'pending') {
      return res.status(400).json({
        success: false,
        message: `Only pending requests can be approved (current status: ${existing.status}).`,
      });
    }
    if (existing.lab_status !== 'available') {
      return res.status(400).json({
        success: false,
        message: `Cannot approve because the laboratory is currently ${existing.lab_status}.`,
      });
    }

    // Recheck for time overlaps right before approval
    const conflict = await labBookingModel.hasTimeOverlap(
      existing.lab_id,
      existing.booking_date,
      existing.start_time,
      existing.end_time,
      bookingId
    );
    if (conflict) {
      return res.status(409).json({
        success: false,
        message: `Cannot approve: overlaps with an approved booking (${conflict.start_time.slice(0, 5)} – ${conflict.end_time.slice(0, 5)}).`,
      });
    }

    const approved = await labBookingModel.approveLabBooking(bookingId, req.user.user_id);
    return res.status(200).json({
      success: true,
      message: 'Laboratory booking approved successfully.',
      booking: approved,
    });
  } catch (err) {
    return next(err);
  }
}

async function adminRejectLabBooking(req, res, next) {
  try {
    const bookingId = Number(req.params.id);
    const existing = await labBookingModel.getLabBookingById(bookingId);
    if (!existing) {
      return res.status(404).json({
        success: false,
        message: 'Laboratory booking not found.',
      });
    }
    if (existing.status !== 'pending') {
      return res.status(400).json({
        success: false,
        message: `Only pending requests can be rejected (current status: ${existing.status}).`,
      });
    }

    const rejected = await labBookingModel.rejectLabBooking(
      bookingId,
      req.user.user_id,
      req.body.rejection_reason
    );
    return res.status(200).json({
      success: true,
      message: 'Laboratory booking rejected.',
      booking: rejected,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getLabAvailability,
  createLabBooking,
  listMyLabBookings,
  cancelMyLabBooking,
  adminListLabBookings,
  adminGetLabBooking,
  adminApproveLabBooking,
  adminRejectLabBooking,
};
