const { body, param, query } = require('express-validator');
const { handleValidationErrors } = require('./authValidator');

const LAB_BOOKING_STATUSES = ['pending', 'approved', 'rejected', 'cancelled'];
const EQUIPMENT_BOOKING_STATUSES = ['pending', 'approved', 'rejected', 'cancelled', 'returned'];
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/;

function getTodayIso() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function normalizeTime(t) {
  return t && t.length === 5 ? `${t}:00` : t;
}

const bookingIdValidator = [
  param('id').isInt({ min: 1 }).withMessage('Valid booking ID is required.'),
  handleValidationErrors,
];

const createLabBookingValidator = [
  body('lab_id').isInt({ min: 1 }).withMessage('Please select a valid laboratory.').toInt(),
  body('booking_date')
    .trim()
    .matches(DATE_REGEX)
    .withMessage('Booking date must be in YYYY-MM-DD format.')
    .custom((value) => {
      if (value < getTodayIso()) {
        throw new Error('Booking date cannot be in the past.');
      }
      return true;
    }),
  body('start_time')
    .trim()
    .matches(TIME_REGEX)
    .withMessage('Start time must be a valid HH:MM time.'),
  body('end_time')
    .trim()
    .matches(TIME_REGEX)
    .withMessage('End time must be a valid HH:MM time.')
    .custom((value, { req }) => {
      if (normalizeTime(value) <= normalizeTime(req.body.start_time)) {
        throw new Error('End time must be later than start time.');
      }
      return true;
    }),
  body('purpose')
    .trim()
    .notEmpty()
    .withMessage('Purpose is required.')
    .isLength({ min: 3, max: 255 })
    .withMessage('Purpose must be between 3 and 255 characters.'),
  body('additional_description')
    .optional({ values: 'null' })
    .trim()
    .isLength({ max: 2000 })
    .withMessage('Additional description must not exceed 2000 characters.'),
  handleValidationErrors,
];

const labAvailabilityValidator = [
  query('lab_id').isInt({ min: 1 }).withMessage('Valid lab_id is required.').toInt(),
  query('date').trim().matches(DATE_REGEX).withMessage('Date must be in YYYY-MM-DD format.'),
  handleValidationErrors,
];

const createEquipmentBookingValidator = [
  body('equipment_id').isInt({ min: 1 }).withMessage('Please select valid equipment.').toInt(),
  body('quantity').isInt({ min: 1, max: 10000 }).withMessage('Requested quantity must be at least 1.').toInt(),
  body('borrow_date')
    .trim()
    .matches(DATE_REGEX)
    .withMessage('Borrow date must be in YYYY-MM-DD format.')
    .custom((value) => {
      if (value < getTodayIso()) {
        throw new Error('Borrow date cannot be in the past.');
      }
      return true;
    }),
  body('expected_return_date')
    .trim()
    .matches(DATE_REGEX)
    .withMessage('Expected return date must be in YYYY-MM-DD format.')
    .custom((value, { req }) => {
      if (value < req.body.borrow_date) {
        throw new Error('Expected return date cannot be earlier than borrow date.');
      }
      return true;
    }),
  body('purpose')
    .trim()
    .notEmpty()
    .withMessage('Purpose is required.')
    .isLength({ min: 3, max: 255 })
    .withMessage('Purpose must be between 3 and 255 characters.'),
  body('additional_description')
    .optional({ values: 'null' })
    .trim()
    .isLength({ max: 2000 })
    .withMessage('Additional description must not exceed 2000 characters.'),
  handleValidationErrors,
];

const equipmentAvailabilityValidator = [
  query('equipment_id').isInt({ min: 1 }).withMessage('Valid equipment_id is required.').toInt(),
  query('borrow_date').trim().matches(DATE_REGEX).withMessage('borrow_date must be in YYYY-MM-DD format.'),
  query('expected_return_date')
    .trim()
    .matches(DATE_REGEX)
    .withMessage('expected_return_date must be in YYYY-MM-DD format.')
    .custom((value, { req }) => {
      if (value < req.query.borrow_date) {
        throw new Error('Expected return date cannot be earlier than borrow date.');
      }
      return true;
    }),
  handleValidationErrors,
];

const rejectBookingValidator = [
  param('id').isInt({ min: 1 }).withMessage('Valid booking ID is required.'),
  body('rejection_reason')
    .trim()
    .notEmpty()
    .withMessage('Rejection reason is required.')
    .isLength({ min: 3, max: 1000 })
    .withMessage('Rejection reason must be between 3 and 1000 characters.'),
  handleValidationErrors,
];

const returnEquipmentValidator = [
  param('id').isInt({ min: 1 }).withMessage('Valid booking ID is required.'),
  body('actual_return_date')
    .optional({ values: 'falsy' })
    .trim()
    .matches(DATE_REGEX)
    .withMessage('Actual return date must be in YYYY-MM-DD format.'),
  handleValidationErrors,
];

const listBookingsQueryValidator = [
  query('status').optional().isIn(['', ...LAB_BOOKING_STATUSES, ...EQUIPMENT_BOOKING_STATUSES]).withMessage('Invalid status filter.'),
  query('date').optional({ values: 'falsy' }).matches(DATE_REGEX).withMessage('Date must be in YYYY-MM-DD format.'),
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer.'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100.'),
  handleValidationErrors,
];

module.exports = {
  getTodayIso,
  normalizeTime,
  bookingIdValidator,
  createLabBookingValidator,
  labAvailabilityValidator,
  createEquipmentBookingValidator,
  equipmentAvailabilityValidator,
  rejectBookingValidator,
  returnEquipmentValidator,
  listBookingsQueryValidator,
};
