const LabBooking = require('./schemas/LabBooking');
const Laboratory = require('./schemas/Laboratory');
const User = require('./schemas/User');
const { escapeRegex, toObjectId, formatDate } = require('./utils');

function serializeLabBooking(doc) {
  if (!doc) return null;
  const lab = doc.lab_id && typeof doc.lab_id === 'object' && doc.lab_id.lab_name ? doc.lab_id : null;
  const user = doc.user_id && typeof doc.user_id === 'object' && doc.user_id.full_name ? doc.user_id : null;
  const approver = doc.approved_by && typeof doc.approved_by === 'object' && doc.approved_by.full_name ? doc.approved_by : null;

  const result = {
    booking_id: doc._id.toString(),
    user_id: user ? user._id.toString() : doc.user_id ? doc.user_id.toString() : null,
    lab_id: lab ? lab._id.toString() : doc.lab_id ? doc.lab_id.toString() : null,
    booking_date: doc.booking_date,
    start_time: doc.start_time,
    end_time: doc.end_time,
    purpose: doc.purpose,
    additional_description: doc.additional_description ?? null,
    status: doc.status,
    rejection_reason: doc.rejection_reason ?? null,
    approved_by: approver ? approver._id.toString() : doc.approved_by ? doc.approved_by.toString() : null,
    reviewed_at: formatDate(doc.reviewed_at),
    created_at: formatDate(doc.created_at),
    updated_at: formatDate(doc.updated_at),
  };

  if (lab) {
    result.lab_name = lab.lab_name;
    result.lab_department = lab.department;
    result.lab_location = lab.location;
    result.capacity = lab.capacity;
    result.lab_status = lab.status;
  }
  if (user) {
    result.requester_name = user.full_name;
    result.requester_email = user.email;
    result.requester_role = user.role;
    result.requester_department = user.department;
  }
  result.approver_name = approver ? approver.full_name : null;

  return result;
}

async function hasTimeOverlap(labId, bookingDate, startTime, endTime, excludeBookingId = null) {
  const labObjId = toObjectId(labId);
  if (!labObjId) return null;

  const filter = {
    lab_id: labObjId,
    booking_date: bookingDate,
    status: 'approved',
    start_time: { $lt: endTime },
    end_time: { $gt: startTime },
  };
  if (excludeBookingId) {
    const excludeObjId = toObjectId(excludeBookingId);
    if (excludeObjId) {
      filter._id = { $ne: excludeObjId };
    }
  }

  const doc = await LabBooking.findOne(filter, { start_time: 1, end_time: 1 }).lean();
  if (!doc) return null;
  return {
    booking_id: doc._id.toString(),
    start_time: doc.start_time,
    end_time: doc.end_time,
  };
}

async function getApprovedSlotsForDate(labId, bookingDate) {
  const labObjId = toObjectId(labId);
  if (!labObjId) return [];

  const docs = await LabBooking.find(
    { lab_id: labObjId, booking_date: bookingDate, status: 'approved' },
    { booking_date: 1, start_time: 1, end_time: 1, purpose: 1 }
  )
    .sort({ start_time: 1 })
    .lean();

  return docs.map((d) => ({
    booking_id: d._id.toString(),
    booking_date: d.booking_date,
    start_time: d.start_time,
    end_time: d.end_time,
    purpose: d.purpose,
  }));
}

async function createLabBooking({ userId, labId, bookingDate, startTime, endTime, purpose, additionalDescription = null }) {
  const doc = await LabBooking.create({
    user_id: toObjectId(userId),
    lab_id: toObjectId(labId),
    booking_date: bookingDate,
    start_time: startTime,
    end_time: endTime,
    purpose,
    additional_description: additionalDescription || null,
    status: 'pending',
  });
  return getLabBookingById(doc._id.toString());
}

async function getLabBookingById(bookingId) {
  const id = toObjectId(bookingId);
  if (!id) return null;
  const doc = await LabBooking.findById(id)
    .populate('lab_id', 'lab_name department location capacity status')
    .populate('user_id', 'full_name email role department')
    .populate('approved_by', 'full_name')
    .lean();
  return serializeLabBooking(doc);
}

async function listMyLabBookings(userId, { status = '', bookingDate = '', limit = 20, offset = 0 }) {
  const userObjId = toObjectId(userId);
  if (!userObjId) return { bookings: [], total: 0, limit: 20, offset: 0 };

  const filter = { user_id: userObjId };
  if (status) filter.status = status;
  if (bookingDate) filter.booking_date = bookingDate;

  const safeLimit = Math.min(Math.max(Number(limit) || 20, 1), 100);
  const safeOffset = Math.max(Number(offset) || 0, 0);

  const [total, docs] = await Promise.all([
    LabBooking.countDocuments(filter),
    LabBooking.find(filter)
      .populate('lab_id', 'lab_name department location capacity status')
      .populate('approved_by', 'full_name')
      .sort({ created_at: -1, _id: -1 })
      .skip(safeOffset)
      .limit(safeLimit)
      .lean(),
  ]);

  return {
    bookings: docs.map(serializeLabBooking),
    total,
    limit: safeLimit,
    offset: safeOffset,
  };
}

async function listAllLabBookings({ search = '', status = '', bookingDate = '', limit = 20, offset = 0 }) {
  const filter = {};
  if (status) filter.status = status;
  if (bookingDate) filter.booking_date = bookingDate;

  if (search) {
    const regex = new RegExp(escapeRegex(search), 'i');
    const [matchingLabs, matchingUsers] = await Promise.all([
      Laboratory.find({ lab_name: regex }, { _id: 1 }).lean(),
      User.find({ $or: [{ full_name: regex }, { email: regex }] }, { _id: 1 }).lean(),
    ]);
    filter.$or = [
      { purpose: regex },
      { lab_id: { $in: matchingLabs.map((l) => l._id) } },
      { user_id: { $in: matchingUsers.map((u) => u._id) } },
    ];
  }

  const safeLimit = Math.min(Math.max(Number(limit) || 20, 1), 100);
  const safeOffset = Math.max(Number(offset) || 0, 0);

  const [total, idDocs] = await Promise.all([
    LabBooking.countDocuments(filter),
    LabBooking.aggregate([
      { $match: filter },
      {
        $addFields: {
          is_pending: { $cond: [{ $eq: ['$status', 'pending'] }, 1, 0] },
        },
      },
      { $sort: { is_pending: -1, created_at: -1, _id: -1 } },
      { $skip: safeOffset },
      { $limit: safeLimit },
      { $project: { _id: 1 } },
    ]),
  ]);

  const ids = idDocs.map((d) => d._id);
  const docs = ids.length
    ? await LabBooking.find({ _id: { $in: ids } })
        .populate('lab_id', 'lab_name department location capacity status')
        .populate('user_id', 'full_name email role department')
        .populate('approved_by', 'full_name')
        .lean()
    : [];

  const docMap = new Map(docs.map((d) => [d._id.toString(), d]));
  const ordered = ids.map((id) => docMap.get(id.toString())).filter(Boolean);

  return {
    bookings: ordered.map(serializeLabBooking),
    total,
    limit: safeLimit,
    offset: safeOffset,
  };
}

async function cancelLabBooking(bookingId, userId) {
  const id = toObjectId(bookingId);
  const userObjId = toObjectId(userId);
  if (!id || !userObjId) return null;

  const updated = await LabBooking.findOneAndUpdate(
    { _id: id, user_id: userObjId, status: 'pending' },
    { $set: { status: 'cancelled' } },
    { new: true }
  ).lean();
  if (!updated) return null;
  return getLabBookingById(bookingId);
}

async function approveLabBooking(bookingId, adminId) {
  const id = toObjectId(bookingId);
  const adminObjId = toObjectId(adminId);
  if (!id || !adminObjId) return null;

  const updated = await LabBooking.findOneAndUpdate(
    { _id: id, status: 'pending' },
    {
      $set: {
        status: 'approved',
        approved_by: adminObjId,
        rejection_reason: null,
        reviewed_at: new Date(),
      },
    },
    { new: true }
  ).lean();
  if (!updated) return null;
  return getLabBookingById(bookingId);
}

async function rejectLabBooking(bookingId, adminId, reason) {
  const id = toObjectId(bookingId);
  const adminObjId = toObjectId(adminId);
  if (!id || !adminObjId) return null;

  const updated = await LabBooking.findOneAndUpdate(
    { _id: id, status: 'pending' },
    {
      $set: {
        status: 'rejected',
        approved_by: adminObjId,
        rejection_reason: reason,
        reviewed_at: new Date(),
      },
    },
    { new: true }
  ).lean();
  if (!updated) return null;
  return getLabBookingById(bookingId);
}

module.exports = {
  serializeLabBooking,
  hasTimeOverlap,
  getApprovedSlotsForDate,
  createLabBooking,
  getLabBookingById,
  listMyLabBookings,
  listAllLabBookings,
  cancelLabBooking,
  approveLabBooking,
  rejectLabBooking,
};
