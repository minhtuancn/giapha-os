import { FastifyRequest, FastifyReply } from 'fastify';
import { prisma } from "../../lib/prisma.js";
import { ApiError } from '../../errors.js';


export async function createTelegramBot(request: FastifyRequest, reply: FastifyReply) {
  try {
    // Authentication
    const user = request.user as any;
    if (!user?.userId) {
      throw new ApiError('UNAUTHORIZED', 401, 'User not authenticated');
    }

    // Check authorization (admin only)
    if (user.role !== 'admin') {
      throw new ApiError('FORBIDDEN', 403, 'Only admins can create telegram bot configurations');
    }

    const body = request.body as {
      branch_id: string;
      bot_token: string;
      bot_username?: string;
      chat_id?: string;
    };

    if (!body.branch_id || !body.bot_token) {
      throw new ApiError('VALIDATION_ERROR', 400, 'branch_id and bot_token are required');
    }

    // Check unique(branch_id, platform) constraint
    const existing = await prisma.branchBot.findFirst({
      where: {
        branch_id: body.branch_id,
        platform: 'telegram',
      },
    });

    if (existing) {
      throw new ApiError('CONFLICT', 409, 'A telegram bot configuration already exists for this branch');
    }

    // Create branch bot
    const bot = await prisma.branchBot.create({
      data: {
        branch_id: body.branch_id,
        platform: 'telegram',
        bot_token: body.bot_token,
        bot_username: body.bot_username || null,
        chat_id: body.chat_id || null,
        created_by: user.userId,
      },
    });

    reply.status(201).send({
      id: bot.id,
      branch_id: bot.branch_id,
      platform: bot.platform,
      bot_username: bot.bot_username,
      chat_id: bot.chat_id,
      webhook_registered: bot.webhook_registered,
      is_active: bot.is_active,
      ai_enabled: bot.ai_enabled,
      ai_provider: bot.ai_provider,
      ai_model: bot.ai_model,
      created_by: bot.created_by,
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
    console.error('Error creating telegram bot:', error);
    reply.status(500).send({
      error: 'INTERNAL_ERROR',
      message: 'Failed to create telegram bot configuration',
    });
  }
}
