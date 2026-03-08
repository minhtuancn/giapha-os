/**
 * Shared TypeScript types for Giapha OS
 * Used across web, api, and mobile apps
 */
// ============================================================================
// Errors
// ============================================================================
export class ApiError extends Error {
    constructor(code, status, message, details) {
        super(message);
        this.code = code;
        this.status = status;
        this.details = details;
        this.name = 'ApiError';
    }
}
//# sourceMappingURL=index.js.map