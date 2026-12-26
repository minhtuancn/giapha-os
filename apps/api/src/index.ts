import { pathToFileURL } from 'node:url';
import Fastify from 'fastify';
import { createErrorResponse, ApiError, ErrorCodes } from './errors';
import { configureErrorHandling } from './middleware/errorHandler';
import { configureCors } from './middleware/cors';
import { configureJwt } from './middleware/auth';
import { configureRateLimit } from './middleware/rateLimit';
import { register, login, refresh, logout, forgotPassword, resetPassword, getCurrentUser } from './routes/auth';
import {
  listPersons, createPerson, getPerson, updatePerson, deletePerson
} from './routes/persons';
import {
  listRelationships, createRelationship, updateRelationship, deleteRelationship
} from './routes/relationships';
import {
  listBranches, createBranch, updateBranch, deleteBranch
} from './routes/branches';
import { getSettings, updateSettings } from './routes/settings';
import { getStats } from './routes/stats';
import { listPhotos, createPhoto, getPhoto, updatePhoto, deletePhoto } from './routes/photos';
import { listEvents, createEvent, updateEvent, deleteEvent } from './routes/events';
import { listGraves, createGrave, updateGrave, deleteGrave } from './routes/graves';
import { listInvitations, createInvitation, acceptInvitation } from './routes/invitations';
import {
  getNotificationSettings, updateNotificationSettings, getNotificationChannels, listNotificationLogs, getNotificationLog
} from './routes/notifications';
import {
  getTelegramBot, createTelegramBot, updateTelegramBot, deleteTelegramBot
} from './routes/telegram-bot';
import {
  getDashboardStats, listAdminMembers, listAuditLogs
} from './routes/admin';

const PORT = parseInt(process.env.PORT || '3000', 10);
const NODE_ENV = process.env.NODE_ENV || 'development';

/**
 * Initialize Fastify server with middleware and error handling
 */
export async function createServer() {
  const app = Fastify({
    logger: {
      level: process.env.LOG_LEVEL || 'info',
    },
  });

  // Configure middleware
  await configureErrorHandling(app);
  await configureCors(app);
  await configureJwt(app);
  await configureRateLimit(app);

  // Request logging
  app.addHook('onRequest', async (request) => {
    request.log.info({
      method: request.method,
      url: request.url,
      ip: request.ip,
    });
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

  // Register auth routes
  app.post('/api/v1/auth/register', register);
  app.post('/api/v1/auth/login', login);
  app.post('/api/v1/auth/refresh', refresh);
  app.post('/api/v1/auth/logout', logout);
  app.post('/api/v1/auth/forgot-password', forgotPassword);
  app.post('/api/v1/auth/reset-password', resetPassword);
  app.get('/api/v1/auth/me', getCurrentUser);

  // Register persons routes (5 endpoints - GET list, GET detail, POST create, PATCH update, DELETE)
  app.get('/api/v1/persons', listPersons);
  app.post('/api/v1/persons', createPerson);
  app.get('/api/v1/persons/:id', getPerson);
  app.patch('/api/v1/persons/:id', updatePerson);
  app.delete('/api/v1/persons/:id', deletePerson);

  // Register relationships routes (4 endpoints)
  app.get('/api/v1/relationships', listRelationships);
  app.post('/api/v1/relationships', createRelationship);
  app.patch('/api/v1/relationships/:id', updateRelationship);
  app.delete('/api/v1/relationships/:id', deleteRelationship);

  // Register branches routes (4 endpoints)
  app.get('/api/v1/branches', listBranches);
  app.post('/api/v1/branches', createBranch);
  app.patch('/api/v1/branches/:id', updateBranch);
  app.delete('/api/v1/branches/:id', deleteBranch);

  // Register settings routes (2 endpoints)
  app.get('/api/v1/settings', getSettings);
  app.patch('/api/v1/settings', updateSettings);

  // Register stats route (1 endpoint)
  app.get('/api/v1/stats', getStats);

  // Register photos routes (5 endpoints)
  app.get('/api/v1/photos', listPhotos);
  app.post('/api/v1/photos', createPhoto);
  app.get('/api/v1/photos/:id', getPhoto);
  app.patch('/api/v1/photos/:id', updatePhoto);
  app.delete('/api/v1/photos/:id', deletePhoto);

  // Register events routes (4 endpoints)
  app.get('/api/v1/events', listEvents);
  app.post('/api/v1/events', createEvent);
  app.patch('/api/v1/events/:id', updateEvent);
  app.delete('/api/v1/events/:id', deleteEvent);

  // Register graves routes (4 endpoints)
  app.get('/api/v1/graves', listGraves);
  app.post('/api/v1/graves', createGrave);
  app.patch('/api/v1/graves/:id', updateGrave);
  app.delete('/api/v1/graves/:id', deleteGrave);

  // Register invitations routes (3 endpoints)
  app.get('/api/v1/invitations', listInvitations);
  app.post('/api/v1/invitations', createInvitation);
  app.patch('/api/v1/invitations/:token', acceptInvitation);

  // Register notifications routes (5 endpoints)
  app.get('/api/v1/notifications/settings', getNotificationSettings);
  app.patch('/api/v1/notifications/settings', updateNotificationSettings);
  app.get('/api/v1/notifications/channels', getNotificationChannels);
  app.get('/api/v1/notifications/logs', listNotificationLogs);
  app.get('/api/v1/notifications/logs/:id', getNotificationLog);

  // Register telegram-bot routes (4 endpoints)
  app.get('/api/v1/telegram-bot', getTelegramBot);
  app.post('/api/v1/telegram-bot', createTelegramBot);
  app.patch('/api/v1/telegram-bot/:id', updateTelegramBot);
  app.delete('/api/v1/telegram-bot/:id', deleteTelegramBot);

  // Register admin routes (3 endpoints)
  app.get('/api/v1/admin/dashboard/stats', getDashboardStats);
  app.get('/api/v1/admin/dashboard/members', listAdminMembers);
  app.get('/api/v1/admin/audit-logs', listAuditLogs);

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
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  startServer();
}

