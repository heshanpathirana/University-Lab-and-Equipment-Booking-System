const User = require('./schemas/User');
const { escapeRegex, toObjectId, formatDate } = require('./utils');

function serializeUser(doc, { includePassword = false } = {}) {
  if (!doc) return null;
  const user = {
    user_id: doc._id.toString(),
    full_name: doc.full_name,
    email: doc.email,
    role: doc.role,
    department: doc.department,
    account_status: doc.account_status,
    created_at: formatDate(doc.created_at),
    updated_at: formatDate(doc.updated_at),
  };
  if (includePassword) {
    user.password_hash = doc.password_hash;
  }
  return user;
}

async function findByEmail(email) {
  const normalized = String(email || '').trim().toLowerCase();
  const doc = await User.findOne({ email: normalized }).lean();
  return serializeUser(doc, { includePassword: true });
}

async function findById(userId) {
  const id = toObjectId(userId);
  if (!id) return null;
  const doc = await User.findById(id).lean();
  return serializeUser(doc);
}

async function findByIdWithPassword(userId) {
  const id = toObjectId(userId);
  if (!id) return null;
  const doc = await User.findById(id).lean();
  return serializeUser(doc, { includePassword: true });
}

async function createUser({ fullName, email, passwordHash, role = 'student', department, accountStatus = 'active' }) {
  const doc = await User.create({
    full_name: fullName,
    email: String(email).trim().toLowerCase(),
    password_hash: passwordHash,
    role,
    department,
    account_status: accountStatus,
  });
  return serializeUser(doc.toObject());
}

async function updateProfile(userId, { fullName, department }) {
  const id = toObjectId(userId);
  if (!id) return null;
  const doc = await User.findByIdAndUpdate(
    id,
    { $set: { full_name: fullName, department } },
    { new: true, runValidators: true }
  ).lean();
  return serializeUser(doc);
}

async function updatePassword(userId, passwordHash) {
  const id = toObjectId(userId);
  if (!id) return false;
  const result = await User.updateOne({ _id: id }, { $set: { password_hash: passwordHash } });
  return result.matchedCount > 0;
}

async function listUsers({ search = '', role = '', status = '', department = '', limit = 20, offset = 0 }) {
  const filter = {};

  if (search) {
    const regex = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ full_name: regex }, { email: regex }];
  }
  if (role) {
    filter.role = role;
  }
  if (status) {
    filter.account_status = status;
  }
  if (department) {
    filter.department = department;
  }

  const safeLimit = Math.min(Math.max(Number(limit) || 20, 1), 100);
  const safeOffset = Math.max(Number(offset) || 0, 0);

  const [total, docs] = await Promise.all([
    User.countDocuments(filter),
    User.find(filter)
      .sort({ created_at: -1 })
      .skip(safeOffset)
      .limit(safeLimit)
      .lean(),
  ]);

  return {
    users: docs.map((d) => serializeUser(d)),
    total,
    limit: safeLimit,
    offset: safeOffset,
  };
}

async function updateAccountStatus(userId, accountStatus) {
  const id = toObjectId(userId);
  if (!id) return null;
  const doc = await User.findByIdAndUpdate(
    id,
    { $set: { account_status: accountStatus } },
    { new: true, runValidators: true }
  ).lean();
  return serializeUser(doc);
}

async function updateUserRole(userId, role) {
  const id = toObjectId(userId);
  if (!id) return null;
  const doc = await User.findByIdAndUpdate(
    id,
    { $set: { role } },
    { new: true, runValidators: true }
  ).lean();
  return serializeUser(doc);
}

module.exports = {
  serializeUser,
  findByEmail,
  findById,
  findByIdWithPassword,
  createUser,
  updateProfile,
  updatePassword,
  listUsers,
  updateAccountStatus,
  updateUserRole,
};
