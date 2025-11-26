// backend/routes/product.js
const express = require('express');
const router = express.Router();
const {
  addProduct,
  getProducts,
  updateProduct,
  deleteProduct
} = require('../controllers/productController');
const { protect, seller } = require('../middleware/auth');
const Product = require('../models/Product'); // ← Required for public queries

/**
 * PUBLIC ROUTES – NO AUTH REQUIRED
 */

// GET ALL PRODUCTS (for shop page, search, etc.)
router.get('/', getProducts);

// GET LATEST 20 IN-STOCK PRODUCTS (Homepage hero section)
router.get('/public', async (req, res) => {
  try {
    const products = await Product.find({ stockQuantity: { $gt: 0 } })
      .sort({ createdAt: -1 })
      .limit(20)
      .select('name price image category'); // Optimize payload

    res.json(products);
  } catch (err) {
    console.error('Public products error:', err.message);
    res.status(500).json({ msg: 'Server error. Please try again.' });
  }
});

// GET ALL UNIQUE CATEGORIES – LIVE FROM MONGODB COMPASS
router.get('/categories', async (req, res) => {
  try {
    const categories = await Product.distinct('category');
    const defaults = ['Handicrafts', 'Textiles', 'Jewelry', 'Paintings', 'Woodwork'];

    // Return DB categories if exist, else defaults
    res.json(categories.length > 0 ? categories : defaults);
  } catch (err) {
    console.error('Categories fetch error:', err.message);
    res.json(['Handicrafts', 'Textiles', 'Jewelry']); // Fallback
  }
});

/**
 * PROTECTED ROUTES – SELLER ONLY
 * Uses: protect → verifies token + attaches req.user
 *       seller  → ensures role === 'seller'
 */

// ADD NEW PRODUCT
router.post('/', protect, seller, addProduct);

// UPDATE PRODUCT
router.put('/:id', protect, seller, updateProduct);

// DELETE PRODUCT
router.delete('/:id', protect, seller, deleteProduct);

module.exports = router;