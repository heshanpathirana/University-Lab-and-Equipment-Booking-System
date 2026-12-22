const { body, param, query } = require('express-validator');
const { handleValidationErrors } = require('./authValidator');

const LAB_STATUSES = ['available', 'maintenance', 'inactive'];
const EQUIPMENT_STATUSES = ['available', 'unavailable', 'inactive'];
const EQUIPMENT_CONDITIONS = ['excellent', 'good', 'fair', 'needs_repair'];

const idParamValidator = [
  param('id').isInt({ min: 1 }).withMessage('Valid resource ID is required.'),
  handleValidationErrors,
];

const listLabsQueryValidator = [
  query('status').optional().isIn(['', ...LAB_STATUSES]).withMessage('Invalid laboratory status filter.'),
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer.'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100.'),
  handleValidationErrors,
];

const labBodyValidator = [
  body('lab_name')
    .trim()
    .notEmpty()
    .withMessage('Laboratory name is required.')
    .isLength({ min: 2, max: 150 })
    .withMessage('Laboratory name must be between 2 and 150 characters.'),
  body('department')
    .trim()
    .notEmpty()
    .withMessage('Department is required.')
    .isLength({ min: 2, max: 120 })
    .withMessage('Department must be between 2 and 120 characters.'),
  body('location')
    .trim()
    .notEmpty()
    .withMessage('Location is required.')
    .isLength({ min: 2, max: 200 })
    .withMessage('Location must be between 2 and 200 characters.'),
  body('capacity')
    .isInt({ min: 1, max: 1000 })
    .withMessage('Capacity must be a positive integer between 1 and 1000.')
    .toInt(),
  body('description')
    .optional({ values: 'null' })
    .trim()
    .isLength({ max: 2000 })
    .withMessage('Description must not exceed 2000 characters.'),
  body('image_url')
    .optional({ values: 'falsy' })
    .trim()
    .isURL({ protocols: ['http', 'https'], require_protocol: true })
    .withMessage('Image URL must be a valid http(s) URL.')
    .isLength({ max: 500 })
    .withMessage('Image URL must not exceed 500 characters.'),
  body('status')
    .optional()
    .isIn(LAB_STATUSES)
    .withMessage(`Status must be one of: ${LAB_STATUSES.join(', ')}.`),
  handleValidationErrors,
];

const listEquipmentQueryValidator = [
  query('status').optional().isIn(['', ...EQUIPMENT_STATUSES]).withMessage('Invalid equipment status filter.'),
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer.'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100.'),
  handleValidationErrors,
];

const equipmentBodyValidator = [
  body('equipment_name')
    .trim()
    .notEmpty()
    .withMessage('Equipment name is required.')
    .isLength({ min: 2, max: 150 })
    .withMessage('Equipment name must be between 2 and 150 characters.'),
  body('category')
    .trim()
    .notEmpty()
    .withMessage('Category is required.')
    .isLength({ min: 2, max: 100 })
    .withMessage('Category must be between 2 and 100 characters.'),
  body('description')
    .optional({ values: 'null' })
    .trim()
    .isLength({ max: 2000 })
    .withMessage('Description must not exceed 2000 characters.'),
  body('total_quantity')
    .isInt({ min: 0, max: 100000 })
    .withMessage('Total quantity must be a non-negative integer.')
    .toInt(),
  body('condition')
    .optional()
    .isIn(EQUIPMENT_CONDITIONS)
    .withMessage(`Condition must be one of: ${EQUIPMENT_CONDITIONS.join(', ')}.`),
  body('location')
    .trim()
    .notEmpty()
    .withMessage('Location is required.')
    .isLength({ min: 2, max: 200 })
    .withMessage('Location must be between 2 and 200 characters.'),
  body('status')
    .optional()
    .isIn(EQUIPMENT_STATUSES)
    .withMessage(`Status must be one of: ${EQUIPMENT_STATUSES.join(', ')}.`),
  handleValidationErrors,
];

const updateLabStatusValidator = [
  param('id').isInt({ min: 1 }).withMessage('Valid laboratory ID is required.'),
  body('status')
    .trim()
    .isIn(LAB_STATUSES)
    .withMessage(`Status must be one of: ${LAB_STATUSES.join(', ')}.`),
  handleValidationErrors,
];

const updateEquipmentStatusValidator = [
  param('id').isInt({ min: 1 }).withMessage('Valid equipment ID is required.'),
  body('status')
    .trim()
    .isIn(EQUIPMENT_STATUSES)
    .withMessage(`Status must be one of: ${EQUIPMENT_STATUSES.join(', ')}.`),
  handleValidationErrors,
];

const updateEquipmentQuantityValidator = [
  param('id').isInt({ min: 1 }).withMessage('Valid equipment ID is required.'),
  body('total_quantity')
    .isInt({ min: 0, max: 100000 })
    .withMessage('Total quantity must be a non-negative integer.')
    .toInt(),
  handleValidationErrors,
];

module.exports = {
  LAB_STATUSES,
  EQUIPMENT_STATUSES,
  EQUIPMENT_CONDITIONS,
  idParamValidator,
  listLabsQueryValidator,
  labBodyValidator,
  updateLabStatusValidator,
  listEquipmentQueryValidator,
  equipmentBodyValidator,
  updateEquipmentStatusValidator,
  updateEquipmentQuantityValidator,
};
