const EquipmentBooking = require('./schemas/EquipmentBooking');
const Equipment = require('./schemas/Equipment');
const User = require('./schemas/User');
const { escapeRegex, toObjectId, getTodayIso, formatDate } = require('./utils');

function serializeEquipmentBooking(doc, { includeOverdue = false } = {}) {
  if (!doc) return null;
  const equipment =
    doc.equipment_id && typeof doc.equipment_id === 'object' && doc.equipment_id.equipment_name
      ? doc.equipment_id
      : null;
  const user =
    doc.user_id && typeof doc.user_id === 'object' && doc.user_id.full_name ? doc.user_id : null;
  const approver =
    doc.approved_by && typeof doc.approved_by === 'object' && doc.approved_by.full_name
      ? doc.approved_by
      : null;

  const result = {
    booking_id: doc._id.toString(),
    user_id: user ? user._id.toString() : doc.user_id ? doc.user_id.toString() : null,
    equipment_id: equipment
      ? equipment._id.toString()
      : doc.equipment_id
        ? doc.equipment_id.toString()
        : null,
    quantity: doc.quantity,
    borrow_date: doc.borrow_date,
    expected_return_date: doc.expected_return_date,
    actual_return_date: doc.actual_return_date ?? null,
    purpose: doc.purpose,
    additional_description: doc.additional_description ?? null,
    status: doc.status,
    rejection_reason: doc.rejection_reason ?? null,
    approved_by: approver
      ? approver._id.toString()
      : doc.approved_by
        ? doc.approved_by.toString()
        : null,
    reviewed_at: formatDate(doc.reviewed_at),
    created_at: formatDate(doc.created_at),
    updated_at: formatDate(doc.updated_at),
  };

  if (equipment) {
    result.equipment_name = equipment.equipment_name;
    result.category = equipment.category;
    result.equipment_location = equipment.location;
    result.total_quantity = equipment.total_quantity;
    result.condition = equipment.condition;
    result.equipment_status = equipment.status;
  }
  if (user) {
    result.requester_name = user.full_name;
    result.requester_email = user.email;
    result.requester_role = user.role;
    result.requester_department = user.department;
  }
  result.approver_name = approver ? approver.full_name : null;

  if (includeOverdue) {
    result.is_overdue = doc.status === 'approved' && doc.expected_return_date < getTodayIso() ? 1 : 0;
  }

  return result;
}

async function getOverlappingReservedQuantity(equipmentId, borrowDate, expectedReturnDate, excludeBookingId = null) {
  const eqObjId = toObjectId(equipmentId);
  if (!eqObjId) return 0;

  const match = {
    equipment_id: eqObjId,
    status: 'approved',
    borrow_date: { $lte: expectedReturnDate },
    expected_return_date: { $gte: borrowDate },
  };
  if (excludeBookingId) {
    const excludeObjId = toObjectId(excludeBookingId);
    if (excludeObjId) {
      match._id = { $ne: excludeObjId };
    }
  }

  const rows = await EquipmentBooking.aggregate([
    { $match: match },
    { $group: { _id: null, reserved_qty: { $sum: '$quantity' } } },
  ]);

  return Number((rows[0] && rows[0].reserved_qty) || 0);
}

async function createEquipmentBooking({
  userId,
  equipmentId,
  quantity,
  borrowDate,
  expectedReturnDate,
  purpose,
  additionalDescription = null,
}) {
  const doc = await EquipmentBooking.create({
    user_id: toObjectId(userId),
    equipment_id: toObjectId(equipmentId),
    quantity,
    borrow_date: borrowDate,
    expected_return_date: expectedReturnDate,
    purpose,
    additional_description: additionalDescription || null,
    status: 'pending',
  });
  return getEquipmentBookingById(doc._id.toString());
}

async function getEquipmentBookingById(bookingId) {
  const id = toObjectId(bookingId);
  if (!id) return null;
  const doc = await EquipmentBooking.findById(id)
    .populate('equipment_id', 'equipment_name category location total_quantity condition status')
    .populate('user_id', 'full_name email role department')
    .populate('approved_by', 'full_name')
    .lean();
  return serializeEquipmentBooking(doc);
}

async function listMyEquipmentBookings(userId, { status = '', borrowDate = '', limit = 20, offset = 0 }) {
  const userObjId = toObjectId(userId);
  if (!userObjId) return { bookings: [], total: 0, limit: 20, offset: 0 };

  const filter = { user_id: userObjId };
  if (status) filter.status = status;
  if (borrowDate) filter.borrow_date = borrowDate;

  const safeLimit = Math.min(Math.max(Number(limit) || 20, 1), 100);
  const safeOffset = Math.max(Number(offset) || 0, 0);

  const [total, docs] = await Promise.all([
    EquipmentBooking.countDocuments(filter),
    EquipmentBooking.find(filter)
      .populate('equipment_id', 'equipment_name category location total_quantity condition status')
      .populate('approved_by', 'full_name')
      .sort({ created_at: -1, _id: -1 })
      .skip(safeOffset)
      .limit(safeLimit)
      .lean(),
  ]);

  return {
    bookings: docs.map((d) => serializeEquipmentBooking(d)),
    total,
    limit: safeLimit,
    offset: safeOffset,
  };
}

async function listAllEquipmentBookings({
  search = '',
  status = '',
  borrowDate = '',
  overdueOnly = false,
  limit = 20,
  offset = 0,
}) {
  const filter = {};
  if (status) filter.status = status;
  if (borrowDate) filter.borrow_date = borrowDate;
  if (overdueOnly) {
    filter.status = 'approved';
    filter.expected_return_date = { $lt: getTodayIso() };
  }

  if (search) {
    const regex = new RegExp(escapeRegex(search), 'i');
    const [matchingEquipment, matchingUsers] = await Promise.all([
      Equipment.find({ equipment_name: regex }, { _id: 1 }).lean(),
      User.find({ $or: [{ full_name: regex }, { email: regex }] }, { _id: 1 }).lean(),
    ]);
    filter.$or = [
      { purpose: regex },
      { equipment_id: { $in: matchingEquipment.map((e) => e._id) } },
      { user_id: { $in: matchingUsers.map((u) => u._id) } },
    ];
  }

  const safeLimit = Math.min(Math.max(Number(limit) || 20, 1), 100);
  const safeOffset = Math.max(Number(offset) || 0, 0);

  const [total, idDocs] = await Promise.all([
    EquipmentBooking.countDocuments(filter),
    EquipmentBooking.aggregate([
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
    ? await EquipmentBooking.find({ _id: { $in: ids } })
        .populate('equipment_id', 'equipment_name category location total_quantity condition status')
        .populate('user_id', 'full_name email role department')
        .populate('approved_by', 'full_name')
        .lean()
    : [];

  const docMap = new Map(docs.map((d) => [d._id.toString(), d]));
  const ordered = ids.map((id) => docMap.get(id.toString())).filter(Boolean);

  return {
    bookings: ordered.map((d) => serializeEquipmentBooking(d, { includeOverdue: true })),
    total,
    limit: safeLimit,
    offset: safeOffset,
  };
}

async function cancelEquipmentBooking(bookingId, userId) {
  const id = toObjectId(bookingId);
  const userObjId = toObjectId(userId);
  if (!id || !userObjId) return null;

  const updated = await EquipmentBooking.findOneAndUpdate(
    { _id: id, user_id: userObjId, status: 'pending' },
    { $set: { status: 'cancelled' } },
    { new: true }
  ).lean();
  if (!updated) return null;
  return getEquipmentBookingById(bookingId);
}

async function approveEquipmentBooking(bookingId, adminId) {
  const id = toObjectId(bookingId);
  const adminObjId = toObjectId(adminId);
  if (!id || !adminObjId) return null;

  const updated = await EquipmentBooking.findOneAndUpdate(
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
  return getEquipmentBookingById(bookingId);
}

async function rejectEquipmentBooking(bookingId, adminId, reason) {
  const id = toObjectId(bookingId);
  const adminObjId = toObjectId(adminId);
  if (!id || !adminObjId) return null;

  const updated = await EquipmentBooking.findOneAndUpdate(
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
  return getEquipmentBookingById(bookingId);
}

async function markEquipmentReturned(bookingId, actualReturnDate) {
  const id = toObjectId(bookingId);
  if (!id) return null;

  const updated = await EquipmentBooking.findOneAndUpdate(
    { _id: id, status: 'approved' },
    {
      $set: {
        status: 'returned',
        actual_return_date: actualReturnDate,
      },
    },
    { new: true }
  ).lean();
  if (!updated) return null;
  return getEquipmentBookingById(bookingId);
}

module.exports = {
  serializeEquipmentBooking,
  getOverlappingReservedQuantity,
  createEquipmentBooking,
  getEquipmentBookingById,
  listMyEquipmentBookings,
  listAllEquipmentBookings,
  cancelEquipmentBooking,
  approveEquipmentBooking,
  rejectEquipmentBooking,
  markEquipmentReturned,
};
