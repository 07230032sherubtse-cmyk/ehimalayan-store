// backend/models/Order.js
const mongoose = require('mongoose');

const orderItemSchema = new mongoose.Schema({
  productId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Product',
    required: true
  },
  sellerId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Seller',
    required: false
  },
  name: { type: String, required: true },
  image: { type: String, required: true },
  price: { type: Number, required: true },
  quantity: { type: Number, required: true, min: 1 },
  customization: {
    size: { type: String },
    material: { type: String },
    note: { type: String }
  } // ← NOW AN OBJECT – FULLY WORKING
});

const orderSchema = new mongoose.Schema(
  {
    // ── BUYER REFERENCE – OPTIONAL FOR GUEST CHECKOUT ─────
    buyerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Buyer',
      required: false
    },

    // ── ORDER ITEMS ───────────────────────────────────────
    items: [orderItemSchema],

    // ── TOTALS & PAYMENT ──────────────────────────────────
    totalAmount: {
      type: Number,
      required: true,
      min: 0
    },

    // ← NEW FIELDS ADDED BELOW – ONLY THESE THREE LINES ARE NEW
    subtotal: { type: Number, default: 0 },        // e.g. 2000
    tax: { type: Number, default: 0 },            // 5% BST → 100
    shipping: { type: Number, default: 150 },     // Fixed 150 Nu (or 0 if free)
    // ← END OF NEW FIELDS

    paymentMethod: {
      type: String,
      enum: ['card', 'bank', 'qr'],
      required: true
    },
    paymentStatus: {
      type: String,
      enum: ['pending', 'completed', 'failed'],
      default: 'pending'
    },
    paymentDetails: {
  bankName: { type: String },
  journalNo: { type: String }
},


    // ── ORDER STATUS ──────────────────────────────────────
    status: {
      type: String,
      enum: ['pending', 'confirmed', 'preparing', 'shipped', 'delivered', 'cancelled'],
      default: 'pending'
    },

    // ── SHIPPING ADDRESS ──────────────────────────────────
    shippingAddress: {
      fullName: { type: String, required: true },
      phone: { type: String, required: true },
      addressLine1: { type: String, required: true },
      addressLine2: { type: String },
      city: { type: String, required: true },
      district: { type: String, required: true },
      country: { type: String, default: 'Bhutan' }
    },

    // ── CUSTOMER NOTE ─────────────────────────────────────
    customerNote: { type: String },

    // ── TRACKING ──────────────────────────────────────────
    trackingNumber: { type: String },
    deliveredAt: { type: Date }
  },
  {
    timestamps: true,
    collection: 'orders'
  }
);

// ── INDEXES FOR SPEED ───────────────────────────────────
orderSchema.index({ buyerId: 1, createdAt: -1 });
orderSchema.index({ 'items.sellerId': 1, createdAt: -1 });
orderSchema.index({ status: 1 });
orderSchema.index({ paymentStatus: 1 });
orderSchema.index({ createdAt: -1 });

module.exports = mongoose.model('Order', orderSchema);