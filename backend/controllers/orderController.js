// backend/controllers/orderController.js
const Order = require('../models/Order');
const Product = require('../models/Product');

// CREATE ORDER – AFTER PAYMENT (FROM pay.html)
exports.createOrder = async (req, res) => {
  try {
    const { items, totalAmount, shippingAddress, paymentMethod } = req.body;
    const buyerId = req.user?._id || null; // Guest checkout allowed

    if (!items || items.length === 0) {
      return res.status(400).json({ msg: 'Cart is empty' });
    }

    const orderItems = [];
    for (const cartItem of items) {
      const product = await Product.findById(cartItem.productId || cartItem._id);
      if (!product) {
        return res.status(404).json({ msg: `Product not found: ${cartItem.productId}` });
      }
      if (product.stockQuantity < cartItem.quantity) {
        return res.status(400).json({ msg: `Not enough stock for ${product.name}` });
      }

      orderItems.push({
        productId: product._id,
        sellerId: product.seller,
        name: product.name,
        image: product.image,
        price: product.price,
        quantity: cartItem.quantity,
        customization: cartItem.customization || ''
      });

      // Reduce stock
      await Product.findByIdAndUpdate(product._id, {
        $inc: { stockQuantity: -cartItem.quantity }
      });
    }

    const order = new Order({
      buyerId,
      items: orderItems,
      totalAmount,
      paymentMethod,
      shippingAddress,
      status: 'pending',
      paymentStatus: 'pending'
    });

    await order.save();

    res.status(201).json({ msg: 'Order created successfully!', order });
  } catch (err) {
    console.error('Create order error:', err);
    res.status(500).json({ msg: 'Server error' });
  }
};

// GET BUYER ORDERS (optional)
exports.getBuyerOrders = async (req, res) => {
  try {
    const orders = await Order.find({ buyerId: req.user._id }).sort({ createdAt: -1 });
    res.json({ orders });
  } catch (err) {
    console.error('Get buyer orders error:', err);
    res.status(500).json({ msg: 'Server error' });
  }
};

// GET SELLER'S ORDERS – FOR orders.html
exports.getSellerOrders = async (req, res) => {
  try {
    const orders = await Order.find({ 'items.sellerId': req.user._id })
      .populate('buyerId', 'fullName email phone')
      .sort({ createdAt: -1 });

    // FIXED: Return array directly (not { orders })
    res.json(orders);
  } catch (err) {
    console.error('Get seller orders error:', err);
    res.status(500).json({ msg: 'Server error' });
  }
};

// UPDATE ORDER STATUS – FOR SELLER
exports.updateOrderStatus = async (req, res) => {
  try {
    const { status } = req.body;

    const order = await Order.findOneAndUpdate(
      { _id: req.params.id, 'items.sellerId': req.user._id },
      { status },
      { new: true }
    );

    if (!order) return res.status(404).json({ msg: 'Order not found or not yours' });

    res.json({ msg: 'Status updated', order });
  } catch (err) {
    console.error('Update status error:', err);
    res.status(500).json({ msg: 'Server error' });
  }
};

// GET ANALYTICS FOR SELLER – SHOW ALL ORDERS (PENDING + COMPLETED)
exports.getSellerAnalytics = async (req, res) => {
  try {
    const orders = await Order.find({ 'items.sellerId': req.user._id });

    const totalEarnings = orders.reduce((sum, o) => {
      const sellerItems = o.items.filter(i => i.sellerId.toString() === req.user._id.toString());
      return sum + sellerItems.reduce((s, i) => s + i.price * i.quantity, 0);
    }, 0);

    const thisMonth = new Date();
    thisMonth.setDate(1);
    thisMonth.setHours(0, 0, 0, 0);

    const monthEarnings = orders
      .filter(o => new Date(o.createdAt) >= thisMonth)
      .reduce((sum, o) => {
        const sellerItems = o.items.filter(i => i.sellerId.toString() === req.user._id.toString());
        return sum + sellerItems.reduce((s, i) => s + i.price * i.quantity, 0);
      }, 0);

    res.json({
      totalEarnings,
      monthEarnings,
      pendingPayout: totalEarnings,
      salesLabels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'],
      salesData: [0, 0, 0, 0, monthEarnings, totalEarnings],
      payments: {
        BNBL: monthEarnings * 0.6,
        BOBL: monthEarnings * 0.3,
        card: monthEarnings * 0.1
      }
    });
  } catch (err) {
    console.error('Analytics error:', err);
    res.status(500).json({ msg: 'Server error' });
  }
};