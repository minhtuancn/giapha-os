import { PrismaClient } from '@prisma/client';
import { ApiError, ErrorCodes } from '../../errors';
import { logoutSchema } from '../../utils/validation';
const prisma = new PrismaClient();
/**
 * POST /api/v1/auth/logout
 * Revoke refresh token and logout user
 */
export async function logout(request, reply) {
    try {
        // Validate request body
        const validationResult = logoutSchema.safeParse(request.body);
        if (!validationResult.success) {
            throw new ApiError(ErrorCodes.VALIDATION_ERROR, 400, 'Invalid logout request', {
                errors: validationResult.error.errors.map((e) => ({
                    path: e.path.join('.'),
                    message: e.message,
                })),
            });
        }
        const { refreshToken } = validationResult.data;
        // Delete the refresh token session
        await prisma.userSession.deleteMany({
            where: {
                refresh_token: refreshToken,
            },
        });
        return reply.send({
            success: true,
            data: {
                message: 'Logged out successfully',
            },
        });
    }
    catch (error) {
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
        console.error('Logout error:', error);
        return reply.status(500).send({
            success: false,
            error: {
                code: ErrorCodes.INTERNAL_SERVER_ERROR,
                message: 'Logout failed',
            },
        });
    }
}
//# sourceMappingURL=logout.js.map