const { body, param, query, validationResult } = require('express-validator');

const ALLOWED_ROLES = ['student', 'lecturer', 'admin'];
const ALLOWED_STATUSES = ['active', 'inactive', 'suspended'];

function handleValidationErrors(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: errors.array()[0].msg,
      errors: errors.array().map((e) => ({
        field: e.path,
        message: e.msg,
      })),
    });
  }
  return next();
}

const registerValidator = [
  body('full_name')
    .trim()
    .notEmpty()
    .withMessage('Full name is required.')
    .isLength({ min: 2, max: 120 })
    .withMessage('Full name must be between 2 and 120 characters.'),
  body('email')
    .trim()
    .notEmpty()
    .withMessage('Email address is required.')
    .isEmail()
    .withMessage('Please provide a valid email address.')
    .isLength({ max: 191 })
    .withMessage('Email address must not exceed 191 characters.')
    .normalizeEmail({ gmail_remove_dots: false }),
  body('password')
    .isString()
    .withMessage('Password is required.')
    .isLength({ min: 8, max: 72 })
    .withMessage('Password must be between 8 and 72 characters.')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).+$/)
    .withMessage('Password must contain at least one uppercase letter, one lowercase letter, and one number.'),
  body('confirm_password')
    .optional()
    .custom((value, { req }) => {
      if (value !== req.body.password) {
        throw new Error('Passwords do not match.');
      }
      return true;
    }),
  body('department')
    .trim()
    .notEmpty()
    .withMessage('Department is required.')
    .isLength({ min: 2, max: 120 })
    .withMessage('Department must be between 2 and 120 characters.'),
  // Prevent privilege escalation on public registration
  body('role')
    .optional()
    .custom((value) => {
      if (value && value !== 'student') {
        throw new Error('Public registration is only available for student accounts.');
      }
      return true;
    }),
  handleValidationErrors,
];

const loginValidator = [
  body('email')
    .trim()
    .notEmpty()
    .withMessage('Email address is required.')
    .isEmail()
    .withMessage('Please provide a valid email address.')
    .normalizeEmail({ gmail_remove_dots: false }),
  body('password')
    .isString()
    .notEmpty()
    .withMessage('Password is required.'),
  handleValidationErrors,
];

const updateProfileValidator = [
  body('full_name')
    .trim()
    .notEmpty()
    .withMessage('Full name is required.')
    .isLength({ min: 2, max: 120 })
    .withMessage('Full name must be between 2 and 120 characters.'),
  body('department')
    .trim()
    .notEmpty()
    .withMessage('Department is required.')
    .isLength({ min: 2, max: 120 })
    .withMessage('Department must be between 2 and 120 characters.'),
  handleValidationErrors,
];

const changePasswordValidator = [
  body('current_password')
    .isString()
    .notEmpty()
    .withMessage('Current password is required.'),
  body('new_password')
    .isString()
    .withMessage('New password is required.')
    .isLength({ min: 8, max: 72 })
    .withMessage('New password must be between 8 and 72 characters.')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).+$/)
    .withMessage('New password must contain at least one uppercase letter, one lowercase letter, and one number.')
    .custom((value, { req }) => {
      if (value === req.body.current_password) {
        throw new Error('New password must be different from your current password.');
      }
      return true;
    }),
  body('confirm_password')
    .optional()
    .custom((value, { req }) => {
      if (value !== req.body.new_password) {
        throw new Error('New passwords do not match.');
      }
      return true;
    }),
  handleValidationErrors,
];

const adminCreateUserValidator = [
  body('full_name')
    .trim()
    .notEmpty()
    .withMessage('Full name is required.')
    .isLength({ min: 2, max: 120 })
    .withMessage('Full name must be between 2 and 120 characters.'),
  body('email')
    .trim()
    .notEmpty()
    .withMessage('Email address is required.')
    .isEmail()
    .withMessage('Please provide a valid email address.')
    .isLength({ max: 191 })
    .withMessage('Email address must not exceed 191 characters.')
    .normalizeEmail({ gmail_remove_dots: false }),
  body('password')
    .isString()
    .withMessage('Temporary password is required.')
    .isLength({ min: 8, max: 72 })
    .withMessage('Password must be between 8 and 72 characters.')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).+$/)
    .withMessage('Password must contain at least one uppercase letter, one lowercase letter, and one number.'),
  body('role')
    .trim()
    .isIn(ALLOWED_ROLES)
    .withMessage(`Role must be one of: ${ALLOWED_ROLES.join(', ')}.`),
  body('department')
    .trim()
    .notEmpty()
    .withMessage('Department is required.')
    .isLength({ min: 2, max: 120 })
    .withMessage('Department must be between 2 and 120 characters.'),
  body('account_status')
    .optional()
    .isIn(ALLOWED_STATUSES)
    .withMessage(`Account status must be one of: ${ALLOWED_STATUSES.join(', ')}.`),
  handleValidationErrors,
];

const userIdParamValidator = [
  param('id')
    .isInt({ min: 1 })
    .withMessage('Valid user ID is required.'),
  handleValidationErrors,
];

const updateUserStatusValidator = [
  ...userIdParamValidator.slice(0, -1),
  body('account_status')
    .trim()
    .isIn(ALLOWED_STATUSES)
    .withMessage(`Account status must be one of: ${ALLOWED_STATUSES.join(', ')}.`),
  handleValidationErrors,
];

const updateUserRoleValidator = [
  ...userIdParamValidator.slice(0, -1),
  body('role')
    .trim()
    .isIn(ALLOWED_ROLES)
    .withMessage(`Role must be one of: ${ALLOWED_ROLES.join(', ')}.`),
  handleValidationErrors,
];

const listUsersQueryValidator = [
  query('role').optional().isIn(['', ...ALLOWED_ROLES]).withMessage('Invalid role filter.'),
  query('status').optional().isIn(['', ...ALLOWED_STATUSES]).withMessage('Invalid status filter.'),
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer.'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100.'),
  handleValidationErrors,
];

module.exports = {
  ALLOWED_ROLES,
  ALLOWED_STATUSES,
  handleValidationErrors,
  registerValidator,
  loginValidator,
  updateProfileValidator,
  changePasswordValidator,
  adminCreateUserValidator,
  userIdParamValidator,
  updateUserStatusValidator,
  updateUserRoleValidator,
  listUsersQueryValidator,
};
