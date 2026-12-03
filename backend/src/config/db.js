const mysql = require('mysql2/promise');
const dotenv = require('dotenv');

dotenv.config();

const poolConfig = {
  host: process.env.DB_HOST || '127.0.0.1',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'smartcampus',
  port: Number(process.env.DB_PORT) || 3306,
  charset: 'utf8mb4',
  waitForConnections: true,
  connectionLimit: 25,
  maxIdle: 10,
  idleTimeout: 60000,
  connectTimeout: 10000,
  queueLimit: 0,
  enableKeepAlive: true,
  keepAliveInitialDelay: 10000,
};

// Chỉ kích hoạt cấu hình SSL khi có yêu cầu thực tế từ môi trường (tránh tắt rejectUnauthorized mù quáng)
if (process.env.DB_SSL === 'true') {
  poolConfig.ssl = {
    rejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED !== 'false'
  };
}

const pool = mysql.createPool(poolConfig);

// Kiểm tra kết nối & tự động tạo Database nếu chưa tồn tại
async function testConnection() {
  const dbName = (process.env.DB_NAME || 'smartcampus').trim();

  // Validate tên database chỉ gồm ký tự chữ, số và dấu gạch dưới để ngăn SQL Injection
  if (!/^[a-zA-Z0-9_]+$/.test(dbName)) {
    console.error('❌ Tên DB_NAME chứa ký tự không hợp lệ:', dbName);
    return;
  }

  try {
    // Tự động tạo Database nếu MySQL hoàn toàn mới tinh
    const rootConn = await mysql.createConnection({
      host: process.env.DB_HOST || '127.0.0.1',
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || '',
      port: Number(process.env.DB_PORT) || 3306,
    });
    await rootConn.query(`CREATE DATABASE IF NOT EXISTS \`${dbName}\` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
    await rootConn.end();

    // Kiểm tra kết nối pool tới Database
    const connection = await pool.getConnection();
    console.log(`✅ Kết nối MySQL database (${dbName}) thành công.`);
    connection.release();
  } catch (error) {
    console.error('❌ Database connection failed:', error.message);
  }
}

testConnection();

module.exports = pool;
