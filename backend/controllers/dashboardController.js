const { query } = require('../config/db');

/**
 * GET /api/dashboard/public-summary
 * Public aggregate counts for the landing page (no private user data).
 */
async function getPublicSummary(req, res, next) {
  try {
    const [[labs]] = await query(
      "SELECT COUNT(*) AS available_labs, COUNT(DISTINCT department) AS departments FROM laboratories WHERE status = 'available'"
    );
    const [[equipment]] = await query(
      "SELECT COUNT(*) AS equipment_types, COALESCE(SUM(total_quantity), 0) AS equipment_units FROM equipment WHERE status = 'available'"
    );

    return res.status(200).json({
      success: true,
      summary: {
        available_labs: Number(labs.available_labs),
        departments: Number(labs.departments),
        equipment_types: Number(equipment.equipment_types),
        equipment_units: Number(equipment.equipment_units),
      },
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/dashboard/stats
 * Role-aware dashboard statistics directly from MySQL.
 */
async function getDashboardStats(req, res, next) {
  try {
    if (req.user.role === 'admin') {
      const [[userStats]] = await query(
        `SELECT COUNT(*) AS total_users FROM users WHERE account_status = 'active'`
      );
      const [[labStats]] = await query(
        `SELECT COUNT(*) AS total_labs,
                SUM(CASE WHEN status = 'available' THEN 1 ELSE 0 END) AS available_labs
         FROM laboratories
         WHERE status <> 'inactive'`
      );
      const [[eqStats]] = await query(
        `SELECT COUNT(*) AS total_equipment_items,
                COALESCE(SUM(total_quantity), 0) AS total_equipment_units
         FROM equipment
         WHERE status <> 'inactive'`
      );
      const [[labBookingCounts]] = await query(
        `SELECT
           SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pending,
           SUM(CASE WHEN status = 'approved' THEN 1 ELSE 0 END) AS approved,
           SUM(CASE WHEN status = 'rejected' THEN 1 ELSE 0 END) AS rejected
         FROM lab_bookings`
      );
      const [[eqBookingCounts]] = await query(
        `SELECT
           SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pending,
           SUM(CASE WHEN status = 'approved' THEN 1 ELSE 0 END) AS approved,
           SUM(CASE WHEN status = 'rejected' THEN 1 ELSE 0 END) AS rejected
         FROM equipment_bookings`
      );

      const [recentBookings] = await query(
        `(
           SELECT lb.booking_id, 'lab' AS booking_type, l.lab_name AS resource_name,
                  u.full_name AS requester_name, u.role AS requester_role,
                  lb.booking_date AS start_date, lb.start_time, lb.end_time,
                  NULL AS quantity, lb.status, lb.created_at
           FROM lab_bookings lb
           JOIN laboratories l ON lb.lab_id = l.lab_id
           JOIN users u ON lb.user_id = u.user_id
         )
         UNION ALL
         (
           SELECT eb.booking_id, 'equipment' AS booking_type, e.equipment_name AS resource_name,
                  u.full_name AS requester_name, u.role AS requester_role,
                  eb.borrow_date AS start_date, NULL AS start_time, NULL AS end_time,
                  eb.quantity, eb.status, eb.created_at
           FROM equipment_bookings eb
           JOIN equipment e ON eb.equipment_id = e.equipment_id
           JOIN users u ON eb.user_id = u.user_id
         )
         ORDER BY created_at DESC
         LIMIT 8`
      );

      const [labSummary] = await query(
        `SELECT l.lab_id, l.lab_name, l.department, l.capacity, l.status,
                COUNT(lb.booking_id) AS total_bookings
         FROM laboratories l
         LEFT JOIN lab_bookings lb ON lb.lab_id = l.lab_id
         WHERE l.status <> 'inactive'
         GROUP BY l.lab_id, l.lab_name, l.department, l.capacity, l.status
         ORDER BY total_bookings DESC, l.lab_name ASC
         LIMIT 6`
      );

      const [equipmentSummary] = await query(
        `SELECT e.equipment_id, e.equipment_name, e.category, e.total_quantity, e.status,
                GREATEST(
                  e.total_quantity - COALESCE(
                    (
                      SELECT SUM(eb.quantity)
                      FROM equipment_bookings eb
                      WHERE eb.equipment_id = e.equipment_id
                        AND eb.status = 'approved'
                        AND CURDATE() BETWEEN eb.borrow_date AND eb.expected_return_date
                    ),
                    0
                  ),
                  0
                ) AS available_quantity
         FROM equipment e
         WHERE e.status <> 'inactive'
         ORDER BY e.equipment_name ASC
         LIMIT 6`
      );

      return res.status(200).json({
        success: true,
        role: 'admin',
        stats: {
          total_users: Number(userStats.total_users || 0),
          total_labs: Number(labStats.total_labs || 0),
          available_labs: Number(labStats.available_labs || 0),
          total_equipment_items: Number(eqStats.total_equipment_items || 0),
          total_equipment_units: Number(eqStats.total_equipment_units || 0),
          pending_requests: Number(labBookingCounts.pending || 0) + Number(eqBookingCounts.pending || 0),
          approved_bookings: Number(labBookingCounts.approved || 0) + Number(eqBookingCounts.approved || 0),
          rejected_bookings: Number(labBookingCounts.rejected || 0) + Number(eqBookingCounts.rejected || 0),
        },
        recent_bookings: recentBookings,
        lab_summary: labSummary,
        equipment_summary: equipmentSummary,
      });
    }

    // Student / Lecturer dashboard stats
    const userId = req.user.user_id;
    const [[myLabCounts]] = await query(
      `SELECT
         COUNT(*) AS total,
         SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pending,
         SUM(CASE WHEN status = 'approved' THEN 1 ELSE 0 END) AS approved,
         SUM(CASE WHEN status = 'rejected' THEN 1 ELSE 0 END) AS rejected
       FROM lab_bookings
       WHERE user_id = ?`,
      [userId]
    );
    const [[myEqCounts]] = await query(
      `SELECT
         COUNT(*) AS total,
         SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pending,
         SUM(CASE WHEN status = 'approved' THEN 1 ELSE 0 END) AS approved,
         SUM(CASE WHEN status = 'rejected' THEN 1 ELSE 0 END) AS rejected
       FROM equipment_bookings
       WHERE user_id = ?`,
      [userId]
    );

    const [recentBookings] = await query(
      `(
         SELECT lb.booking_id, 'lab' AS booking_type, l.lab_name AS resource_name,
                lb.booking_date AS start_date, lb.start_time, lb.end_time,
                NULL AS quantity, lb.status, lb.created_at
         FROM lab_bookings lb
         JOIN laboratories l ON lb.lab_id = l.lab_id
         WHERE lb.user_id = ?
       )
       UNION ALL
       (
         SELECT eb.booking_id, 'equipment' AS booking_type, e.equipment_name AS resource_name,
                eb.borrow_date AS start_date, NULL AS start_time, NULL AS end_time,
                eb.quantity, eb.status, eb.created_at
         FROM equipment_bookings eb
         JOIN equipment e ON eb.equipment_id = e.equipment_id
         WHERE eb.user_id = ?
       )
       ORDER BY created_at DESC
       LIMIT 6`,
      [userId, userId]
    );

    const [upcomingBookings] = await query(
      `(
         SELECT lb.booking_id, 'lab' AS booking_type, l.lab_name AS resource_name,
                lb.booking_date AS start_date, lb.start_time, lb.end_time,
                NULL AS quantity, lb.status
         FROM lab_bookings lb
         JOIN laboratories l ON lb.lab_id = l.lab_id
         WHERE lb.user_id = ? AND lb.status = 'approved' AND lb.booking_date >= CURDATE()
       )
       UNION ALL
       (
         SELECT eb.booking_id, 'equipment' AS booking_type, e.equipment_name AS resource_name,
                eb.borrow_date AS start_date, NULL AS start_time, NULL AS end_time,
                eb.quantity, eb.status
         FROM equipment_bookings eb
         JOIN equipment e ON eb.equipment_id = e.equipment_id
         WHERE eb.user_id = ? AND eb.status = 'approved' AND eb.expected_return_date >= CURDATE()
       )
       ORDER BY start_date ASC
       LIMIT 5`,
      [userId, userId]
    );

    const [recentLabs] = await query(
      `SELECT lab_id, lab_name, department, location, capacity, status
       FROM laboratories
       WHERE status <> 'inactive'
       ORDER BY created_at DESC, lab_id DESC
       LIMIT 4`
    );

    const [availableEquipment] = await query(
      `SELECT e.equipment_id, e.equipment_name, e.category, e.total_quantity, e.\`condition\`, e.location, e.status,
              GREATEST(
                e.total_quantity - COALESCE(
                  (
                    SELECT SUM(eb.quantity)
                    FROM equipment_bookings eb
                    WHERE eb.equipment_id = e.equipment_id
                      AND eb.status = 'approved'
                      AND CURDATE() BETWEEN eb.borrow_date AND eb.expected_return_date
                  ),
                  0
                ),
                0
              ) AS available_quantity
       FROM equipment e
       WHERE e.status = 'available'
       ORDER BY e.created_at DESC, e.equipment_id DESC
       LIMIT 5`
    );

    return res.status(200).json({
      success: true,
      role: req.user.role,
      stats: {
        total_requests: Number(myLabCounts.total || 0) + Number(myEqCounts.total || 0),
        pending_requests: Number(myLabCounts.pending || 0) + Number(myEqCounts.pending || 0),
        approved_requests: Number(myLabCounts.approved || 0) + Number(myEqCounts.approved || 0),
        rejected_requests: Number(myLabCounts.rejected || 0) + Number(myEqCounts.rejected || 0),
      },
      recent_bookings: recentBookings,
      upcoming_bookings: upcomingBookings,
      recent_labs: recentLabs,
      available_equipment: availableEquipment,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getPublicSummary,
  getDashboardStats,
};
