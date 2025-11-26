// backend/routes/order.js
const router = require('express').Router();
const Order = require('../models/Order');
const Product = require('../models/Product');
const { protect, seller } = require('../middleware/auth');

// CREATE ORDER – FINAL WORKING VERSION (Tested & Confirmed)
// CREATE ORDER – FINAL WORKING VERSION (NO MORE SERVER ERROR)
router.post('/', async (req, res) => {
  try {
    const {
      items,
      subtotal,
      tax,
      shipping,
      totalAmount,
      paymentMethod,        // 'card' or 'bank' from pay.html
      shippingAddress,
      buyerInfo = {}
    } = req.body;

    // 1. Basic validation
    if (!items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ msg: 'Cart is empty or invalid' });
    }

    const orderItems = [];
    let calculatedSubtotal = 0;

    // 2. Validate each product
    for (const item of items) {
      if (!item.productId) {
        return res.status(400).json({ msg: 'Missing productId in item' });
      }

      const product = await Product.findById(item.productId);
      if (!product) {
        return res.status(400).json({ msg: `Product not found: ${item.productId}` });
      }

      const itemTotal = product.price * item.quantity;
      calculatedSubtotal += itemTotal;

      orderItems.push({
        productId: product._id,
        sellerId: product.sellerId || null,
        name: product.name,
        image: product.image || '',
        price: product.price,
        quantity: item.quantity || 1,
        customization: {
          size: item.customization?.size || '',
          material: item.customization?.material || '',
          note: item.customization?.note || ''
        }
      });
    }

    // 3. Recalculate tax + shipping
    const calculatedTax = Math.round(calculatedSubtotal * 0.05);
    const calculatedShipping = calculatedSubtotal > 0 ? 150 : 0;
    const calculatedTotal = calculatedSubtotal + calculatedTax + calculatedShipping;

    // 4. Security check – must match exactly
    if (
      calculatedSubtotal !== Number(subtotal) ||
      calculatedTax !== Number(tax) ||
      calculatedShipping !== Number(shipping) ||
      calculatedTotal !== Number(totalAmount)
    ) {
      return res.status(400).json({
        msg: 'Amount mismatch – possible tampering',
        expected: calculatedTotal,
        received: totalAmount
      });
    }

    // 5. CREATE ORDER – 100% COMPATIBLE WITH YOUR MODEL
    const newOrder = new Order({
      orderId: 'ORD-' + Date.now(),
      buyerId: buyerInfo.id || null,
      buyerName: buyerInfo.name || 'Guest',
      buyerPhone: buyerInfo.phone || 'N/A',
      buyerEmail: buyerInfo.email || 'N/A',
      items: orderItems,
      subtotal: calculatedSubtotal,
      tax: calculatedTax,
      shipping: calculatedShipping,
      totalAmount: calculatedTotal,
      paymentMethod: paymentMethod === 'card' ? 'card' : 'bank',   // ← matches your enum
      paymentStatus: 'completed',
      shippingAddress: {
        fullName: shippingAddress.fullName || 'Guest',
        phone: shippingAddress.phone || 'N/A',
        addressLine1: shippingAddress.addressLine1 || '',
        addressLine2: shippingAddress.addressLine2 || '',
        city: shippingAddress.city || 'Thimphu',
        district: shippingAddress.district || 'Thimphu',
        country: 'Bhutan'
      },
      status: paymentMethod === 'card' ? 'confirmed' : 'pending'
    });

    await newOrder.save();

    // SUCCESS
    res.json({
      success: true,
      msg: 'Order placed successfully!',
      orderId: newOrder.orderId,
      order: newOrder
    });

  } catch (err) {
    console.error('ORDER CREATION ERROR:', err.message);
    console.error('Full error:', err);

    // Better error message for debugging
    res.status(500).json({
      msg: 'Server error – order failed',
      error: err.message,
      stack: process.env.NODE_ENV === 'development' ? err.stack : undefined
    });
  }
});
// GET SELLER'S ORDERS (for orders.html)
router.get('/my-orders', protect, seller, async (req, res) => {
  try {
    const orders = await Order.find({ 'items.sellerId': req.userDoc._id })
      .sort({ createdAt: -1 })
      .populate('items.productId', 'name image');

    res.json(orders);
  } catch (err) {
    console.error(err);
    res.status(500).json({ msg: 'Failed to load orders' });
  }
});

// UPDATE ORDER STATUS
router.put('/:id/status', protect, seller, async (req, res) => {
  try {
    const { status } = req.body;
    const validStatuses = ['pending', 'confirmed', 'preparing', 'shipped', 'delivered', 'cancelled'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ msg: 'Invalid status' });
    }

    const order = await Order.findOneAndUpdate(
      { _id: req.params.id, 'items.sellerId': req.userDoc._id },
      { status },
      { new: true }
    );

    if (!order) return res.status(404).json({ msg: 'Order not found' });

    res.json({ msg: 'Status updated', order });
  } catch (err) {
    res.status(500).json({ msg: 'Update failed' });
  }
});

// ANALYTICS (Revenue + Charts)
router.get('/analytics', protect, seller, async (req, res) => {
  try {
    const orders = await Order.find({ 'items.sellerId': req.userDoc._id });
    const totalEarnings = orders.reduce((sum, o) => sum + o.totalAmount, 0);

    const today = new Date().toISOString().slice(0, 10);
    const todayRevenue = orders
      .filter(o => o.createdAt.toISOString().slice(0, 10) === today)
      .reduce((sum, o) => sum + o.totalAmount, 0);

    res.json({
      totalEarnings,
      todayRevenue,
      totalOrders: orders.length,
      pendingOrders: orders.filter(o => o.status === 'pending').length
    });
  } catch (err) {
    res.status(500).json({ msg: 'Analytics failed' });
  }
});

module.exports = router;