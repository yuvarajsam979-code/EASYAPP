const express = require('express');
const { body, validationResult } = require('express-validator');
const DeliveryPartner = require('../models/DeliveryPartner');
const LaundryPartner = require('../models/LaundryPartner');
const Order = require('../models/Order');
const auth = require('../middleware/auth');

const router = express.Router();

// Delivery Partner Routes

// Register delivery partner
router.post('/delivery/register', [
  body('name').trim().isLength({ min: 2 }).withMessage('Name must be at least 2 characters'),
  body('email').isEmail().withMessage('Valid email required'),
  body('phone').isMobilePhone().withMessage('Valid phone number required'),
  body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
  body('vehicle.type').isIn(['bike', 'scooter', 'car']).withMessage('Invalid vehicle type'),
  body('vehicle.number').trim().notEmpty().withMessage('Vehicle number required'),
  body('serviceArea.pincode').isLength({ min: 6, max: 6 }).withMessage('Valid pincode required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { name, email, phone, password, vehicle, serviceArea, documents } = req.body;

    // Check if partner already exists
    const existingPartner = await DeliveryPartner.findOne({
      $or: [{ email }, { phone }]
    });
    if (existingPartner) {
      return res.status(400).json({ error: 'Partner already exists with this email or phone' });
    }

    const partner = new DeliveryPartner({
      name,
      email,
      phone,
      password,
      vehicle,
      serviceArea,
      documents
    });

    await partner.save();

    res.status(201).json({
      message: 'Delivery partner registered successfully. Awaiting verification.',
      partner: {
        id: partner._id,
        name: partner.name,
        email: partner.email,
        isVerified: partner.isVerified
      }
    });
  } catch (error) {
    console.error('Delivery partner registration error:', error);
    res.status(500).json({ error: 'Failed to register delivery partner' });
  }
});

// Get delivery partner's orders
router.get('/delivery/orders', auth, async (req, res) => {
  try {
    const { page = 1, limit = 10, status } = req.query;
    const query = { deliveryPartner: req.user.id };
    if (status) query.status = status;

    const orders = await Order.find(query)
      .populate('user', 'name phone')
      .populate('laundryPartner', 'businessName')
      .sort({ createdAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await Order.countDocuments(query);

    res.json({
      orders,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Get delivery orders error:', error);
    res.status(500).json({ error: 'Failed to fetch orders' });
  }
});

// Update delivery partner availability
router.patch('/delivery/availability', auth, [
  body('isAvailable').isBoolean().withMessage('isAvailable must be boolean')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { isAvailable } = req.body;
    const partner = await DeliveryPartner.findById(req.user.id);

    if (!partner) {
      return res.status(404).json({ error: 'Delivery partner not found' });
    }

    partner.isAvailable = isAvailable;
    await partner.save();

    res.json({ message: 'Availability updated successfully', isAvailable: partner.isAvailable });
  } catch (error) {
    console.error('Update availability error:', error);
    res.status(500).json({ error: 'Failed to update availability' });
  }
});

// Laundry Partner Routes

// Register laundry partner
router.post('/laundry/register', [
  body('businessName').trim().isLength({ min: 2 }).withMessage('Business name must be at least 2 characters'),
  body('ownerName').trim().isLength({ min: 2 }).withMessage('Owner name must be at least 2 characters'),
  body('email').isEmail().withMessage('Valid email required'),
  body('phone').isMobilePhone().withMessage('Valid phone number required'),
  body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
  body('businessAddress.pincode').isLength({ min: 6, max: 6 }).withMessage('Valid pincode required'),
  body('services').isArray({ min: 1 }).withMessage('At least one service required'),
  body('capacity.maxOrders').isInt({ min: 1 }).withMessage('Max orders must be at least 1')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { businessName, ownerName, email, phone, password, businessAddress, services, capacity, documents } = req.body;

    // Check if partner already exists
    const existingPartner = await LaundryPartner.findOne({
      $or: [{ email }, { phone }]
    });
    if (existingPartner) {
      return res.status(400).json({ error: 'Partner already exists with this email or phone' });
    }

    const partner = new LaundryPartner({
      businessName,
      ownerName,
      email,
      phone,
      password,
      businessAddress,
      services,
      capacity,
      documents
    });

    await partner.save();

    res.status(201).json({
      message: 'Laundry partner registered successfully. Awaiting verification.',
      partner: {
        id: partner._id,
        businessName: partner.businessName,
        email: partner.email,
        isVerified: partner.isVerified
      }
    });
  } catch (error) {
    console.error('Laundry partner registration error:', error);
    res.status(500).json({ error: 'Failed to register laundry partner' });
  }
});

// Get laundry partner's orders
router.get('/laundry/orders', auth, async (req, res) => {
  try {
    const { page = 1, limit = 10, status } = req.query;
    const query = { laundryPartner: req.user.id };
    if (status) query.status = status;

    const orders = await Order.find(query)
      .populate('user', 'name phone')
      .populate('deliveryPartner', 'name')
      .sort({ createdAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await Order.countDocuments(query);

    res.json({
      orders,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Get laundry orders error:', error);
    res.status(500).json({ error: 'Failed to fetch orders' });
  }
});

// Update laundry partner capacity
router.patch('/laundry/capacity', auth, [
  body('maxOrders').optional().isInt({ min: 1 }).withMessage('Max orders must be at least 1'),
  body('isAcceptingOrders').optional().isBoolean().withMessage('isAcceptingOrders must be boolean')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const updates = {};
    if (req.body.maxOrders !== undefined) updates['capacity.maxOrders'] = req.body.maxOrders;
    if (req.body.isAcceptingOrders !== undefined) updates['capacity.isAcceptingOrders'] = req.body.isAcceptingOrders;

    const partner = await LaundryPartner.findByIdAndUpdate(
      req.user.id,
      updates,
      { new: true }
    );

    if (!partner) {
      return res.status(404).json({ error: 'Laundry partner not found' });
    }

    res.json({ message: 'Capacity updated successfully', capacity: partner.capacity });
  } catch (error) {
    console.error('Update capacity error:', error);
    res.status(500).json({ error: 'Failed to update capacity' });
  }
});

// Get available delivery partners in area
router.get('/delivery/available/:pincode', async (req, res) => {
  try {
    const { pincode } = req.params;

    const partners = await DeliveryPartner.find({
      'serviceArea.pincode': pincode,
      isActive: true,
      isAvailable: true,
      isVerified: true
    })
    .select('name phone rating vehicle currentOrders')
    .sort({ rating: -1, currentOrders: 1 })
    .limit(10);

    res.json({ partners });
  } catch (error) {
    console.error('Get available delivery partners error:', error);
    res.status(500).json({ error: 'Failed to fetch available partners' });
  }
});

// Get available laundry partners in area
router.get('/laundry/available/:pincode/:serviceType', async (req, res) => {
  try {
    const { pincode, serviceType } = req.params;

    const partners = await LaundryPartner.find({
      'businessAddress.pincode': pincode,
      services: serviceType,
      isActive: true,
      isVerified: true,
      'capacity.isAcceptingOrders': true
    })
    .select('businessName rating services capacity')
    .sort({ rating: -1, 'capacity.currentLoad': 1 })
    .limit(10);

    res.json({ partners });
  } catch (error) {
    console.error('Get available laundry partners error:', error);
    res.status(500).json({ error: 'Failed to fetch available partners' });
  }
});

module.exports = router;
