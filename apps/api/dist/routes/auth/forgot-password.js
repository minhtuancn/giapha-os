import { PrismaClient } from '@prisma/client';
import { ApiError, ErrorCodes } from '../../errors';
import { forgotPasswordSchema } from '../../utils/validation';
import { generateResetToken, getTokenExpiry } from '../../utils/jwt';
const prisma = new PrismaClient();
/**
 * POST /api/v1/auth/forgot-password
 * Request a password reset token
 */
export async function forgotPassword(request, reply) {
    try {
        // Validate request body
        const validationResult = forgotPasswordSchema.safeParse(request.body);
        if (!validationResult.success) {
            throw new ApiError(ErrorCodes.VALIDATION_ERROR, 400, 'Invalid forgot password request', {
                errors: validationResult.error.errors.map((e) => ({
                    path: e.path.join('.'),
                    message: e.message,
                })),
            });
        }
        const { email } = validationResult.data;
        // Check if user exists
        const user = await prisma.user.findUnique({
            where: { email },
        });
        if (!user) {
            // Don't reveal if user exists or not (security best practice)
            return reply.send({
                success: true,
                data: {
                    message: 'If an account with that email exists, a reset link has been sent',
                },
            });
        }
        // Generate reset token
        const resetToken = generateResetToken();
        const expiresAt = getTokenExpiry(3600); // 1 hour expiry
        // Store reset token (in production, store in database)
        // For now, we'll create a simple in-memory store
        // In real app, this would be in database with proper indexing
        await prisma.user.update({
            where: { id: user.id },
            data: {
            // Note: Database schema would need a password_reset_token field
            // This is a simplified implementation
            },
        });
        // TODO: Send email with reset token
        // For now, just return success
        return reply.send({
            success: true,
            data: {
                message: 'If an account with that email exists, a reset link has been sent',
                // In development only:
                ...(process.env.NODE_ENV === 'development' && { resetToken, expiresAt }),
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
        console.error('Forgot password error:', error);
        return reply.status(500).send({
            success: false,
            error: {
                code: ErrorCodes.INTERNAL_SERVER_ERROR,
                message: 'Forgot password request failed',
            },
        });
    }
}
//# sourceMappingURL=forgot-password.js.map