const { ipcMain } = require("electron");
const { query } = require("../utils/db");
const { sendOTP } = require("../utils/email");
const {
  hashPin,
  verifyPin,
  generateOTP,
  generateDeviceId,
} = require("../utils/crypto");
const sgMail = require("@sendgrid/mail");
require("dotenv").config();

sgMail.setApiKey(process.env.SENDGRID_API_KEY);

let store;

(async () => {
  const { default: Store } = await import("electron-store");
  store = new Store();
})();

const registerAuthHandlers = () => {
  ipcMain.handle(
    "auth:signUp",
    async (event, { name, email, pin, confirmPin, organization, address }) => {
      try {
        if (!store) throw new Error("Store not initialized");
        if (pin !== confirmPin) throw new Error("Pins do not match");
        if (pin.length !== 6 || !/^\d+$/.test(pin))
          throw new Error("Pin must be 6 digits");

        const pinHash = await hashPin(pin);
        const deviceId = generateDeviceId();
        const result = await query(
          "INSERT INTO users (name, email, pin_hash, organization, address, device_id) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id",
          [name, email, pinHash, organization, address, deviceId]
        );

        const otp = generateOTP();
        const expiresAt = new Date(Date.now() + 5 * 60 * 1000);
        await query(
          "INSERT INTO otps (email, otp, expires_at) VALUES ($1, $2, $3)",
          [email, otp, expiresAt]
        );

        await sendOTP(email, otp);

        store.set("session", { name, email, organization, deviceId });

        return { success: true, message: "OTP sent to email" };
      } catch (err) {
        console.error("Sign-up error:", err);
        return { success: false, error: err.message };
      }
    }
  );

  ipcMain.handle("auth:signIn", async (event, { email, pin }) => {
    try {
      if (!store) throw new Error("Store not initialized");
      const session = store.get("session") || {};
      if (session.email === email) {
        const result = await query(
          "SELECT pin_hash, device_id, name, organization FROM users WHERE email = $1",
          [email]
        );
        if (result.rows.length === 0) throw new Error("User not found");

        const { pin_hash, device_id, name, organization } = result.rows[0];
        if (device_id !== session.deviceId)
          throw new Error("Device mismatch, OTP required");

        const isValid = await verifyPin(pin, pin_hash);
        if (!isValid) throw new Error("Invalid pin");

        store.set("session", {
          name,
          email,
          organization,
          deviceId: device_id,
        });

        return { success: true, message: "Signed in successfully" };
      } else {
        throw new Error("Email does not match session, OTP required");
      }
    } catch (err) {
      console.error("Sign-in error:", err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle("auth:sendOTP", async (event, email) => {
    try {
      const result = await query("SELECT id FROM users WHERE email = $1", [
        email,
      ]);
      if (result.rows.length === 0) throw new Error("User not found");

      const otp = generateOTP();
      const expiresAt = new Date(Date.now() + 5 * 60 * 1000);
      await query(
        "INSERT INTO otps (email, otp, expires_at) VALUES ($1, $2, $3)",
        [email, otp, expiresAt]
      );

      await sendOTP(email, otp);
      return { success: true, message: "OTP sent to email" };
    } catch (err) {
      console.error("Send OTP error:", err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle("auth:verifyOTP", async (event, { email, otp }) => {
    try {
      if (!store) throw new Error("Store not initialized");
      const result = await query(
        "SELECT otp, expires_at FROM otps WHERE email = $1 ORDER BY created_at DESC LIMIT 1",
        [email]
      );
      if (result.rows.length === 0) throw new Error("No OTP found");
      const { otp: storedOTP, expires_at } = result.rows[0];

      if (new Date() > new Date(expires_at)) throw new Error("OTP expired");
      if (otp !== storedOTP) throw new Error("Invalid OTP");

      const deviceId = generateDeviceId();
      await query("UPDATE users SET device_id = $1 WHERE email = $2", [
        deviceId,
        email,
      ]);

      const userResult = await query(
        "SELECT name, organization FROM users WHERE email = $1",
        [email]
      );
      if (userResult.rows.length === 0) throw new Error("User not found");
      const { name, organization } = userResult.rows[0];
      store.set("session", { name, email, organization, deviceId });

      await query("DELETE FROM otps WHERE email = $1", [email]);

      return { success: true, message: "OTP verified, signed in" };
    } catch (err) {
      console.error("OTP verification error:", err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle("session:get", async () => {
    if (!store) throw new Error("Store not initialized");
    return store.get("session") || {};
  });

  ipcMain.handle("session:set", async (event, data) => {
    if (!store) throw new Error("Store not initialized");
    store.set("session", data);
    return { success: true };
  });

  ipcMain.handle("session:clear", async () => {
    if (!store) throw new Error("Store not initialized");
    store.clear();
    return { success: true };
  });

  ipcMain.handle("auth:getUserDetails", async () => {
    try {
      if (!store) throw new Error("Store not initialized");
      const session = store.get("session") || {};
      if (!session.email) throw new Error("User not authenticated");

      const result = await query(
        "SELECT name, email, organization FROM users WHERE email = $1",
        [session.email]
      );
      if (result.rows.length === 0) throw new Error("User not found");

      return { success: true, user: result.rows[0] };
    } catch (err) {
      console.error("Get user details error:", err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle("auth:getEmployeeCount", async () => {
    try {
      if (!store) throw new Error("Store not initialized");
      const session = store.get("session") || {};
      if (!session.email) throw new Error("User not authenticated");

      const userResult = await query("SELECT id FROM users WHERE email = $1", [
        session.email,
      ]);
      if (userResult.rows.length === 0) throw new Error("User not found");
      const userId = userResult.rows[0].id;

      const countResult = await query(
        "SELECT COUNT(*) FROM employees WHERE user_id = $1",
        [userId]
      );
      const count = parseInt(countResult.rows[0].count, 10);

      return { success: true, count };
    } catch (err) {
      console.error("Get employee count error:", err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle(
    "auth:changePin",
    async (event, { currentPin, newPin, confirmPin }) => {
      try {
        if (!store) throw new Error("Store not initialized");
        const session = store.get("session") || {};
        if (!session.email) throw new Error("User not authenticated");

        if (newPin !== confirmPin)
          throw new Error("New pin and confirmation do not match");
        if (newPin.length !== 6 || !/^\d+$/.test(newPin))
          throw new Error("New pin must be 6 digits");

        const userResult = await query(
          "SELECT pin_hash FROM users WHERE email = $1",
          [session.email]
        );
        if (userResult.rows.length === 0) throw new Error("User not found");

        const isValid = await verifyPin(
          currentPin,
          userResult.rows[0].pin_hash
        );
        if (!isValid) throw new Error("Current pin is incorrect");

        const newPinHash = await hashPin(newPin);
        await query("UPDATE users SET pin_hash = $1 WHERE email = $2", [
          newPinHash,
          session.email,
        ]);

        const msg = {
          to: session.email,
          from: "sae@example.com",
          subject: "Pin Changed Successfully",
          text: `Hello ${session.name},\n\nYour pin has been changed successfully. If you did not make this change, please contact support.\n\nBest,\nBlink Detector Team`,
        };
        await sgMail.send(msg);

        return { success: true, message: "Pin changed successfully" };
      } catch (err) {
        console.error("Change pin error:", err);
        return { success: false, error: err.message };
      }
    }
  );
};

module.exports = { registerAuthHandlers };
