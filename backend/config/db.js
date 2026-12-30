const path = require('path');
const mysql = require('mysql2/promise');
const dotenv = require('dotenv');

// Load .env from project root first, falling back to default lookup
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'university_lab_booking',
  waitForConnections: true,
  connectionLimit: Number(process.env.DB_CONNECTION_LIMIT) || 10,
  queueLimit: 0,
  // Return DATE/TIME/DATETIME columns as strings to avoid timezone shifts
  dateStrings: true,
  enableKeepAlive: true,
  keepAliveInitialDelay: 0,
});

/**
 * Execute a parameterized SQL query using the connection pool.
 * Always use placeholders (?) for user-supplied values.
 *
 * @param {string} sql
 * @param {Array} [params=[]]
 * @returns {Promise<[any, any]>}
 */
async function query(sql, params = []) {
  return pool.execute(sql, params);
}

/**
 * Check whether the MySQL database is reachable with the current configuration.
 *
 * @returns {Promise<{ connected: boolean, database: string, error?: string }>}
 */
async function testConnection() {
  const dbName = process.env.DB_NAME || 'university_lab_booking';
  let connection;
  try {
    connection = await pool.getConnection();
    await connection.ping();
    return { connected: true, database: dbName };
  } catch (err) {
    return {
      connected: false,
      database: dbName,
      error: err.code || err.message || 'Database connection failed',
    };
  } finally {
    if (connection) {
      connection.release();
    }
  }
}

module.exports = {
  pool,
  query,
  testConnection,
};
