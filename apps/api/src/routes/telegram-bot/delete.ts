import { FastifyRequest, FastifyReply } from 'fastify';
import { prisma } from "../../lib/prisma.js";
import { ApiError } from '../../errors.js';


export async function deleteTelegramBot(request: FastifyRequest, reply: FastifyReply) {
  try {
    // Authentication
    const user = request.user as any;
    if (!user?.userId) {
      throw new ApiError('UNAUTHORIZED', 401, 'User not authenticated');
    }

    // Check authorization (admin only)
    if (user.role !== 'admin') {
      throw new ApiError('FORBIDDEN', 403, 'Only admins can delete telegram bot configurations');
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

    // Delete the bot configuration
    await prisma.branchBot.delete({
      where: { id },
    });

    reply.status(204).send();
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
      message: 'Failed to delete telegram bot configuration',
    });
  }
}
