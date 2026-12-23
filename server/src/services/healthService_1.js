/**
 * @layer service
 * @module healthService
 * @spec 1.1 Health page: server and database status
 */
const { dbStatus } = require('../config/db_1');
const pkg = require('../../package.json');

function check() {
  const database = dbStatus();
  return {
    status: 'UP',
    database,
    version: pkg.version,
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  };
}

module.exports = { check };
