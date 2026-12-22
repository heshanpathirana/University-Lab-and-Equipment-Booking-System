const express = require('express');
const userController = require('../controllers/userController');
const { requireAuth, requireRole } = require('../middleware/auth');
const {
  adminCreateUserValidator,
  userIdParamValidator,
  updateUserStatusValidator,
  updateUserRoleValidator,
  listUsersQueryValidator,
} = require('../validators/authValidator');

const router = express.Router();

// Every route under /api/admin/users requires an authenticated administrator
router.use(requireAuth, requireRole('admin'));

router.get('/', listUsersQueryValidator, userController.listUsers);
router.post('/', adminCreateUserValidator, userController.createUser);
router.get('/:id', userIdParamValidator, userController.getUserById);
router.patch('/:id/status', updateUserStatusValidator, userController.updateUserStatus);
router.patch('/:id/role', updateUserRoleValidator, userController.updateUserRole);

module.exports = router;
