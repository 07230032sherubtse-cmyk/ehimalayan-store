// backend/models/Seller.js
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const sellerSchema = new mongoose.Schema(
  {
    fullName: { type: String, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },

    password: {
      type: String,
      required: true,
      minlength: 6,
      select: false                  // 🔥 REQUIRED FIX
    },

    phone: { type: String, trim: true },

    businessName: { type: String, required: true, trim: true },
    shopDescription: { type: String, trim: true },

    address: { type: String, default: '' },
    cidNumber: { type: String, default: '' },

    isVerified: { type: Boolean, default: false },
    isApproved: { type: Boolean, default: false },
    isBlocked: { type: Boolean, default: false },

    profileImage: { type: String, default: 'default-avatar.png' },

    otp: { type: String },
    otpExpires: { type: Date },

    bankDetails: {
      bank: {
        type: String,
        enum: ['BNBL', 'BOBL', 'TBank', 'BDBL', 'Druk PNB', ''],
        default: ''
      },
      account: { type: String, trim: true, default: '' },
      name: { type: String, trim: true, default: '' },
      qr: { type: String }
    },

    categories: [{ type: String, trim: true }]
  },
  { timestamps: true, collection: 'sellers' }
);

// HASH PASSWORD
sellerSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 12);
  next();
});

// COMPARE PASSWORD
sellerSchema.methods.matchPassword = async function (enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.password);
};

// CLEAR OTP
sellerSchema.methods.clearOTP = function () {
  this.otp = undefined;
  this.otpExpires = undefined;
};

module.exports = mongoose.model('Seller', sellerSchema);
