/**
 * API Error class with standardized error handling
 */
export declare class ApiError extends Error {
    code: string;
    status: number;
    details?: Record<string, any> | undefined;
    constructor(code: string, status: number, message: string, details?: Record<string, any> | undefined);
}
export declare const ErrorCodes: {
    readonly INVALID_CREDENTIALS: "INVALID_CREDENTIALS";
    readonly UNAUTHORIZED: "UNAUTHORIZED";
    readonly FORBIDDEN: "FORBIDDEN";
    readonly TOKEN_EXPIRED: "TOKEN_EXPIRED";
    readonly TOKEN_INVALID: "TOKEN_INVALID";
    readonly TOKEN_REVOKED: "TOKEN_REVOKED";
    readonly VALIDATION_ERROR: "VALIDATION_ERROR";
    readonly INVALID_INPUT: "INVALID_INPUT";
    readonly WEAK_PASSWORD: "WEAK_PASSWORD";
    readonly NOT_FOUND: "NOT_FOUND";
    readonly ALREADY_EXISTS: "ALREADY_EXISTS";
    readonly USER_EXISTS: "USER_EXISTS";
    readonly USER_NOT_FOUND: "USER_NOT_FOUND";
    readonly RATE_LIMIT_EXCEEDED: "RATE_LIMIT_EXCEEDED";
    readonly TOO_MANY_REQUESTS: "TOO_MANY_REQUESTS";
    readonly INTERNAL_SERVER_ERROR: "INTERNAL_SERVER_ERROR";
    readonly DATABASE_ERROR: "DATABASE_ERROR";
};
export declare function createErrorResponse(error: any): {
    success: boolean;
    error: {
        code: string;
        message: string;
        details: Record<string, any> | undefined;
    };
} | {
    success: boolean;
    error: {
        code: "INTERNAL_SERVER_ERROR";
        message: any;
        details?: undefined;
    };
};
//# sourceMappingURL=errors.d.ts.map