const mongoose = require('mongoose');

const orderSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  serviceType: {
    type: String,
    enum: ['wash_fold', 'ironing', 'dry_clean', 'express'],
    required: true
  },
  items: [{
    type: {
      type: String,
      enum: ['shirt', 'pants', 'suit', 'bedsheet', 'towel', 'other'],
      required: true
    },
    quantity: {
      type: Number,
      required: true,
      min: 1
    },
    description: String
  }],
  weight: {
    type: Number,
    required: true,
    min: 0.1
  },
  pickupAddress: {
    street: String,
    city: String,
    state: String,
    pincode: {
      type: String,
      required: true
    },
    coordinates: {
      latitude: Number,
      longitude: Number
    }
  },
  deliveryAddress: {
    street: String,
    city: String,
    state: String,
    pincode: {
      type: String,
      required: true
    },
    coordinates: {
      latitude: Number,
      longitude: Number
    }
  },
  pickupDateTime: {
    type: Date,
    required: true
  },
  deliveryDateTime: {
    type: Date,
    required: true
  },
  status: {
    type: String,
    enum: ['pending', 'confirmed', 'picked_up', 'washing', 'ironing', 'ready', 'out_for_delivery', 'delivered', 'cancelled'],
    default: 'pending'
  },
  deliveryPartner: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'DeliveryPartner'
  },
  laundryPartner: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'LaundryPartner'
  },
  pricing: {
    basePrice: {
      type: Number,
      required: true
    },
    deliveryFee: {
      type: Number,
      required: true
    },
    tax: {
      type: Number,
      required: true
    },
    totalPrice: {
      type: Number,
      required: true
    }
  },
  paymentMethod: {
    type: String,
    enum: ['upi', 'cash', 'wallet'],
    required: true
  },
  paymentStatus: {
    type: String,
    enum: ['pending', 'paid', 'failed', 'refunded'],
    default: 'pending'
  },
  specialInstructions: String,
  photos: {
    pickup: [String], // URLs to uploaded photos
    delivery: [String]
  },
  ratings: {
    deliveryRating: {
      type: Number,
      min: 1,
      max: 5
    },
    laundryRating: {
      type: Number,
      min: 1,
      max: 5
    },
    userReview: String
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
});

// Update updatedAt on save
orderSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

// Index for efficient queries
orderSchema.index({ user: 1, createdAt: -1 });
orderSchema.index({ status: 1 });
orderSchema.index({ 'pickupAddress.pincode': 1 });
orderSchema.index({ deliveryPartner: 1 });
orderSchema.index({ laundryPartner: 1 });

module.exports = mongoose.model('Order', orderSchema);
