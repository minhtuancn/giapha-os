# API Test Suite Documentation

## Test Coverage

### 1. Authentication Endpoints (7 tests planned)
- Register endpoint (valid/invalid input, duplicate email)
- Login endpoint (valid/invalid credentials)
- Refresh token endpoint
- Logout endpoint
- Get current user endpoint
- Forgot password endpoint
- Reset password endpoint

### 2. Persons API (15 tests)
- ✅ GET /api/v1/persons (list, pagination, search, auth)
- ✅ POST /api/v1/persons (create, validation, authorization)
- ✅ GET /api/v1/persons/:id (get, 404 handling)
- ✅ PATCH /api/v1/persons/:id (update, authorization)
- ✅ DELETE /api/v1/persons/:id (soft delete, authorization)

### 3. Relationships API (12 tests planned)
- GET /api/v1/relationships (list, pagination, filtering)
- POST /api/v1/relationships (create, validation, family isolation)
- PATCH /api/v1/relationships/:id (update)
- DELETE /api/v1/relationships/:id (delete)

### 4. Branches API (12 tests)
- ✅ GET /api/v1/branches (list, pagination, search)
- ✅ POST /api/v1/branches (create, family_id auto-assignment)
- ✅ PATCH /api/v1/branches/:id (update)
- ✅ DELETE /api/v1/branches/:id (delete)

### 5. Settings API (8 tests planned)
- GET /api/v1/settings (get family settings)
- PATCH /api/v1/settings (update, admin only)
- Access control validation

### 6. Statistics API (4 tests planned)
- GET /api/v1/stats (family statistics)
- Verify accurate counts
- Access control

## Test Patterns

### Authentication Testing
```typescript
// Test with valid token
const response = await app.inject({
  method: 'GET',
  url: '/api/v1/persons',
  headers: {
    authorization: `Bearer ${generateJWT(userId, role)}`,
  },
});

// Test without authentication
const response = await app.inject({
  method: 'GET',
  url: '/api/v1/persons',
  // No authorization header
});
```

### Authorization Testing
```typescript
// Test that member can list but not create
const response = await app.inject({
  method: 'POST',
  url: '/api/v1/persons',
  headers: {
    authorization: `Bearer ${generateJWT(memberId, 'member')}`,
  },
  payload: { full_name: 'Test' },
});
expect(response.statusCode).toBe(401);
```

### Validation Testing
```typescript
// Test missing required field
const response = await app.inject({
  method: 'POST',
  url: '/api/v1/persons',
  headers: { authorization: '...' },
  payload: { email: 'test@test.com' }, // missing full_name
});
expect(response.statusCode).toBe(400);
```

### Family Isolation Testing
```typescript
// Create person in one family
// Try to access from different family user
// Should return 403 Forbidden
```

## Test Execution

Run all tests:
```bash
pnpm test
```

Run specific test file:
```bash
pnpm test persons.test.ts
```

With coverage:
```bash
pnpm test:coverage
```

## Test Database

Uses separate test database connection with automatic cleanup:
- `beforeAll`: Setup test server, seed data
- `afterEach`: Cleanup test-specific data
- `afterAll`: Close connections, cleanup database

## Fixtures

All tests use shared test data:
- Test family with 3 test users (admin, editor, member)
- 2 test branches
- 2 test persons
- Family settings with API key and share token

## Coverage Goals

- **Line Coverage**: >80%
- **Branch Coverage**: >75%
- **Function Coverage**: >85%
- **Statement Coverage**: >80%

## Known Limitations

1. JWT generation is mocked - real tests should use actual signing
2. Tests run sequentially to avoid database conflicts
3. Requires running migrations before test execution
4. No performance/load testing included

## Next Steps

1. Implement remaining endpoint tests (relationships, settings, stats)
2. Add edge case testing
3. Add integration tests for multi-step workflows
4. Set up CI/CD pipeline to run tests automatically
5. Add performance benchmarks
