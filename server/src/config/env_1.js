/**
 * @layer config
 * @module env
 * @spec 1.1 Environment configuration (no secrets committed: values come from .env)
 */
require('dotenv').config();

const required = (name, fallback) => {
  const value = process.env[name] ?? fallback;
  if (value === undefined || value === '') {
    throw new Error(`Missing required environment variable ${name}`);
  }
  return value;
};

const isTest = process.env.NODE_ENV === 'test';

module.exports = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isTest,
  port: Number(process.env.PORT || 5000),
  mongoUri: process.env.MONGO_URI || '',
  jwtSecret: required('JWT_SECRET', isTest ? 'test-secret' : undefined),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '8h',
  clientOrigin: (process.env.CLIENT_ORIGIN || 'http://localhost:5173').split(','),
  escalationIntervalMs: Number(process.env.ESCALATION_INTERVAL_MS || 15000),
  /** scrypt cost (N, a power of two). Higher = slower to brute-force. */
  scryptCost: Number(process.env.SCRYPT_COST || (isTest ? 1024 : 16384)),
};
