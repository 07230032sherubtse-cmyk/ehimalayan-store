// backend/server.js
require('dotenv').config();

const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const path = require('path');

const app = express();

// MIDDLEWARE
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use('/uploads', express.static('uploads'));
app.use('/picture', express.static(path.join(__dirname, '../picture')));
app.use('/public', express.static(path.join(__dirname, '../public')));

// ROUTES – FIXED FILE NAME
app.use('/api/auth', require('./routes/auth'));
app.use('/api/products', require('./routes/products'));
app.use('/api/order', require('./routes/order'));   
app.use('/api/seller', require('./routes/seller'));
app.use('/api/payments', require('./routes/payments'));
app.use('/api/categories', require('./routes/category'));
app.use('/api/buyer', require('./routes/buyer'));
app.use('/api/admin', require('./routes/admin'));
app.use('/api/contact', require('./routes/contact'));


// 404 & ERROR HANDLER
app.use((req, res, next) => {
  if (req.originalUrl.startsWith('/api/')) {
    return res.status(404).json({ msg: 'API route not found' });
  }
  next();
});

app.use((err, req, res, next) => {
  console.error('SERVER ERROR:', err.stack);
  if (req.originalUrl.startsWith('/api/')) {
    return res.status(err.status || 500).json({ msg: err.message || 'Server error' });
  }
  next();
});

// MongoDB
mongoose.connect(process.env.MONGO_URI)
  .then(() => console.log('MongoDB COMPASS CONNECTED'))
  .catch(err => console.error('MongoDB error:', err));

// START SERVER
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
  console.log(`eHimalayan Store LIVE IN BHUTAN & THE WORLD!`);
});