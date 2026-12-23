/**
 * @layer config
 * @module db
 * @spec 1.1 Connect the server to MongoDB; health reports DB state
 */
const mongoose = require('mongoose');

mongoose.set('strictQuery', true);

async function connectDB(uri) {
  if (!uri) throw new Error('MONGO_URI is not set');
  await mongoose.connect(uri);
  return mongoose.connection;
}

async function disconnectDB() {
  await mongoose.disconnect();
}

/** @returns {'UP'|'DOWN'} */
function dbStatus() {
  return mongoose.connection.readyState === 1 ? 'UP' : 'DOWN';
}

module.exports = { connectDB, disconnectDB, dbStatus };
