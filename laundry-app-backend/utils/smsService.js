/**
 * SMS Service for sending OTP and notifications
 * Currently using mock implementation for development
 * Replace with actual SMS provider (Twilio, MSG91, etc.) for production
 */

// Generate a random 4-digit OTP
const generateOTP = () => {
  return Math.floor(1000 + Math.random() * 9000).toString();
};

// Mock SMS service for development
// In production, replace this with actual SMS API calls
const sendSMS = async (phoneNumber, message) => {
  // Log to console for development
  console.log('========================================');
  console.log('📱 SMS SENT TO:', phoneNumber);
  console.log('📝 MESSAGE:', message);
  console.log('========================================');
  
  // Simulate API delay
  await new Promise(resolve => setTimeout(resolve, 500));
  
  return {
    success: true,
    messageId: `mock-${Date.now()}`,
    timestamp: new Date().toISOString()
  };
};

// Send OTP via SMS
const sendOTP = async (phoneNumber, otp) => {
  const message = `Your LaundryMate verification code is: ${otp}. Valid for 5 minutes. Do not share this code with anyone.`;
  return await sendSMS(phoneNumber, message);
};

// Send order notification
const sendOrderNotification = async (phoneNumber, orderDetails) => {
  const message = `Your laundry order ${orderDetails.orderId} has been ${orderDetails.status}. Track your order in the app.`;
  return await sendSMS(phoneNumber, message);
};

// Send delivery notification
const sendDeliveryNotification = async (phoneNumber, orderId) => {
  const message = `Your laundry order ${orderId} is out for delivery. Our delivery partner will arrive shortly.`;
  return await sendSMS(phoneNumber, message);
};

module.exports = {
  generateOTP,
  sendOTP,
  sendOrderNotification,
  sendDeliveryNotification
};
