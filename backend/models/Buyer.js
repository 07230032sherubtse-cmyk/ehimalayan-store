// backend/models/Buyer.js
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const buyerSchema = new mongoose.Schema(
  {
    fullName: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },

    password: {
      type: String,
      required: true,
      minlength: 6,
      select: false            // 🔥 REQUIRED FIX
    },

    phone: { type: String, trim: true },
    profileImage: { type: String, default: 'default-avatar.png' },

    otp: { type: String },
    otpExpires: { type: Date }
  },
  { timestamps: true, collection: 'users' }
);

// HASH PASSWORD
buyerSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 12);
  next();
});

// COMPARE PASSWORD
buyerSchema.methods.matchPassword = async function (pw) {
  return await bcrypt.compare(pw, this.password);
};

// CLEAR OTP
buyerSchema.methods.clearOTP = function () {
  this.otp = undefined;
  this.otpExpires = undefined;
};

module.exports = mongoose.model('Buyer', buyerSchema);
