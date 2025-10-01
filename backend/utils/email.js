const nodemailer = require("nodemailer");
const sendgridTransport = require("nodemailer-sendgrid-transport");
require("dotenv").config();
const transporter = nodemailer.createTransport(
  sendgridTransport({
    auth: {
      api_key: process.env.SENDGRID_API_KEY,
    },
  })
);

module.exports = {
  sendOTP: async (email, otp) => {
    try {
      await transporter.sendMail({
        to: email,
        from: "contact.trackeye@gmail.com",
        subject: "Blink Detector OTP Verification",
        html: `
          <h2>Your OTP Code</h2>
          <p>Your one-time password (OTP) is: <strong>${otp}</strong></p>
          <p>This code is valid for 5 minutes.</p>
        `,
      });
      console.log(`OTP sent to ${email}`);
    } catch (err) {
      console.error("Email error:", err);
      throw new Error(`Failed to send OTP: ${err.message}`);
    }
  },
};
