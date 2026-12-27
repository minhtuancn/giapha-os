import { FastifyRequest, FastifyReply } from 'fastify';
import { prisma } from "../../lib/prisma.js";
import { ApiError } from '../../errors.js';


export async function updateTelegramBot(request: FastifyRequest, reply: FastifyReply) {
  try {
    // Authentication
    const user = request.user as any;
    if (!user?.userId) {
      throw new ApiError('UNAUTHORIZED', 401, 'User not authenticated');
    }

    // Check authorization (admin only)
    if (user.role !== 'admin') {
      throw new ApiError('FORBIDDEN', 403, 'Only admins can update telegram bot configurations');
    }

    const { id } = request.params as { id: string };

    // Verify bot exists and is a telegram bot
    const existingBot = await prisma.branchBot.findUnique({
      where: { id },
    });

    if (!existingBot) {
      throw new ApiError('NOT_FOUND', 404, 'Telegram bot configuration not found');
    }

    if (existingBot.platform !== 'telegram') {
      throw new ApiError('NOT_FOUND', 404, 'Telegram bot configuration not found');
    }

    const body = request.body as {
      bot_token?: string;
      bot_username?: string;
      chat_id?: string;
      webhook_registered?: boolean;
      ai_enabled?: boolean;
      ai_provider?: string;
      ai_model?: string;
      ai_api_key?: string;
    };

    // Build update data from allowed fields only
    const data: any = {};
    if (body.bot_token !== undefined) data.bot_token = body.bot_token;
    if (body.bot_username !== undefined) data.bot_username = body.bot_username;
    if (body.chat_id !== undefined) data.chat_id = body.chat_id;
    if (body.webhook_registered !== undefined) data.webhook_registered = body.webhook_registered;
    if (body.ai_enabled !== undefined) data.ai_enabled = body.ai_enabled;
    if (body.ai_provider !== undefined) data.ai_provider = body.ai_provider;
    if (body.ai_model !== undefined) data.ai_model = body.ai_model;
    if (body.ai_api_key !== undefined) data.ai_api_key = body.ai_api_key;

    // Update bot configuration
    const bot = await prisma.branchBot.update({
      where: { id },
      data,
    });

    reply.send({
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
    console.error('Error updating telegram bot:', error);
    reply.status(500).send({
      error: 'INTERNAL_ERROR',
      message: 'Failed to update telegram bot configuration',
    });
  }
}
