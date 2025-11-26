// backend/routes/auth.js
const express = require('express');
const router = express.Router();
const {
  sellerRegister,
  sendOTP,           // ← RESEND OTP
  verifyOTP,
  sellerLogin,
  buyerRegister,
  buyerVerifyOTP,
  buyerResendOTP,
  buyerLogin,
  forgotPasswordSeller,
  forgotPasswordBuyer,
  resetPasswordSeller,
  resetPasswordBuyer
} = require('../controllers/authController');

// SELLER
router.post('/seller/register', sellerRegister);
router.post('/seller/resend-otp', sendOTP);           // ← RESEND
router.post('/seller/verify-otp', verifyOTP);
router.post('/seller/login', sellerLogin);
router.post('/seller/forgot-password', forgotPasswordSeller);
router.post('/seller/reset-password', resetPasswordSeller);

// BUYER
router.post('/buyer/register', buyerRegister);
router.post('/buyer/verify-otp', buyerVerifyOTP);
router.post('/buyer/resend-otp', buyerResendOTP);
router.post('/buyer/login', buyerLogin);
router.post('/buyer/forgot-password', forgotPasswordBuyer);
router.post('/buyer/reset-password', resetPasswordBuyer);

module.exports = router;