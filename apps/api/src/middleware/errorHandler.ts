import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { randomUUID } from 'node:crypto';
import { ZodError } from 'zod';
import { ApiError } from '../errors.js';

/**
 * Configure error handling and request tracking middleware
 */
export async function configureErrorHandling(fastify: FastifyInstance): Promise<void> {
  // Add request ID to all requests
  fastify.addHook('onRequest', async (request: FastifyRequest, reply: FastifyReply) => {
    const requestId = (request.headers['x-request-id'] as string) || randomUUID();
    (request as any).requestId = requestId;
    reply.header('X-Request-ID', requestId);
  });

  // Global error handler
  fastify.setErrorHandler(async (error, request, reply) => {
    const requestId = (request as any).requestId || randomUUID();

    // Handle Zod validation errors
    if (error instanceof ZodError) {
      return reply.status(400).send({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Request validation failed',
          details: error.issues.map(e => ({
            path: e.path.join('.'),
            message: e.message,
          })),
        },
        requestId,
      });
    }

    // Handle API errors
    if (error instanceof ApiError) {
      return reply.status(error.status).send({
        success: false,
        error: {
          code: error.code,
          message: error.message,
          details: error.details,
        },
        requestId,
      });
    }

    // Log unexpected errors
    console.error(`[${requestId}] Unexpected error:`, error);

    // Return generic error response
    return reply.status(500).send({
      success: false,
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: 'An unexpected error occurred',
      },
      requestId,
    });
  });
}
