/**
 * @layer app
 * @module app
 * @spec 1.1 Express app shell · 1.2 global error middleware · API docs at /api-docs
 */
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const swaggerUi = require('swagger-ui-express');
const env = require('./config/env_1');
const swaggerSpec = require('./config/swagger_1');
const routes = require('./routes/index_1');
const { errorHandler, notFound } = require('./middleware/errorHandler_1');

function createApp() {
  const app = express();
  app.use(helmet({ contentSecurityPolicy: false }));
  app.use(cors({ origin: env.clientOrigin, exposedHeaders: ['Content-Length'] }));
  app.use(express.json({ limit: '100kb' }));
  if (!env.isTest) app.use(morgan('dev'));

  app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));
  app.get('/api/v1/api-docs.json', (_req, res) => res.json(swaggerSpec));
  app.use('/api/v1', routes);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}

module.exports = createApp;
