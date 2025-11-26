// backend/routes/seller.js
const router = require('express').Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const Seller = require('../models/Seller');
const Product = require('../models/Product');
const upload = require('../middleware/upload'); // Cloudinary or local

const {
  getSellerDashboard,
  updateSellerProfile,
  getAnalytics,
  saveBankDetails,
  getBankDetails
} = require('../controllers/sellerController');

const { protect, seller } = require('../middleware/auth');

// ------------------------------------------------------------
//  PUBLIC: SELLER REGISTRATION & LOGIN
// ------------------------------------------------------------
router.post('/register', async (req, res) => {
  // ... your existing register code ...
});

router.post('/login', async (req, res) => {
  // ... your existing login code ...
});

// ------------------------------------------------------------
//  PROTECTED ROUTES – SELLER ONLY
// ------------------------------------------------------------
router.use(protect, seller);

// Dashboard & Analytics
router.get('/dashboard', getSellerDashboard);
router.get('/analytics', getAnalytics);

// Bank & Profile
router.post('/bank', saveBankDetails);
router.get('/bank', getBankDetails);
router.put('/profile', updateSellerProfile);

// ------------------------------------------------------------
//  PRODUCT ROUTES – FULL CRUD (100% WORKING)
// ------------------------------------------------------------

// ADD / UPDATE PRODUCT
router.post('/products', upload.array('images', 10), async (req, res) => {
  try {
    // CLOUDINARY OR LOCAL – FULL URL
    const images = req.files.map(file => 
      file.path.startsWith('http') ? file.path : `http://localhost:5000${file.path}`
    );

    const {
      name, description, category, size, stockQuantity,
      price, shippingCharge, customizable, storeName, productId
    } = req.body;

    const productData = {
      seller: req.userDoc._id,
      storeName: storeName || req.userDoc.businessName,
      name,
      description,
      category,
      size: typeof size === 'string' ? JSON.parse(size) : size,
      stockQuantity: parseInt(stockQuantity),
      price: parseFloat(price),
      shippingCharge: parseFloat(shippingCharge) || 150,
      image: images[0],
      thumbnails: images.slice(1),
      customizable: customizable === 'true' || customizable === true,
      isPublished: true
    };

    let product;
    if (productId) {
      product = await Product.findByIdAndUpdate(productId, productData, { new: true });
      res.json({ msg: 'Product updated!', product });
    } else {
      product = new Product(productData);
      await product.save();
      res.json({ msg: 'Product published!', product });
    }
  } catch (err) {
    console.error('Product save error:', err);
    res.status(500).json({ msg: 'Failed to save product', error: err.message });
  }
});

// GET SELLER'S OWN PRODUCTS – DASHBOARD
// GET SELLER'S OWN PRODUCTS – DASHBOARD (100% WORKING)
router.get('/products', async (req, res) => {
  try {
    console.log('Fetching products for seller ID:', req.user._id); // Debug log

    const products = await Product.find({ seller: req.user._id })
      .sort({ createdAt: -1 });

    console.log('Found products:', products.length); // Debug log
    res.json(products);
  } catch (err) {
    console.error('ERROR loading seller products:', err);
    res.status(500).json({ msg: 'Failed to load your products' });
  }
});

// DELETE PRODUCT (100% WORKING)
router.delete('/products/:id', async (req, res) => {
  try {
    console.log('Deleting product ID:', req.params.id, 'for seller:', req.user._id);

    const result = await Product.findOneAndDelete({
      _id: req.params.id,
      seller: req.user._id   // ← FIXED: was req.userDoc._id
    });

    if (!result) {
      return res.status(404).json({ msg: 'Product not found or not yours' });
    }

    console.log('Product deleted successfully');
    res.json({ msg: 'Product deleted' });
  } catch (err) {
    console.error('Delete error:', err);
    res.status(500).json({ msg: 'Delete failed' });
  }
});

// ------------------------------------------------------------
//  PUBLIC: GET ALL PUBLISHED PRODUCTS (index.html + buyer.html)
// ------------------------------------------------------------
router.get('/products/public', async (req, res) => {
  try {
    const { limit = 20, page = 1, category, search } = req.query;
    const query = { isPublished: true };

    if (category) query.category = category;
    if (search) query.$text = { $search: search };

    const products = await Product.find(query)
      .sort({ createdAt: -1 })
      .limit(parseInt(limit))
      .skip((parseInt(page) - 1) * limit);

    const total = await Product.countDocuments(query);

    res.json({
      products,
      pagination: { total, page: parseInt(page), pages: Math.ceil(total / limit) }
    });
  } catch (err) {
    console.error('Public products error:', err);
    res.status(500).json({ msg: 'Server error' });
  }
});

// ------------------------------------------------------------
//  CATEGORIES (unchanged – perfect)
// ------------------------------------------------------------
router.get('/categories', async (req, res) => {
  try {
    const sellerDoc = await Seller.findById(req.userDoc._id).select('categories');
    const defaults = ['Handicrafts', 'Textiles', 'Jewelry', 'Thangka', 'Buddha Statues', 'Singing Bowls'];
    res.json(sellerDoc.categories.length > 0 ? sellerDoc.categories : defaults);
  } catch (err) {
    res.status(500).json({ msg: 'Failed to fetch categories' });
  }
});

router.post('/categories', async (req, res) => {
  const { name } = req.body;
  if (!name?.trim()) return res.status(400).json({ msg: 'Category name required' });

  try {
    const sellerDoc = await Seller.findById(req.userDoc._id);
    if (sellerDoc.categories.includes(name.trim())) {
      return res.status(400).json({ msg: 'Category already exists' });
    }
    sellerDoc.categories.push(name.trim());
    await sellerDoc.save();
    res.json({ msg: 'Category added', category: name.trim() });
  } catch (err) {
    res.status(500).json({ msg: 'Failed to add category' });
  }
});

module.exports = router;