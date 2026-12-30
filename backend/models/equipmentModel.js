const { query } = require('../config/db');

const EQUIPMENT_SELECT = `
  e.equipment_id,
  e.equipment_name,
  e.category,
  e.description,
  e.total_quantity,
  e.\`condition\`,
  e.location,
  e.status,
  e.created_at,
  e.updated_at,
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
`;

async function listEquipment({ search = '', category = '', status = '', includeInactive = false, limit = 20, offset = 0 }) {
  const conditions = [];
  const params = [];

  if (search) {
    conditions.push('(e.equipment_name LIKE ? OR e.description LIKE ? OR e.location LIKE ?)');
    const pattern = `%${search}%`;
    params.push(pattern, pattern, pattern);
  }
  if (category) {
    conditions.push('e.category = ?');
    params.push(category);
  }
  if (status) {
    conditions.push('e.status = ?');
    params.push(status);
  } else if (!includeInactive) {
    conditions.push("e.status <> 'inactive'");
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const safeLimit = Math.min(Math.max(Number(limit) || 20, 1), 100);
  const safeOffset = Math.max(Number(offset) || 0, 0);

  const [countRows] = await query(
    `SELECT COUNT(*) AS total FROM equipment e ${whereClause}`,
    params
  );

  const [rows] = await query(
    `SELECT ${EQUIPMENT_SELECT}
     FROM equipment e
     ${whereClause}
     ORDER BY e.created_at DESC, e.equipment_id DESC
     LIMIT ${safeLimit} OFFSET ${safeOffset}`,
    params
  );

  return {
    equipment: rows,
    total: Number(countRows[0].total),
    limit: safeLimit,
    offset: safeOffset,
  };
}

async function getEquipmentById(equipmentId) {
  const [rows] = await query(
    `SELECT ${EQUIPMENT_SELECT}
     FROM equipment e
     WHERE e.equipment_id = ?
     LIMIT 1`,
    [equipmentId]
  );
  return rows[0] || null;
}

async function getCategories() {
  const [rows] = await query(
    `SELECT DISTINCT category
     FROM equipment
     ORDER BY category ASC`
  );
  return rows.map((r) => r.category);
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
  const [result] = await query(
    `INSERT INTO equipment (equipment_name, category, description, total_quantity, \`condition\`, location, status)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [equipmentName, category, description || null, totalQuantity, condition, location, status]
  );
  return getEquipmentById(result.insertId);
}

async function updateEquipment(
  equipmentId,
  { equipmentName, category, description = null, totalQuantity, condition, location, status }
) {
  const [result] = await query(
    `UPDATE equipment
     SET equipment_name = ?,
         category = ?,
         description = ?,
         total_quantity = ?,
         \`condition\` = ?,
         location = ?,
         status = ?
     WHERE equipment_id = ?`,
    [equipmentName, category, description || null, totalQuantity, condition, location, status, equipmentId]
  );
  if (result.affectedRows === 0) return null;
  return getEquipmentById(equipmentId);
}

async function deactivateEquipment(equipmentId) {
  const [result] = await query(
    `UPDATE equipment
     SET status = 'inactive'
     WHERE equipment_id = ?`,
    [equipmentId]
  );
  if (result.affectedRows === 0) return null;
  return getEquipmentById(equipmentId);
}

async function updateEquipmentStatus(equipmentId, status) {
  const [result] = await query(
    `UPDATE equipment
     SET status = ?
     WHERE equipment_id = ?`,
    [status, equipmentId]
  );
  if (result.affectedRows === 0) return null;
  return getEquipmentById(equipmentId);
}

async function getCurrentlyBorrowedQuantity(equipmentId) {
  const [rows] = await query(
    `SELECT COALESCE(SUM(quantity), 0) AS borrowed
     FROM equipment_bookings
     WHERE equipment_id = ?
       AND status = 'approved'
       AND expected_return_date >= CURDATE()`,
    [equipmentId]
  );
  return Number((rows[0] && rows[0].borrowed) || 0);
}

async function updateEquipmentQuantity(equipmentId, totalQuantity) {
  const [result] = await query(
    `UPDATE equipment
     SET total_quantity = ?
     WHERE equipment_id = ?`,
    [totalQuantity, equipmentId]
  );
  if (result.affectedRows === 0) return null;
  return getEquipmentById(equipmentId);
}

module.exports = {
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
