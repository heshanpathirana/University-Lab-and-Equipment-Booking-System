const equipmentModel = require('../models/equipmentModel');

async function listEquipment(req, res, next) {
  try {
    const page = Math.max(Number(req.query.page) || 1, 1);
    const limit = Math.min(Math.max(Number(req.query.limit) || 12, 1), 100);
    const offset = (page - 1) * limit;
    const isAdmin = req.user && req.user.role === 'admin';

    const result = await equipmentModel.listEquipment({
      search: (req.query.search || '').trim(),
      category: (req.query.category || '').trim(),
      status: (req.query.status || '').trim(),
      includeInactive: isAdmin,
      limit,
      offset,
    });

    return res.status(200).json({
      success: true,
      equipment: result.equipment,
      pagination: {
        total: result.total,
        page,
        limit: result.limit,
        totalPages: Math.max(Math.ceil(result.total / result.limit), 1),
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function getCategories(req, res, next) {
  try {
    const categories = await equipmentModel.getCategories();
    return res.status(200).json({
      success: true,
      categories,
    });
  } catch (err) {
    return next(err);
  }
}

async function getEquipmentById(req, res, next) {
  try {
    const equipmentId = Number(req.params.id);
    const item = await equipmentModel.getEquipmentById(equipmentId);

    if (!item) {
      return res.status(404).json({
        success: false,
        message: 'Equipment item not found.',
      });
    }

    if (item.status === 'inactive' && req.user.role !== 'admin') {
      return res.status(404).json({
        success: false,
        message: 'Equipment item not found.',
      });
    }

    return res.status(200).json({
      success: true,
      equipment: item,
    });
  } catch (err) {
    return next(err);
  }
}

async function createEquipment(req, res, next) {
  try {
    const { equipment_name, category, description, total_quantity, condition, location, status } = req.body;
    const item = await equipmentModel.createEquipment({
      equipmentName: equipment_name,
      category,
      description,
      totalQuantity: total_quantity,
      condition: condition || 'good',
      location,
      status: status || 'available',
    });

    return res.status(201).json({
      success: true,
      message: 'Equipment added successfully.',
      equipment: item,
    });
  } catch (err) {
    return next(err);
  }
}

async function updateEquipment(req, res, next) {
  try {
    const equipmentId = Number(req.params.id);
    const existing = await equipmentModel.getEquipmentById(equipmentId);
    if (!existing) {
      return res.status(404).json({
        success: false,
        message: 'Equipment item not found.',
      });
    }

    const { equipment_name, category, description, total_quantity, condition, location, status } = req.body;
    const currentlyBorrowed = await equipmentModel.getCurrentlyBorrowedQuantity(equipmentId);
    if (total_quantity < currentlyBorrowed) {
      return res.status(400).json({
        success: false,
        message: `Total quantity cannot be less than the ${currentlyBorrowed} unit(s) currently reserved/borrowed.`,
      });
    }

    const item = await equipmentModel.updateEquipment(equipmentId, {
      equipmentName: equipment_name,
      category,
      description,
      totalQuantity: total_quantity,
      condition: condition || existing.condition,
      location,
      status: status || existing.status,
    });

    return res.status(200).json({
      success: true,
      message: 'Equipment updated successfully.',
      equipment: item,
    });
  } catch (err) {
    return next(err);
  }
}

async function updateEquipmentStatus(req, res, next) {
  try {
    const equipmentId = Number(req.params.id);
    const { status } = req.body;
    const item = await equipmentModel.updateEquipmentStatus(equipmentId, status);
    if (!item) {
      return res.status(404).json({
        success: false,
        message: 'Equipment item not found.',
      });
    }

    return res.status(200).json({
      success: true,
      message: `Equipment status updated to ${status}.`,
      equipment: item,
    });
  } catch (err) {
    return next(err);
  }
}

async function updateEquipmentQuantity(req, res, next) {
  try {
    const equipmentId = Number(req.params.id);
    const existing = await equipmentModel.getEquipmentById(equipmentId);
    if (!existing) {
      return res.status(404).json({
        success: false,
        message: 'Equipment item not found.',
      });
    }

    const { total_quantity } = req.body;
    const currentlyBorrowed = await equipmentModel.getCurrentlyBorrowedQuantity(equipmentId);
    if (total_quantity < currentlyBorrowed) {
      return res.status(400).json({
        success: false,
        message: `Total quantity cannot be less than the ${currentlyBorrowed} unit(s) currently reserved/borrowed.`,
      });
    }

    const item = await equipmentModel.updateEquipmentQuantity(equipmentId, total_quantity);
    return res.status(200).json({
      success: true,
      message: 'Equipment quantity updated successfully.',
      equipment: item,
    });
  } catch (err) {
    return next(err);
  }
}

async function deactivateEquipment(req, res, next) {
  try {
    const equipmentId = Number(req.params.id);
    const item = await equipmentModel.deactivateEquipment(equipmentId);
    if (!item) {
      return res.status(404).json({
        success: false,
        message: 'Equipment item not found.',
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Equipment deactivated successfully.',
      equipment: item,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listEquipment,
  getCategories,
  getEquipmentById,
  createEquipment,
  updateEquipment,
  updateEquipmentStatus,
  updateEquipmentQuantity,
  deactivateEquipment,
};
