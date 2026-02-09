const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const deliveryPartnerSchema = new mongoose.Schema({
  // Personal Information
  name: {
    type: String,
    required: true,
    trim: true,
    minlength: 2
  },
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true
  },
  phone: {
    type: String,
    required: true,
    unique: true
  },
  password: {
    type: String,
    required: true,
    minlength: 6,
    select: false
  },
  profileImage: {
    type: String,
    default: ''
  },
  
  // Vehicle Information
  vehicle: {
    type: {
      type: String,
      enum: ['bike', 'scooter', 'car'],
      required: true
    },
    number: {
      type: String,
      required: true
    },
    model: String,
    color: String,
    registrationDocument: String,
    insuranceDocument: String
  },
  
  // License Information
  license: {
    number: String,
    expiryDate: Date,
    documentUrl: String
  },
  
  // Service Area
  serviceArea: [{
    pincode: {
      type: String,
      required: true
    },
    areaName: String,
    city: String
  }],
  
  // Current Location (for real-time tracking)
  currentLocation: {
    latitude: Number,
    longitude: Number,
    lastUpdated: Date
  },
  
  // Availability Status
  isAvailable: {
    type: Boolean,
    default: true
  },
  workingHours: {
    start: {
      type: String,
      default: '08:00'
    },
    end: {
      type: String,
      default: '21:00'
    }
  },
  
  // Performance Metrics
  rating: {
    type: Number,
    default: 0,
    min: 0,
    max: 5
  },
  totalRatings: {
    type: Number,
    default: 0
  },
  completedDeliveries: {
    type: Number,
    default: 0
  },
  cancelledDeliveries: {
    type: Number,
    default: 0
  },
  onTimeDeliveryRate: {
    type: Number,
    default: 100
  },
  
  // Order Management
  currentOrders: {
    type: Number,
    default: 0
  },
  maxConcurrentOrders: {
    type: Number,
    default: 5
  },
  
  // Earnings
  earnings: {
    totalEarnings: {
      type: Number,
      default: 0
    },
    pendingPayout: {
      type: Number,
      default: 0
    },
    lastPayoutDate: Date,
    bankAccount: {
      accountNumber: String,
      accountHolderName: String,
      bankName: String,
      ifscCode: String
    },
    upiId: String
  },
  
  // Verification & Compliance
  isVerified: {
    type: Boolean,
    default: false
  },
  verificationDocuments: {
    aadharCard: String,
    panCard: String,
    policeVerification: String,
    addressProof: String
  },
  verificationStatus: {
    type: String,
    enum: ['pending', 'under_review', 'verified', 'rejected'],
    default: 'pending'
  },
  verificationNotes: String,
  
  // Account Status
  isActive: {
    type: Boolean,
    default: true
  },
  accountStatus: {
    type: String,
    enum: ['active', 'suspended', 'deactivated'],
    default: 'active'
  },
  suspensionReason: String,
  
  // Timestamps
  lastActiveAt: {
    type: Date,
    default: null
  },
  lastOrderAt: {
    type: Date,
    default: null
  }
}, {
  timestamps: true
});

// Hash password before saving
deliveryPartnerSchema.pre('save', async function(next) {
  if (!this.isModified('password')) return next();
  
  try {
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
    next();
  } catch (error) {
    next(error);
  }
});

// Compare password method
deliveryPartnerSchema.methods.comparePassword = async function(candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

// Check if can accept new order
deliveryPartnerSchema.methods.canAcceptOrder = function() {
  return this.isActive && 
         this.isVerified && 
         this.isAvailable && 
         this.currentOrders < this.maxConcurrentOrders &&
         this.accountStatus === 'active';
};

// Calculate rating
deliveryPartnerSchema.methods.updateRating = function(newRating) {
  if (this.totalRatings === 0) {
    this.rating = newRating;
  } else {
    this.rating = ((this.rating * this.totalRatings) + newRating) / (this.totalRatings + 1);
  }
  this.totalRatings += 1;
};

// Index for efficient queries
deliveryPartnerSchema.index({ email: 1 });
deliveryPartnerSchema.index({ phone: 1 });
deliveryPartnerSchema.index({ 'serviceArea.pincode': 1 });
deliveryPartnerSchema.index({ isAvailable: 1, isActive: 1, isVerified: 1 });
deliveryPartnerSchema.index({ rating: -1 });

module.exports = mongoose.model('DeliveryPartner', deliveryPartnerSchema);

