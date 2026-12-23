/**
 * @layer entrypoint
 * @module server
 * @spec 1.1 Start server + connect MongoDB · 3.3 start the escalation scheduler
 */
const env = require('./config/env_1');
const { connectDB } = require('./config/db_1');
const createApp = require('./app_1');
const escalationService = require('./services/escalationService_3');

(async () => {
  try {
    await connectDB(env.mongoUri);
    console.log('[db] connected'); // eslint-disable-line no-console
  } catch (err) {
    console.error('[db] connection failed:', err.message); // eslint-disable-line no-console
  }
  const app = createApp();
  app.listen(env.port, () => {
    console.log(`[api] ApproveIt API on http://localhost:${env.port}/api/v1  (docs: /api-docs)`); // eslint-disable-line no-console
  });
  escalationService.start(env.escalationIntervalMs);
})();
