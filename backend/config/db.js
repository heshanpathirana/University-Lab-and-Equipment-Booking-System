const path = require('path');
const mongoose = require('mongoose');
const dotenv = require('dotenv');

// Load .env from project root first, falling back to default lookup
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const DEFAULT_MONGODB_URI = 'mongodb://127.0.0.1:27017/university_lab_booking';

function getMongoUri() {
  return process.env.MONGODB_URI || DEFAULT_MONGODB_URI;
}

function getDatabaseName() {
  if (mongoose.connection && mongoose.connection.name) {
    return mongoose.connection.name;
  }
  const uri = getMongoUri();
  const match = uri.match(/\/([^/?]+)(?:\?|$)/);
  return (match && match[1]) || 'university_lab_booking';
}

/**
 * Connect to MongoDB using Mongoose.
 *
 * @returns {Promise<typeof mongoose>}
 */
async function connectDB() {
  if (mongoose.connection.readyState === 1) {
    return mongoose;
  }

  const uri = getMongoUri();
  return mongoose.connect(uri, {
    serverSelectionTimeoutMS: 5000,
  });
}

/**
 * Close the Mongoose connection gracefully.
 */
async function closeConnection() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

/**
 * Check whether MongoDB is reachable with the current configuration.
 *
 * @returns {Promise<{ connected: boolean, database: string, error?: string }>}
 */
async function testConnection() {
  const dbName = getDatabaseName();
  try {
    if (mongoose.connection.readyState !== 1) {
      await connectDB();
    }
    await mongoose.connection.db.admin().ping();
    return { connected: true, database: mongoose.connection.name || dbName };
  } catch (err) {
    return {
      connected: false,
      database: dbName,
      error: err.code || err.name || err.message || 'Database connection failed',
    };
  }
}

module.exports = {
  mongoose,
  connectDB,
  closeConnection,
  testConnection,
  getMongoUri,
};
