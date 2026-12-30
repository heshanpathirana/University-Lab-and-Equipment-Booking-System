const labModel = require('../models/labModel');

async function listLabs(req, res, next) {
  try {
    const page = Math.max(Number(req.query.page) || 1, 1);
    const limit = Math.min(Math.max(Number(req.query.limit) || 12, 1), 100);
    const offset = (page - 1) * limit;
    const isAdmin = req.user && req.user.role === 'admin';

    const result = await labModel.listLabs({
      search: (req.query.search || '').trim(),
      department: (req.query.department || '').trim(),
      status: (req.query.status || '').trim(),
      includeInactive: isAdmin,
      limit,
      offset,
    });

    return res.status(200).json({
      success: true,
      labs: result.labs,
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

async function getDepartments(req, res, next) {
  try {
    const departments = await labModel.getDepartments();
    return res.status(200).json({
      success: true,
      departments,
    });
  } catch (err) {
    return next(err);
  }
}

async function getLabById(req, res, next) {
  try {
    const labId = Number(req.params.id);
    const lab = await labModel.getLabById(labId);

    if (!lab) {
      return res.status(404).json({
        success: false,
        message: 'Laboratory not found.',
      });
    }

    if (lab.status === 'inactive' && req.user.role !== 'admin') {
      return res.status(404).json({
        success: false,
        message: 'Laboratory not found.',
      });
    }

    return res.status(200).json({
      success: true,
      lab,
    });
  } catch (err) {
    return next(err);
  }
}

async function createLab(req, res, next) {
  try {
    const { lab_name, department, location, capacity, description, image_url, status } = req.body;
    const lab = await labModel.createLab({
      labName: lab_name,
      department,
      location,
      capacity,
      description,
      imageUrl: image_url,
      status: status || 'available',
    });

    return res.status(201).json({
      success: true,
      message: 'Laboratory added successfully.',
      lab,
    });
  } catch (err) {
    return next(err);
  }
}

async function updateLab(req, res, next) {
  try {
    const labId = Number(req.params.id);
    const existing = await labModel.getLabById(labId);
    if (!existing) {
      return res.status(404).json({
        success: false,
        message: 'Laboratory not found.',
      });
    }

    const { lab_name, department, location, capacity, description, image_url, status } = req.body;
    const lab = await labModel.updateLab(labId, {
      labName: lab_name,
      department,
      location,
      capacity,
      description,
      imageUrl: image_url,
      status: status || existing.status,
    });

    return res.status(200).json({
      success: true,
      message: 'Laboratory updated successfully.',
      lab,
    });
  } catch (err) {
    return next(err);
  }
}

async function updateLabStatus(req, res, next) {
  try {
    const labId = Number(req.params.id);
    const { status } = req.body;
    const lab = await labModel.updateLabStatus(labId, status);
    if (!lab) {
      return res.status(404).json({
        success: false,
        message: 'Laboratory not found.',
      });
    }

    return res.status(200).json({
      success: true,
      message: `Laboratory status updated to ${status}.`,
      lab,
    });
  } catch (err) {
    return next(err);
  }
}

async function deactivateLab(req, res, next) {
  try {
    const labId = Number(req.params.id);
    const lab = await labModel.deactivateLab(labId);
    if (!lab) {
      return res.status(404).json({
        success: false,
        message: 'Laboratory not found.',
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Laboratory deactivated successfully.',
      lab,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listLabs,
  getDepartments,
  getLabById,
  createLab,
  updateLab,
  updateLabStatus,
  deactivateLab,
};
