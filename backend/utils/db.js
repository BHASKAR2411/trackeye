const { Pool } = require("pg");
require("dotenv").config();
const pool = new Pool({
  user: process.env.DB_USER, // Replace with AWS RDS PostgreSQL username
  host: process.env.DB_HOST, // Replace with AWS RDS endpoint
  database: process.env.DB_NAME,
  password: process.env.DB_PASSWORD, // Replace with your password
  port: process.env.DB_PORT,
  ssl: { rejectUnauthorized: false },
});

module.exports = {
  query: async (text, params) => {
    try {
      const res = await pool.query(text, params);
      return res;
    } catch (err) {
      console.error("Database error:", err);
      throw new Error(`Database error: ${err.message}`);
    }
  },
};
