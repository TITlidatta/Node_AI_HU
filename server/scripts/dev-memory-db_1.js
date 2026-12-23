/**
 * @layer script
 * @module dev-memory-db
 * Starts a throwaway MongoDB on port 27017 (same binary the tests use) for local demos
 * when no MongoDB / Docker is available. Data is lost when the process stops.
 */
const { MongoMemoryServer } = require('mongodb-memory-server');

(async () => {
  const mongo = await MongoMemoryServer.create({ instance: { port: Number(process.env.MEMORY_DB_PORT || 27017), dbName: 'approveit' } });
  console.log(`[memory-db] MongoDB running at ${mongo.getUri()}  (Ctrl+C to stop; data is not persisted)`);
  const stop = async () => {
    await mongo.stop();
    process.exit(0);
  };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
})();
