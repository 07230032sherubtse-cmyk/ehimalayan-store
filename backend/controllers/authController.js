// backend/controllers/authController.js
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const nodemailer = require('nodemailer');
const Seller = require('../models/Seller');
const Buyer = require('../models/Buyer');

// ==================== CONFIG ====================
const JWT_SECRET = process.env.JWT_SECRET || 'ehimalayanSecureKey2025';

const generateToken = (id, role) => 
  jwt.sign({ id, role }, JWT_SECRET, { expiresIn: '7d' });

const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS
  },
  tls: { rejectUnauthorized: false }
});

const generateOTP = () => Math.floor(100000 + Math.random() * 900000).toString();

// ==================== SELLER REGISTER (AUTO-APPROVED) ====================
const sellerRegister = async (req, res) => {
  const { fullName, email, password, phone, businessName, cidNumber, address } = req.body;
  if (!fullName || !email || !password || !businessName || !cidNumber) {
    return res.status(400).json({ msg: 'Fill all required fields' });
  }

  try {
    const exists = await Seller.findOne({ email: email.toLowerCase() });
    if (exists) return res.status(400).json({ msg: 'Email already registered' });

    const hashed = await bcrypt.hash(password, 12);
    const seller = await Seller.create({
      fullName,
      email: email.toLowerCase(),
      password: hashed,
      phone: phone || '',
      businessName,
      cidNumber,
      address,
      isApproved: true,
      isVerified: false
    });

    const otp = generateOTP();
    seller.otp = otp;
    seller.otpExpires = Date.now() + 10 * 60 * 1000;
    await seller.save({ validateBeforeSave: false });

    await transporter.sendMail({
      from: `"eHimalayan Store" <${process.env.EMAIL_USER}>`,
      to: email,
      subject: 'Verify Your Seller Account - eHimalayan',
      html: `
        <div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;padding:20px;border:1px solid #ddd;border-radius:12px;background:#fff5e6;text-align:center;">
          <h2 style="color:#9b2d30;">Welcome, ${fullName}!</h2>
          <p>Your seller account is ready. Use this code to verify:</p>
          <h1 style="letter-spacing:8px;font-size:36px;color:#9b2d30;"><b>${otp}</b></h1>
          <p style="color:#666;font-size:14px;">Valid for <strong>10 minutes</strong></p>
        </div>
      `
    });

    res.json({ msg: 'OTP sent to email. Verify to activate account.' });
  } catch (err) {
    console.error('Seller register error:', err);
    res.status(500).json({ msg: 'Server error' });
  }
};

// ==================== RESEND OTP (SELLER) ====================
const sendOTP = async (req, res) => {
  const { email } = req.body;
  if (!email) return res.status(400).json({ msg: 'Email required' });

  try {
    const seller = await Seller.findOne({ email: email.toLowerCase() });
    if (!seller) return res.status(404).json({ msg: 'Seller not found' });

    const otp = generateOTP();
    seller.otp = otp;
    seller.otpExpires = Date.now() + 10 * 60 * 1000;
    await seller.save({ validateBeforeSave: false });

    await transporter.sendMail({
      from: `"eHimalayan Store" <${process.env.EMAIL_USER}>`,
      to: email,
      subject: 'New OTP - eHimalayan Seller',
      html: `
        <div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;padding:20px;border:1px solid #ddd;border-radius:12px;background:#fff5e6;text-align:center;">
          <h2 style="color:#9b2d30;">New Verification Code</h2>
          <h1 style="letter-spacing:8px;font-size:36px;color:#9b2d30;"><b>${otp}</b></h1>
          <p style="color:#666;font-size:14px;">Valid for <strong>10 minutes</strong></p>
        </div>
      `
    });

    res.json({ msg: 'OTP resent successfully' });
  } catch (err) {
    console.error('Resend OTP error:', err);
    res.status(500).json({ msg: 'Failed to send OTP' });
  }
};

// ==================== VERIFY OTP + REDIRECT TO SUBSCRIPTION ====================
const verifyOTP = async (req, res) => {
  const { email, otp } = req.body;
  if (!email || !otp) return res.status(400).json({ msg: 'Email and OTP required' });

  try {
    const seller = await Seller.findOne({
      email: email.toLowerCase(),
      otp,
      otpExpires: { $gt: Date.now() }
    });

    if (!seller) return res.status(400).json({ msg: 'Invalid or expired OTP' });

    seller.isVerified = true;
    seller.otp = undefined;
    seller.otpExpires = undefined;
    await seller.save();

    const token = generateToken(seller._id, 'seller');
    res.json({
      msg: 'Verified! Choose your subscription plan.',
      token,
      redirect: '/subscription.html',  // ← NEW: REDIRECT TO SUBSCRIPTION
      seller: {
        fullName: seller.fullName,
        businessName: seller.businessName,
        email: seller.email
      }
    });
  } catch (err) {
    console.error('Verify OTP error:', err);
    res.status(500).json({ msg: 'Server error' });
  }
};

// ==================== SELLER LOGIN ====================
const sellerLogin = async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ msg: 'Email and password required' });

  try {
    const seller = await Seller.findOne({ email: email.toLowerCase() }).select('+password');
    if (!seller) return res.status(400).json({ msg: 'Invalid email' });
    if (!seller.isVerified) return res.status(403).json({ msg: 'Please verify your email with OTP first' });

    const match = await bcrypt.compare(password, seller.password);
    if (!match) return res.status(400).json({ msg: 'Wrong password' });

    const token = generateToken(seller._id, 'seller');
    res.json({
      msg: 'Login success',
      token,
      seller: {
        fullName: seller.fullName,
        businessName: seller.businessName
      }
    });
  } catch (err) {
    res.status(500).json({ msg: 'Server error' });
  }
};

// ==================== BUYER REGISTER ====================
const buyerRegister = async (req, res) => {
  const { fullName, email, password, phone } = req.body;
  if (!fullName || !email || !password) return res.status(400).json({ msg: 'Fill all required fields' });

  try {
    const exists = await Buyer.findOne({ email: email.toLowerCase() });
    if (exists) return res.status(400).json({ msg: 'Email already exists' });

    const hashed = await bcrypt.hash(password, 12);
    const buyer = await Buyer.create({
      fullName,
      email: email.toLowerCase(),
      password: hashed,
      phone: phone || ''
    });

    const otp = generateOTP();
    buyer.otp = otp;
    buyer.otpExpires = Date.now() + 10 * 60 * 1000;
    await buyer.save({ validateBeforeSave: false });

    await transporter.sendMail({
      from: `"eHimalayan Store" <${process.env.EMAIL_USER}>`,
      to: email,
      subject: 'Verify Your Account',
      html: `
        <div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;padding:20px;background:#f0fdf4;border-radius:12px;text-align:center;">
          <h2 style="color:#16a34a;">Welcome, ${fullName}!</h2>
          <p>Verify your account with this code:</p>
          <h1 style="letter-spacing:8px;font-size:36px;color:#16a34a;"><b>${otp}</b></h1>
          <p style="color:#666;">Valid for <strong>10 minutes</strong></p>
        </div>
      `
    });

    res.json({ msg: 'OTP sent to email' });
  } catch (err) {
    console.error('Buyer register error:', err);
    res.status(500).json({ msg: 'Server error' });
  }
};

// ==================== BUYER VERIFY OTP ====================
const buyerVerifyOTP = async (req, res) => {
  const { email, otp } = req.body;
  if (!email || !otp) return res.status(400).json({ msg: 'Email and OTP required' });

  try {
    const buyer = await Buyer.findOne({
      email: email.toLowerCase(),
      otp,
      otpExpires: { $gt: Date.now() }
    });

    if (!buyer) return res.status(400).json({ msg: 'Invalid or expired OTP' });

    buyer.isVerified = true;
    buyer.otp = undefined;
    buyer.otpExpires = undefined;
    await buyer.save();

    const token = generateToken(buyer._id, 'buyer');
    res.json({ msg: 'Account verified!', token });
  } catch (err) {
    res.status(500).json({ msg: 'Server error' });
  }
};

// ==================== BUYER RESEND OTP ====================
const buyerResendOTP = async (req, res) => {
  const { email } = req.body;
  if (!email) return res.status(400).json({ msg: 'Email required' });

  try {
    const buyer = await Buyer.findOne({ email: email.toLowerCase() });
    if (!buyer) return res.status(404).json({ msg: 'Buyer not found' });

    const otp = generateOTP();
    buyer.otp = otp;
    buyer.otpExpires = Date.now() + 10 * 60 * 1000;
    await buyer.save({ validateBeforeSave: false });

    await transporter.sendMail({
      from: `"eHimalayan Store" <${process.env.EMAIL_USER}>`,
      to: email,
      subject: 'New OTP - eHimalayan',
      html: `
        <div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;padding:20px;background:#f0fdf4;border-radius:12px;text-align:center;">
          <h2 style="color:#16a34a;">New Code</h2>
          <h1 style="letter-spacing:8px;font-size:36px;color:#16a34a;"><b>${otp}</b></h1>
          <p style="color:#666;">Valid for <strong>10 minutes</strong></p>
        </div>
      `
    });

    res.json({ msg: 'OTP resent successfully' });
  } catch (err) {
    res.status(500).json({ msg: 'Failed to send OTP' });
  }
};

// ==================== BUYER LOGIN ====================
const buyerLogin = async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ msg: 'Email and password required' });

  try {
    const buyer = await Buyer.findOne({ email: email.toLowerCase() }).select('+password');
    if (!buyer) return res.status(400).json({ msg: 'Invalid email' });
    if (!buyer.isVerified) return res.status(400).json({ msg: 'Please verify your email first' });

    const match = await bcrypt.compare(password, buyer.password);
    if (!match) return res.status(400).json({ msg: 'Wrong password' });

    const token = generateToken(buyer._id, 'buyer');
    res.json({
      msg: 'Login success',
      token,
      buyer: { fullName: buyer.fullName }
    });
  } catch (err) {
    res.status(500).json({ msg: 'Server error' });
  }
};

// ==================== FORGOT PASSWORD – SELLER ====================
const forgotPasswordSeller = async (req, res) => {
  const { email } = req.body;
  if (!email) return res.status(400).json({ msg: 'Email required' });

  try {
    const seller = await Seller.findOne({ email: email.toLowerCase() });
    if (!seller) return res.status(404).json({ msg: 'Seller not found' });

    const resetToken = crypto.randomBytes(32).toString('hex');
    const hashedToken = crypto.createHash('sha256').update(resetToken).digest('hex');

    seller.resetPasswordToken = hashedToken;
    seller.resetPasswordExpire = Date.now() + 10 * 60 * 1000;
    await seller.save();

    const resetUrl = `${process.env.FRONTEND_URL || 'http://127.0.0.1:5500'}/reset-password.html?role=seller&token=${resetToken}&email=${email}`;

    await transporter.sendMail({
      from: `"eHimalayan Store" <${process.env.EMAIL_USER}>`,
      to: email,
      subject: 'Reset Your Password - eHimalayan',
      html: `
        <div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;padding:20px;background:#fff5e6;border-radius:12px;text-align:center;">
          <h2 style="color:#9b2d30;">Password Reset Request</h2>
          <p>Click below to reset your password (expires in 10 min):</p>
          <a href="${resetUrl}" style="background:#9b2d30;color:white;padding:14px 28px;border-radius:8px;text-decoration:none;font-weight:bold;display:inline-block;">
            Reset Password
          </a>
        </div>
      `
    });

    res.json({ msg: 'Password reset link sent to email' });
  } catch (err) {
    console.error('Forgot password error:', err);
    res.status(500).json({ msg: 'Failed to send reset email' });
  }
};

// ==================== FORGOT PASSWORD – BUYER ====================
const forgotPasswordBuyer = async (req, res) => {
  const { email } = req.body;
  if (!email) return res.status(400).json({ msg: 'Email required' });

  try {
    const buyer = await Buyer.findOne({ email: email.toLowerCase() });
    if (!buyer) return res.status(404).json({ msg: 'Buyer not found' });

    const resetToken = crypto.randomBytes(32).toString('hex');
    const hashedToken = crypto.createHash('sha256').update(resetToken).digest('hex');

    buyer.resetPasswordToken = hashedToken;
    buyer.resetPasswordExpire = Date.now() + 10 * 60 * 1000;
    await buyer.save();

    const resetUrl = `${process.env.FRONTEND_URL || 'http://127.0.0.1:5500'}/reset-password.html?role=buyer&token=${resetToken}&email=${email}`;

    await transporter.sendMail({
      from: `"eHimalayan Store" <${process.env.EMAIL_USER}>`,
      to: email,
      subject: 'Reset Your Password',
      html: `
        <div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;padding:20px;background:#f0fdf4;border-radius:12px;text-align:center;">
          <h2 style="color:#16a34a;">Password Reset</h2>
          <p>Click below to reset (expires in 10 min):</p>
          <a href="${resetUrl}" style="background:#16a34a;color:white;padding:14px 28px;border-radius:8px;text-decoration:none;font-weight:bold;display:inline-block;">
            Reset Now
          </a>
        </div>
      `
    });

    res.json({ msg: 'Password reset link sent to email' });
  } catch (err) {
    console.error('Buyer forgot error:', err);
    res.status(500).json({ msg: 'Failed to send reset email' });
  }
};

// ==================== RESET PASSWORD – SELLER ====================
const resetPasswordSeller = async (req, res) => {
  const { email, token, newPassword } = req.body;
  if (!email || !token || !newPassword) return res.status(400).json({ msg: 'All fields required' });

  try {
    const hashedToken = crypto.createHash('sha256').update(token).digest('hex');
    const seller = await Seller.findOne({
      email: email.toLowerCase(),
      resetPasswordToken: hashedToken,
      resetPasswordExpire: { $gt: Date.now() }
    });

    if (!seller) return res.status(400).json({ msg: 'Invalid or expired reset token' });

    seller.password = await bcrypt.hash(newPassword, 12);
    seller.resetPasswordToken = undefined;
    seller.resetPasswordExpire = undefined;
    await seller.save();

    res.json({ msg: 'Password reset successful. You can now login.' });
  } catch (err) {
    res.status(500).json({ msg: 'Server error' });
  }
};

// ==================== RESET PASSWORD – BUYER ====================
const resetPasswordBuyer = async (req, res) => {
  const { email, token, newPassword } = req.body;
  if (!email || !token || !newPassword) return res.status(400).json({ msg: 'All fields required' });

  try {
    const hashedToken = crypto.createHash('sha256').update(token).digest('hex');
    const buyer = await Buyer.findOne({
      email: email.toLowerCase(),
      resetPasswordToken: hashedToken,
      resetPasswordExpire: { $gt: Date.now() }
    });

    if (!buyer) return res.status(400).json({ msg: 'Invalid or expired reset token' });

    buyer.password = await bcrypt.hash(newPassword, 12);
    buyer.resetPasswordToken = undefined;
    buyer.resetPasswordExpire = undefined;
    await buyer.save();

    res.json({ msg: 'Password reset successful. You can now login.' });
  } catch (err) {
    res.status(500).json({ msg: 'Server error' });
  }
};

// ==================== EXPORT ALL ====================
module.exports = {
  sellerRegister,
  sendOTP,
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
};