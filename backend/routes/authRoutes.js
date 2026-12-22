const express = require('express');
const authController = require('../controllers/authController');
const { requireAuth } = require('../middleware/auth');
const {
  registerValidator,
  loginValidator,
  updateProfileValidator,
  changePasswordValidator,
} = require('../validators/authValidator');

const router = express.Router();

// Public authentication routes
router.post('/register', registerValidator, authController.register);
router.post('/login', loginValidator, authController.login);
router.post('/logout', authController.logout);

// Authenticated user routes
router.get('/me', requireAuth, authController.getMe);
router.put('/me', requireAuth, updateProfileValidator, authController.updateProfile);
router.patch('/password', requireAuth, changePasswordValidator, authController.changePassword);

module.exports = router;
