const express = require('express');
const { body, validationResult } = require('express-validator');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const DeliveryPartner = require('../models/DeliveryPartner');
const LaundryPartner = require('../models/LaundryPartner');
const auth = require('../middleware/auth');
const { generateOTP, sendOTP } = require('../utils/smsService');

const router = express.Router();

// Generate JWT Token
const generateToken = (userId, type) => {
  return jwt.sign(
    { id: userId, type },
    process.env.JWT_SECRET || 'your-secret-key',
    { expiresIn: '7d' }
  );
};

// User Registration
router.post('/register', [
  body('name').trim().isLength({ min: 2 }).withMessage('Name must be at least 2 characters'),
  body('email').isEmail().withMessage('Valid email required'),
  body('phone').isMobilePhone().withMessage('Valid phone number required'),
  body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { name, email, phone, password, referralCode } = req.body;

    // Check if user already exists
    const existingUser = await User.findOne({
      $or: [{ email }, { phone }]
    });
    if (existingUser) {
      return res.status(400).json({ error: 'User already exists with this email or phone' });
    }

    // Check referral code
    let referredBy = null;
    if (referralCode) {
      const referrer = await User.findOne({ referralCode });
      if (referrer) {
        referredBy = referrer._id;
        // Give bonus points to referrer
        referrer.loyaltyPoints += 50;
        await referrer.save();
      }
    }

    // Create user
    const user = new User({
      name,
      email,
      phone,
      password,
      referralCode: require('crypto').randomBytes(4).toString('hex').toUpperCase(),
      referredBy
    });

    await user.save();

    // Generate token
    const token = generateToken(user._id, 'user');

    res.status(201).json({
      message: 'Registration successful',
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        loyaltyPoints: user.loyaltyPoints
      }
    });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ error: 'Registration failed' });
  }
});

// User Login
router.post('/login', [
  body('email').isEmail().withMessage('Valid email required'),
  body('password').notEmpty().withMessage('Password required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { email, password } = req.body;

    // Find user
    const user = await User.findOne({ email }).select('+password');
    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Check password
    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Check if user is active
    if (!user.isActive) {
      return res.status(403).json({ error: 'Account is deactivated' });
    }

    // Update last login
    user.lastLogin = new Date();
    await user.save();

    // Generate token
    const token = generateToken(user._id, 'user');

    res.json({
      message: 'Login successful',
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        loyaltyPoints: user.loyaltyPoints
      }
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Login failed' });
  }
});

// Get User Profile
router.get('/profile', auth, async (req, res) => {
  try {
    let user;
    
    switch(req.user.type) {
      case 'user':
        user = await User.findById(req.user.id);
        break;
      case 'delivery':
        user = await DeliveryPartner.findById(req.user.id).select('-password');
        break;
      case 'laundry':
        user = await LaundryPartner.findById(req.user.id).select('-password');
        break;
    }

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json({ user });
  } catch (error) {
    console.error('Get profile error:', error);
    res.status(500).json({ error: 'Failed to get profile' });
  }
});

// Update User Profile
router.put('/profile', auth, [
  body('name').optional().trim().isLength({ min: 2 }).withMessage('Name must be at least 2 characters'),
  body('phone').optional().isMobilePhone().withMessage('Valid phone number required'),
  body('profileImage').optional().isURL().withMessage('Valid image URL required'),
  body('preferences.preferredPickupTime').optional().isIn(['morning', 'afternoon', 'evening', 'any']).withMessage('Invalid pickup time'),
  body('preferences.specialInstructions').optional().trim().isLength({ max: 500 }).withMessage('Instructions too long'),
  body('preferences.notificationSettings.email').optional().isBoolean().withMessage('Must be boolean'),
  body('preferences.notificationSettings.sms').optional().isBoolean().withMessage('Must be boolean'),
  body('preferences.notificationSettings.push').optional().isBoolean().withMessage('Must be boolean')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const updates = {};
    const allowedFields = ['name', 'phone', 'profileImage'];
    
    // Handle basic fields
    allowedFields.forEach(field => {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    });

    // Handle preferences separately to merge nested objects
    if (req.body.preferences) {
      const user = await User.findById(req.user.id);
      if (user) {
        updates.preferences = {
          ...user.preferences,
          ...req.body.preferences
        };
        
        // Merge notification settings if provided
        if (req.body.preferences.notificationSettings) {
          updates.preferences.notificationSettings = {
            ...user.preferences.notificationSettings,
            ...req.body.preferences.notificationSettings
          };
        }
      }
    }

    let user;
    
    switch(req.user.type) {
      case 'user':
        user = await User.findByIdAndUpdate(req.user.id, updates, { new: true });
        break;
      case 'delivery':
        user = await DeliveryPartner.findByIdAndUpdate(req.user.id, updates, { new: true });
        break;
      case 'laundry':
        user = await LaundryPartner.findByIdAndUpdate(req.user.id, updates, { new: true });
        break;
    }

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json({ 
      message: 'Profile updated successfully', 
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        profileImage: user.profileImage,
        preferences: user.preferences,
        loyaltyPoints: user.loyaltyPoints,
        wallet: user.wallet,
        subscription: user.subscription
      }
    });
  } catch (error) {
    console.error('Update profile error:', error);
    res.status(500).json({ error: 'Failed to update profile' });
  }
});

// Change Password
router.put('/password', auth, [
  body('currentPassword').notEmpty().withMessage('Current password required'),
  body('newPassword').isLength({ min: 6 }).withMessage('New password must be at least 6 characters')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { currentPassword, newPassword } = req.body;

    let user;
    
    switch(req.user.type) {
      case 'user':
        user = await User.findById(req.user.id).select('+password');
        break;
      case 'delivery':
        user = await DeliveryPartner.findById(req.user.id).select('+password');
        break;
      case 'laundry':
        user = await LaundryPartner.findById(req.user.id).select('+password');
        break;
    }

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Check current password
    const isMatch = await user.comparePassword(currentPassword);
    if (!isMatch) {
      return res.status(401).json({ error: 'Current password is incorrect' });
    }

    // Update password
    user.password = newPassword;
    await user.save();

    res.json({ message: 'Password changed successfully' });
  } catch (error) {
    console.error('Change password error:', error);
    res.status(500).json({ error: 'Failed to change password' });
  }
});

// Add Address (for users)
router.post('/addresses', auth, async (req, res) => {
  try {
    if (req.user.type !== 'user') {
      return res.status(403).json({ error: 'Only users can add addresses' });
    }

    const { label, street, city, state, pincode, coordinates, isDefault } = req.body;

    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // If setting as default, unset other defaults
    if (isDefault) {
      user.addresses.forEach(addr => addr.isDefault = false);
    }

    user.addresses.push({
      label: label || 'other',
      street,
      city,
      state,
      pincode,
      coordinates,
      isDefault: isDefault || user.addresses.length === 0
    });

    await user.save();

    res.json({ message: 'Address added successfully', addresses: user.addresses });
  } catch (error) {
    console.error('Add address error:', error);
    res.status(500).json({ error: 'Failed to add address' });
  }
});

// Logout (client-side token removal, but we can log it)
router.post('/logout', auth, (req, res) => {
  res.json({ message: 'Logged out successfully' });
});

// Send OTP for phone login
router.post('/send-otp', [
  body('phone').isMobilePhone().withMessage('Valid phone number required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { phone } = req.body;

    // Find or create user
    let user = await User.findOne({ phone });
    
    // If user doesn't exist, create a temporary user
    if (!user) {
      // Generate a random email and password for temporary user
      const tempEmail = `${phone}@temp.laundrymate.com`;
      const tempPassword = Math.random().toString(36).slice(-8);
      
      user = new User({
        name: 'User', // Will be updated after verification
        email: tempEmail,
        phone: phone,
        password: tempPassword,
        isVerified: false
      });
    }

    // Generate OTP
    const otp = generateOTP();
    
    // Hash OTP before storing
    const salt = await bcrypt.genSalt(10);
    const hashedOTP = await bcrypt.hash(otp, salt);
    
    // Store OTP with expiration (5 minutes)
    user.otp = {
      code: hashedOTP,
      expiresAt: new Date(Date.now() + 5 * 60 * 1000), // 5 minutes
      attempts: 0
    };
    
    await user.save();

    // Send OTP via SMS
    await sendOTP(phone, otp);

    res.json({
      success: true,
      message: 'OTP sent successfully',
      // In development, include OTP in response for testing
      ...(process.env.NODE_ENV !== 'production' && { otp: otp })
    });

  } catch (error) {
    console.error('Send OTP error:', error);
    res.status(500).json({ error: 'Failed to send OTP' });
  }
});

// Verify OTP and login
router.post('/verify-otp', [
  body('phone').isMobilePhone().withMessage('Valid phone number required'),
  body('otp').isLength({ min: 4, max: 4 }).isNumeric().withMessage('Valid 4-digit OTP required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { phone, otp, name } = req.body;

    // Find user with OTP
    const user = await User.findOne({ phone }).select('+otp.code');
    
    if (!user || !user.otp || !user.otp.code) {
      return res.status(400).json({ error: 'No OTP found. Please request a new OTP.' });
    }

    // Check if OTP is expired
    if (new Date() > user.otp.expiresAt) {
      // Clear expired OTP
      user.otp = { code: null, expiresAt: null, attempts: 0 };
      await user.save();
      return res.status(400).json({ error: 'OTP has expired. Please request a new one.' });
    }

    // Check max attempts
    if (user.otp.attempts >= 3) {
      // Clear OTP after max attempts
      user.otp = { code: null, expiresAt: null, attempts: 0 };
      await user.save();
      return res.status(400).json({ error: 'Too many failed attempts. Please request a new OTP.' });
    }

    // Verify OTP
    const isMatch = await bcrypt.compare(otp, user.otp.code);
    
    if (!isMatch) {
      // Increment attempts
      user.otp.attempts += 1;
      await user.save();
      return res.status(400).json({ 
        error: 'Invalid OTP',
        attemptsRemaining: 3 - user.otp.attempts
      });
    }

    // OTP verified successfully
    // Update user if name provided (for new users)
    if (name && user.name === 'User') {
      user.name = name;
    }
    
    // Mark user as verified
    user.isVerified = true;
    
    // Clear OTP
    user.otp = { code: null, expiresAt: null, attempts: 0 };
    
    // Update last login
    user.lastLogin = new Date();
    
    await user.save();

    // Generate token
    const token = jwt.sign(
      { id: user._id, type: 'user' },
      process.env.JWT_SECRET || 'your-secret-key',
      { expiresIn: '7d' }
    );

    res.json({
      success: true,
      message: 'Login successful',
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        loyaltyPoints: user.loyaltyPoints,
        isVerified: user.isVerified
      }
    });

  } catch (error) {
    console.error('Verify OTP error:', error);
    res.status(500).json({ error: 'Failed to verify OTP' });
  }
});

module.exports = router;
