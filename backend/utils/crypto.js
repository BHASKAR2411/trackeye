const bcrypt = require('bcrypt');
const { v4: uuidv4 } = require('uuid');

module.exports = {
  hashPin: async (pin) => {
    try {
      const salt = await bcrypt.genSalt(10);
      return await bcrypt.hash(pin, salt);
    } catch (err) {
      console.error('Hashing error:', err);
      throw new Error('Failed to hash pin');
    }
  },
  verifyPin: async (pin, hash) => {
    try {
      return await bcrypt.compare(pin, hash);
    } catch (err) {
      console.error('Pin verification error:', err);
      throw new Error('Failed to verify pin');
    }
  },
  generateOTP: () => {
    return Math.floor(100000 + Math.random() * 900000).toString(); // 6-digit OTP
  },
  generateDeviceId: () => {
    return uuidv4();
  }
};