const { query } = require('../config/db');

const LAB_COLUMNS = `
  lab_id,
  lab_name,
  department,
  location,
  capacity,
  description,
  image_url,
  status,
  created_at,
  updated_at
`;

async function listLabs({ search = '', department = '', status = '', includeInactive = false, limit = 20, offset = 0 }) {
  const conditions = [];
  const params = [];

  if (search) {
    conditions.push('(lab_name LIKE ? OR location LIKE ? OR description LIKE ?)');
    const pattern = `%${search}%`;
    params.push(pattern, pattern, pattern);
  }
  if (department) {
    conditions.push('department = ?');
    params.push(department);
  }
  if (status) {
    conditions.push('status = ?');
    params.push(status);
  } else if (!includeInactive) {
    conditions.push("status <> 'inactive'");
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const safeLimit = Math.min(Math.max(Number(limit) || 20, 1), 100);
  const safeOffset = Math.max(Number(offset) || 0, 0);

  const [countRows] = await query(
    `SELECT COUNT(*) AS total FROM laboratories ${whereClause}`,
    params
  );

  const [rows] = await query(
    `SELECT ${LAB_COLUMNS}
     FROM laboratories
     ${whereClause}
     ORDER BY created_at DESC, lab_id DESC
     LIMIT ${safeLimit} OFFSET ${safeOffset}`,
    params
  );

  return {
    labs: rows,
    total: Number(countRows[0].total),
    limit: safeLimit,
    offset: safeOffset,
  };
}

async function getLabById(labId) {
  const [rows] = await query(
    `SELECT ${LAB_COLUMNS}
     FROM laboratories
     WHERE lab_id = ?
     LIMIT 1`,
    [labId]
  );
  return rows[0] || null;
}

async function getDepartments() {
  const [rows] = await query(
    `SELECT DISTINCT department
     FROM laboratories
     ORDER BY department ASC`
  );
  return rows.map((r) => r.department);
}

async function createLab({ labName, department, location, capacity, description = null, imageUrl = null, status = 'available' }) {
  const [result] = await query(
    `INSERT INTO laboratories (lab_name, department, location, capacity, description, image_url, status)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [labName, department, location, capacity, description || null, imageUrl || null, status]
  );
  return getLabById(result.insertId);
}

async function updateLab(labId, { labName, department, location, capacity, description = null, imageUrl = null, status }) {
  const [result] = await query(
    `UPDATE laboratories
     SET lab_name = ?,
         department = ?,
         location = ?,
         capacity = ?,
         description = ?,
         image_url = ?,
         status = ?
     WHERE lab_id = ?`,
    [labName, department, location, capacity, description || null, imageUrl || null, status, labId]
  );
  if (result.affectedRows === 0) return null;
  return getLabById(labId);
}

async function deactivateLab(labId) {
  const [result] = await query(
    `UPDATE laboratories
     SET status = 'inactive'
     WHERE lab_id = ?`,
    [labId]
  );
  if (result.affectedRows === 0) return null;
  return getLabById(labId);
}

async function updateLabStatus(labId, status) {
  const [result] = await query(
    `UPDATE laboratories
     SET status = ?
     WHERE lab_id = ?`,
    [status, labId]
  );
  if (result.affectedRows === 0) return null;
  return getLabById(labId);
}

module.exports = {
  listLabs,
  getLabById,
  getDepartments,
  createLab,
  updateLab,
  updateLabStatus,
  deactivateLab,
};
