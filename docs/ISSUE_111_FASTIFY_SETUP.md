# Issue #111: Fastify + Prisma Backend Setup

**Status:** ✅ INITIATED - Core structure established

## What's Been Set Up

### 1. Fastify Server (src/index.ts)
- ✅ Fastify 4.25.0 configured with proper logging
- ✅ Error handler with standardized API responses
- ✅ Health check endpoint (`GET /health`)
- ✅ Root endpoint (`GET /`)
- ✅ 404 handler
- ✅ Request logging middleware
- ✅ Support for custom error classes

### 2. Error Handling (src/errors.ts)
- ✅ ApiError class with code, status, message, details
- ✅ Standardized error codes (authentication, validation, resource, server)
- ✅ createErrorResponse utility function
- ✅ Consistent error format across API

### 3. Prisma Schema (prisma/schema.prisma)
✅ **25-table schema created:**

#### User Management
- `User` - Authentication and profile
- `UserSession` - Token management
- `UserPreferences` - User settings
- `Family` - Family/clan grouping
- `FamilySettings` - API keys, tokens
- `Branch` - Family branch (chi)
- `Invitation` - User invitations

#### Person & Relationships
- `Person` - Family member profile (lunar/solar birthday, religion, CCCD)
- `Relationship` - Family relationships (father, mother, spouse, etc.)
- `AuditLog` - Action tracking

#### Events
- `CustomEvent` - Birthday, anniversary, events
- `FamilyEvent` - Family-wide events

#### Graves & Cemetery
- `GraveRecord` - Cemetery grave information
- `GravePhoto` - Grave photos and 360° panorama

#### Media
- `PersonPhoto` - Person profile photos
- `PersonNote` - Notes about persons

#### Notifications
- `NotificationSettings` - User notification preferences
- `ReminderLog` - Scheduled reminders

#### Integration
- `TelegramBot` - Telegram bot per family
- `Subscription` - Billing plan

### 4. Configuration
- ✅ .env.example with all required variables
- ✅ Docker Compose with PostgreSQL 16 and Redis 7
- ✅ Database health checks

## Next Steps (Issue #111 - Week 2-3)

### Phase 1: Database Setup (Days 1-2)
```bash
# 1. Start PostgreSQL
docker-compose up -d postgres

# 2. Create migrations
pnpm -C apps/api run db:migrate

# 3. Generate Prisma client
pnpm -C apps/api install

# 4. Verify connection
psql -U giapha_user -d giapha_os_dev -h localhost
```

### Phase 2: Core Middleware (Days 2-3)
- [ ] CORS middleware setup
- [ ] Request validation middleware (Zod)
- [ ] Authentication middleware (JWT)
- [ ] Rate limiting middleware
- [ ] Request ID tracking

### Phase 3: Authentication System (Days 4-7)
Build 7 authentication endpoints:
- [ ] POST /api/v1/auth/register
- [ ] POST /api/v1/auth/login
- [ ] POST /api/v1/auth/refresh
- [ ] POST /api/v1/auth/logout
- [ ] POST /api/v1/auth/forgot-password
- [ ] POST /api/v1/auth/reset-password
- [ ] GET /api/v1/auth/me

**Features:**
- bcrypt password hashing
- RS256 JWT tokens (15min access + 30day refresh)
- Token revocation
- Account status validation

### Phase 4: Verification (Days 7-10)
- [ ] Unit tests for auth endpoints
- [ ] Integration tests with database
- [ ] Performance testing
- [ ] Security testing

## Architecture

```
apps/api/
├── src/
│   ├── index.ts          # Server setup & exports
│   ├── errors.ts         # Error classes & codes
│   ├── middleware/       # Auth, validation, etc. (TODO)
│   ├── routes/           # API endpoints (TODO)
│   ├── services/         # Business logic (TODO)
│   └── utils/            # Helpers (TODO)
├── prisma/
│   ├── schema.prisma     # Database schema ✅
│   └── migrations/       # Migration files (auto-generated)
├── tests/                # Integration tests (TODO)
├── package.json          # Dependencies configured ✅
├── tsconfig.json         # TypeScript config ✅
├── .env.example          # Environment variables ✅
└── docker-compose.yml    # PostgreSQL + Redis ✅
```

## Database Connection

**Local Development:**
```
Host: localhost
Port: 5432
User: giapha_user
Password: giapha_password_dev
Database: giapha_os_dev
```

**Connection String:**
```
postgresql://giapha_user:giapha_password_dev@localhost:5432/giapha_os_dev
```

## Commands

```bash
# Start PostgreSQL & Redis
docker-compose up -d

# Create/update database schema
pnpm -C apps/api run db:migrate

# Push schema without migration
pnpm -C apps/api run db:push

# Generate Prisma client
pnpm install

# Seed database (when ready)
pnpm -C apps/api run db:seed

# Stop containers
docker-compose down

# Remove all data and restart
docker-compose down -v && docker-compose up -d
```

## Database Features

### Indexes
- Primary keys on all tables
- Foreign keys with cascade delete
- Composite unique constraints
- Created/updated timestamp indexes

### Security
- CCCD unique constraint per branch
- Family private by default
- Role-based access (admin, editor, member)
- User preferences isolation

### Scalability
- Normalized schema (no redundant data)
- Proper foreign key relationships
- Indexing on frequently queried fields
- Pagination-ready queries

## Key Design Decisions

1. **cuid() for IDs** - Better distribution than UUID v4
2. **DateTime for timestamps** - Automatic server-side generation
3. **String enums** - Flexible, extensible, better than integer codes
4. **Cascade delete** - Clean up related records automatically
5. **Soft delete ready** - is_deleted flag for Person (can be enabled)

## Troubleshooting

### PostgreSQL Connection Failed
```bash
# Check if container is running
docker ps | grep postgres

# Check logs
docker logs giapha-os-postgres

# Restart PostgreSQL
docker-compose restart postgres
```

### Prisma Client Not Generated
```bash
# Regenerate
pnpm prisma generate

# Or full reinstall
rm -rf node_modules/.prisma
pnpm install
```

### Database Already Exists
```bash
# Reset database
docker-compose down -v
docker-compose up -d postgres
```

## Performance Considerations

- Indexes on foreign keys for joins
- Composite index on Invitation (family_id, email)
- Partial index on active subscriptions (future optimization)
- Connection pooling via Prisma (handled automatically)

## Next Session Checklist

- [ ] Start PostgreSQL locally
- [ ] Run Prisma migrations
- [ ] Test database connection
- [ ] Build auth endpoints
- [ ] Write integration tests
- [ ] Document API responses

---

**Session:** Issue #111 - Fastify + Prisma Backend
**Status:** Phase 1 complete (setup), Phase 2-4 pending
**Estimated Time:** 40-60 hours across weeks 2-3
