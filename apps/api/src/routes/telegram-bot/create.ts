import { FastifyRequest, FastifyReply } from 'fastify';
import { PrismaClient } from '@prisma/client';
import { ApiError } from '../../errors.js';
import { createTelegramBotSchema } from '../../validation/telegram-bot.js';

const prisma = new PrismaClient();

function maskTelegramToken(token: string): string {
  if (token.length <= 8) return '*'.repeat(token.length);
  return token.substring(0, 4) + '*'.repeat(token.length - 8) + token.substring(token.length - 4);
}

export async function createTelegramBot(request: FastifyRequest, reply: FastifyReply) {
  try {
    // Authentication
    const user = request.user as any;
    if (!user?.userId) {
      throw new ApiError('UNAUTHORIZED', 401, 'User not authenticated');
    }

    // Get user's family
    const userRecord = await prisma.user.findUnique({
      where: { id: user.userId },
      select: { family_id: true },
    });

    if (!userRecord?.family_id) {
      throw new ApiError('INVALID_FAMILY', 400, 'User does not belong to a family');
    }

    // Validate request body
    const body = createTelegramBotSchema.parse(request.body);

    // Check if bot already exists for this user
    const existingBot = await prisma.telegramBot.findUnique({
      where: { user_id: user.userId },
    });

    if (existingBot) {
      throw new ApiError('CONFLICT', 409, 'Telegram bot already configured for this user');
    }

    // TODO: Validate Telegram bot token with Telegram API
    // For now, just basic validation

    // Create Telegram bot configuration
    const bot = await prisma.telegramBot.create({
      data: {
        family_id: userRecord.family_id,
        user_id: user.userId,
        bot_token: body.bot_token,
        chat_id: body.chat_id,
        is_active: true,
      },
    });

    reply.status(201).send({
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
    if (error.code === 'P2002') {
      return reply.status(409).send({
        error: 'CONFLICT',
        message: 'Telegram bot already configured for this user',
      });
    }
    console.error('Error creating telegram bot:', error);
    reply.status(500).send({
      error: 'INTERNAL_ERROR',
      message: 'Failed to create telegram bot',
    });
  }
}
