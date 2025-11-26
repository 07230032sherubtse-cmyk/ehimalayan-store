// backend/controllers/productController.js
const Product = require('../models/Product');

/* --------------------------------------------------------------
   ADD PRODUCT – auto-set seller from JWT
   -------------------------------------------------------------- */
exports.addProduct = async (req, res) => {
  try {
    const { name, price, category } = req.body;
    if (!name?.trim() || price == null || !category?.trim()) {
      return res.status(400).json({ msg: 'Name, price, and category are required' });
    }

    if (!req.userDoc || req.userDoc.role !== 'seller') {
      return res.status(403).json({ msg: 'Seller access only' });
    }

    const seller = req.userDoc._id;

    const product = await Product.create({
      ...req.body,
      seller,  // ← CORRECT: Use `seller` field
      category: category.trim()
    });

    res.status(201).json({
      msg: 'Product added successfully',
      product,
    });
  } catch (err) {
    console.error('Add product error:', err);
    res.status(500).json({ msg: 'Server error', error: err.message });
  }
};

/* --------------------------------------------------------------
   GET ALL PRODUCTS – populate seller info
   -------------------------------------------------------------- */
exports.getProducts = async (req, res) => {
  try {
    const products = await Product.find()
      .populate('seller', 'fullName businessName email profileImage') // ← Use `seller`
      .sort({ createdAt: -1 });

    res.json(products);
  } catch (err) {
    console.error('Get products error:', err);
    res.status(500).json({ msg: 'Server error' });
  }
};

/* --------------------------------------------------------------
   UPDATE PRODUCT – only allow own products
   -------------------------------------------------------------- */
exports.updateProduct = async (req, res) => {
  try {
    const { id } = req.params;

    const product = await Product.findOne({ _id: id, seller: req.userDoc._id }); // ← Use `seller`
    if (!product) {
      return res.status(404).json({ msg: 'Product not found or not yours' });
    }

    const updated = await Product.findByIdAndUpdate(
      id,
      { $set: req.body },
      { new: true, runValidators: true }
    );

    res.json(updated);
  } catch (err) {
    console.error('Update product error:', err);
    res.status(500).json({ msg: 'Server error' });
  }
};

/* --------------------------------------------------------------
   DELETE PRODUCT – only allow own products
   -------------------------------------------------------------- */
exports.deleteProduct = async (req, res) => {
  try {
    const { id } = req.params;

    const product = await Product.findOneAndDelete({
      _id: id,
      seller: req.userDoc._id, // ← Use `seller`
    });

    if (!product) {
      return res.status(404).json({ msg: 'Product not found or not yours' });
    }

    res.json({ msg: 'Product deleted' });
  } catch (err) {
    console.error('Delete product error:', err);
    res.status(500).json({ msg: 'Server error' });
  }
};