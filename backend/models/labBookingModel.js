const { query } = require('../config/db');

function hasTimeOverlap(labId, bookingDate, startTime, endTime, excludeBookingId = null) {
  const params = [labId, bookingDate, endTime, startTime];
  let sql = `
    SELECT booking_id, start_time, end_time
    FROM lab_bookings
    WHERE lab_id = ?
      AND booking_date = ?
      AND status = 'approved'
      AND start_time < ?
      AND end_time > ?
  `;
  if (excludeBookingId) {
    sql += ' AND booking_id <> ?';
    params.push(excludeBookingId);
  }
  sql += ' LIMIT 1';
  return query(sql, params).then(([rows]) => rows[0] || null);
}

async function getApprovedSlotsForDate(labId, bookingDate) {
  const [rows] = await query(
    `SELECT booking_id, booking_date, start_time, end_time, purpose
     FROM lab_bookings
     WHERE lab_id = ?
       AND booking_date = ?
       AND status = 'approved'
     ORDER BY start_time ASC`,
    [labId, bookingDate]
  );
  return rows;
}

async function createLabBooking({ userId, labId, bookingDate, startTime, endTime, purpose, additionalDescription = null }) {
  const [result] = await query(
    `INSERT INTO lab_bookings (user_id, lab_id, booking_date, start_time, end_time, purpose, additional_description, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'pending')`,
    [userId, labId, bookingDate, startTime, endTime, purpose, additionalDescription || null]
  );
  return getLabBookingById(result.insertId);
}

async function getLabBookingById(bookingId) {
  const [rows] = await query(
    `SELECT lb.*,
            l.lab_name, l.department AS lab_department, l.location AS lab_location, l.capacity, l.status AS lab_status,
            u.full_name AS requester_name, u.email AS requester_email, u.role AS requester_role, u.department AS requester_department,
            a.full_name AS approver_name
     FROM lab_bookings lb
     JOIN laboratories l ON lb.lab_id = l.lab_id
     JOIN users u ON lb.user_id = u.user_id
     LEFT JOIN users a ON lb.approved_by = a.user_id
     WHERE lb.booking_id = ?
     LIMIT 1`,
    [bookingId]
  );
  return rows[0] || null;
}

async function listMyLabBookings(userId, { status = '', bookingDate = '', limit = 20, offset = 0 }) {
  const conditions = ['lb.user_id = ?'];
  const params = [userId];

  if (status) {
    conditions.push('lb.status = ?');
    params.push(status);
  }
  if (bookingDate) {
    conditions.push('lb.booking_date = ?');
    params.push(bookingDate);
  }

  const whereClause = `WHERE ${conditions.join(' AND ')}`;
  const safeLimit = Math.min(Math.max(Number(limit) || 20, 1), 100);
  const safeOffset = Math.max(Number(offset) || 0, 0);

  const [countRows] = await query(`SELECT COUNT(*) AS total FROM lab_bookings lb ${whereClause}`, params);
  const [rows] = await query(
    `SELECT lb.*, l.lab_name, l.department AS lab_department, l.location AS lab_location, a.full_name AS approver_name
     FROM lab_bookings lb
     JOIN laboratories l ON lb.lab_id = l.lab_id
     LEFT JOIN users a ON lb.approved_by = a.user_id
     ${whereClause}
     ORDER BY lb.created_at DESC, lb.booking_id DESC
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

async function listAllLabBookings({ search = '', status = '', bookingDate = '', limit = 20, offset = 0 }) {
  const conditions = [];
  const params = [];

  if (search) {
    conditions.push('(l.lab_name LIKE ? OR u.full_name LIKE ? OR u.email LIKE ? OR lb.purpose LIKE ?)');
    const p = `%${search}%`;
    params.push(p, p, p, p);
  }
  if (status) {
    conditions.push('lb.status = ?');
    params.push(status);
  }
  if (bookingDate) {
    conditions.push('lb.booking_date = ?');
    params.push(bookingDate);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const safeLimit = Math.min(Math.max(Number(limit) || 20, 1), 100);
  const safeOffset = Math.max(Number(offset) || 0, 0);

  const [countRows] = await query(
    `SELECT COUNT(*) AS total
     FROM lab_bookings lb
     JOIN laboratories l ON lb.lab_id = l.lab_id
     JOIN users u ON lb.user_id = u.user_id
     ${whereClause}`,
    params
  );
  const [rows] = await query(
    `SELECT lb.*,
            l.lab_name, l.department AS lab_department, l.location AS lab_location, l.capacity,
            u.full_name AS requester_name, u.email AS requester_email, u.role AS requester_role, u.department AS requester_department,
            a.full_name AS approver_name
     FROM lab_bookings lb
     JOIN laboratories l ON lb.lab_id = l.lab_id
     JOIN users u ON lb.user_id = u.user_id
     LEFT JOIN users a ON lb.approved_by = a.user_id
     ${whereClause}
     ORDER BY (lb.status = 'pending') DESC, lb.created_at DESC, lb.booking_id DESC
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

async function cancelLabBooking(bookingId, userId) {
  const [result] = await query(
    `UPDATE lab_bookings
     SET status = 'cancelled'
     WHERE booking_id = ? AND user_id = ? AND status IN ('pending', 'approved')`,
    [bookingId, userId]
  );
  if (result.affectedRows === 0) return null;
  return getLabBookingById(bookingId);
}

async function approveLabBooking(bookingId, adminId) {
  const [result] = await query(
    `UPDATE lab_bookings
     SET status = 'approved', approved_by = ?, rejection_reason = NULL, reviewed_at = NOW()
     WHERE booking_id = ? AND status = 'pending'`,
    [adminId, bookingId]
  );
  if (result.affectedRows === 0) return null;
  return getLabBookingById(bookingId);
}

async function rejectLabBooking(bookingId, adminId, reason) {
  const [result] = await query(
    `UPDATE lab_bookings
     SET status = 'rejected', approved_by = ?, rejection_reason = ?, reviewed_at = NOW()
     WHERE booking_id = ? AND status = 'pending'`,
    [adminId, reason, bookingId]
  );
  if (result.affectedRows === 0) return null;
  return getLabBookingById(bookingId);
}

module.exports = {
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
