const express = require('express');
const dashboardController = require('../controllers/dashboardController');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

router.get('/public-summary', dashboardController.getPublicSummary);
router.get('/stats', requireAuth, dashboardController.getDashboardStats);

module.exports = router;
