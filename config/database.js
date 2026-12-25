const mysql = require("mysql2");
const mongoose = require("mongoose");
require("dotenv").config();

// ------------------- MYSQL Database Connection ---------
const connection = mysql.createPool({
  host: process.env.SQL_HOST || "localhost",
  port: Number(process.env.SQL_PORT) || 3306,
  user: process.env.SQL_USER || "root",
  password: process.env.SQL_PASSWORD || process.env.SQLPASSWORD,
  database: process.env.SQL_DATABASE || "Housify",
}).promise();

const queryDatabase = async (query, params = []) => {
  const [result] = await connection.execute(query, params);
  return result;
};

// Connect to MongoDB
const connectMongoDB = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URL);
    console.log("MongoDB connected successfully");
  } catch (err) {
    console.error("MongoDB connection error:", err);
  }
};

module.exports = {
  connection,
  queryDatabase,
  connectMongoDB,
};
