const Laboratory = require('../models/schemas/Laboratory');
const Equipment = require('../models/schemas/Equipment');
const LabBooking = require('../models/schemas/LabBooking');
const EquipmentBooking = require('../models/schemas/EquipmentBooking');
const { getTodayIso } = require('../models/utils');

function countByStatus(rows) {
  const counts = { total: 0, pending: 0, approved: 0, rejected: 0, cancelled: 0, returned: 0 };
  for (const row of rows) {
    const count = Number(row.count || 0);
    counts.total += count;
    if (row._id in counts) {
      counts[row._id] = count;
    }
  }
  return counts;
}

/**
 * GET /api/reports/summary
 * Administrator-only analytics report generated directly from MongoDB.
 */
async function getReportSummary(req, res, next) {
  try {
    const today = getTodayIso();

    const [
      labTotalsAgg,
      eqTotalsAgg,
      topLabsDocs,
      topEquipmentDocs,
      labActivityAgg,
      eqActivityAgg,
      borrowedDocs,
    ] = await Promise.all([
      LabBooking.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
      EquipmentBooking.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
      Laboratory.aggregate([
        { $match: { status: { $ne: 'inactive' } } },
        {
          $lookup: {
            from: 'lab_bookings',
            localField: '_id',
            foreignField: 'lab_id',
            as: 'bookings',
          },
        },
        {
          $project: {
            lab_name: 1,
            department: 1,
            booking_count: { $size: '$bookings' },
          },
        },
        { $sort: { booking_count: -1, lab_name: 1 } },
        { $limit: 8 },
      ]),
      Equipment.aggregate([
        { $match: { status: { $ne: 'inactive' } } },
        {
          $lookup: {
            from: 'equipment_bookings',
            localField: '_id',
            foreignField: 'equipment_id',
            as: 'bookings',
          },
        },
        {
          $project: {
            equipment_name: 1,
            category: 1,
            request_count: { $size: '$bookings' },
            total_units_requested: { $sum: '$bookings.quantity' },
          },
        },
        { $sort: { request_count: -1, equipment_name: 1 } },
        { $limit: 8 },
      ]),
      LabBooking.aggregate([
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$created_at' } },
            count: { $sum: 1 },
          },
        },
      ]),
      EquipmentBooking.aggregate([
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$created_at' } },
            count: { $sum: 1 },
          },
        },
      ]),
      EquipmentBooking.find({ status: 'approved' })
        .populate('equipment_id', 'equipment_name')
        .populate('user_id', 'full_name role')
        .lean(),
    ]);

    const labTotals = countByStatus(labTotalsAgg);
    const eqTotals = countByStatus(eqTotalsAgg);

    const activityMap = new Map();
    for (const row of labActivityAgg) {
      if (!row._id) continue;
      activityMap.set(row._id, {
        activity_date: row._id,
        lab_bookings: Number(row.count || 0),
        equipment_bookings: 0,
      });
    }
    for (const row of eqActivityAgg) {
      if (!row._id) continue;
      const existing = activityMap.get(row._id) || {
        activity_date: row._id,
        lab_bookings: 0,
        equipment_bookings: 0,
      };
      existing.equipment_bookings = Number(row.count || 0);
      activityMap.set(row._id, existing);
    }

    const activityByDate = Array.from(activityMap.values())
      .sort((a, b) => b.activity_date.localeCompare(a.activity_date))
      .slice(0, 14);

    const currentlyBorrowed = borrowedDocs
      .map((eb) => ({
        booking_id: eb._id.toString(),
        equipment_name: eb.equipment_id ? eb.equipment_id.equipment_name : null,
        borrower_name: eb.user_id ? eb.user_id.full_name : null,
        borrower_role: eb.user_id ? eb.user_id.role : null,
        quantity: eb.quantity,
        borrow_date: eb.borrow_date,
        expected_return_date: eb.expected_return_date,
        is_overdue: eb.expected_return_date < today ? 1 : 0,
      }))
      .sort((a, b) => {
        if (b.is_overdue !== a.is_overdue) return b.is_overdue - a.is_overdue;
        return String(a.expected_return_date).localeCompare(String(b.expected_return_date));
      })
      .slice(0, 25);

    const overdueCount = currentlyBorrowed.filter((item) => item.is_overdue === 1).length;

    return res.status(200).json({
      success: true,
      generated_at: new Date().toISOString(),
      totals: {
        lab_bookings: {
          total: labTotals.total,
          pending: labTotals.pending,
          approved: labTotals.approved,
          rejected: labTotals.rejected,
          cancelled: labTotals.cancelled,
        },
        equipment_bookings: {
          total: eqTotals.total,
          pending: eqTotals.pending,
          approved: eqTotals.approved,
          rejected: eqTotals.rejected,
          cancelled: eqTotals.cancelled,
          returned: eqTotals.returned,
        },
        currently_borrowed_count: currentlyBorrowed.length,
        overdue_count: overdueCount,
      },
      top_labs: topLabsDocs.map((r) => ({
        lab_id: r._id.toString(),
        lab_name: r.lab_name,
        department: r.department,
        booking_count: Number(r.booking_count || 0),
      })),
      top_equipment: topEquipmentDocs.map((r) => ({
        equipment_id: r._id.toString(),
        equipment_name: r.equipment_name,
        category: r.category,
        request_count: Number(r.request_count || 0),
        total_units_requested: Number(r.total_units_requested || 0),
      })),
      activity_by_date: activityByDate,
      currently_borrowed: currentlyBorrowed,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getReportSummary,
};
