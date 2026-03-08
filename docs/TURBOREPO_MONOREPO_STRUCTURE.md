# Giapha OS Turborepo Monorepo Structure

## Overview

Giapha OS is now organized as a Turborepo monorepo supporting three applications (web, API, mobile) and two shared packages (types, api-client).

**Key Benefits:**
- Shared TypeScript types across all applications
- Unified build and test pipeline
- Consistent linting and formatting
- Optimized dependency management with pnpm workspaces
- Fast incremental builds with Turbo caching

## Directory Structure

```
giapha-os/
├── apps/                           # Applications
│   ├── web/                        # Next.js web application (v1.7.0+)
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   ├── next.config.ts
│   │   ├── components/
│   │   ├── app/
│   │   ├── utils/
│   │   └── ...
│   │
│   ├── api/                        # Fastify backend (Phase E)
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   ├── src/
│   │   ├── prisma/
│   │   │   ├── schema.prisma
│   │   │   └── migrations/
│   │   └── tests/
│   │
│   └── mobile/                     # Expo React Native app (Phase 3)
│       ├── package.json
│       ├── tsconfig.json
│       ├── app.json
│       ├── app/
│       ├── components/
│       └── utils/
│
├── packages/                       # Shared packages
│   ├── types/                      # @giapha-os/types (shared TypeScript types)
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   ├── src/
│   │   │   └── index.ts           # User, Person, Branch, Event, etc.
│   │   └── dist/                  # Built output
│   │
│   └── api-client/                # @giapha-os/api-client (shared HTTP client)
│       ├── package.json
│       ├── tsconfig.json
│       ├── src/
│       │   └── index.ts           # GiaphaOSApiClient class
│       └── dist/                  # Built output
│
├── turbo.json                      # Turborepo configuration
├── pnpm-workspace.yaml             # pnpm workspace configuration
├── tsconfig.json                   # Root TypeScript config (extended by all packages)
├── package.json                    # Root package.json (dependencies and scripts)
└── docs/
    ├── MONOREPO_SETUP.md          # This file
    ├── BACKEND_REFACTOR_PLAN.md   # Phase E implementation details
    └── ...
```

## Package Dependencies

### Dependency Graph

```
apps/web                 apps/api                apps/mobile
    │                        │                         │
    ├──> @giapha-os/types   ├──> @giapha-os/types     ├──> @giapha-os/types
    ├──> @giapha-os/api-client  ├──> Prisma          ├──> @giapha-os/api-client
    └──> Next.js            ├──> Fastify 5            ├──> Expo/React Native
                           └──> bcrypt, JWT           └──> SQLite (offline-first)
```

### Workspace References

Packages reference each other using `"workspace:*"` to ensure they're always using the local version:

```json
{
  "dependencies": {
    "@giapha-os/types": "workspace:*",
    "@giapha-os/api-client": "workspace:*"
  }
}
```

## Build System

### Turborepo Tasks

```bash
# Build all packages
turbo build

# Run tests across all packages
turbo test

# Run linting
turbo lint

# Type checking
turbo type-check

# Development mode (watch all packages)
turbo dev
```

### Task Dependencies

- `build`: Depends on `^build` (dependencies must build first)
- `test`: Depends on `^build` (tests run after packages are built)
- `lint`: Can run anytime (no dependencies)
- `type-check`: Can run anytime (no dependencies)
- `dev`: Runs in parallel with hot reload

### Caching

Turborepo caches task outputs based on:
- Source files in each package
- Global dependencies (package.json, .env)
- Task configuration

Cache is stored in `.turbo/` directory (added to .gitignore).

## pnpm Workspaces

This project uses **pnpm** (not npm) for faster, more reliable dependency management.

### Configuration (pnpm-workspace.yaml)

```yaml
packages:
  - 'apps/*'
  - 'packages/*'

shamefully-hoist: true  # Hoist common dependencies to root
```

### Installation

```bash
# Install all dependencies (both root and workspaces)
pnpm install

# Install in specific package
pnpm install -C apps/web

# Install globally and link locally
pnpm install --global-dir
```

## TypeScript Configuration

### Root tsconfig.json

The root TypeScript configuration is extended by all packages:

```json
{
  "compilerOptions": {
    "target": "ES2020",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "paths": {
      "@giapha-os/types": ["packages/types/src"],
      "@giapha-os/api-client": ["packages/api-client/src"]
    }
  }
}
```

### Package-Specific Configs

Each package extends the root config and adds specific settings:

```json
{
  "extends": "../../tsconfig.json",
  "compilerOptions": {
    "outDir": "./dist"
  }
}
```

## Development Workflow

### Setting Up Development Environment

1. **Clone repository**
   ```bash
   git clone <repo>
   cd giapha-os
   ```

2. **Install pnpm** (if not already installed)
   ```bash
   npm install -g pnpm
   ```

3. **Install dependencies**
   ```bash
   pnpm install
   ```

4. **Start development servers**
   ```bash
   # Watch all packages
   pnpm run dev

   # Or specific apps
   pnpm run dev -C apps/web    # Start Next.js
   pnpm run dev -C apps/api    # Start Fastify
   ```

### Working with Shared Packages

**Editing shared types:**

```bash
# 1. Edit packages/types/src/index.ts
# 2. Changes automatically propagate to all consumers
# 3. No need to rebuild - Turborepo watches and rebuilds
```

**Adding a new shared type:**

```typescript
// packages/types/src/index.ts
export interface NewType {
  // ...
}
```

```typescript
// apps/web/components/MyComponent.tsx
import { NewType } from '@giapha-os/types';

export function MyComponent(props: NewType) {
  // ...
}
```

**Using API client in web app:**

```typescript
// apps/web/utils/auth.ts
import { apiClient } from '@giapha-os/api-client';

export async function login(email: string, password: string) {
  return apiClient.login(email, password);
}
```

## Commands Reference

### Root Level (affects all packages)

```bash
pnpm install              # Install all dependencies
pnpm run build            # Build all packages
pnpm run dev              # Start dev mode for all packages
pnpm run test             # Run tests across all packages
pnpm run lint             # Lint all packages
pnpm run type-check       # Type check all packages
pnpm clean                # Remove all node_modules and dist/
```

### Specific Package

```bash
pnpm run -C apps/web build      # Build only web app
pnpm run -C apps/api dev        # Start API in dev mode
pnpm run -C packages/types test # Test types package
```

### Turborepo Specific

```bash
turbo build                           # Build with caching
turbo build --force                   # Force rebuild (ignore cache)
turbo build --graph                   # Show dependency graph
turbo prune --scope=@giapha-os/web   # Prune workspace (monorepo extraction)
```

## Shared Packages Details

### @giapha-os/types

**Purpose:** Single source of truth for TypeScript types  
**Used by:** web, api, mobile  
**Key Types:**
- `User`, `AuthToken` - Authentication
- `Person`, `Branch`, `Relationship` - Family structure
- `CustomEvent` - Timeline events
- `ApiResponse`, `PaginatedResponse` - API responses
- `ApiError` - Error handling

**Exporting new types:**

```typescript
// packages/types/src/index.ts
export interface MyNewType {
  id: string;
  // ... fields
}
```

### @giapha-os/api-client

**Purpose:** Shared HTTP client for web and mobile  
**Used by:** web, mobile  
**Key Methods:**
- `login()`, `refreshToken()`, `logout()` - Auth
- `getCurrentUser()` - User info
- `sync()` - Incremental sync

**Using in components:**

```typescript
import { apiClient } from '@giapha-os/api-client';

// Automatically handles token refresh, error handling, etc.
const user = await apiClient.getCurrentUser();
```

## Migration Strategy

### Phase E Implementation Plan

1. **Week 1: Set up (THIS WEEK)**
   - ✅ Turborepo initialization (turbo.json)
   - ✅ pnpm workspaces (pnpm-workspace.yaml)
   - ✅ Directory structure created
   - ✅ Shared packages (@giapha-os/types, @giapha-os/api-client)
   - Next: Move web app to apps/web/, path updates

2. **Week 2-3: Backend setup**
   - Initialize Fastify project in apps/api/
   - Set up Prisma with PostgreSQL
   - Create 25-table schema
   - Implement error handling and logging

3. **Week 4-5: Authentication**
   - JWT endpoints (register, login, refresh)
   - bcrypt password hashing
   - Token revocation

4. **Weeks 6-10: API endpoints**
   - Core CRUD endpoints
   - File upload handling
   - Admin operations
   - Notifications and webhooks

## Troubleshooting

### Dependencies not resolving

```bash
# Regenerate pnpm lock file
rm pnpm-lock.yaml
pnpm install
```

### Turborepo cache issues

```bash
# Clear Turborepo cache
rm -rf .turbo

# Rebuild everything
turbo build --force
```

### Monorepo sync issues

```bash
# Clean install
pnpm clean
pnpm install

# Rebuild
turbo build
```

## Next Steps

1. ✅ Initialize Turborepo (COMPLETE)
2. Move current web app to apps/web/ (in progress)
3. Set up PostgreSQL locally
4. Initialize Fastify backend in apps/api/
5. Create Prisma schema and migrations
6. Implement JWT authentication endpoints
7. Implement core API endpoints
8. Create Expo mobile app
9. Deploy backend to staging
10. Migrate from Supabase to new backend

---

**For more details on backend implementation, see:** [BACKEND_REFACTOR_TURBOREPO_PLAN.md](./BACKEND_REFACTOR_TURBOREPO_PLAN.md)
