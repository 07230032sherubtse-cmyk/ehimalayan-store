// backend/controllers/sellerController.js

const Seller = require('../models/Seller');
const Product = require('../models/Product');
const Order = require('../models/Order');

// GET DASHBOARD – LIVE FROM MONGODB COMPASS
exports.getSellerDashboard = async (req, res) => {
  try {
    const sellerId = req.user.id;

    // 1. Seller info
    const seller = await Seller.findById(sellerId).select('-password');
    if (!seller) return res.status(404).json({ msg: 'Seller not found' });

    // 2. Products
    const products = await Product.find({ seller: sellerId });
    const totalProducts = products.length;
    const totalStock = products.reduce((sum, p) => sum + (p.stockQuantity || 0), 0);
    const lowStock = products.filter(p => (p.stockQuantity || 0) < 10).length;

    // 3. Orders Today
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const ordersToday = await Order.countDocuments({
      'items.seller': sellerId,
      createdAt: { $gte: today }
    });

    // 4. Total Revenue
    const revenueResult = await Order.aggregate([
      { $match: { 'items.seller': sellerId } },
      { $unwind: '$items' },
      { $match: { 'items.seller': sellerId } },
      { $group: { _id: null, total: { $sum: '$items.price' } } }
    ]);
    const revenue = revenueResult[0]?.total || 0;

    // 5. Final Response
    res.json({
      seller,
      stats: {
        totalProducts,
        totalStock,
        lowStock,
        ordersToday,
        revenue
      },
      products
    });

  } catch (err) {
    console.error('Dashboard error:', err);
    res.status(500).json({ msg: 'Server error' });
  }
};

// UPDATE PROFILE
exports.updateSellerProfile = async (req, res) => {
  try {
    const updates = req.body;
    const seller = await Seller.findByIdAndUpdate(
      req.user.id,
      { $set: updates },
      { new: true, runValidators: true }
    ).select('-password');

    if (!seller) return res.status(404).json({ msg: 'Seller not found' });

    res.json({ msg: 'Profile updated', seller });
  } catch (err) {
    console.error('Profile update error:', err);
    res.status(500).json({ msg: 'Update failed' });
  }
};

// NEW: GET ANALYTICS (LIVE EARNINGS + CHARTS)
exports.getAnalytics = async (req, res) => {
  try {
    const sellerId = req.user.id;
    const orders = await Order.find({ 'items.seller': sellerId });

    const totalEarnings = orders.reduce((sum, o) => sum + o.total, 0);
    const thisMonth = new Date().getMonth();
    const monthEarnings = orders
      .filter(o => new Date(o.createdAt).getMonth() === thisMonth)
      .reduce((sum, o) => sum + o.total, 0);

    const salesByDay = {};
    orders.forEach(o => {
      const day = new Date(o.createdAt).toLocaleDateString('en-GB');
      salesByDay[day] = (salesByDay[day] || 0) + o.total;
    });

    res.json({
      totalEarnings,
      monthEarnings,
      pendingPayout: totalEarnings,
      salesLabels: Object.keys(salesByDay),
      salesData: Object.values(salesByDay),
      payments: {
        BNBL: 45,
        BOBL: 30,
        mBoB: 15,
        card: 10
      }
    });
  } catch (err) {
    console.error('Analytics error:', err);
    res.status(500).json({ msg: 'Analytics failed' });
  }
};

// NEW: SAVE BANK DETAILS
exports.saveBankDetails = async (req, res) => {
  try {
    const { bank, account, name, qr } = req.body;
    await Seller.findByIdAndUpdate(req.user.id, {
      bankDetails: { bank, account, name, qr }
    });
    res.json({ msg: 'Bank details saved!' });
  } catch (err) {
    console.error('Bank save error:', err);
    res.status(500).json({ msg: 'Save failed' });
  }
};

// NEW: GET BANK DETAILS
exports.getBankDetails = async (req, res) => {
  try {
    const seller = await Seller.findById(req.user.id).select('bankDetails');
    res.json(seller.bankDetails || { bank: '', account: '', name: '', qr: '' });
  } catch (err) {
    console.error('Bank load error:', err);
    res.status(500).json({ msg: 'Load failed' });
  }
};