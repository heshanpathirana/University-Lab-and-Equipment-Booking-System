const bcrypt = require('bcrypt');
const userModel = require('../models/userModel');

const SALT_ROUNDS = 12;

/**
 * GET /api/admin/users
 * List users with optional search, role, status, department filters and pagination.
 */
async function listUsers(req, res, next) {
  try {
    const page = Math.max(Number(req.query.page) || 1, 1);
    const limit = Math.min(Math.max(Number(req.query.limit) || 20, 1), 100);
    const offset = (page - 1) * limit;

    const result = await userModel.listUsers({
      search: (req.query.search || '').trim(),
      role: (req.query.role || '').trim(),
      status: (req.query.status || '').trim(),
      department: (req.query.department || '').trim(),
      limit,
      offset,
    });

    return res.status(200).json({
      success: true,
      users: result.users,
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

/**
 * GET /api/admin/users/:id
 * Get a single user's public details.
 */
async function getUserById(req, res, next) {
  try {
    const userId = Number(req.params.id);
    const user = await userModel.findById(userId);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found.',
      });
    }

    return res.status(200).json({
      success: true,
      user,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/admin/users
 * Administrator creates a student, lecturer, or admin account.
 */
async function createUser(req, res, next) {
  try {
    const { full_name, email, password, role, department, account_status = 'active' } = req.body;

    const existing = await userModel.findByEmail(email);
    if (existing) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email address already exists.',
      });
    }

    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
    const user = await userModel.createUser({
      fullName: full_name,
      email,
      passwordHash,
      role,
      department,
      accountStatus: account_status,
    });

    return res.status(201).json({
      success: true,
      message: `${role.charAt(0).toUpperCase() + role.slice(1)} account created successfully.`,
      user,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * PATCH /api/admin/users/:id/status
 * Activate, deactivate, or suspend a user account.
 */
async function updateUserStatus(req, res, next) {
  try {
    const userId = Number(req.params.id);
    const { account_status } = req.body;

    if (userId === req.user.user_id && account_status !== 'active') {
      return res.status(400).json({
        success: false,
        message: 'You cannot deactivate or suspend your own administrator account.',
      });
    }

    const updated = await userModel.updateAccountStatus(userId, account_status);
    if (!updated) {
      return res.status(404).json({
        success: false,
        message: 'User not found.',
      });
    }

    return res.status(200).json({
      success: true,
      message: 'User account status updated successfully.',
      user: updated,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * PATCH /api/admin/users/:id/role
 * Update a user's role.
 */
async function updateUserRole(req, res, next) {
  try {
    const userId = Number(req.params.id);
    const { role } = req.body;

    if (userId === req.user.user_id && role !== 'admin') {
      return res.status(400).json({
        success: false,
        message: 'You cannot remove administrator privileges from your own account.',
      });
    }

    const updated = await userModel.updateUserRole(userId, role);
    if (!updated) {
      return res.status(404).json({
        success: false,
        message: 'User not found.',
      });
    }

    return res.status(200).json({
      success: true,
      message: 'User role updated successfully.',
      user: updated,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listUsers,
  getUserById,
  createUser,
  updateUserStatus,
  updateUserRole,
};
