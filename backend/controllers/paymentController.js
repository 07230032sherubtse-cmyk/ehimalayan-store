// backend/controllers/paymentController.js

const createPayment = async (req, res) => {
  try {
    const { plan } = req.body;
    const paymentId = 'pay_' + Date.now();

    res.json({
      success: true,
      paymentId,
      plan,
      message: 'Payment successful (demo)'
    });
  } catch (err) {
    res.status(500).json({ msg: 'Server error' });
  }
};

module.exports = { createPayment };