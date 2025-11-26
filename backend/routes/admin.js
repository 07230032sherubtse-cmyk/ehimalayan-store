// backend/routes/admin.js
// ---------------------------------------------------------------
//  ADMIN ROUTES – auto-admin, login, stats, block/unblock, approve
// ---------------------------------------------------------------

const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { protect } = require('../middleware/auth');

// MODELS
const User    = require('../models/User');     // Admin only
const Buyer   = require('../models/Buyer');
const Seller  = require('../models/Seller');
const Product = require('../models/Product');
const Order   = require('../models/Order');

// ------------------------------------------------------------------
//  JWT SECRET
// ------------------------------------------------------------------
const JWT_SECRET = process.env.JWT_SECRET || 'ehimalayanSecureKey2025';

// ------------------------------------------------------------------
//  ADMIN-ONLY MIDDLEWARE
// ------------------------------------------------------------------
const adminOnly = (req, res, next) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ msg: 'Admin access required' });
  }
  next();
};

// ------------------------------------------------------------------
//  AUTO-CREATE ADMIN (idempotent – runs on server start)
// ------------------------------------------------------------------
(async () => {
  try {
    const exists = await User.findOne({ role: 'admin' });
    if (!exists) {
      const hashed = await bcrypt.hash('admin123', 12);
      await User.create({
        fullName: 'Admin User',
        email: 'admin@ehimalayan.bt',
        password: hashed,
        role: 'admin',
        phone: '17123456',
        isVerified: true,
      });
      console.log('AUTO-CREATED ADMIN → admin@ehimalayan.bt / admin123');
    }
  } catch (e) {
    console.error('Auto-admin creation error:', e.message || e);
  }
})();

// ------------------------------------------------------------------
//  ADMIN LOGIN
// ------------------------------------------------------------------
router.post('/login', async (req, res) => {
  const { email, password } = req.body;

  try {
    let admin = await User.findOne({ email, role: 'admin' });

    if (!admin) {
      const hashed = await bcrypt.hash('admin123', 12);
      admin = new User({
        fullName: 'Admin User',
        email: 'admin@ehimalayan.bt',
        password: hashed,
        role: 'admin',
        phone: '17123456',
        isVerified: true,
      });
      await admin.save();
      console.log('ADMIN AUTO-CREATED (login): admin@ehimalayan.bt / admin123');
    }

    const match = await bcrypt.compare(password, admin.password);
    if (!match) return res.status(400).json({ msg: 'Wrong password' });

    const token = jwt.sign(
      { id: admin._id, role: 'admin' },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.json({
      token,
      user: { 
        id: admin._id, 
        fullName: admin.fullName,
        email: admin.email 
      },
      msg: 'Login successful',
    });
  } catch (err) {
    console.error('Admin login error:', err.message || err);
    res.status(500).json({ msg: 'Server error' });
  }
});

// ------------------------------------------------------------------
//  GET PENDING SELLERS (NEW!)
// ------------------------------------------------------------------
router.get('/pending-sellers', protect, adminOnly, async (req, res) => {
  try {
    const pending = await Seller.find({ isApproved: false }).select('-password');
    res.json(pending);
  } catch (err) {
    console.error('Get pending sellers error:', err.message);
    res.status(500).json({ msg: 'Server error' });
  }
});

// ------------------------------------------------------------------
//  GET ALL APPROVED SELLERS + STATS
// ------------------------------------------------------------------
router.get('/sellers', protect, adminOnly, async (req, res) => {
  try {
    const sellers = await Seller.find({ isApproved: true }).select('-password');

    const sellersWithStats = await Promise.all(
      sellers.map(async (s) => {
        const productCount = await Product.countDocuments({ sellerId: s._id });
        const orderCount = await Order.countDocuments({ 'items.sellerId': s._id });
        return {
          ...s.toObject(),
          productCount,
          orderCount,
        };
      })
    );

    res.json(sellersWithStats);
  } catch (err) {
    console.error('Get sellers error:', err.message);
    res.status(500).json({ msg: 'Server error' });
  }
});

// ------------------------------------------------------------------
//  GET ALL BUYERS + STATS
// ------------------------------------------------------------------
router.get('/buyers', protect, adminOnly, async (req, res) => {
  try {
    const buyers = await Buyer.find().select('-password');

    const buyersWithStats = await Promise.all(
      buyers.map(async (b) => {
        const orderCount = await Order.countDocuments({ buyerId: b._id });
        const spent = await Order.aggregate([
          { $match: { buyerId: b._id } },
          { $group: { _id: null, total: { $sum: '$totalAmount' } } },
        ]);
        return {
          ...b.toObject(),
          orderCount,
          totalSpent: spent[0]?.total || 0,
        };
      })
    );

    res.json(buyersWithStats);
  } catch (err) {
    console.error('Get buyers error:', err.message);
    res.status(500).json({ msg: 'Server error' });
  }
});

// ------------------------------------------------------------------
//  GET ALL ORDERS – populated
// ------------------------------------------------------------------
router.get('/orders', protect, adminOnly, async (req, res) => {
  try {
    const orders = await Order.find()
      .populate('buyerId', 'fullName email phone')
      .populate('items.productId', 'name price image')
      .populate('items.sellerId', 'fullName businessName')
      .sort({ createdAt: -1 });

    res.json(orders);
  } catch (err) {
    console.error('Get orders error:', err.message);
    res.status(500).json({ msg: 'Server error' });
  }
});

// ------------------------------------------------------------------
//  GET ALL PRODUCTS
// ------------------------------------------------------------------
router.get('/products', protect, adminOnly, async (req, res) => {
  try {
    const products = await Product.find()
      .populate('sellerId', 'fullName businessName email')
      .sort({ createdAt: -1 });

    res.json(products);
  } catch (err) {
    console.error('Get products error:', err.message);
    res.status(500).json({ msg: 'Server error' });
  }
});

// ------------------------------------------------------------------
//  DELETE PRODUCT
// ------------------------------------------------------------------
router.delete('/product/:id', protect, adminOnly, async (req, res) => {
  try {
    const { id } = req.params;
    const product = await Product.findById(id);
    if (!product) return res.status(404).json({ msg: 'Product not found' });

    await Product.deleteOne({ _id: id });
    res.json({ msg: 'Product deleted' });
  } catch (err) {
    console.error('Delete product error:', err.message);
    res.status(500).json({ msg: 'Server error' });
  }
});

// ------------------------------------------------------------------
//  BLOCK / UNBLOCK ANY USER
// ------------------------------------------------------------------
router.patch('/block/:userId', protect, adminOnly, async (req, res) => {
  try {
    const { userId } = req.params;
    const { isBlocked } = req.body;

    let user = await Seller.findById(userId);
    if (user) {
      user.isBlocked = isBlocked;
      await user.save();
      return res.json({
        msg: isBlocked ? 'Seller blocked' : 'Seller unblocked',
        isBlocked: user.isBlocked,
      });
    }

    user = await Buyer.findById(userId);
    if (user) {
      user.isBlocked = isBlocked;
      await user.save();
      return res.json({
        msg: isBlocked ? 'Buyer blocked' : 'Buyer unblocked',
        isBlocked: user.isBlocked,
      });
    }

    return res.status(404).json({ msg: 'User not found' });
  } catch (err) {
    console.error('Block user error:', err.message);
    res.status(500).json({ msg: 'Server error' });
  }
});

// ------------------------------------------------------------------
//  APPROVE SELLER (NEW!)
// ------------------------------------------------------------------
router.put('/approve-seller/:id', protect, adminOnly, async (req, res) => {
  try {
    const seller = await Seller.findById(req.params.id);
    if (!seller) return res.status(404).json({ msg: 'Seller not found' });

    seller.isApproved = true;
    await seller.save();

    res.json({ msg: 'Seller approved', seller });
  } catch (err) {
    console.error('Approve seller error:', err.message);
    res.status(500).json({ msg: 'Server error' });
  }
});

// ------------------------------------------------------------------
//  REJECT & DELETE SELLER (NEW!)
// ------------------------------------------------------------------
router.delete('/reject-seller/:id', protect, adminOnly, async (req, res) => {
  try {
    const seller = await Seller.findById(req.params.id);
    if (!seller) return res.status(404).json({ msg: 'Seller not found' });

    await Seller.findByIdAndDelete(req.params.id);
    res.json({ msg: 'Seller rejected and deleted' });
  } catch (err) {
    console.error('Reject seller error:', err.message);
    res.status(500).json({ msg: 'Server error' });
  }
});

// ------------------------------------------------------------------
//  LEGACY BLOCK SELLER (kept for backward compatibility)
// ------------------------------------------------------------------
router.put('/sellers/:id/block', protect, adminOnly, async (req, res) => {
  try {
    const seller = await Seller.findById(req.params.id);
    if (!seller) return res.status(404).json({ msg: 'Seller not found' });

    seller.isBlocked = !seller.isBlocked;
    await seller.save();

    res.json({
      msg: seller.isBlocked ? 'Seller blocked' : 'Seller unblocked',
      isBlocked: seller.isBlocked,
    });
  } catch (err) {
    console.error('Legacy block error:', err.message);
    res.status(500).json({ msg: 'Server error' });
  }
});

module.exports = router;