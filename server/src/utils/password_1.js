/**
 * @layer util
 * @module password
 * @spec 1.3 Passwords are stored hashed, never in plain text.
 *
 * Uses only Node's built-in `crypto` module (scrypt, a memory-hard key-derivation function).
 * Stored format: scrypt$<N>$<r>$<p>$<salt base64>$<hash base64>
 * The cost parameters travel with each hash, so they can be raised later without breaking old hashes.
 */
const crypto = require('crypto');
const env = require('../config/env_1');

const KEY_LENGTH = 64;
const BLOCK_SIZE = 8;
const PARALLELISM = 1;

function scrypt(password, salt, N, r, p) {
  return new Promise((resolve, reject) => {
    // maxmem must cover 128 * N * r bytes, plus headroom
    crypto.scrypt(password, salt, KEY_LENGTH, { N, r, p, maxmem: 256 * N * r }, (err, key) => (err ? reject(err) : resolve(key)));
  });
}

/** @param {string} password @returns {Promise<string>} */
async function hashPassword(password) {
  const N = env.scryptCost;
  const salt = crypto.randomBytes(16);
  const key = await scrypt(password, salt, N, BLOCK_SIZE, PARALLELISM);
  return ['scrypt', N, BLOCK_SIZE, PARALLELISM, salt.toString('base64'), key.toString('base64')].join('$');
}

/** Constant-time comparison against a stored hash. @returns {Promise<boolean>} */
async function verifyPassword(password, stored) {
  if (typeof stored !== 'string') return false;
  const [scheme, n, r, p, saltB64, hashB64] = stored.split('$');
  if (scheme !== 'scrypt' || !hashB64) return false;
  const expected = Buffer.from(hashB64, 'base64');
  const actual = await scrypt(password, Buffer.from(saltB64, 'base64'), Number(n), Number(r), Number(p));
  return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
}

module.exports = { hashPassword, verifyPassword };
