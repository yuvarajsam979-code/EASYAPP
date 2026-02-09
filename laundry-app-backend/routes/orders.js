const express = require('express');
const { body, validationResult } = require('express-validator');
const Order = require('../models/Order');
const DeliveryPartner = require('../models/DeliveryPartner');
const LaundryPartner = require('../models/LaundryPartner');
const auth = require('../middleware/auth');

const router = express.Router();

// Create new order
router.post('/', [
  auth,
  body('serviceType').isIn(['wash_fold', 'ironing', 'dry_clean', 'express']).withMessage('Invalid service type'),
  body('items').isArray({ min: 1 }).withMessage('At least one item required'),
  body('items.*.type').isIn(['shirt', 'pants', 'suit', 'bedsheet', 'towel', 'other']).withMessage('Invalid item type'),
  body('items.*.quantity').isInt({ min: 1 }).withMessage('Quantity must be at least 1'),
  body('weight').isFloat({ min: 0.1 }).withMessage('Weight must be at least 0.1 kg'),
  body('pickupAddress.pincode').isLength({ min: 6, max: 6 }).withMessage('Invalid pincode'),
  body('deliveryAddress.pincode').isLength({ min: 6, max: 6 }).withMessage('Invalid pincode'),
  body('pickupDateTime').isISO8601().withMessage('Invalid pickup date/time'),
  body('deliveryDateTime').isISO8601().withMessage('Invalid delivery date/time'),
  body('paymentMethod').isIn(['upi', 'cash', 'wallet']).withMessage('Invalid payment method')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { serviceType, items, weight, pickupAddress, deliveryAddress, pickupDateTime, deliveryDateTime, paymentMethod, specialInstructions } = req.body;

    // Calculate pricing (simplified)
    const basePrice = calculateBasePrice(serviceType, weight);
    const deliveryFee = 40; // Fixed delivery fee
    const tax = Math.round((basePrice + deliveryFee) * 0.18); // 18% GST
    const totalPrice = basePrice + deliveryFee + tax;

    // Create order
    const order = new Order({
      user: req.user.id,
      serviceType,
      items,
      weight,
      pickupAddress,
      deliveryAddress,
      pickupDateTime: new Date(pickupDateTime),
      deliveryDateTime: new Date(deliveryDateTime),
      pricing: { basePrice, deliveryFee, tax, totalPrice },
      paymentMethod,
      specialInstructions
    });

    await order.save();

    // Auto-assign partners (simplified)
    await assignPartners(order);

    res.status(201).json({
      message: 'Order created successfully',
      order: {
        id: order._id,
        status: order.status,
        pricing: order.pricing,
        estimatedPickup: order.pickupDateTime,
        estimatedDelivery: order.deliveryDateTime
      }
    });
  } catch (error) {
    console.error('Order creation error:', error);
    res.status(500).json({ error: 'Failed to create order' });
  }
});

// Get user's orders
router.get('/', auth, async (req, res) => {
  try {
    const { page = 1, limit = 10, status } = req.query;
    const query = { user: req.user.id };
    if (status) query.status = status;

    const orders = await Order.find(query)
      .populate('deliveryPartner', 'name phone rating')
      .populate('laundryPartner', 'businessName rating')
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
    console.error('Get orders error:', error);
    res.status(500).json({ error: 'Failed to fetch orders' });
  }
});

// Get order by ID
router.get('/:id', auth, async (req, res) => {
  try {
    const order = await Order.findOne({ _id: req.params.id, user: req.user.id })
      .populate('deliveryPartner', 'name phone rating')
      .populate('laundryPartner', 'businessName rating');

    if (!order) {
      return res.status(404).json({ error: 'Order not found' });
    }

    res.json({ order });
  } catch (error) {
    console.error('Get order error:', error);
    res.status(500).json({ error: 'Failed to fetch order' });
  }
});

// Update order status (for partners)
router.patch('/:id/status', auth, [
  body('status').isIn(['confirmed', 'picked_up', 'washing', 'ironing', 'ready', 'out_for_delivery', 'delivered']).withMessage('Invalid status')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { status } = req.body;
    const order = await Order.findById(req.params.id);

    if (!order) {
      return res.status(404).json({ error: 'Order not found' });
    }

    // Check if user is authorized (delivery or laundry partner)
    const isDeliveryPartner = order.deliveryPartner && order.deliveryPartner.toString() === req.user.id;
    const isLaundryPartner = order.laundryPartner && order.laundryPartner.toString() === req.user.id;

    if (!isDeliveryPartner && !isLaundryPartner) {
      return res.status(403).json({ error: 'Not authorized to update this order' });
    }

    order.status = status;
    await order.save();

    res.json({ message: 'Order status updated', order });
  } catch (error) {
    console.error('Update order status error:', error);
    res.status(500).json({ error: 'Failed to update order status' });
  }
});

// Cancel order
router.patch('/:id/cancel', auth, async (req, res) => {
  try {
    const order = await Order.findOne({ _id: req.params.id, user: req.user.id });

    if (!order) {
      return res.status(404).json({ error: 'Order not found' });
    }

    if (['delivered', 'cancelled'].includes(order.status)) {
      return res.status(400).json({ error: 'Order cannot be cancelled' });
    }

    order.status = 'cancelled';
    await order.save();

    res.json({ message: 'Order cancelled successfully' });
  } catch (error) {
    console.error('Cancel order error:', error);
    res.status(500).json({ error: 'Failed to cancel order' });
  }
});

// Helper function to calculate base price
function calculateBasePrice(serviceType, weight) {
  const rates = {
    wash_fold: 30, // ₹30 per kg
    ironing: 20,   // ₹20 per kg
    dry_clean: 50, // ₹50 per kg
    express: 40    // ₹40 per kg (wash + iron + express)
  };

  return Math.round(rates[serviceType] * weight);
}

// Helper function to assign partners
async function assignPartners(order) {
  try {
    // Find available delivery partner in the area
    const deliveryPartner = await DeliveryPartner.findOne({
      'serviceArea.pincode': order.pickupAddress.pincode,
      isActive: true,
      isAvailable: true
    }).sort({ rating: -1 });

    if (deliveryPartner) {
      order.deliveryPartner = deliveryPartner._id;
      deliveryPartner.currentOrders += 1;
      await deliveryPartner.save();
    }

    // Find available laundry partner in the area
    const laundryPartner = await LaundryPartner.findOne({
      'businessAddress.pincode': order.pickupAddress.pincode,
      services: order.serviceType,
      isActive: true,
      isVerified: true
    }).sort({ rating: -1 });

    if (laundryPartner && laundryPartner.canAcceptOrder(order.serviceType)) {
      order.laundryPartner = laundryPartner._id;
      laundryPartner.capacity.currentLoad += 1;
      await laundryPartner.save();
    }

    order.status = 'confirmed';
    await order.save();
  } catch (error) {
    console.error('Partner assignment error:', error);
  }
}

module.exports = router;
