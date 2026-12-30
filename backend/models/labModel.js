const Laboratory = require('./schemas/Laboratory');
const { escapeRegex, toObjectId, formatDate } = require('./utils');

function serializeLab(doc) {
  if (!doc) return null;
  return {
    lab_id: doc._id.toString(),
    lab_name: doc.lab_name,
    department: doc.department,
    location: doc.location,
    capacity: doc.capacity,
    description: doc.description ?? null,
    image_url: doc.image_url ?? null,
    status: doc.status,
    created_at: formatDate(doc.created_at),
    updated_at: formatDate(doc.updated_at),
  };
}

async function listLabs({ search = '', department = '', status = '', includeInactive = false, limit = 20, offset = 0 }) {
  const filter = {};

  if (search) {
    const regex = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ lab_name: regex }, { location: regex }, { description: regex }];
  }
  if (department) {
    filter.department = department;
  }
  if (status) {
    filter.status = status;
  } else if (!includeInactive) {
    filter.status = { $ne: 'inactive' };
  }

  const safeLimit = Math.min(Math.max(Number(limit) || 20, 1), 100);
  const safeOffset = Math.max(Number(offset) || 0, 0);

  const [total, docs] = await Promise.all([
    Laboratory.countDocuments(filter),
    Laboratory.find(filter)
      .sort({ created_at: -1, _id: -1 })
      .skip(safeOffset)
      .limit(safeLimit)
      .lean(),
  ]);

  return {
    labs: docs.map(serializeLab),
    total,
    limit: safeLimit,
    offset: safeOffset,
  };
}

async function getLabById(labId) {
  const id = toObjectId(labId);
  if (!id) return null;
  const doc = await Laboratory.findById(id).lean();
  return serializeLab(doc);
}

async function getDepartments() {
  const departments = await Laboratory.distinct('department');
  return departments.sort((a, b) => a.localeCompare(b));
}

async function createLab({ labName, department, location, capacity, description = null, imageUrl = null, status = 'available' }) {
  const doc = await Laboratory.create({
    lab_name: labName,
    department,
    location,
    capacity,
    description: description || null,
    image_url: imageUrl || null,
    status,
  });
  return serializeLab(doc.toObject());
}

async function updateLab(labId, { labName, department, location, capacity, description = null, imageUrl = null, status }) {
  const id = toObjectId(labId);
  if (!id) return null;
  const doc = await Laboratory.findByIdAndUpdate(
    id,
    {
      $set: {
        lab_name: labName,
        department,
        location,
        capacity,
        description: description || null,
        image_url: imageUrl || null,
        status,
      },
    },
    { new: true, runValidators: true }
  ).lean();
  return serializeLab(doc);
}

async function deactivateLab(labId) {
  return updateLabStatus(labId, 'inactive');
}

async function updateLabStatus(labId, status) {
  const id = toObjectId(labId);
  if (!id) return null;
  const doc = await Laboratory.findByIdAndUpdate(
    id,
    { $set: { status } },
    { new: true, runValidators: true }
  ).lean();
  return serializeLab(doc);
}

module.exports = {
  serializeLab,
  listLabs,
  getLabById,
  getDepartments,
  createLab,
  updateLab,
  updateLabStatus,
  deactivateLab,
};
