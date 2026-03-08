# Giapha OS API Documentation

## Overview

The Giapha OS API is a RESTful service for managing family relationships, members, and genealogical data. All endpoints require JWT authentication and operate within family-level data isolation for security.

**Base URL**: `https://api.giapha.app/api/v1`  
**API Version**: 1.0.0  
**Authentication**: Bearer Token (JWT)

---

## Authentication

### JWT Token Format

All authenticated requests must include a Bearer token in the Authorization header:

```
Authorization: Bearer <jwt_token>
```

**Token Payload**:
```json
{
  "userId": "user_id_cuid",
  "role": "admin|editor|member",
  "iat": 1699999999,
  "exp": 1700000000
}
```

### Obtaining Tokens

1. Register a new account or login
2. Receive access token (15-minute expiry) and refresh token (30-day expiry)
3. Use access token for all API requests
4. Refresh token when access token expires

---

## Error Handling

### Error Response Format

All errors return a consistent structure:

```json
{
  "success": false,
  "error": {
    "code": "ERROR_CODE",
    "status": 400,
    "message": "Human-readable error message",
    "details": {}
  }
}
```

### Common Error Codes

| Code | Status | Description |
|------|--------|-------------|
| UNAUTHORIZED | 401 | Missing or invalid authentication token |
| FORBIDDEN | 403 | User lacks required permissions |
| NOT_FOUND | 404 | Resource does not exist |
| VALIDATION_ERROR | 400 | Invalid request body or parameters |
| INVALID_FAMILY | 400 | User not associated with a family |
| INTERNAL_ERROR | 500 | Server-side error |
| RATE_LIMIT_EXCEEDED | 429 | Too many requests |

---

## Endpoints

### Authentication Endpoints

#### POST /auth/register
Register a new user account.

**Request**:
```json
{
  "email": "user@example.com",
  "password": "securepassword",
  "full_name": "John Doe"
}
```

**Response (201)**:
```json
{
  "success": true,
  "user": {
    "id": "cuid123",
    "email": "user@example.com",
    "full_name": "John Doe"
  },
  "accessToken": "jwt_token_here",
  "refreshToken": "refresh_token_here"
}
```

#### POST /auth/login
Authenticate with email and password.

**Request**:
```json
{
  "email": "user@example.com",
  "password": "securepassword"
}
```

**Response (200)**:
```json
{
  "success": true,
  "accessToken": "jwt_token_here",
  "refreshToken": "refresh_token_here"
}
```

#### POST /auth/refresh
Refresh an expired access token.

**Request**:
```json
{
  "refreshToken": "refresh_token_here"
}
```

**Response (200)**:
```json
{
  "success": true,
  "accessToken": "new_jwt_token_here"
}
```

---

### Persons Endpoints

#### GET /persons
List all family members with pagination and search.

**Query Parameters**:
- `page` (number, default: 1) - Page number for pagination
- `limit` (number, default: 20) - Items per page
- `search` (string) - Search by name, email, or phone
- `branch_id` (string) - Filter by branch
- `order_by` (enum: full_name, created_at, solar_birthday, default: full_name)
- `order_direction` (enum: asc, desc, default: asc)

**Response (200)**:
```json
{
  "success": true,
  "persons": [
    {
      "id": "person_cuid",
      "full_name": "John Doe",
      "email": "john@example.com",
      "phone": "1234567890",
      "solar_birthday": "1990-01-15",
      "gender": "male",
      "address": "123 Main St",
      "branch_id": "branch_cuid",
      "is_public": true,
      "is_deleted": false,
      "created_at": "2024-01-01T00:00:00Z",
      "updated_at": "2024-01-01T00:00:00Z"
    }
  ],
  "total": 100,
  "page": 1,
  "limit": 20,
  "hasMore": true
}
```

#### POST /persons
Create a new family member.

**Request**:
```json
{
  "full_name": "Jane Doe",
  "email": "jane@example.com",
  "phone": "0987654321",
  "solar_birthday": "1992-05-20",
  "gender": "female",
  "religion": "Buddhist",
  "marital_status": "single",
  "address": "456 Oak Ave",
  "cccd_id": "ID1234567",
  "branch_id": "branch_cuid"
}
```

**Response (201)**:
```json
{
  "success": true,
  "person": { /* person object */ }
}
```

**Authorization**: Requires `editor` or `admin` role

#### GET /persons/:id
Get a specific person's details.

**Response (200)**:
```json
{
  "success": true,
  "person": { /* person object */ }
}
```

#### PATCH /persons/:id
Update a person's information.

**Request** (all fields optional):
```json
{
  "full_name": "Updated Name",
  "email": "updated@example.com",
  "religion": "Christian"
}
```

**Response (200)**:
```json
{
  "success": true,
  "person": { /* updated person object */ }
}
```

**Authorization**: Requires `editor` or `admin` role

#### DELETE /persons/:id
Soft delete a person (marks as deleted, preserves data).

**Response (200)**:
```json
{
  "success": true,
  "message": "Person deleted successfully"
}
```

**Authorization**: Requires `editor` or `admin` role

---

### Relationships Endpoints

#### GET /relationships
List family tree relationships.

**Query Parameters**:
- `page` (number, default: 1)
- `limit` (number, default: 20)
- `person_id` (string) - Filter by person
- `type` (string) - Filter by relationship type
- `order_direction` (enum: asc, desc)

**Response (200)**:
```json
{
  "success": true,
  "relationships": [
    {
      "id": "rel_cuid",
      "from_id": "person1_cuid",
      "to_id": "person2_cuid",
      "relationship_type": "father",
      "branch_id": "branch_cuid",
      "created_at": "2024-01-01T00:00:00Z",
      "updated_at": "2024-01-01T00:00:00Z"
    }
  ],
  "total": 50,
  "page": 1,
  "limit": 20,
  "hasMore": false
}
```

#### POST /relationships
Create a family relationship.

**Request**:
```json
{
  "from_id": "person1_cuid",
  "to_id": "person2_cuid",
  "relationship_type": "father",
  "branch_id": "branch_cuid"
}
```

**Response (201)**:
```json
{
  "success": true,
  "relationship": { /* relationship object */ }
}
```

**Relationship Types**:
- father, mother
- son, daughter
- brother, sister
- husband, wife
- grandfather, grandmother
- grandson, granddaughter
- uncle, aunt
- cousin
- nephew, niece

#### PATCH /relationships/:id
Update a relationship.

**Request**:
```json
{
  "relationship_type": "mother"
}
```

**Response (200)**:
```json
{
  "success": true,
  "relationship": { /* updated relationship */ }
}
```

#### DELETE /relationships/:id
Delete a relationship.

**Response (200)**:
```json
{
  "success": true,
  "message": "Relationship deleted successfully"
}
```

---

### Branches Endpoints

#### GET /branches
List family branches.

**Query Parameters**:
- `page` (number, default: 1)
- `limit` (number, default: 20)
- `search` (string) - Search by name or description
- `order_by` (enum: name, display_order, created_at)
- `order_direction` (enum: asc, desc)

**Response (200)**:
```json
{
  "success": true,
  "branches": [
    {
      "id": "branch_cuid",
      "name": "Main Branch",
      "description": "Original family branch",
      "family_id": "family_cuid",
      "created_by": "user_cuid",
      "display_order": 1,
      "created_at": "2024-01-01T00:00:00Z",
      "updated_at": "2024-01-01T00:00:00Z"
    }
  ],
  "total": 5,
  "page": 1,
  "limit": 20,
  "hasMore": false
}
```

#### POST /branches
Create a new branch (auto-assigned to user's family).

**Request**:
```json
{
  "name": "New Branch",
  "description": "Description of the branch"
}
```

**Response (201)**:
```json
{
  "success": true,
  "branch": { /* branch object */ }
}
```

**Authorization**: Requires `editor` or `admin` role

#### PATCH /branches/:id
Update a branch.

**Request**:
```json
{
  "name": "Updated Branch Name",
  "display_order": 2
}
```

**Response (200)**:
```json
{
  "success": true,
  "branch": { /* updated branch */ }
}
```

#### DELETE /branches/:id
Delete a branch.

**Response (200)**:
```json
{
  "success": true,
  "message": "Branch deleted successfully"
}
```

---

### Settings Endpoints

#### GET /settings
Get family settings.

**Response (200)**:
```json
{
  "success": true,
  "settings": {
    "id": "settings_cuid",
    "family_id": "family_cuid",
    "api_key_value": "api_key_here",
    "public_share_token": "share_token_here",
    "created_at": "2024-01-01T00:00:00Z",
    "updated_at": "2024-01-01T00:00:00Z"
  }
}
```

#### PATCH /settings
Update family settings (admin only).

**Request**:
```json
{
  "api_key_value": "new_api_key",
  "public_share_token": "new_share_token"
}
```

**Response (200)**:
```json
{
  "success": true,
  "settings": { /* updated settings */ }
}
```

**Authorization**: Requires `admin` role

---

### Statistics Endpoints

#### GET /stats
Get family statistics.

**Response (200)**:
```json
{
  "success": true,
  "stats": {
    "family_id": "family_cuid",
    "total_persons": 150,
    "total_branches": 5,
    "total_relationships": 320,
    "timestamp": "2024-01-01T12:00:00Z"
  }
}
```

---

## Rate Limiting

The API implements rate limiting to prevent abuse:

- **Global Limit**: 1000 requests per minute per IP
- **Auth Endpoints**: 3 failed login attempts per 5 minutes per IP
- **Write Operations**: 100 per minute per user

Rate limit headers are included in responses:
```
X-RateLimit-Limit: 1000
X-RateLimit-Remaining: 950
X-RateLimit-Reset: 1699999999
```

---

## Pagination

All list endpoints support pagination:

```
GET /api/v1/persons?page=2&limit=50
```

**Response includes**:
- `page` - Current page number
- `limit` - Items per page
- `total` - Total count of all items
- `hasMore` - Whether more items exist

---

## Examples

### Create a Person and Get Their Details

```bash
# Create person
curl -X POST https://api.giapha.app/api/v1/persons \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{
    "full_name": "John Doe",
    "solar_birthday": "1990-01-15",
    "branch_id": "branch_123",
    "email": "john@example.com"
  }'

# Get person details
curl -X GET https://api.giapha.app/api/v1/persons/<person_id> \
  -H "Authorization: Bearer <token>"
```

### List Members with Search

```bash
curl -X GET "https://api.giapha.app/api/v1/persons?search=John&page=1&limit=10" \
  -H "Authorization: Bearer <token>"
```

### Create a Family Relationship

```bash
curl -X POST https://api.giapha.app/api/v1/relationships \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{
    "from_id": "person1_id",
    "to_id": "person2_id",
    "relationship_type": "father",
    "branch_id": "branch_123"
  }'
```

---

## Best Practices

1. **Always handle errors**: Check the error response format
2. **Implement retry logic**: For transient errors (5xx status codes)
3. **Cache appropriately**: GET requests can be cached
4. **Use pagination**: Don't fetch all data at once
5. **Secure tokens**: Never expose JWT tokens in client logs
6. **Validate input**: Validate on client before sending to API

---

## Support

For API support:
- Email: api-support@giapha.app
- Documentation: https://docs.giapha.app
- GitHub Issues: https://github.com/minhtuancn/giapha-os/issues
