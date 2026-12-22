const { query } = require('../config/db');

/**
 * GET /api/reports/summary
 * Administrator-only analytics report generated directly from MySQL.
 */
async function getReportSummary(req, res, next) {
  try {
    const [[labTotals]] = await query(
      `SELECT
         COUNT(*) AS total,
         SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pending,
         SUM(CASE WHEN status = 'approved' THEN 1 ELSE 0 END) AS approved,
         SUM(CASE WHEN status = 'rejected' THEN 1 ELSE 0 END) AS rejected,
         SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END) AS cancelled
       FROM lab_bookings`
    );

    const [[eqTotals]] = await query(
      `SELECT
         COUNT(*) AS total,
         SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pending,
         SUM(CASE WHEN status = 'approved' THEN 1 ELSE 0 END) AS approved,
         SUM(CASE WHEN status = 'rejected' THEN 1 ELSE 0 END) AS rejected,
         SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END) AS cancelled,
         SUM(CASE WHEN status = 'returned' THEN 1 ELSE 0 END) AS returned
       FROM equipment_bookings`
    );

    const [topLabs] = await query(
      `SELECT l.lab_id, l.lab_name, l.department, COUNT(lb.booking_id) AS booking_count
       FROM laboratories l
       LEFT JOIN lab_bookings lb ON lb.lab_id = l.lab_id
       WHERE l.status <> 'inactive'
       GROUP BY l.lab_id, l.lab_name, l.department
       ORDER BY booking_count DESC, l.lab_name ASC
       LIMIT 8`
    );

    const [topEquipment] = await query(
      `SELECT e.equipment_id, e.equipment_name, e.category,
              COUNT(eb.booking_id) AS request_count,
              COALESCE(SUM(eb.quantity), 0) AS total_units_requested
       FROM equipment e
       LEFT JOIN equipment_bookings eb ON eb.equipment_id = e.equipment_id
       WHERE e.status <> 'inactive'
       GROUP BY e.equipment_id, e.equipment_name, e.category
       ORDER BY request_count DESC, e.equipment_name ASC
       LIMIT 8`
    );

    const [activityByDate] = await query(
      `SELECT activity_date, SUM(lab_count) AS lab_bookings, SUM(eq_count) AS equipment_bookings
       FROM (
         SELECT DATE(created_at) AS activity_date, COUNT(*) AS lab_count, 0 AS eq_count
         FROM lab_bookings
         GROUP BY DATE(created_at)
         UNION ALL
         SELECT DATE(created_at) AS activity_date, 0 AS lab_count, COUNT(*) AS eq_count
         FROM equipment_bookings
         GROUP BY DATE(created_at)
       ) combined
       GROUP BY activity_date
       ORDER BY activity_date DESC
       LIMIT 14`
    );

    const [currentlyBorrowed] = await query(
      `SELECT eb.booking_id, e.equipment_name, u.full_name AS borrower_name, u.role AS borrower_role,
              eb.quantity, eb.borrow_date, eb.expected_return_date,
              (eb.expected_return_date < CURDATE()) AS is_overdue
       FROM equipment_bookings eb
       JOIN equipment e ON eb.equipment_id = e.equipment_id
       JOIN users u ON eb.user_id = u.user_id
       WHERE eb.status = 'approved'
       ORDER BY is_overdue DESC, eb.expected_return_date ASC
       LIMIT 25`
    );

    const overdueCount = currentlyBorrowed.filter((item) => Number(item.is_overdue) === 1).length;

    return res.status(200).json({
      success: true,
      generated_at: new Date().toISOString(),
      totals: {
        lab_bookings: {
          total: Number(labTotals.total || 0),
          pending: Number(labTotals.pending || 0),
          approved: Number(labTotals.approved || 0),
          rejected: Number(labTotals.rejected || 0),
          cancelled: Number(labTotals.cancelled || 0),
        },
        equipment_bookings: {
          total: Number(eqTotals.total || 0),
          pending: Number(eqTotals.pending || 0),
          approved: Number(eqTotals.approved || 0),
          rejected: Number(eqTotals.rejected || 0),
          cancelled: Number(eqTotals.cancelled || 0),
          returned: Number(eqTotals.returned || 0),
        },
        currently_borrowed_count: currentlyBorrowed.length,
        overdue_count: overdueCount,
      },
      top_labs: topLabs.map((r) => ({ ...r, booking_count: Number(r.booking_count || 0) })),
      top_equipment: topEquipment.map((r) => ({
        ...r,
        request_count: Number(r.request_count || 0),
        total_units_requested: Number(r.total_units_requested || 0),
      })),
      activity_by_date: activityByDate.map((r) => ({
        activity_date: r.activity_date,
        lab_bookings: Number(r.lab_bookings || 0),
        equipment_bookings: Number(r.equipment_bookings || 0),
      })),
      currently_borrowed: currentlyBorrowed,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getReportSummary,
};
