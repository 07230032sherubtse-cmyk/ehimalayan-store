// backend/models/Product.js
const mongoose = require('mongoose');

const productSchema = new mongoose.Schema(
  {
    // ── BASIC INFO ─────────────────────────────────────
    storeName: { 
      type: String, 
      required: true, 
      trim: true 
    },
    name: { 
      type: String, 
      required: true, 
      trim: true 
    },
    description: { 
      type: String, 
      trim: true,
      default: ''
    },
    category: { 
      type: String, 
      required: true, 
      trim: true 
    },

    // ── SIZE & STOCK ───────────────────────────────────
    size: { 
      type: [String], 
      default: [] 
    },
    stockQuantity: { 
      type: Number, 
      required: true, 
      min: [0, 'Stock cannot be negative'], 
      default: 10 
    },
    price: { 
      type: Number, 
      required: true, 
      min: [0, 'Price cannot be negative'] 
    },
    priceText: { 
      type: String, 
      trim: true 
    },
    shippingCharge: { 
      type: Number, 
      default: 150,
      min: 0 
    },

    // ── IMAGES ────────────────────────────────────────
    image: { 
      type: String, 
      required: true 
    },
    thumbnails: { 
      type: [String], 
      default: [] 
    },

    // ── OPTIONS & FEATURES ─────────────────────────────
    customizable: { 
      type: Boolean, 
      default: false 
    },
    isPublished: { 
      type: Boolean, 
      default: true 
    },
    popularity: { 
      type: Number, 
      default: 0 
    },

    // ── SELLER REFERENCE – NOW OPTIONAL (NOT REQUIRED) ─────
    sellerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Seller',
      required: false,  // ← NOW OPTIONAL
      index: true
    }
  },
  {
    timestamps: true,
    collection: 'products',
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
  }
);

// ── INDEXES (still fast even when sellerId is null) ─────────────────
productSchema.index({ sellerId: 1, isPublished: 1 });
productSchema.index({ category: 1, isPublished: 1 });
productSchema.index({ isPublished: 1, createdAt: -1 });
productSchema.index({ popularity: -1, isPublished: 1 });
productSchema.index({ price: 1, isPublished: 1 });

// ── TEXT SEARCH INDEX
productSchema.index({ 
  name: 'text', 
  description: 'text', 
  storeName: 'text', 
  category: 'text' 
}, { 
  weights: { name: 10, storeName: 8, category: 6, description: 4 },
  name: 'ProductTextIndex'
});

module.exports = mongoose.model('Product', productSchema);