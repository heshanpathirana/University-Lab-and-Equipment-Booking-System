const User = require('../models/schemas/User');
const Laboratory = require('../models/schemas/Laboratory');
const Equipment = require('../models/schemas/Equipment');
const LabBooking = require('../models/schemas/LabBooking');
const EquipmentBooking = require('../models/schemas/EquipmentBooking');
const { getActiveBorrowedMap } = require('../models/equipmentModel');
const { toObjectId, getTodayIso, formatDate } = require('../models/utils');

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
 * GET /api/dashboard/public-summary
 * Public aggregate counts for the landing page (no private user data).
 */
async function getPublicSummary(req, res, next) {
  try {
    const [availableLabs, departments, eqAgg] = await Promise.all([
      Laboratory.countDocuments({ status: 'available' }),
      Laboratory.distinct('department', { status: 'available' }),
      Equipment.aggregate([
        { $match: { status: 'available' } },
        {
          $group: {
            _id: null,
            equipment_types: { $sum: 1 },
            equipment_units: { $sum: '$total_quantity' },
          },
        },
      ]),
    ]);

    const equipment = eqAgg[0] || { equipment_types: 0, equipment_units: 0 };

    return res.status(200).json({
      success: true,
      summary: {
        available_labs: availableLabs,
        departments: departments.length,
        equipment_types: Number(equipment.equipment_types || 0),
        equipment_units: Number(equipment.equipment_units || 0),
      },
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/dashboard/stats
 * Role-aware dashboard statistics directly from MongoDB.
 */
async function getDashboardStats(req, res, next) {
  try {
    if (req.user.role === 'admin') {
      const [
        totalUsers,
        labStatsAgg,
        eqStatsAgg,
        labBookingAgg,
        eqBookingAgg,
        recentLabDocs,
        recentEqDocs,
        labSummaryDocs,
        equipmentSummaryDocs,
      ] = await Promise.all([
        User.countDocuments({ account_status: 'active' }),
        Laboratory.aggregate([
          { $match: { status: { $ne: 'inactive' } } },
          {
            $group: {
              _id: null,
              total_labs: { $sum: 1 },
              available_labs: {
                $sum: { $cond: [{ $eq: ['$status', 'available'] }, 1, 0] },
              },
            },
          },
        ]),
        Equipment.aggregate([
          { $match: { status: { $ne: 'inactive' } } },
          {
            $group: {
              _id: null,
              total_equipment_items: { $sum: 1 },
              total_equipment_units: { $sum: '$total_quantity' },
            },
          },
        ]),
        LabBooking.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
        EquipmentBooking.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
        LabBooking.find()
          .populate('lab_id', 'lab_name')
          .populate('user_id', 'full_name role')
          .sort({ created_at: -1 })
          .limit(8)
          .lean(),
        EquipmentBooking.find()
          .populate('equipment_id', 'equipment_name')
          .populate('user_id', 'full_name role')
          .sort({ created_at: -1 })
          .limit(8)
          .lean(),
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
              capacity: 1,
              status: 1,
              total_bookings: { $size: '$bookings' },
            },
          },
          { $sort: { total_bookings: -1, lab_name: 1 } },
          { $limit: 6 },
        ]),
        Equipment.find({ status: { $ne: 'inactive' } })
          .sort({ equipment_name: 1 })
          .limit(6)
          .lean(),
      ]);

      const labStats = labStatsAgg[0] || { total_labs: 0, available_labs: 0 };
      const eqStats = eqStatsAgg[0] || { total_equipment_items: 0, total_equipment_units: 0 };
      const labCounts = countByStatus(labBookingAgg);
      const eqCounts = countByStatus(eqBookingAgg);

      const recentBookings = [
        ...recentLabDocs.map((lb) => ({
          booking_id: lb._id.toString(),
          booking_type: 'lab',
          resource_name: lb.lab_id ? lb.lab_id.lab_name : null,
          requester_name: lb.user_id ? lb.user_id.full_name : null,
          requester_role: lb.user_id ? lb.user_id.role : null,
          start_date: lb.booking_date,
          start_time: lb.start_time,
          end_time: lb.end_time,
          quantity: null,
          status: lb.status,
          created_at: formatDate(lb.created_at),
        })),
        ...recentEqDocs.map((eb) => ({
          booking_id: eb._id.toString(),
          booking_type: 'equipment',
          resource_name: eb.equipment_id ? eb.equipment_id.equipment_name : null,
          requester_name: eb.user_id ? eb.user_id.full_name : null,
          requester_role: eb.user_id ? eb.user_id.role : null,
          start_date: eb.borrow_date,
          start_time: null,
          end_time: null,
          quantity: eb.quantity,
          status: eb.status,
          created_at: formatDate(eb.created_at),
        })),
      ]
        .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
        .slice(0, 8);

      const labSummary = labSummaryDocs.map((l) => ({
        lab_id: l._id.toString(),
        lab_name: l.lab_name,
        department: l.department,
        capacity: l.capacity,
        status: l.status,
        total_bookings: Number(l.total_bookings || 0),
      }));

      const borrowedMap = await getActiveBorrowedMap(equipmentSummaryDocs.map((e) => e._id));
      const equipmentSummary = equipmentSummaryDocs.map((e) => ({
        equipment_id: e._id.toString(),
        equipment_name: e.equipment_name,
        category: e.category,
        total_quantity: Number(e.total_quantity || 0),
        status: e.status,
        available_quantity: Math.max(
          Number(e.total_quantity || 0) - (borrowedMap.get(e._id.toString()) || 0),
          0
        ),
      }));

      return res.status(200).json({
        success: true,
        role: 'admin',
        stats: {
          total_users: totalUsers,
          total_labs: Number(labStats.total_labs || 0),
          available_labs: Number(labStats.available_labs || 0),
          total_equipment_items: Number(eqStats.total_equipment_items || 0),
          total_equipment_units: Number(eqStats.total_equipment_units || 0),
          pending_requests: labCounts.pending + eqCounts.pending,
          approved_bookings: labCounts.approved + eqCounts.approved,
          rejected_bookings: labCounts.rejected + eqCounts.rejected,
        },
        recent_bookings: recentBookings,
        lab_summary: labSummary,
        equipment_summary: equipmentSummary,
      });
    }

    // Student / Lecturer dashboard stats
    const userObjId = toObjectId(req.user.user_id);
    const today = getTodayIso();

    const [
      myLabAgg,
      myEqAgg,
      recentLabDocs,
      recentEqDocs,
      upcomingLabDocs,
      upcomingEqDocs,
      recentLabItems,
      availableEquipmentDocs,
    ] = await Promise.all([
      LabBooking.aggregate([
        { $match: { user_id: userObjId } },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
      EquipmentBooking.aggregate([
        { $match: { user_id: userObjId } },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
      LabBooking.find({ user_id: userObjId })
        .populate('lab_id', 'lab_name')
        .sort({ created_at: -1 })
        .limit(6)
        .lean(),
      EquipmentBooking.find({ user_id: userObjId })
        .populate('equipment_id', 'equipment_name')
        .sort({ created_at: -1 })
        .limit(6)
        .lean(),
      LabBooking.find({ user_id: userObjId, status: 'approved', booking_date: { $gte: today } })
        .populate('lab_id', 'lab_name')
        .sort({ booking_date: 1 })
        .limit(5)
        .lean(),
      EquipmentBooking.find({
        user_id: userObjId,
        status: 'approved',
        expected_return_date: { $gte: today },
      })
        .populate('equipment_id', 'equipment_name')
        .sort({ borrow_date: 1 })
        .limit(5)
        .lean(),
      Laboratory.find({ status: { $ne: 'inactive' } })
        .sort({ created_at: -1, _id: -1 })
        .limit(4)
        .lean(),
      Equipment.find({ status: 'available' })
        .sort({ created_at: -1, _id: -1 })
        .limit(5)
        .lean(),
    ]);

    const myLabCounts = countByStatus(myLabAgg);
    const myEqCounts = countByStatus(myEqAgg);

    const recentBookings = [
      ...recentLabDocs.map((lb) => ({
        booking_id: lb._id.toString(),
        booking_type: 'lab',
        resource_name: lb.lab_id ? lb.lab_id.lab_name : null,
        start_date: lb.booking_date,
        start_time: lb.start_time,
        end_time: lb.end_time,
        quantity: null,
        status: lb.status,
        created_at: formatDate(lb.created_at),
      })),
      ...recentEqDocs.map((eb) => ({
        booking_id: eb._id.toString(),
        booking_type: 'equipment',
        resource_name: eb.equipment_id ? eb.equipment_id.equipment_name : null,
        start_date: eb.borrow_date,
        start_time: null,
        end_time: null,
        quantity: eb.quantity,
        status: eb.status,
        created_at: formatDate(eb.created_at),
      })),
    ]
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
      .slice(0, 6);

    const upcomingBookings = [
      ...upcomingLabDocs.map((lb) => ({
        booking_id: lb._id.toString(),
        booking_type: 'lab',
        resource_name: lb.lab_id ? lb.lab_id.lab_name : null,
        start_date: lb.booking_date,
        start_time: lb.start_time,
        end_time: lb.end_time,
        quantity: null,
        status: lb.status,
      })),
      ...upcomingEqDocs.map((eb) => ({
        booking_id: eb._id.toString(),
        booking_type: 'equipment',
        resource_name: eb.equipment_id ? eb.equipment_id.equipment_name : null,
        start_date: eb.borrow_date,
        start_time: null,
        end_time: null,
        quantity: eb.quantity,
        status: eb.status,
      })),
    ]
      .sort((a, b) => String(a.start_date).localeCompare(String(b.start_date)))
      .slice(0, 5);

    const recentLabs = recentLabItems.map((l) => ({
      lab_id: l._id.toString(),
      lab_name: l.lab_name,
      department: l.department,
      location: l.location,
      capacity: l.capacity,
      status: l.status,
    }));

    const borrowedMap = await getActiveBorrowedMap(availableEquipmentDocs.map((e) => e._id));
    const availableEquipment = availableEquipmentDocs.map((e) => ({
      equipment_id: e._id.toString(),
      equipment_name: e.equipment_name,
      category: e.category,
      total_quantity: Number(e.total_quantity || 0),
      condition: e.condition,
      location: e.location,
      status: e.status,
      available_quantity: Math.max(
        Number(e.total_quantity || 0) - (borrowedMap.get(e._id.toString()) || 0),
        0
      ),
    }));

    return res.status(200).json({
      success: true,
      role: req.user.role,
      stats: {
        total_requests: myLabCounts.total + myEqCounts.total,
        pending_requests: myLabCounts.pending + myEqCounts.pending,
        approved_requests: myLabCounts.approved + myEqCounts.approved,
        rejected_requests: myLabCounts.rejected + myEqCounts.rejected,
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
