import Fastify, { FastifyInstance } from 'fastify';
import { createErrorResponse, ApiError, ErrorCodes } from './errors';

const PORT = parseInt(process.env.PORT || '3000', 10);
const NODE_ENV = process.env.NODE_ENV || 'development';

/**
 * Initialize Fastify server with middleware and error handling
 */
export async function createServer(): Promise<FastifyInstance> {
  const app = Fastify({
    logger: {
      level: process.env.LOG_LEVEL || 'info',
      prettyPrint: NODE_ENV === 'development' ? { colorize: true } : false,
    },
  });

  // CORS middleware
  // TODO: Add @fastify/cors when needed

  // Request logging
  app.addHook('onRequest', async (request) => {
    request.log.info({
      method: request.method,
      url: request.url,
      ip: request.ip,
    });
  });

  // Error handler
  app.setErrorHandler((error, request, reply) => {
    request.log.error(error);
    const errorResponse = createErrorResponse(error);
    const statusCode = error instanceof ApiError ? error.status : 500;
    reply.status(statusCode).send(errorResponse);
  });

  // Health check endpoint
  app.get('/health', async () => {
    return {
      status: 'ok',
      timestamp: new Date().toISOString(),
      version: process.env.API_VERSION || 'v1',
    };
  });

  // Root endpoint
  app.get('/', async () => {
    return {
      name: 'Giapha OS API',
      version: process.env.API_VERSION || 'v1',
      environment: NODE_ENV,
      timestamp: new Date().toISOString(),
    };
  });

  // 404 handler
  app.setNotFoundHandler((request, reply) => {
    reply.status(404).send(
      createErrorResponse(
        new ApiError(ErrorCodes.NOT_FOUND, 404, 'Endpoint not found')
      )
    );
  });

  return app;
}

/**
 * Start the Fastify server
 */
export async function startServer(): Promise<void> {
  try {
    const app = await createServer();

    await app.listen({ port: PORT, host: '0.0.0.0' });

    console.log(`
╔════════════════════════════════════════════════════════════╗
║         🚀 Giapha OS API Server Started                   ║
╠════════════════════════════════════════════════════════════╣
║ Server:     http://0.0.0.0:${PORT}
║ Environment: ${NODE_ENV}
║ Version:    ${process.env.API_VERSION || 'v1'}
╚════════════════════════════════════════════════════════════╝
    `);
  } catch (err) {
    console.error('Failed to start server:', err);
    process.exit(1);
  }
}

// Start server if this is the main module
if (require.main === module) {
  startServer();
}

