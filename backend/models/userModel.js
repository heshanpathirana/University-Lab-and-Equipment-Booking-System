const { query } = require('../config/db');

const PUBLIC_USER_COLUMNS = `
  user_id,
  full_name,
  email,
  role,
  department,
  account_status,
  created_at,
  updated_at
`;

async function findByEmail(email) {
  const [rows] = await query(
    `SELECT ${PUBLIC_USER_COLUMNS}, password_hash
     FROM users
     WHERE email = ?
     LIMIT 1`,
    [email]
  );
  return rows[0] || null;
}

async function findById(userId) {
  const [rows] = await query(
    `SELECT ${PUBLIC_USER_COLUMNS}
     FROM users
     WHERE user_id = ?
     LIMIT 1`,
    [userId]
  );
  return rows[0] || null;
}

async function findByIdWithPassword(userId) {
  const [rows] = await query(
    `SELECT ${PUBLIC_USER_COLUMNS}, password_hash
     FROM users
     WHERE user_id = ?
     LIMIT 1`,
    [userId]
  );
  return rows[0] || null;
}

async function createUser({ fullName, email, passwordHash, role = 'student', department, accountStatus = 'active' }) {
  const [result] = await query(
    `INSERT INTO users (full_name, email, password_hash, role, department, account_status)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [fullName, email, passwordHash, role, department, accountStatus]
  );
  return findById(result.insertId);
}

async function updateProfile(userId, { fullName, department }) {
  await query(
    `UPDATE users
     SET full_name = ?, department = ?
     WHERE user_id = ?`,
    [fullName, department, userId]
  );
  return findById(userId);
}

async function updatePassword(userId, passwordHash) {
  const [result] = await query(
    `UPDATE users
     SET password_hash = ?
     WHERE user_id = ?`,
    [passwordHash, userId]
  );
  return result.affectedRows > 0;
}

async function listUsers({ search = '', role = '', status = '', department = '', limit = 20, offset = 0 }) {
  const conditions = [];
  const params = [];

  if (search) {
    conditions.push('(full_name LIKE ? OR email LIKE ?)');
    const pattern = `%${search}%`;
    params.push(pattern, pattern);
  }
  if (role) {
    conditions.push('role = ?');
    params.push(role);
  }
  if (status) {
    conditions.push('account_status = ?');
    params.push(status);
  }
  if (department) {
    conditions.push('department = ?');
    params.push(department);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const [countRows] = await query(
    `SELECT COUNT(*) AS total FROM users ${whereClause}`,
    params
  );

  // Use safe bounded integers for LIMIT and OFFSET
  const safeLimit = Math.min(Math.max(Number(limit) || 20, 1), 100);
  const safeOffset = Math.max(Number(offset) || 0, 0);

  const [rows] = await query(
    `SELECT ${PUBLIC_USER_COLUMNS}
     FROM users
     ${whereClause}
     ORDER BY created_at DESC
     LIMIT ${safeLimit} OFFSET ${safeOffset}`,
    params
  );

  return {
    users: rows,
    total: Number(countRows[0].total),
    limit: safeLimit,
    offset: safeOffset,
  };
}

async function updateAccountStatus(userId, accountStatus) {
  const [result] = await query(
    `UPDATE users
     SET account_status = ?
     WHERE user_id = ?`,
    [accountStatus, userId]
  );
  if (result.affectedRows === 0) {
    return null;
  }
  return findById(userId);
}

async function updateUserRole(userId, role) {
  const [result] = await query(
    `UPDATE users
     SET role = ?
     WHERE user_id = ?`,
    [role, userId]
  );
  if (result.affectedRows === 0) {
    return null;
  }
  return findById(userId);
}

module.exports = {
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
