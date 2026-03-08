import { PrismaClient } from '@prisma/client';
import { ApiError, ErrorCodes } from '../../errors';
const prisma = new PrismaClient();
/**
 * GET /api/v1/auth/me
 * Get current authenticated user profile
 */
export async function getCurrentUser(request, reply) {
    try {
        // Verify JWT token
        await request.jwtVerify();
        // Get user ID from JWT payload
        const userId = request.user?.userId;
        if (!userId) {
            throw new ApiError(ErrorCodes.UNAUTHORIZED, 401, 'Invalid authentication token');
        }
        // Fetch user from database
        const user = await prisma.user.findUnique({
            where: { id: userId },
            select: {
                id: true,
                email: true,
                full_name: true,
                role: true,
                created_at: true,
                avatar_url: true,
            },
        });
        if (!user) {
            throw new ApiError(ErrorCodes.USER_NOT_FOUND, 404, 'User not found');
        }
        // Parse full name into first and last name
        const nameParts = user.full_name?.split(' ') || [];
        const firstName = nameParts[0] || '';
        const lastName = nameParts.slice(1).join(' ') || null;
        return reply.send({
            success: true,
            data: {
                id: user.id,
                email: user.email,
                firstName,
                lastName,
                role: user.role,
                avatarUrl: user.avatar_url,
                createdAt: user.created_at.toISOString(),
            },
        });
    }
    catch (error) {
        // Handle JWT verification errors
        if (error.name === 'UnauthorizedError' || error.code === 'FST_JWT_NO_AUTHORIZATION_IN_COOKIE') {
            return reply.status(401).send({
                success: false,
                error: {
                    code: ErrorCodes.UNAUTHORIZED,
                    message: 'Missing or invalid authentication token',
                },
            });
        }
        if (error instanceof ApiError) {
            return reply.status(error.status).send({
                success: false,
                error: {
                    code: error.code,
                    message: error.message,
                    details: error.details,
                },
            });
        }
        console.error('Get current user error:', error);
        return reply.status(500).send({
            success: false,
            error: {
                code: ErrorCodes.INTERNAL_SERVER_ERROR,
                message: 'Failed to retrieve user profile',
            },
        });
    }
}
//# sourceMappingURL=me.js.map