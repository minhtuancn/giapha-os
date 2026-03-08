import { FastifyRequest, FastifyReply } from 'fastify';
import { PrismaClient } from '@prisma/client';
import { ApiError } from '../../errors.js';
import { updateTelegramBotSchema } from '../../validation/telegram-bot.js';

const prisma = new PrismaClient();

function maskTelegramToken(token: string): string {
  if (token.length <= 8) return '*'.repeat(token.length);
  return token.substring(0, 4) + '*'.repeat(token.length - 8) + token.substring(token.length - 4);
}

export async function updateTelegramBot(request: FastifyRequest, reply: FastifyReply) {
  try {
    // Authentication
    const user = request.user as any;
    if (!user?.userId) {
      throw new ApiError('UNAUTHORIZED', 401, 'User not authenticated');
    }

    // Validate request body
    const body = updateTelegramBotSchema.parse(request.body);

    // Get user's existing bot
    const existingBot = await prisma.telegramBot.findUnique({
      where: { user_id: user.userId },
    });

    if (!existingBot) {
      throw new ApiError('NOT_FOUND', 404, 'Telegram bot not configured');
    }

    // Update bot
    const bot = await prisma.telegramBot.update({
      where: { user_id: user.userId },
      data: {
        ...(body.is_active !== undefined && { is_active: body.is_active }),
        ...(body.chat_id !== undefined && { chat_id: body.chat_id }),
      },
    });

    reply.send({
      id: bot.id,
      family_id: bot.family_id,
      user_id: bot.user_id,
      chat_id: bot.chat_id,
      is_active: bot.is_active,
      bot_token: maskTelegramToken(bot.bot_token),
      created_at: bot.created_at,
      updated_at: bot.updated_at,
    });
  } catch (error: any) {
    if (error instanceof ApiError) {
      return reply.status(error.status).send({
        error: error.code,
        message: error.message,
      });
    }
    console.error('Error updating telegram bot:', error);
    reply.status(500).send({
      error: 'INTERNAL_ERROR',
      message: 'Failed to update telegram bot',
    });
  }
}
