const bcrypt = require('bcrypt');
const userModel = require('../models/userModel');
const { destroySession, getDashboardPath } = require('../middleware/auth');

const SALT_ROUNDS = 12;

/**
 * Regenerate the Express session to mitigate session fixation attacks.
 */
function establishSession(req, user) {
  return new Promise((resolve, reject) => {
    req.session.regenerate((err) => {
      if (err) return reject(err);
      req.session.userId = user.user_id;
      req.session.role = user.role;
      req.session.save((saveErr) => {
        if (saveErr) return reject(saveErr);
        return resolve();
      });
    });
  });
}

/**
 * POST /api/auth/register
 * Public registration for student accounts only.
 * Lecturers and administrators must be created by an administrator.
 */
async function register(req, res, next) {
  try {
    const { full_name, email, password, department } = req.body;

    const existing = await userModel.findByEmail(email);
    if (existing) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email address already exists.',
      });
    }

    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

    // Always force 'student' role server-side for public registration
    const user = await userModel.createUser({
      fullName: full_name,
      email,
      passwordHash,
      role: 'student',
      department,
      accountStatus: 'active',
    });

    await establishSession(req, user);

    return res.status(201).json({
      success: true,
      message: 'Registration successful. Welcome to the booking system.',
      user,
      redirectUrl: getDashboardPath(user.role),
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/auth/login
 * Authenticate student, lecturer, or administrator.
 */
async function login(req, res, next) {
  try {
    const { email, password } = req.body;

    const userRecord = await userModel.findByEmail(email);
    if (!userRecord) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    const passwordMatches = await bcrypt.compare(password, userRecord.password_hash);
    if (!passwordMatches) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    if (userRecord.account_status !== 'active') {
      return res.status(403).json({
        success: false,
        message: `Your account is ${userRecord.account_status}. Please contact an administrator.`,
      });
    }

    // Remove sensitive hash before returning user data
    const { password_hash, ...safeUser } = userRecord;

    await establishSession(req, safeUser);

    return res.status(200).json({
      success: true,
      message: 'Login successful.',
      user: safeUser,
      redirectUrl: getDashboardPath(safeUser.role),
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/auth/logout
 * Destroy current session and clear cookie.
 */
async function logout(req, res, next) {
  try {
    await destroySession(req, res);
    return res.status(200).json({
      success: true,
      message: 'You have been logged out successfully.',
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/auth/me
 * Return the currently authenticated user profile.
 */
function getMe(req, res) {
  return res.status(200).json({
    success: true,
    user: req.user,
    redirectUrl: getDashboardPath(req.user.role),
  });
}

/**
 * PUT /api/auth/me
 * Update the authenticated user's own basic profile details (name, department).
 * Role, email, and account_status cannot be changed by the user here.
 */
async function updateProfile(req, res, next) {
  try {
    const { full_name, department } = req.body;
    const updatedUser = await userModel.updateProfile(req.user.user_id, {
      fullName: full_name,
      department,
    });

    return res.status(200).json({
      success: true,
      message: 'Profile updated successfully.',
      user: updatedUser,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * PATCH /api/auth/password
 * Allow the authenticated user to change their own password.
 */
async function changePassword(req, res, next) {
  try {
    const { current_password, new_password } = req.body;
    const userRecord = await userModel.findByIdWithPassword(req.user.user_id);

    if (!userRecord) {
      return res.status(404).json({
        success: false,
        message: 'User account not found.',
      });
    }

    const matches = await bcrypt.compare(current_password, userRecord.password_hash);
    if (!matches) {
      return res.status(400).json({
        success: false,
        message: 'Current password is incorrect.',
      });
    }

    const newHash = await bcrypt.hash(new_password, SALT_ROUNDS);
    await userModel.updatePassword(req.user.user_id, newHash);

    return res.status(200).json({
      success: true,
      message: 'Password updated successfully.',
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  register,
  login,
  logout,
  getMe,
  updateProfile,
  changePassword,
};
