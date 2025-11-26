// backend/models/User.js
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  fullName: { 
    type: String, 
    required: true,
    trim: true 
  },
  email: { 
    type: String, 
    required: true, 
    unique: true, 
    lowercase: true,
    trim: true 
  },
  password: { 
    type: String, 
    required: true,
    minlength: 6
  },
  phone: { 
    type: String, 
    default: '' 
  },

  // ROLE SYSTEM
  role: { 
    type: String, 
    enum: ['buyer', 'seller', 'admin'], 
    default: 'buyer' 
  },

  // SELLER APPROVAL & STATUS
  isApproved: { 
    type: Boolean, 
    default: false 
  },
  isBlocked: { 
    type: Boolean, 
    default: false 
  },

  // BUSINESS INFO (ONLY FOR SELLERS)
  businessName: { 
    type: String, 
    default: '' 
  },
  businessLicense: { 
    type: String, 
    default: '' 
  },
  address: { 
    type: String, 
    default: '' 
  },
  cidNumber: { 
    type: String, 
    default: '' 
  },

  // BANK DETAILS (ONLY FOR SELLERS)
  bankDetails: {
    bank: { 
      type: String,
      enum: ['BOB', 'BNB', 'TBank', 'BDBL', 'Druk PNB', ''],
      default: '',
      required: false
    },
    accountName: { type: String, default: '' },
    accountNumber: { type: String, default: '' }
  },

  // PROFILE IMAGE
  profileImage: { 
    type: String, 
    default: 'default-avatar.png' 
  },

  // VERIFICATION
  isVerified: { 
    type: Boolean, 
    default: false 
  },
  otp: { type: String },
  otpExpires: { type: Date },

  // PASSWORD RESET
  resetPasswordToken: { type: String },
  resetPasswordExpire: { type: Date }
}, {
  timestamps: true
});

// Hash password before saving
userSchema.pre('save', async function(next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 12);
  next();
});

// Compare password method
userSchema.methods.comparePassword = async function(candidatePassword) {
  return await bcrypt.compare(candidatePassword, this.password);
};

module.exports = mongoose.model('User', userSchema);