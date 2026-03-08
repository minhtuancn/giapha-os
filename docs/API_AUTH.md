# Giapha OS API - Authentication Layer Documentation

**Version:** 1.0.0  
**Base URL:** `http://localhost:3001/api/v1`  
**Authentication:** JWT Bearer Token (for protected endpoints)

---

## Overview

The Giapha OS API provides a complete authentication system with 7 endpoints for user registration, login, token management, password reset, and profile management.

### Key Features

- **Password Hashing**: bcrypt with 12 salt rounds
- **JWT Tokens**: RS256 signing, 15-minute access tokens, 30-day refresh tokens
- **Rate Limiting**: 3 failed login attempts per 5 minutes per IP
- **Request Validation**: Zod schema validation for all endpoints
- **Error Handling**: Standardized error responses with request IDs
- **Security**: Password strength requirements, token revocation, secure password reset

---

## Authentication Endpoints

### 1. User Registration

**Endpoint:** `POST /auth/register`

Register a new user account with email and password.

**Request:**
```bash
curl -X POST http://localhost:3001/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "user@example.com",
    "password": "SecurePass123!",
    "firstName": "John",
    "lastName": "Doe"
  }'
```

**Request Body:**
```json
{
  "email": "string (required, valid email)",
  "password": "string (required, min 8 chars, 1 uppercase, 1 digit, 1 special char)",
  "firstName": "string (required)",
  "lastName": "string (optional)"
}
```

**Success Response (201):**
```json
{
  "success": true,
  "data": {
    "user": {
      "id": "clp...",
      "email": "user@example.com",
      "firstName": "John",
      "lastName": "Doe",
      "role": "member",
      "createdAt": "2026-03-08T11:40:11.155Z"
    },
    "accessToken": "eyJhbGciOiJIUzI1NiIs...",
    "refreshToken": "eyJhbGciOiJIUzI1NiIs..."
  }
}
```

**Error Responses:**
- `400` - `VALIDATION_ERROR`: Invalid input (missing fields, invalid email)
- `400` - `WEAK_PASSWORD`: Password doesn't meet strength requirements
- `409` - `USER_EXISTS`: Email already registered
- `429` - `RATE_LIMIT_EXCEEDED`: Too many registration attempts

---

### 2. User Login

**Endpoint:** `POST /auth/login`

Authenticate user with email and password.

**Request:**
```bash
curl -X POST http://localhost:3001/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "user@example.com",
    "password": "SecurePass123!"
  }'
```

**Request Body:**
```json
{
  "email": "string (required, valid email)",
  "password": "string (required)"
}
```

**Success Response (200):**
```json
{
  "success": true,
  "data": {
    "user": {
      "id": "clp...",
      "email": "user@example.com",
      "firstName": "John",
      "lastName": "Doe",
      "role": "member",
      "createdAt": "2026-03-08T11:40:11.155Z"
    },
    "accessToken": "eyJhbGciOiJIUzI1NiIs...",
    "refreshToken": "eyJhbGciOiJIUzI1NiIs..."
  }
}
```

**Error Responses:**
- `400` - `VALIDATION_ERROR`: Invalid input format
- `401` - `INVALID_CREDENTIALS`: Wrong email or password
- `403` - `FORBIDDEN`: Account suspended or deleted
- `429` - `RATE_LIMIT_EXCEEDED`: Too many failed attempts (3 per 5 minutes)

---

### 3. Refresh Access Token

**Endpoint:** `POST /auth/refresh`

Get a new access token using a refresh token.

**Request:**
```bash
curl -X POST http://localhost:3001/api/v1/auth/refresh \
  -H "Content-Type: application/json" \
  -d '{
    "refreshToken": "eyJhbGciOiJIUzI1NiIs..."
  }'
```

**Request Body:**
```json
{
  "refreshToken": "string (required, valid JWT)"
}
```

**Success Response (200):**
```json
{
  "success": true,
  "data": {
    "accessToken": "eyJhbGciOiJIUzI1NiIs..."
  }
}
```

**Error Responses:**
- `400` - `VALIDATION_ERROR`: Missing refresh token
- `401` - `TOKEN_INVALID`: Invalid or malformed token
- `401` - `TOKEN_EXPIRED`: Refresh token has expired
- `401` - `TOKEN_REVOKED`: Token has been revoked (logged out)
- `404` - `USER_NOT_FOUND`: User no longer exists

---

### 4. User Logout

**Endpoint:** `POST /auth/logout`

Revoke refresh token and logout user.

**Request:**
```bash
curl -X POST http://localhost:3001/api/v1/auth/logout \
  -H "Content-Type: application/json" \
  -d '{
    "refreshToken": "eyJhbGciOiJIUzI1NiIs..."
  }'
```

**Request Body:**
```json
{
  "refreshToken": "string (required)"
}
```

**Success Response (200):**
```json
{
  "success": true,
  "data": {
    "message": "Logged out successfully"
  }
}
```

**Error Responses:**
- `400` - `VALIDATION_ERROR`: Invalid request format
- `500` - `INTERNAL_SERVER_ERROR`: Server error

---

### 5. Forgot Password

**Endpoint:** `POST /auth/forgot-password`

Request a password reset token (sent via email in production).

**Request:**
```bash
curl -X POST http://localhost:3001/api/v1/auth/forgot-password \
  -H "Content-Type: application/json" \
  -d '{
    "email": "user@example.com"
  }'
```

**Request Body:**
```json
{
  "email": "string (required, valid email)"
}
```

**Success Response (200):**
```json
{
  "success": true,
  "data": {
    "message": "If an account with that email exists, a reset link has been sent"
  }
}
```

**Note:** Response is the same for existing and non-existing emails (security best practice).

---

### 6. Reset Password

**Endpoint:** `POST /auth/reset-password`

Reset password using reset token (sent via email).

**Request:**
```bash
curl -X POST http://localhost:3001/api/v1/auth/reset-password \
  -H "Content-Type: application/json" \
  -d '{
    "token": "...",
    "password": "NewSecurePass456!"
  }'
```

**Request Body:**
```json
{
  "token": "string (required, reset token from email)",
  "password": "string (required, min 8 chars, 1 uppercase, 1 digit, 1 special char)"
}
```

**Success Response (200):**
```json
{
  "success": true,
  "data": {
    "message": "Password has been reset successfully"
  }
}
```

**Error Responses:**
- `400` - `VALIDATION_ERROR`: Invalid input
- `400` - `WEAK_PASSWORD`: Password doesn't meet requirements
- `404` - `NOT_FOUND`: Invalid or expired reset token
- `410` - `GONE`: Token has expired

---

### 7. Get Current User Profile

**Endpoint:** `GET /auth/me`

Get the authenticated user's profile (requires valid access token).

**Request:**
```bash
curl -X GET http://localhost:3001/api/v1/auth/me \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIs..."
```

**Success Response (200):**
```json
{
  "success": true,
  "data": {
    "id": "clp...",
    "email": "user@example.com",
    "firstName": "John",
    "lastName": "Doe",
    "role": "member",
    "avatarUrl": null,
    "createdAt": "2026-03-08T11:40:11.155Z"
  }
}
```

**Error Responses:**
- `401` - `UNAUTHORIZED`: Missing or invalid token
- `404` - `USER_NOT_FOUND`: User no longer exists

---

## Authentication

### JWT Bearer Token

For endpoints requiring authentication, include the access token in the Authorization header:

```bash
Authorization: Bearer <access_token>
```

### Token Structure

**Access Token** (15 minutes):
- `userId`: User ID
- `role`: User role (admin, editor, member)
- `iat`: Issued at timestamp
- `exp`: Expiration timestamp

**Refresh Token** (30 days):
- `userId`: User ID
- `role`: User role
- `iat`: Issued at timestamp
- `exp`: Expiration timestamp

---

## Rate Limiting

### Login Endpoint
- **Limit:** 3 failed attempts per 5 minutes per IP address
- **Response:** 429 Too Many Requests

### Register Endpoint
- **Limit:** 5 attempts per 15 minutes per IP address
- **Response:** 429 Too Many Requests

---

## Error Response Format

All error responses follow this standard format:

```json
{
  "success": false,
  "error": {
    "code": "ERROR_CODE",
    "message": "Human-readable error message",
    "details": {
      "field": "Additional error information (optional)"
    }
  },
  "requestId": "uuid-for-tracking"
}
```

### Common Error Codes

| Code | Status | Description |
|------|--------|-------------|
| `VALIDATION_ERROR` | 400 | Invalid request body or parameters |
| `WEAK_PASSWORD` | 400 | Password doesn't meet strength requirements |
| `INVALID_CREDENTIALS` | 401 | Wrong email or password |
| `UNAUTHORIZED` | 401 | Missing or invalid authentication token |
| `FORBIDDEN` | 403 | Account suspended or deleted |
| `TOKEN_INVALID` | 401 | Token is malformed or invalid |
| `TOKEN_EXPIRED` | 401 | Token has expired |
| `TOKEN_REVOKED` | 401 | Token has been revoked |
| `USER_NOT_FOUND` | 404 | User doesn't exist |
| `USER_EXISTS` | 409 | Email already registered |
| `RATE_LIMIT_EXCEEDED` | 429 | Too many requests from this IP |
| `NOT_FOUND` | 404 | Endpoint not found |
| `INTERNAL_SERVER_ERROR` | 500 | Server error |

---

## Password Requirements

All passwords must meet the following requirements:

- **Minimum Length:** 8 characters
- **Uppercase:** At least 1 uppercase letter (A-Z)
- **Digit:** At least 1 digit (0-9)
- **Special Character:** At least 1 special character (!@#$%^&*()_+-=[]{}|;:',.<>?/\)

Example valid password: `MySecure123!Password`

---

## Examples

### Complete Login Flow

```bash
# 1. Register new user
curl -X POST http://localhost:3001/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "newuser@example.com",
    "password": "SecurePass123!",
    "firstName": "Jane"
  }'
# Returns: { accessToken, refreshToken }

# 2. Login (get new tokens)
curl -X POST http://localhost:3001/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "newuser@example.com",
    "password": "SecurePass123!"
  }'

# 3. Use access token to get profile
curl -X GET http://localhost:3001/api/v1/auth/me \
  -H "Authorization: Bearer <access_token>"

# 4. Refresh access token when it expires (15 minutes)
curl -X POST http://localhost:3001/api/v1/auth/refresh \
  -H "Content-Type: application/json" \
  -d '{"refreshToken": "<refresh_token>"}'

# 5. Logout (revoke refresh token)
curl -X POST http://localhost:3001/api/v1/auth/logout \
  -H "Content-Type: application/json" \
  -d '{"refreshToken": "<refresh_token>"}'
```

---

## Development Notes

- All timestamps are in ISO 8601 format (UTC)
- All responses include a `requestId` header for tracing
- The API uses HTTP status codes to indicate success/failure
- Passwords are hashed with bcrypt (12 salt rounds) before storage
- Tokens are signed with HS256 algorithm
- Rate limiting uses IP address for identification

---

## Future Enhancements

- OAuth2 / Google Login
- Two-factor authentication
- Session management (multiple device support)
- API keys for mobile/third-party apps
- Audit logging for security events
- Email verification for new accounts
