// backend/routes/payments.js

const express = require('express');
const router = express.Router();

// Middleware
const { protect, seller } = require('../middleware/auth');

// Controller
const { createPayment } = require('../controllers/paymentController');

// ONLY ONE LINE
router.post('/create', protect, seller, createPayment);

module.exports = router;