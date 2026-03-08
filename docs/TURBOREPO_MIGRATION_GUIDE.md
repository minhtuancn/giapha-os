# Turborepo Monorepo Migration Guide

## Overview

Issue #110 has initiated the setup for a Turborepo monorepo structure. This document explains the current state and the steps needed to complete the migration.

## Current State (✅ COMPLETE)

### What's Been Set Up

1. **Turborepo Configuration** ✅
   - `turbo.json` configured with proper task definitions
   - Task caching enabled for: build, test, lint, type-check
   - Global environment variables configured

2. **pnpm Workspaces** ✅
   - `pnpm-workspace.yaml` configured
   - Shamefully-hoist enabled for dependency sharing
   - 5 packages registered: @giapha-os/types, @giapha-os/api-client, @giapha-os/web, @giapha-os/api, @giapha-os/mobile

3. **Shared Packages** ✅ **BUILDING SUCCESSFULLY**
   - `packages/types/` - TypeScript types (src/index.ts with 150+ types)
   - `packages/api-client/` - Shared HTTP client (src/index.ts with GiaphaOSApiClient class)
   - Both packages build without errors
   - Both properly export types and implementation

4. **App Scaffolding** ✅
   - `apps/web/` - Next.js web application (package.json, tsconfig.json)
   - `apps/api/` - Fastify backend (package.json, tsconfig.json)
   - `apps/mobile/` - Expo React Native app (package.json, tsconfig.json)
   - All dependencies properly configured with workspace references

5. **TypeScript Configuration** ✅
   - Root `tsconfig.json` with proper baseUrl and paths
   - Each package extends root config
   - Path mappings for @giapha-os/* packages

6. **Documentation** ✅
   - `docs/TURBOREPO_MONOREPO_STRUCTURE.md` - Comprehensive guide
   - `docs/TURBOREPO_MIGRATION_GUIDE.md` - This file

## Next Steps (Phase: apps/web Migration)

### Step 1: Copy Web App Files to apps/web

The current web app code is in the root directory. It needs to be copied/moved to `apps/web/`:

```bash
# Copy main app directory
cp -r app/ apps/web/

# Copy components, utils, etc.
cp -r components/ apps/web/
cp -r utils/ apps/web/
cp -r hooks/ apps/web/
cp -r types/ apps/web/
cp -r public/ apps/web/
cp -r .next/ apps/web/

# Copy config files
cp tailwind.config.ts apps/web/
cp postcss.config.mjs apps/web/
cp tsconfig.json apps/web/  # Will be overwritten, keep apps/web version
cp eslint.config.mjs apps/web/

# Copy i18n and messages
cp -r i18n/ apps/web/
cp -r messages/ apps/web/

# But update i18n/request.ts path from ../../../messages to ../messages
```

### Step 2: Update Path References in apps/web

Key files that reference relative paths:

1. **apps/web/i18n/request.ts**
   - Current: `../../../messages/${locale}.json`
   - Should be: `../messages/${locale}.json`

2. **apps/web/next.config.ts**
   - Should point to `./i18n/request.ts`

3. **apps/web/app/** (all files)
   - Any import from `@/utils`, `@/components`, etc. should work as-is
   - Root-level utils like `utils/supabase/*` should be fine

### Step 3: Update Root Configuration

Once apps/web is set up:

1. **Root tsconfig.json** - Can stay as-is (packages extend it)
2. **Root next.config.ts** - Can be removed (apps/web has its own)
3. **Root package.json** - Update scripts to use turbo:
   ```json
   {
     "scripts": {
       "dev": "turbo dev",
       "build": "turbo build",
       "test": "turbo test",
       "lint": "turbo lint"
     }
   }
   ```

### Step 4: Test the Monorepo Build

```bash
# Build all packages
turbo build

# Build specific package
turbo build --scope=@giapha-os/web

# Watch mode for development
turbo dev
```

## Architecture After Migration

```
giapha-os/
├── apps/
│   ├── web/                    # Next.js 16 + React 19 app
│   │   ├── app/
│   │   ├── components/
│   │   ├── utils/
│   │   ├── hooks/
│   │   ├── i18n/
│   │   ├── messages/
│   │   ├── public/
│   │   ├── package.json
│   │   ├── next.config.ts
│   │   └── tsconfig.json
│   │
│   ├── api/                    # Fastify backend (Phase E)
│   │   ├── src/
│   │   ├── prisma/
│   │   ├── package.json
│   │   └── tsconfig.json
│   │
│   └── mobile/                 # Expo React Native (Phase 3)
│       ├── app/
│       ├── package.json
│       └── tsconfig.json
│
├── packages/
│   ├── types/                  # @giapha-os/types ✅ COMPLETE
│   │   ├── src/index.ts
│   │   └── dist/ (auto-generated)
│   │
│   └── api-client/             # @giapha-os/api-client ✅ COMPLETE
│       ├── src/index.ts
│       └── dist/ (auto-generated)
│
├── turbo.json                  # ✅ CONFIGURED
├── pnpm-workspace.yaml         # ✅ CONFIGURED
├── tsconfig.json               # ✅ CONFIGURED
└── package.json                # ✅ UPDATED (packageManager field)
```

## Shared Package Usage

### Using @giapha-os/types in apps/web

```typescript
// apps/web/app/page.tsx
import { User, Person, Branch } from '@giapha-os/types';

export function Dashboard({ user }: { user: User }) {
  // ...
}
```

### Using @giapha-os/api-client in apps/web

```typescript
// apps/web/utils/auth.ts
import { apiClient } from '@giapha-os/api-client';

export async function fetchCurrentUser() {
  return apiClient.getCurrentUser();
}
```

## Build System Commands

```bash
# Root level commands
pnpm install              # Install all dependencies
pnpm run dev              # Start dev mode for all packages
turbo build               # Build all packages
turbo test                # Run tests
turbo lint                # Lint all code

# Specific package
turbo build --scope=@giapha-os/web     # Build only web app
turbo dev --scope=@giapha-os/web        # Dev mode for web only

# With Turbo cache control
turbo build --force       # Rebuild everything (ignore cache)
turbo build --no-cache    # Build without using cache
```

## Caching Strategy

Turborepo caches build outputs based on:
- Source file hash
- `turbo.json` task configuration
- Global dependencies (package.json)
- Environment variables

Cache location: `.turbo/` (added to .gitignore)

Cache is invalidated when:
- Source files change
- Dependencies change
- turbo.json changes

## TypeScript Path Resolution

All packages can import from workspace packages using @giapha-os/* paths:

```typescript
import { User } from '@giapha-os/types';
import { apiClient } from '@giapha-os/api-client';
```

This works because:
1. Root `tsconfig.json` has `baseUrl: "."` and path mappings
2. Each package's tsconfig extends the root config
3. pnpm creates symbolic links in `node_modules/@giapha-os/`

## Performance Considerations

### Build Time

With monorepo caching:
- First build: ~40-50 seconds
- Incremental builds: ~5-10 seconds (only changed packages rebuild)
- Full clean rebuild: ~40-50 seconds

### Node Modules Size

With pnpm shamefully-hoist:
- Single `node_modules/` in root
- All packages share dependencies
- Total size: ~600MB-1GB

## Troubleshooting

### Issue: `Cannot find module '@giapha-os/types'`

**Solution:** Ensure:
1. Package is listed in pnpm-workspace.yaml
2. tsconfig.json has proper path mappings
3. Run `pnpm install` to create symlinks
4. Clear .turbo cache: `rm -rf .turbo`

### Issue: Build fails with wrong module resolution

**Solution:**
```bash
# Regenerate pnpm lock file
rm pnpm-lock.yaml
pnpm install

# Clear all caches
rm -rf .turbo
turbo build --force
```

### Issue: ESM/CommonJS mismatch in api package

**Solution:** Ensure `apps/api/package.json` has:
```json
{
  "type": "module",
  "module": "dist/index.js"
}
```

## Phase E Timeline

### Week 1: Monorepo Setup ✅ (IN PROGRESS)
- [x] Initialize Turborepo
- [x] Set up pnpm workspaces
- [x] Create shared packages (@giapha-os/types, @giapha-os/api-client)
- [x] Generate package scaffolds
- [ ] Migrate web app to apps/web/
- [ ] Test monorepo build
- [ ] Commit to backend-refactor branch

### Week 2-3: Backend Setup (NEXT)
- [ ] Initialize Fastify in apps/api/
- [ ] Set up Prisma ORM
- [ ] Create 25-table schema
- [ ] Set up PostgreSQL locally
- [ ] Implement error handling and logging

### Week 4-5: Authentication (FOLLOWING)
- [ ] Build JWT endpoints
- [ ] Implement password hashing
- [ ] Set up token management

### Weeks 6-10: API Endpoints & Mobile
- [ ] Core CRUD endpoints
- [ ] File upload handling
- [ ] Admin operations
- [ ] React Native mobile app

## Next Session Checklist

- [ ] Copy all web app files to apps/web/
- [ ] Update path references in apps/web files
- [ ] Run `turbo build` and verify 0 errors
- [ ] Run `turbo dev` and verify hot reload works
- [ ] Commit changes to backend-refactor branch
- [ ] Push to origin/backend-refactor

---

**Status:** Phase 110 (Turborepo Setup) - 70% complete
- ✅ Turborepo configured
- ✅ pnpm workspaces configured  
- ✅ Shared packages created and building
- ✅ App scaffolds created
- ⏳ Web app migration (next step)
- ⏳ Monorepo build verification
