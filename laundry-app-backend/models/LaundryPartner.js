const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const laundryPartnerSchema = new mongoose.Schema({
  // Business Information
  businessName: {
    type: String,
    required: true,
    trim: true,
    minlength: 2
  },
  ownerName: {
    type: String,
    required: true,
    trim: true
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
  logo: {
    type: String,
    default: ''
  },
  
  // Business Address
  businessAddress: {
    street: String,
    city: {
      type: String,
      required: true
    },
    state: {
      type: String,
      required: true
    },
    pincode: {
      type: String,
      required: true
    },
    coordinates: {
      latitude: Number,
      longitude: Number
    }
  },
  
  // Contact Information
  contactPerson: {
    name: String,
    phone: String,
    email: String
  },
  
  // Services Offered
  services: [{
    type: String,
    enum: ['wash_fold', 'ironing', 'dry_clean', 'express'],
    required: true
  }],
  
  // Capacity Management
  capacity: {
    maxOrders: {
      type: Number,
      required: true,
      min: 1,
      default: 50
    },
    currentLoad: {
      type: Number,
      default: 0
    },
    dailyCapacity: {
      type: Number,
      default: 100 // in kg
    },
    currentDailyLoad: {
      type: Number,
      default: 0 // in kg
    },
    isAcceptingOrders: {
      type: Boolean,
      default: true
    }
  },
  
  // Operating Hours
  operatingHours: {
    monday: { open: String, close: String },
    tuesday: { open: String, close: String },
    wednesday: { open: String, close: String },
    thursday: { open: String, close: String },
    friday: { open: String, close: String },
    saturday: { open: String, close: String },
    sunday: { open: String, close: String, isClosed: Boolean }
  },
  
  // Equipment & Infrastructure
  equipment: {
    washingMachines: Number,
    dryers: Number,
    ironingStations: Number,
    steamGenerators: Number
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
  completedOrders: {
    type: Number,
    default: 0
  },
  cancelledOrders: {
    type: Number,
    default: 0
  },
  averageProcessingTime: {
    type: Number,
    default: 24 // in hours
  },
  
  // Quality Certifications
  certifications: [{
    name: String,
    issuedBy: String,
    validUntil: Date,
    documentUrl: String
  }],
  
  // Pricing (can be customized per partner)
  customPricing: {
    washFoldPerKg: Number,
    ironingPerKg: Number,
    dryCleanPerKg: Number,
    expressSurcharge: Number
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
    }
  },
  
  // Verification & Compliance
  isVerified: {
    type: Boolean,
    default: false
  },
  verificationDocuments: {
    businessLicense: String,
    gstCertificate: String,
    pollutionControl: String,
    fireSafety: String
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
  }
}, {
  timestamps: true
});

// Hash password before saving
laundryPartnerSchema.pre('save', async function(next) {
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
laundryPartnerSchema.methods.comparePassword = async function(candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

// Check if can accept order
laundryPartnerSchema.methods.canAcceptOrder = function(serviceType) {
  if (!this.isActive || !this.isVerified || this.accountStatus !== 'active') {
    return false;
  }
  
  if (!this.services.includes(serviceType)) {
    return false;
  }
  
  if (!this.capacity.isAcceptingOrders) {
    return false;
  }
  
  if (this.capacity.currentLoad >= this.capacity.maxOrders) {
    return false;
  }
  
  return true;
};

// Update rating
laundryPartnerSchema.methods.updateRating = function(newRating) {
  if (this.totalRatings === 0) {
    this.rating = newRating;
  } else {
    this.rating = ((this.rating * this.totalRatings) + newRating) / (this.totalRatings + 1);
  }
  this.totalRatings += 1;
};

// Get pricing for service
laundryPartnerSchema.methods.getPrice = function(serviceType, weight) {
  const baseRates = {
    wash_fold: 30,
    ironing: 20,
    dry_clean: 50,
    express: 40
  };
  
  let rate = this.customPricing?.washFoldPerKg || baseRates.wash_fold;
  
  switch(serviceType) {
    case 'wash_fold':
      rate = this.customPricing?.washFoldPerKg || baseRates.wash_fold;
      break;
    case 'ironing':
      rate = this.customPricing?.ironingPerKg || baseRates.ironing;
      break;
    case 'dry_clean':
      rate = this.customPricing?.dryCleanPerKg || baseRates.dry_clean;
      break;
    case 'express':
      rate = this.customPricing?.expressSurcharge || baseRates.express;
      break;
  }
  
  return rate * weight;
};

// Index for efficient queries
laundryPartnerSchema.index({ email: 1 });
laundryPartnerSchema.index({ phone: 1 });
laundryPartnerSchema.index({ 'businessAddress.pincode': 1 });
laundryPartnerSchema.index({ services: 1 });
laundryPartnerSchema.index({ isActive: 1, isVerified: 1, 'capacity.isAcceptingOrders': 1 });
laundryPartnerSchema.index({ rating: -1 });

module.exports = mongoose.model('LaundryPartner', laundryPartnerSchema);

