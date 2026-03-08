import { FastifyRequest, FastifyReply } from 'fastify';
import { PrismaClient } from '@prisma/client';
import { ApiError } from '../../errors.js';

const prisma = new PrismaClient();

export async function deleteTelegramBot(request: FastifyRequest, reply: FastifyReply) {
  try {
    // Authentication
    const user = request.user as any;
    if (!user?.userId) {
      throw new ApiError('UNAUTHORIZED', 401, 'User not authenticated');
    }

    // Get user's existing bot
    const existingBot = await prisma.telegramBot.findUnique({
      where: { user_id: user.userId },
    });

    if (!existingBot) {
      throw new ApiError('NOT_FOUND', 404, 'Telegram bot not configured');
    }

    // Delete bot
    await prisma.telegramBot.delete({
      where: { user_id: user.userId },
    });

    reply.send({ success: true });
  } catch (error: any) {
    if (error instanceof ApiError) {
      return reply.status(error.status).send({
        error: error.code,
        message: error.message,
      });
    }
    console.error('Error deleting telegram bot:', error);
    reply.status(500).send({
      error: 'INTERNAL_ERROR',
      message: 'Failed to delete telegram bot',
    });
  }
}
