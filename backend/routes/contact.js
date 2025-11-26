// backend/routes/contact.js
const express = require('express');
const router = express.Router();
const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: '07230032.sherubtse@rub.edu.bt',
    pass: 'aruk yfcq zeuk snnb'
  }
});

router.post('/', async (req, res) => {
  const { name, email, subject, phone, message } = req.body;

  const mailOptions = {
    from: '"e_Himalayan Contact Form" <07230032.sherubtse@rub.edu.bt>',
    to: 'ehimalayan.store@gmail.com',
    replyTo: email,
    subject: `Contact: ${subject}`,
    html: `
      <h2>New Message from e_Himalayan Store</h2>
      <p><strong>Name:</strong> ${name}</p>
      <p><strong>Email:</strong> ${email}</p>
      <p><strong>Phone:</strong> ${phone || 'Not provided'}</p>
      <p><strong>Subject:</strong> ${subject}</p>
      <hr>
      <p><strong>Message:</strong></p>
      <p>${message.replace(/\n/g, '<br>')}</p>
      <br>
      <small>Sent from e_Himalayan Store Contact Form</small>
    `
  };

  try {
    await transporter.sendMail(mailOptions);
    res.json({ msg: 'Message sent! We will reply within 24 hours.' });
  } catch (err) {
    console.error('Email error:', err);
    res.status(500).json({ msg: 'Failed to send. Try again.' });
  }
});

module.exports = router;