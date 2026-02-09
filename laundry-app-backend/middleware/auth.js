const jwt = require('jsonwebtoken');
const User = require('../models/User');
const DeliveryPartner = require('../models/DeliveryPartner');
const LaundryPartner = require('../models/LaundryPartner');

const auth = async (req, res, next) => {
  try {
    const token = req.header('Authorization')?.replace('Bearer ', '');

    if (!token) {
      return res.status(401).json({ error: 'Access denied. No token provided.' });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'your-secret-key');

    // Check if user exists in any of the collections
    let user = await User.findById(decoded.id);
    if (!user) {
      user = await DeliveryPartner.findById(decoded.id);
    }
    if (!user) {
      user = await LaundryPartner.findById(decoded.id);
    }

    if (!user) {
      return res.status(401).json({ error: 'Invalid token. User not found.' });
    }

    req.user = {
      id: user._id,
      type: decoded.type || 'user' // 'user', 'delivery', 'laundry'
    };

    next();
  } catch (error) {
    console.error('Auth middleware error:', error);
    res.status(401).json({ error: 'Invalid token.' });
  }
};

module.exports = auth;
