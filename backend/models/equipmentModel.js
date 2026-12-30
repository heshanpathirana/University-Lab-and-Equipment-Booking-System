const Equipment = require('./schemas/Equipment');
const EquipmentBooking = require('./schemas/EquipmentBooking');
const { escapeRegex, toObjectId, getTodayIso, formatDate } = require('./utils');

function serializeEquipment(doc, borrowedQty = 0) {
  if (!doc) return null;
  const totalQuantity = Number(doc.total_quantity || 0);
  return {
    equipment_id: doc._id.toString(),
    equipment_name: doc.equipment_name,
    category: doc.category,
    description: doc.description ?? null,
    total_quantity: totalQuantity,
    condition: doc.condition,
    location: doc.location,
    status: doc.status,
    created_at: formatDate(doc.created_at),
    updated_at: formatDate(doc.updated_at),
    available_quantity: Math.max(totalQuantity - Number(borrowedQty || 0), 0),
  };
}

async function getActiveBorrowedMap(equipmentIds) {
  if (!equipmentIds || equipmentIds.length === 0) return new Map();
  const today = getTodayIso();

  const rows = await EquipmentBooking.aggregate([
    {
      $match: {
        equipment_id: { $in: equipmentIds },
        status: 'approved',
        borrow_date: { $lte: today },
        expected_return_date: { $gte: today },
      },
    },
    {
      $group: {
        _id: '$equipment_id',
        borrowed: { $sum: '$quantity' },
      },
    },
  ]);

  const map = new Map();
  for (const row of rows) {
    map.set(row._id.toString(), Number(row.borrowed || 0));
  }
  return map;
}

async function listEquipment({ search = '', category = '', status = '', includeInactive = false, limit = 20, offset = 0 }) {
  const filter = {};

  if (search) {
    const regex = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ equipment_name: regex }, { description: regex }, { location: regex }];
  }
  if (category) {
    filter.category = category;
  }
  if (status) {
    filter.status = status;
  } else if (!includeInactive) {
    filter.status = { $ne: 'inactive' };
  }

  const safeLimit = Math.min(Math.max(Number(limit) || 20, 1), 100);
  const safeOffset = Math.max(Number(offset) || 0, 0);

  const [total, docs] = await Promise.all([
    Equipment.countDocuments(filter),
    Equipment.find(filter)
      .sort({ created_at: -1, _id: -1 })
      .skip(safeOffset)
      .limit(safeLimit)
      .lean(),
  ]);

  const borrowedMap = await getActiveBorrowedMap(docs.map((d) => d._id));

  return {
    equipment: docs.map((d) => serializeEquipment(d, borrowedMap.get(d._id.toString()) || 0)),
    total,
    limit: safeLimit,
    offset: safeOffset,
  };
}

async function getEquipmentById(equipmentId) {
  const id = toObjectId(equipmentId);
  if (!id) return null;
  const doc = await Equipment.findById(id).lean();
  if (!doc) return null;
  const borrowedMap = await getActiveBorrowedMap([doc._id]);
  return serializeEquipment(doc, borrowedMap.get(doc._id.toString()) || 0);
}

async function getCategories() {
  const categories = await Equipment.distinct('category');
  return categories.sort((a, b) => a.localeCompare(b));
}

async function createEquipment({
  equipmentName,
  category,
  description = null,
  totalQuantity,
  condition = 'good',
  location,
  status = 'available',
}) {
  const doc = await Equipment.create({
    equipment_name: equipmentName,
    category,
    description: description || null,
    total_quantity: totalQuantity,
    condition,
    location,
    status,
  });
  return serializeEquipment(doc.toObject(), 0);
}

async function updateEquipment(
  equipmentId,
  { equipmentName, category, description = null, totalQuantity, condition, location, status }
) {
  const id = toObjectId(equipmentId);
  if (!id) return null;
  const doc = await Equipment.findByIdAndUpdate(
    id,
    {
      $set: {
        equipment_name: equipmentName,
        category,
        description: description || null,
        total_quantity: totalQuantity,
        condition,
        location,
        status,
      },
    },
    { new: true, runValidators: true }
  ).lean();
  if (!doc) return null;
  const borrowedMap = await getActiveBorrowedMap([doc._id]);
  return serializeEquipment(doc, borrowedMap.get(doc._id.toString()) || 0);
}

async function deactivateEquipment(equipmentId) {
  return updateEquipmentStatus(equipmentId, 'inactive');
}

async function updateEquipmentStatus(equipmentId, status) {
  const id = toObjectId(equipmentId);
  if (!id) return null;
  const doc = await Equipment.findByIdAndUpdate(
    id,
    { $set: { status } },
    { new: true, runValidators: true }
  ).lean();
  if (!doc) return null;
  const borrowedMap = await getActiveBorrowedMap([doc._id]);
  return serializeEquipment(doc, borrowedMap.get(doc._id.toString()) || 0);
}

async function getCurrentlyBorrowedQuantity(equipmentId) {
  const id = toObjectId(equipmentId);
  if (!id) return 0;
  const today = getTodayIso();

  const rows = await EquipmentBooking.aggregate([
    {
      $match: {
        equipment_id: id,
        status: 'approved',
        expected_return_date: { $gte: today },
      },
    },
    {
      $group: {
        _id: null,
        borrowed: { $sum: '$quantity' },
      },
    },
  ]);

  return Number((rows[0] && rows[0].borrowed) || 0);
}

async function updateEquipmentQuantity(equipmentId, totalQuantity) {
  const id = toObjectId(equipmentId);
  if (!id) return null;
  const doc = await Equipment.findByIdAndUpdate(
    id,
    { $set: { total_quantity: totalQuantity } },
    { new: true, runValidators: true }
  ).lean();
  if (!doc) return null;
  const borrowedMap = await getActiveBorrowedMap([doc._id]);
  return serializeEquipment(doc, borrowedMap.get(doc._id.toString()) || 0);
}

module.exports = {
  serializeEquipment,
  getActiveBorrowedMap,
  listEquipment,
  getEquipmentById,
  getCategories,
  createEquipment,
  updateEquipment,
  updateEquipmentStatus,
  getCurrentlyBorrowedQuantity,
  updateEquipmentQuantity,
  deactivateEquipment,
};
