const mongoose = require('mongoose');

// Strip the internal version key from every serialized document.
mongoose.set('toJSON', { versionKey: false });
mongoose.set('toObject', { versionKey: false });

const connectDB = async (uri = process.env.MONGO_URI) => {
  if (!uri) throw new Error('MONGO_URI is not defined in the environment');
  const conn = await mongoose.connect(uri);
  console.log(`MongoDB connected: ${conn.connection.host}/${conn.connection.name}`);
  return conn;
};

module.exports = connectDB;
