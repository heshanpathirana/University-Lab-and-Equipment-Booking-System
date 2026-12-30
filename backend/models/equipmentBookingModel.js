const { query } = require('../config/db');

async function getOverlappingReservedQuantity(equipmentId, borrowDate, expectedReturnDate, excludeBookingId = null) {
  const params = [equipmentId, expectedReturnDate, borrowDate];
  let sql = `
    SELECT COALESCE(SUM(quantity), 0) AS reserved_qty
    FROM equipment_bookings
    WHERE equipment_id = ?
      AND status = 'approved'
      AND borrow_date <= ?
      AND expected_return_date >= ?
  `;
  if (excludeBookingId) {
    sql += ' AND booking_id <> ?';
    params.push(excludeBookingId);
  }
  const [rows] = await query(sql, params);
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
  const [result] = await query(
    `INSERT INTO equipment_bookings (
       user_id, equipment_id, quantity, borrow_date, expected_return_date, purpose, additional_description, status
     )
     VALUES (?, ?, ?, ?, ?, ?, ?, 'pending')`,
    [userId, equipmentId, quantity, borrowDate, expectedReturnDate, purpose, additionalDescription || null]
  );
  return getEquipmentBookingById(result.insertId);
}

async function getEquipmentBookingById(bookingId) {
  const [rows] = await query(
    `SELECT eb.*,
            e.equipment_name, e.category, e.location AS equipment_location, e.total_quantity, e.\`condition\`, e.status AS equipment_status,
            u.full_name AS requester_name, u.email AS requester_email, u.role AS requester_role, u.department AS requester_department,
            a.full_name AS approver_name
     FROM equipment_bookings eb
     JOIN equipment e ON eb.equipment_id = e.equipment_id
     JOIN users u ON eb.user_id = u.user_id
     LEFT JOIN users a ON eb.approved_by = a.user_id
     WHERE eb.booking_id = ?
     LIMIT 1`,
    [bookingId]
  );
  return rows[0] || null;
}

async function listMyEquipmentBookings(userId, { status = '', borrowDate = '', limit = 20, offset = 0 }) {
  const conditions = ['eb.user_id = ?'];
  const params = [userId];

  if (status) {
    conditions.push('eb.status = ?');
    params.push(status);
  }
  if (borrowDate) {
    conditions.push('eb.borrow_date = ?');
    params.push(borrowDate);
  }

  const whereClause = `WHERE ${conditions.join(' AND ')}`;
  const safeLimit = Math.min(Math.max(Number(limit) || 20, 1), 100);
  const safeOffset = Math.max(Number(offset) || 0, 0);

  const [countRows] = await query(`SELECT COUNT(*) AS total FROM equipment_bookings eb ${whereClause}`, params);
  const [rows] = await query(
    `SELECT eb.*, e.equipment_name, e.category, e.location AS equipment_location, a.full_name AS approver_name
     FROM equipment_bookings eb
     JOIN equipment e ON eb.equipment_id = e.equipment_id
     LEFT JOIN users a ON eb.approved_by = a.user_id
     ${whereClause}
     ORDER BY eb.created_at DESC, eb.booking_id DESC
     LIMIT ${safeLimit} OFFSET ${safeOffset}`,
    params
  );

  return {
    bookings: rows,
    total: Number(countRows[0].total),
    limit: safeLimit,
    offset: safeOffset,
  };
}

async function listAllEquipmentBookings({ search = '', status = '', borrowDate = '', overdueOnly = false, limit = 20, offset = 0 }) {
  const conditions = [];
  const params = [];

  if (search) {
    conditions.push('(e.equipment_name LIKE ? OR u.full_name LIKE ? OR u.email LIKE ? OR eb.purpose LIKE ?)');
    const p = `%${search}%`;
    params.push(p, p, p, p);
  }
  if (status) {
    conditions.push('eb.status = ?');
    params.push(status);
  }
  if (borrowDate) {
    conditions.push('eb.borrow_date = ?');
    params.push(borrowDate);
  }
  if (overdueOnly) {
    conditions.push("eb.status = 'approved' AND eb.expected_return_date < CURDATE()");
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const safeLimit = Math.min(Math.max(Number(limit) || 20, 1), 100);
  const safeOffset = Math.max(Number(offset) || 0, 0);

  const [countRows] = await query(
    `SELECT COUNT(*) AS total
     FROM equipment_bookings eb
     JOIN equipment e ON eb.equipment_id = e.equipment_id
     JOIN users u ON eb.user_id = u.user_id
     ${whereClause}`,
    params
  );
  const [rows] = await query(
    `SELECT eb.*,
            e.equipment_name, e.category, e.location AS equipment_location, e.total_quantity,
            u.full_name AS requester_name, u.email AS requester_email, u.role AS requester_role, u.department AS requester_department,
            a.full_name AS approver_name,
            (eb.status = 'approved' AND eb.expected_return_date < CURDATE()) AS is_overdue
     FROM equipment_bookings eb
     JOIN equipment e ON eb.equipment_id = e.equipment_id
     JOIN users u ON eb.user_id = u.user_id
     LEFT JOIN users a ON eb.approved_by = a.user_id
     ${whereClause}
     ORDER BY (eb.status = 'pending') DESC, eb.created_at DESC, eb.booking_id DESC
     LIMIT ${safeLimit} OFFSET ${safeOffset}`,
    params
  );

  return {
    bookings: rows,
    total: Number(countRows[0].total),
    limit: safeLimit,
    offset: safeOffset,
  };
}

async function cancelEquipmentBooking(bookingId, userId) {
  const [result] = await query(
    `UPDATE equipment_bookings
     SET status = 'cancelled'
     WHERE booking_id = ? AND user_id = ? AND status = 'pending'`,
    [bookingId, userId]
  );
  if (result.affectedRows === 0) return null;
  return getEquipmentBookingById(bookingId);
}

async function approveEquipmentBooking(bookingId, adminId) {
  const [result] = await query(
    `UPDATE equipment_bookings
     SET status = 'approved', approved_by = ?, rejection_reason = NULL, reviewed_at = NOW()
     WHERE booking_id = ? AND status = 'pending'`,
    [adminId, bookingId]
  );
  if (result.affectedRows === 0) return null;
  return getEquipmentBookingById(bookingId);
}

async function rejectEquipmentBooking(bookingId, adminId, reason) {
  const [result] = await query(
    `UPDATE equipment_bookings
     SET status = 'rejected', approved_by = ?, rejection_reason = ?, reviewed_at = NOW()
     WHERE booking_id = ? AND status = 'pending'`,
    [adminId, reason, bookingId]
  );
  if (result.affectedRows === 0) return null;
  return getEquipmentBookingById(bookingId);
}

async function markEquipmentReturned(bookingId, actualReturnDate) {
  const [result] = await query(
    `UPDATE equipment_bookings
     SET status = 'returned', actual_return_date = ?
     WHERE booking_id = ? AND status = 'approved'`,
    [actualReturnDate, bookingId]
  );
  if (result.affectedRows === 0) return null;
  return getEquipmentBookingById(bookingId);
}

module.exports = {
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
