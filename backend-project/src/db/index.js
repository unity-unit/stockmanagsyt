const mysql = require('mysql2/promise');

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'SIMS',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
});

async function initDb() {
  // Create DB if it doesn't exist
  const rootPool = mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    waitForConnections: true,
    connectionLimit: 10,
  });

  const dbName = process.env.DB_NAME || 'SIMS';
  await rootPool.query(`CREATE DATABASE IF NOT EXISTS \`${dbName}\``);
  await rootPool.end();

  // Tables
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id INT AUTO_INCREMENT PRIMARY KEY,
      username VARCHAR(50) NOT NULL UNIQUE,
      password_hash VARCHAR(255) NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS Spare_Part (
      SparePartId INT AUTO_INCREMENT PRIMARY KEY,
      Name VARCHAR(120) NOT NULL,
      Category VARCHAR(120) NOT NULL,
      Quantity INT NOT NULL DEFAULT 0,
      UnitPrice DECIMAL(12,2) NOT NULL DEFAULT 0,
      TotalPrice DECIMAL(12,2) NOT NULL DEFAULT 0,
      UNIQUE (Name, Category)
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS Stock_In (
      StockInId INT AUTO_INCREMENT PRIMARY KEY,
      SparePartId INT NOT NULL,
      StockInQuantity INT NOT NULL,
      StockInDate DATE NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT fk_stock_in_sparepart
        FOREIGN KEY (SparePartId) REFERENCES Spare_Part(SparePartId)
        ON DELETE CASCADE
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS Stock_Out (
      StockOutId INT AUTO_INCREMENT PRIMARY KEY,
      SparePartId INT NOT NULL,
      StockOutQuantity INT NOT NULL,
      StockOutUnitPrice DECIMAL(12,2) NOT NULL,
      StockOutTotalPrice DECIMAL(12,2) NOT NULL,
      StockOutDate DATE NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT fk_stock_out_sparepart
        FOREIGN KEY (SparePartId) REFERENCES Spare_Part(SparePartId)
        ON DELETE CASCADE
    )
  `);
}

module.exports = { pool, initDb };

