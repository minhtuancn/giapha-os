import { PrismaClient } from '@prisma/client';
import { ApiError, ErrorCodes } from '../../errors';
import { resetPasswordSchema } from '../../utils/validation';
import { validatePasswordStrength } from '../../utils/password';
const prisma = new PrismaClient();
/**
 * POST /api/v1/auth/reset-password
 * Reset password using reset token
 */
export async function resetPassword(request, reply) {
    try {
        // Validate request body
        const validationResult = resetPasswordSchema.safeParse(request.body);
        if (!validationResult.success) {
            throw new ApiError(ErrorCodes.VALIDATION_ERROR, 400, 'Invalid reset password request', {
                errors: validationResult.error.errors.map((e) => ({
                    path: e.path.join('.'),
                    message: e.message,
                })),
            });
        }
        const { token, password } = validationResult.data;
        // Validate password strength
        const passwordStrength = validatePasswordStrength(password);
        if (!passwordStrength.valid) {
            throw new ApiError(ErrorCodes.WEAK_PASSWORD, 400, 'Password does not meet strength requirements', { errors: passwordStrength.errors });
        }
        // TODO: Validate reset token against database
        // For now, this is a placeholder
        // In real implementation:
        // 1. Look up token in password_reset_tokens table
        // 2. Check if token is expired
        // 3. Get associated user_id
        // 4. Delete the token after use
        // Get user by reset token (placeholder)
        // This would be: const resetTokenRecord = await prisma.passwordResetToken.findUnique(...)
        // For now, return error if token not found (since we don't store them yet)
        throw new ApiError(ErrorCodes.NOT_FOUND, 404, 'Invalid or expired reset token');
        // Hash new password
        // const hashedPassword = await hashPassword(password);
        // Update user password
        // await prisma.user.update({
        //   where: { id: resetTokenRecord.user_id },
        //   data: { password_hash: hashedPassword },
        // });
        // Revoke all refresh tokens for this user
        // await prisma.userSession.deleteMany({
        //   where: { user_id: resetTokenRecord.user_id },
        // });
        // Delete reset token
        // await prisma.passwordResetToken.delete({
        //   where: { id: resetTokenRecord.id },
        // });
        // return reply.send({
        //   success: true,
        //   data: {
        //     message: 'Password has been reset successfully',
        //   },
        // });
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
        console.error('Reset password error:', error);
        return reply.status(500).send({
            success: false,
            error: {
                code: ErrorCodes.INTERNAL_SERVER_ERROR,
                message: 'Password reset failed',
            },
        });
    }
}
//# sourceMappingURL=reset-password.js.map