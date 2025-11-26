// backend/middleware/auth.js
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const User = require('../models/User');     // Admin
const Buyer = require('../models/Buyer');   // Buyers
const Seller = require('../models/Seller'); // Sellers

/**
 * PROTECT ALL AUTH ROUTES
 * - Verifies JWT
 * - Validates ObjectId
 * - Attaches req.user (id + role)
 * - Attaches req.userDoc (full document)
 */
const protect = async (req, res, next) => {
  const authHeader = req.headers.authorization;

  // 1. Check Bearer token
  if (!authHeader?.startsWith('Bearer ')) {
    return res.status(401).json({ msg: 'No token provided. Access denied.' });
  }

  const token = authHeader.split(' ')[1];

  try {
    // 2. Verify JWT
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'ehimalayanSecureKey2025');

    // 3. Validate ObjectId
    if (!mongoose.Types.ObjectId.isValid(decoded.id)) {
      return res.status(401).json({ msg: 'Invalid token: malformed user ID' });
    }

    // 4. Attach minimal user info
    req.user = {
      id: decoded.id,
      role: decoded.role,
      email: decoded.email // optional
    };

    // 5. Fetch full user document by role
    let userDoc = null;
    if (decoded.role === 'admin') {
      userDoc = await User.findById(decoded.id).select('-password');
    } else if (decoded.role === 'buyer') {
      userDoc = await Buyer.findById(decoded.id).select('-password');
    } else if (decoded.role === 'seller') {
      userDoc = await Seller.findById(decoded.id).select('-password');
    } else {
      return res.status(401).json({ msg: 'Invalid role in token' });
    }

    // 6. User not found?
    if (!userDoc) {
      return res.status(401).json({ msg: 'User not found or account deleted' });
    }

    // 7. Optional: Check if seller is verified
    if (decoded.role === 'seller' && !userDoc.isVerified) {
      return res.status(403).json({ msg: 'Please verify your email to continue' });
    }

    // 8. Attach full document
    req.userDoc = userDoc;
    next();

  } catch (err) {
    console.error('Auth middleware error:', err.message);
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ msg: 'Token expired. Please login again.' });
    }
    res.status(401).json({ msg: 'Invalid or corrupted token' });
  }
};

/**
 * SELLER-ONLY ACCESS
 */
const seller = (req, res, next) => {
  if (!req.user || req.user.role !== 'seller') {
    return res.status(403).json({ msg: 'Seller access only' });
  }
  next();
};

/**
 * ADMIN-ONLY ACCESS
 */
const adminOnly = (req, res, next) => {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ msg: 'Admin access only' });
  }
  next();
};

module.exports = { protect, seller, adminOnly };