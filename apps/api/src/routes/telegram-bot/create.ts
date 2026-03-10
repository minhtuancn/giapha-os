// TODO: TelegramBot model was removed from Prisma schema.
// This route needs a new TelegramBot model added to the schema, or
// bot configuration should be stored as FamilySettings key/value pairs.

import { FastifyRequest, FastifyReply } from 'fastify';
import { ApiError } from '../../errors.js';


export async function createTelegramBot(request: FastifyRequest, reply: FastifyReply) {
  return reply.status(501).send({
    error: 'NOT_IMPLEMENTED',
    message: 'Telegram bot configuration not yet migrated to new schema.',
  });
}
