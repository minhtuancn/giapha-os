# Phase 1: Core Infrastructure — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Create adapter pattern infrastructure (DB, Auth, Storage) with Supabase implementations that wrap existing logic — zero behavior change, foundation for Phase 2+ PostgreSQL support.

**Architecture:** Three provider interfaces (DatabaseAdapter, AuthProvider, StorageProvider) with factory functions selected by env vars. Phase 1 only implements Supabase adapters — wrapping existing code. Prisma adapters come in Phase 2+.

**Tech Stack:** TypeScript, Supabase JS client (existing), Jest for testing

**Spec:** `docs/superpowers/specs/2026-03-28-dual-database-testing-design.md`

---

## File Structure

```
lib/
  db/
    types.ts              — DatabaseAdapter, QueryBuilder, QueryResult interfaces
    index.ts              — getDb() factory, reads DB_PROVIDER env
    supabase-adapter.ts   — SupabaseAdapter implements DatabaseAdapter
  auth/
    types.ts              — AuthProvider, AuthUser, AuthResult interfaces
    index.ts              — getAuth() factory, reads AUTH_PROVIDER env
    supabase-auth.ts      — SupabaseAuthProvider wraps existing auth logic
  storage/
    types.ts              — StorageProvider interface
    index.ts              — getStorage() factory, reads STORAGE_PROVIDER env
    supabase-storage.ts   — SupabaseStorageProvider wraps existing storage calls

__tests__/
  lib/
    db/
      types.test.ts       — Unit tests for DB adapter interface contract
      supabase-adapter.test.ts — Unit tests for SupabaseAdapter
    auth/
      types.test.ts       — Unit tests for Auth provider interface contract
      supabase-auth.test.ts — Unit tests for SupabaseAuthProvider
    storage/
      types.test.ts       — Unit tests for Storage provider interface contract
      supabase-storage.test.ts — Unit tests for SupabaseStorageProvider
```

---

### Task 1: Database Adapter Types

**Files:**
- Create: `lib/db/types.ts`
- Test: `__tests__/lib/db/types.test.ts`

- [ ] **Step 1: Write the failing test**

```typescript
// __tests__/lib/db/types.test.ts
import type {
  DatabaseAdapter,
  QueryBuilder,
  QueryResult,
  QueryOptions,
  Filter,
} from "@/lib/db/types";

describe("DatabaseAdapter types", () => {
  test("QueryResult has data and error fields", () => {
    const result: QueryResult<{ id: string }> = { data: [{ id: "1" }] };
    expect(result.data).toHaveLength(1);
    expect(result.error).toBeUndefined();
  });

  test("QueryResult can carry error", () => {
    const result: QueryResult<{ id: string }> = {
      data: [],
      error: "Not found",
    };
    expect(result.error).toBe("Not found");
  });

  test("Filter has required fields", () => {
    const filter: Filter = { column: "name", operator: "eq", value: "test" };
    expect(filter.column).toBe("name");
    expect(filter.operator).toBe("eq");
  });

  test("QueryOptions has all optional fields", () => {
    const opts: QueryOptions = {
      select: "id, name",
      filters: [{ column: "id", operator: "eq", value: "1" }],
      order: { column: "name", ascending: true },
      limit: 10,
      offset: 0,
    };
    expect(opts.limit).toBe(10);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm test -- --testPathPattern="lib/db/types"`
Expected: FAIL — cannot find module `@/lib/db/types`

- [ ] **Step 3: Write the types**

```typescript
// lib/db/types.ts

export interface QueryResult<T = any> {
  data: T[];
  error?: string;
}

export interface SingleResult<T = any> {
  data: T | null;
  error?: string;
}

export type FilterOperator =
  | "eq" | "neq" | "gt" | "gte" | "lt" | "lte"
  | "like" | "ilike" | "in" | "is";

export interface Filter {
  column: string;
  operator: FilterOperator;
  value: any;
}

export interface QueryOptions {
  select?: string;
  filters?: Filter[];
  order?: { column: string; ascending?: boolean };
  limit?: number;
  offset?: number;
}

export interface QueryBuilder<T = any> {
  select(columns: string): QueryBuilder<T>;
  eq(column: string, value: any): QueryBuilder<T>;
  neq(column: string, value: any): QueryBuilder<T>;
  gt(column: string, value: any): QueryBuilder<T>;
  gte(column: string, value: any): QueryBuilder<T>;
  lt(column: string, value: any): QueryBuilder<T>;
  lte(column: string, value: any): QueryBuilder<T>;
  like(column: string, pattern: string): QueryBuilder<T>;
  ilike(column: string, pattern: string): QueryBuilder<T>;
  in(column: string, values: any[]): QueryBuilder<T>;
  is(column: string, value: null | boolean): QueryBuilder<T>;
  or(filters: string): QueryBuilder<T>;
  order(column: string, options?: { ascending?: boolean }): QueryBuilder<T>;
  limit(count: number): QueryBuilder<T>;
  range(from: number, to: number): QueryBuilder<T>;
  single(): Promise<SingleResult<T>>;
  maybeSingle(): Promise<SingleResult<T>>;
  execute(): Promise<QueryResult<T>>;
}

export interface InsertBuilder<T = any> {
  select(columns?: string): InsertBuilder<T>;
  single(): Promise<SingleResult<T>>;
  execute(): Promise<QueryResult<T>>;
}

export interface UpdateBuilder<T = any> {
  eq(column: string, value: any): UpdateBuilder<T>;
  select(columns?: string): UpdateBuilder<T>;
  single(): Promise<SingleResult<T>>;
  execute(): Promise<QueryResult<T>>;
}

export interface DeleteBuilder<T = any> {
  eq(column: string, value: any): DeleteBuilder<T>;
  execute(): Promise<QueryResult<T>>;
}

export interface DatabaseAdapter {
  from(table: string): {
    select(columns?: string): QueryBuilder;
    insert(data: Record<string, any> | Record<string, any>[]): InsertBuilder;
    update(data: Record<string, any>): UpdateBuilder;
    delete(): DeleteBuilder;
    upsert(
      data: Record<string, any>,
      options?: { onConflict: string }
    ): InsertBuilder;
  };
  rpc(
    fnName: string,
    params?: Record<string, any>
  ): Promise<SingleResult>;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm test -- --testPathPattern="lib/db/types"`
Expected: PASS (4 tests)

- [ ] **Step 5: Commit**

```bash
git add lib/db/types.ts __tests__/lib/db/types.test.ts
git commit -m "feat(lib): add DatabaseAdapter type definitions"
```

---

### Task 2: Database Adapter Factory

**Files:**
- Create: `lib/db/index.ts`
- Test: add to `__tests__/lib/db/types.test.ts`

- [ ] **Step 1: Write the failing test**

Append to `__tests__/lib/db/types.test.ts`:

```typescript
import { getDb } from "@/lib/db";

describe("getDb factory", () => {
  const originalEnv = process.env.DB_PROVIDER;

  afterEach(() => {
    if (originalEnv === undefined) {
      delete process.env.DB_PROVIDER;
    } else {
      process.env.DB_PROVIDER = originalEnv;
    }
  });

  test("returns SupabaseAdapter by default", () => {
    delete process.env.DB_PROVIDER;
    const db = getDb();
    expect(db.constructor.name).toBe("SupabaseAdapter");
  });

  test("returns SupabaseAdapter when DB_PROVIDER=supabase", () => {
    process.env.DB_PROVIDER = "supabase";
    const db = getDb();
    expect(db.constructor.name).toBe("SupabaseAdapter");
  });

  test("throws for unknown DB_PROVIDER", () => {
    process.env.DB_PROVIDER = "unknown";
    expect(() => getDb()).toThrow("Unknown DB_PROVIDER: unknown");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm test -- --testPathPattern="lib/db/types"`
Expected: FAIL — cannot find module `@/lib/db`

- [ ] **Step 3: Write the factory (stub SupabaseAdapter for now)**

```typescript
// lib/db/index.ts
import type { DatabaseAdapter } from "./types";

let cachedAdapter: DatabaseAdapter | null = null;

export function getDb(): DatabaseAdapter {
  if (cachedAdapter) return cachedAdapter;

  const provider = process.env.DB_PROVIDER || "supabase";

  switch (provider) {
    case "supabase": {
      const { SupabaseAdapter } = require("./supabase-adapter");
      cachedAdapter = new SupabaseAdapter();
      return cachedAdapter;
    }
    // Phase 2: case "prisma"
    default:
      throw new Error(`Unknown DB_PROVIDER: ${provider}`);
  }
}

export function resetDb(): void {
  cachedAdapter = null;
}
```

Create a minimal stub so the factory test passes:

```typescript
// lib/db/supabase-adapter.ts
import type { DatabaseAdapter, QueryBuilder, InsertBuilder, UpdateBuilder, DeleteBuilder, SingleResult } from "./types";

export class SupabaseAdapter implements DatabaseAdapter {
  from(_table: string) {
    throw new Error("Not implemented yet — Task 3");
    return undefined as any;
  }

  async rpc(_fnName: string, _params?: Record<string, any>): Promise<SingleResult> {
    throw new Error("Not implemented yet — Task 3");
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm test -- --testPathPattern="lib/db/types"`
Expected: PASS (7 tests)

- [ ] **Step 5: Commit**

```bash
git add lib/db/index.ts lib/db/supabase-adapter.ts
git commit -m "feat(lib): add getDb() factory with provider selection"
```

---

### Task 3: SupabaseAdapter Implementation

**Files:**
- Modify: `lib/db/supabase-adapter.ts`
- Create: `__tests__/lib/db/supabase-adapter.test.ts`

- [ ] **Step 1: Write the failing tests**

```typescript
// __tests__/lib/db/supabase-adapter.test.ts
import { SupabaseAdapter } from "@/lib/db/supabase-adapter";

// Mock the Supabase client factories
jest.mock("@/utils/supabase/api", () => ({
  createApiSupabaseClient: jest.fn(() => mockSupabaseClient),
}));

const mockChainable = () => {
  const obj: Record<string, jest.Mock> = {};
  const methods = [
    "select", "insert", "update", "delete", "upsert",
    "eq", "neq", "gt", "gte", "lt", "lte",
    "like", "ilike", "in", "is", "or",
    "order", "limit", "range",
    "single", "maybeSingle",
  ];
  methods.forEach((m) => {
    obj[m] = jest.fn(() => obj);
  });
  // Terminal methods return promises
  obj.single = jest.fn(() => Promise.resolve({ data: { id: "1" }, error: null }));
  obj.maybeSingle = jest.fn(() => Promise.resolve({ data: null, error: null }));
  // Default: select chain returns data array
  obj.then = undefined; // not a promise by default
  return obj;
};

const mockFromResult = mockChainable();
const mockSupabaseClient = {
  from: jest.fn(() => mockFromResult),
  rpc: jest.fn(() => Promise.resolve({ data: { allowed: true }, error: null })),
};

describe("SupabaseAdapter", () => {
  let adapter: SupabaseAdapter;

  beforeEach(() => {
    jest.clearAllMocks();
    adapter = new SupabaseAdapter();
  });

  test("from() returns object with select, insert, update, delete, upsert", () => {
    const table = adapter.from("persons");
    expect(table).toHaveProperty("select");
    expect(table).toHaveProperty("insert");
    expect(table).toHaveProperty("update");
    expect(table).toHaveProperty("delete");
    expect(table).toHaveProperty("upsert");
  });

  test("from().select() delegates to supabase client", () => {
    adapter.from("persons").select("id, full_name");
    expect(mockSupabaseClient.from).toHaveBeenCalledWith("persons");
    expect(mockFromResult.select).toHaveBeenCalledWith("id, full_name");
  });

  test("chained query delegates all methods", () => {
    adapter
      .from("persons")
      .select("*")
      .eq("gender", "male")
      .order("birth_year", { ascending: true })
      .limit(10);

    expect(mockFromResult.select).toHaveBeenCalledWith("*");
    expect(mockFromResult.eq).toHaveBeenCalledWith("gender", "male");
    expect(mockFromResult.order).toHaveBeenCalledWith("birth_year", { ascending: true });
    expect(mockFromResult.limit).toHaveBeenCalledWith(10);
  });

  test("from().insert() delegates to supabase client", () => {
    adapter.from("persons").insert({ full_name: "Test", gender: "male" });
    expect(mockFromResult.insert).toHaveBeenCalledWith({ full_name: "Test", gender: "male" });
  });

  test("rpc() delegates to supabase client", async () => {
    const result = await adapter.rpc("check_and_increment_ai_quota");
    expect(mockSupabaseClient.rpc).toHaveBeenCalledWith(
      "check_and_increment_ai_quota",
      undefined
    );
    expect(result.data).toEqual({ allowed: true });
  });

  test("rpc() with params delegates correctly", async () => {
    await adapter.rpc("set_user_role", { target_user_id: "abc", new_role: "editor" });
    expect(mockSupabaseClient.rpc).toHaveBeenCalledWith("set_user_role", {
      target_user_id: "abc",
      new_role: "editor",
    });
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm test -- --testPathPattern="supabase-adapter"`
Expected: FAIL — SupabaseAdapter methods throw "Not implemented"

- [ ] **Step 3: Implement SupabaseAdapter**

```typescript
// lib/db/supabase-adapter.ts
import type {
  DatabaseAdapter,
  QueryBuilder,
  InsertBuilder,
  UpdateBuilder,
  DeleteBuilder,
  SingleResult,
  QueryResult,
} from "./types";
import { createApiSupabaseClient } from "@/utils/supabase/api";

/**
 * Wraps the existing Supabase JS client behind the DatabaseAdapter interface.
 * Zero behavior change — all calls delegate directly to the Supabase client.
 */
export class SupabaseAdapter implements DatabaseAdapter {
  private client;

  constructor() {
    this.client = createApiSupabaseClient();
  }

  from(table: string) {
    const client = this.client;

    return {
      select(columns?: string): QueryBuilder {
        const chain = client.from(table).select(columns ?? "*");
        return wrapQueryBuilder(chain);
      },
      insert(data: Record<string, any> | Record<string, any>[]): InsertBuilder {
        const chain = client.from(table).insert(data);
        return wrapInsertBuilder(chain);
      },
      update(data: Record<string, any>): UpdateBuilder {
        const chain = client.from(table).update(data);
        return wrapUpdateBuilder(chain);
      },
      delete(): DeleteBuilder {
        const chain = client.from(table).delete();
        return wrapDeleteBuilder(chain);
      },
      upsert(
        data: Record<string, any>,
        options?: { onConflict: string }
      ): InsertBuilder {
        const chain = client.from(table).upsert(data, options);
        return wrapInsertBuilder(chain);
      },
    };
  }

  async rpc(
    fnName: string,
    params?: Record<string, any>
  ): Promise<SingleResult> {
    const { data, error } = await this.client.rpc(fnName, params);
    return { data, error: error?.message };
  }
}

function wrapQueryBuilder(chain: any): QueryBuilder {
  const wrap: QueryBuilder = {
    select: (c) => { chain.select(c); return wrap; },
    eq: (col, val) => { chain.eq(col, val); return wrap; },
    neq: (col, val) => { chain.neq(col, val); return wrap; },
    gt: (col, val) => { chain.gt(col, val); return wrap; },
    gte: (col, val) => { chain.gte(col, val); return wrap; },
    lt: (col, val) => { chain.lt(col, val); return wrap; },
    lte: (col, val) => { chain.lte(col, val); return wrap; },
    like: (col, pat) => { chain.like(col, pat); return wrap; },
    ilike: (col, pat) => { chain.ilike(col, pat); return wrap; },
    in: (col, vals) => { chain.in(col, vals); return wrap; },
    is: (col, val) => { chain.is(col, val); return wrap; },
    or: (filters) => { chain.or(filters); return wrap; },
    order: (col, opts) => { chain.order(col, opts); return wrap; },
    limit: (n) => { chain.limit(n); return wrap; },
    range: (from, to) => { chain.range(from, to); return wrap; },
    single: async () => {
      const { data, error } = await chain.single();
      return { data, error: error?.message };
    },
    maybeSingle: async () => {
      const { data, error } = await chain.maybeSingle();
      return { data, error: error?.message };
    },
    execute: async () => {
      const { data, error } = await chain;
      return { data: data ?? [], error: error?.message };
    },
  };
  return wrap;
}

function wrapInsertBuilder(chain: any): InsertBuilder {
  const wrap: InsertBuilder = {
    select: (c) => { chain.select(c ?? "*"); return wrap; },
    single: async () => {
      const { data, error } = await chain.single();
      return { data, error: error?.message };
    },
    execute: async () => {
      const { data, error } = await chain;
      return { data: data ?? [], error: error?.message };
    },
  };
  return wrap;
}

function wrapUpdateBuilder(chain: any): UpdateBuilder {
  const wrap: UpdateBuilder = {
    eq: (col, val) => { chain.eq(col, val); return wrap; },
    select: (c) => { chain.select(c ?? "*"); return wrap; },
    single: async () => {
      const { data, error } = await chain.single();
      return { data, error: error?.message };
    },
    execute: async () => {
      const { data, error } = await chain;
      return { data: data ?? [], error: error?.message };
    },
  };
  return wrap;
}

function wrapDeleteBuilder(chain: any): DeleteBuilder {
  const wrap: DeleteBuilder = {
    eq: (col, val) => { chain.eq(col, val); return wrap; },
    execute: async () => {
      const { data, error } = await chain;
      return { data: data ?? [], error: error?.message };
    },
  };
  return wrap;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm test -- --testPathPattern="supabase-adapter"`
Expected: PASS (6 tests)

- [ ] **Step 5: Commit**

```bash
git add lib/db/supabase-adapter.ts __tests__/lib/db/supabase-adapter.test.ts
git commit -m "feat(lib): implement SupabaseAdapter wrapping existing client"
```

---

### Task 4: Auth Provider Types + Factory

**Files:**
- Create: `lib/auth/types.ts`
- Create: `lib/auth/index.ts`
- Create: `lib/auth/supabase-auth.ts` (stub)
- Test: `__tests__/lib/auth/types.test.ts`

- [ ] **Step 1: Write the failing test**

```typescript
// __tests__/lib/auth/types.test.ts
import type { AuthProvider, AuthUser, AuthResult } from "@/lib/auth/types";
import { getAuth, resetAuth } from "@/lib/auth";

describe("AuthProvider types", () => {
  test("AuthResult has optional user, tokens, and error", () => {
    const success: AuthResult = {
      user: { id: "1", email: "a@b.com" },
      accessToken: "jwt",
      refreshToken: "rt",
    };
    expect(success.user?.id).toBe("1");
    expect(success.error).toBeUndefined();

    const fail: AuthResult = { error: "Invalid password" };
    expect(fail.user).toBeUndefined();
  });
});

describe("getAuth factory", () => {
  const originalEnv = process.env.AUTH_PROVIDER;

  afterEach(() => {
    resetAuth();
    if (originalEnv === undefined) {
      delete process.env.AUTH_PROVIDER;
    } else {
      process.env.AUTH_PROVIDER = originalEnv;
    }
  });

  test("returns SupabaseAuthProvider by default", () => {
    delete process.env.AUTH_PROVIDER;
    const auth = getAuth();
    expect(auth.constructor.name).toBe("SupabaseAuthProvider");
  });

  test("throws for unknown AUTH_PROVIDER", () => {
    process.env.AUTH_PROVIDER = "unknown";
    expect(() => getAuth()).toThrow("Unknown AUTH_PROVIDER: unknown");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm test -- --testPathPattern="lib/auth/types"`
Expected: FAIL — cannot find modules

- [ ] **Step 3: Write types, factory, and stub**

```typescript
// lib/auth/types.ts
export interface AuthUser {
  id: string;
  email: string;
}

export interface AuthResult {
  user?: AuthUser;
  accessToken?: string;
  refreshToken?: string;
  error?: string;
}

export interface AuthProvider {
  signIn(email: string, password: string): Promise<AuthResult>;
  signUp(email: string, password: string): Promise<AuthResult>;
  signOut(token: string): Promise<void>;
  getUser(token: string): Promise<{ user: AuthUser | null; error?: string }>;
  refreshToken(refreshToken: string): Promise<AuthResult>;
  resetPassword(email: string): Promise<{ error?: string }>;
  updatePassword(token: string, newPassword: string): Promise<{ error?: string }>;
  createUser(email: string, password: string): Promise<AuthResult>;
  deleteUser(userId: string): Promise<{ error?: string }>;
}
```

```typescript
// lib/auth/index.ts
import type { AuthProvider } from "./types";

let cachedProvider: AuthProvider | null = null;

export function getAuth(): AuthProvider {
  if (cachedProvider) return cachedProvider;

  const provider = process.env.AUTH_PROVIDER || "supabase";

  switch (provider) {
    case "supabase": {
      const { SupabaseAuthProvider } = require("./supabase-auth");
      cachedProvider = new SupabaseAuthProvider();
      return cachedProvider;
    }
    // Phase 3: case "local"
    default:
      throw new Error(`Unknown AUTH_PROVIDER: ${provider}`);
  }
}

export function resetAuth(): void {
  cachedProvider = null;
}
```

```typescript
// lib/auth/supabase-auth.ts
import type { AuthProvider, AuthResult, AuthUser } from "./types";

export class SupabaseAuthProvider implements AuthProvider {
  async signIn(_email: string, _password: string): Promise<AuthResult> {
    throw new Error("Not implemented yet — Task 5");
  }
  async signUp(_email: string, _password: string): Promise<AuthResult> {
    throw new Error("Not implemented yet — Task 5");
  }
  async signOut(_token: string): Promise<void> {
    throw new Error("Not implemented yet — Task 5");
  }
  async getUser(_token: string): Promise<{ user: AuthUser | null; error?: string }> {
    throw new Error("Not implemented yet — Task 5");
  }
  async refreshToken(_refreshToken: string): Promise<AuthResult> {
    throw new Error("Not implemented yet — Task 5");
  }
  async resetPassword(_email: string): Promise<{ error?: string }> {
    throw new Error("Not implemented yet — Task 5");
  }
  async updatePassword(_token: string, _newPassword: string): Promise<{ error?: string }> {
    throw new Error("Not implemented yet — Task 5");
  }
  async createUser(_email: string, _password: string): Promise<AuthResult> {
    throw new Error("Not implemented yet — Task 5");
  }
  async deleteUser(_userId: string): Promise<{ error?: string }> {
    throw new Error("Not implemented yet — Task 5");
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm test -- --testPathPattern="lib/auth/types"`
Expected: PASS (3 tests)

- [ ] **Step 5: Commit**

```bash
git add lib/auth/types.ts lib/auth/index.ts lib/auth/supabase-auth.ts __tests__/lib/auth/types.test.ts
git commit -m "feat(lib): add AuthProvider types, factory, and Supabase stub"
```

---

### Task 5: SupabaseAuthProvider Implementation

**Files:**
- Modify: `lib/auth/supabase-auth.ts`
- Create: `__tests__/lib/auth/supabase-auth.test.ts`

- [ ] **Step 1: Write the failing tests**

```typescript
// __tests__/lib/auth/supabase-auth.test.ts
import { SupabaseAuthProvider } from "@/lib/auth/supabase-auth";

jest.mock("@/utils/supabase/api", () => ({
  createServiceRoleClient: jest.fn(() => mockSupabaseClient),
}));

const mockSupabaseClient = {
  auth: {
    signInWithPassword: jest.fn(),
    signUp: jest.fn(),
    signOut: jest.fn(),
    getUser: jest.fn(),
    refreshSession: jest.fn(),
    resetPasswordForEmail: jest.fn(),
    updateUser: jest.fn(),
    admin: {
      createUser: jest.fn(),
      deleteUser: jest.fn(),
    },
  },
};

describe("SupabaseAuthProvider", () => {
  let auth: SupabaseAuthProvider;

  beforeEach(() => {
    jest.clearAllMocks();
    auth = new SupabaseAuthProvider();
  });

  test("signIn delegates to signInWithPassword", async () => {
    mockSupabaseClient.auth.signInWithPassword.mockResolvedValue({
      data: {
        user: { id: "u1", email: "a@b.com" },
        session: { access_token: "at", refresh_token: "rt" },
      },
      error: null,
    });

    const result = await auth.signIn("a@b.com", "pass");
    expect(result.user).toEqual({ id: "u1", email: "a@b.com" });
    expect(result.accessToken).toBe("at");
    expect(result.refreshToken).toBe("rt");
  });

  test("signIn returns error on failure", async () => {
    mockSupabaseClient.auth.signInWithPassword.mockResolvedValue({
      data: { user: null, session: null },
      error: { message: "Invalid credentials" },
    });

    const result = await auth.signIn("a@b.com", "wrong");
    expect(result.error).toBe("Invalid credentials");
    expect(result.user).toBeUndefined();
  });

  test("getUser delegates to auth.getUser with token", async () => {
    mockSupabaseClient.auth.getUser.mockResolvedValue({
      data: { user: { id: "u1", email: "a@b.com" } },
      error: null,
    });

    const result = await auth.getUser("jwt-token");
    expect(mockSupabaseClient.auth.getUser).toHaveBeenCalledWith("jwt-token");
    expect(result.user).toEqual({ id: "u1", email: "a@b.com" });
  });

  test("deleteUser delegates to admin.deleteUser", async () => {
    mockSupabaseClient.auth.admin.deleteUser.mockResolvedValue({ error: null });

    const result = await auth.deleteUser("u1");
    expect(mockSupabaseClient.auth.admin.deleteUser).toHaveBeenCalledWith("u1");
    expect(result.error).toBeUndefined();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm test -- --testPathPattern="supabase-auth"`
Expected: FAIL — methods throw "Not implemented"

- [ ] **Step 3: Implement SupabaseAuthProvider**

```typescript
// lib/auth/supabase-auth.ts
import type { AuthProvider, AuthResult, AuthUser } from "./types";
import { createServiceRoleClient } from "@/utils/supabase/api";

export class SupabaseAuthProvider implements AuthProvider {
  private client;

  constructor() {
    this.client = createServiceRoleClient();
  }

  async signIn(email: string, password: string): Promise<AuthResult> {
    const { data, error } = await this.client.auth.signInWithPassword({
      email,
      password,
    });
    if (error) return { error: error.message };
    return {
      user: { id: data.user!.id, email: data.user!.email! },
      accessToken: data.session!.access_token,
      refreshToken: data.session!.refresh_token,
    };
  }

  async signUp(email: string, password: string): Promise<AuthResult> {
    const { data, error } = await this.client.auth.signUp({ email, password });
    if (error) return { error: error.message };
    return {
      user: data.user ? { id: data.user.id, email: data.user.email! } : undefined,
      accessToken: data.session?.access_token,
      refreshToken: data.session?.refresh_token,
    };
  }

  async signOut(_token: string): Promise<void> {
    await this.client.auth.signOut();
  }

  async getUser(token: string): Promise<{ user: AuthUser | null; error?: string }> {
    const { data, error } = await this.client.auth.getUser(token);
    if (error) return { user: null, error: error.message };
    if (!data.user) return { user: null };
    return { user: { id: data.user.id, email: data.user.email! } };
  }

  async refreshToken(refreshToken: string): Promise<AuthResult> {
    const { data, error } = await this.client.auth.refreshSession({
      refresh_token: refreshToken,
    });
    if (error) return { error: error.message };
    return {
      user: data.user ? { id: data.user.id, email: data.user.email! } : undefined,
      accessToken: data.session?.access_token,
      refreshToken: data.session?.refresh_token,
    };
  }

  async resetPassword(email: string): Promise<{ error?: string }> {
    const { error } = await this.client.auth.resetPasswordForEmail(email);
    return { error: error?.message };
  }

  async updatePassword(token: string, newPassword: string): Promise<{ error?: string }> {
    // getUser first to validate token, then update
    const { error: authError } = await this.client.auth.getUser(token);
    if (authError) return { error: authError.message };
    const { error } = await this.client.auth.updateUser({ password: newPassword });
    return { error: error?.message };
  }

  async createUser(email: string, password: string): Promise<AuthResult> {
    const { data, error } = await this.client.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });
    if (error) return { error: error.message };
    return {
      user: { id: data.user.id, email: data.user.email! },
    };
  }

  async deleteUser(userId: string): Promise<{ error?: string }> {
    const { error } = await this.client.auth.admin.deleteUser(userId);
    return { error: error?.message };
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm test -- --testPathPattern="supabase-auth"`
Expected: PASS (4 tests)

- [ ] **Step 5: Commit**

```bash
git add lib/auth/supabase-auth.ts __tests__/lib/auth/supabase-auth.test.ts
git commit -m "feat(lib): implement SupabaseAuthProvider wrapping existing auth"
```

---

### Task 6: Storage Provider Types + Factory + SupabaseStorageProvider

**Files:**
- Create: `lib/storage/types.ts`
- Create: `lib/storage/index.ts`
- Create: `lib/storage/supabase-storage.ts`
- Test: `__tests__/lib/storage/types.test.ts`

- [ ] **Step 1: Write the failing tests**

```typescript
// __tests__/lib/storage/types.test.ts
import type { StorageProvider } from "@/lib/storage/types";
import { getStorage, resetStorage } from "@/lib/storage";

describe("StorageProvider types", () => {
  test("interface has upload, delete, getPublicUrl", () => {
    // Type-level test: if this compiles, the interface is correct
    const mock: StorageProvider = {
      upload: async () => ({ url: "" }),
      delete: async () => ({}),
      getPublicUrl: () => "",
    };
    expect(mock.upload).toBeDefined();
    expect(mock.delete).toBeDefined();
    expect(mock.getPublicUrl).toBeDefined();
  });
});

jest.mock("@/utils/supabase/api", () => ({
  createApiSupabaseClient: jest.fn(() => ({
    storage: {
      from: jest.fn(() => ({
        upload: jest.fn(() => Promise.resolve({ data: { path: "a/b.jpg" }, error: null })),
        remove: jest.fn(() => Promise.resolve({ error: null })),
        getPublicUrl: jest.fn(() => ({ data: { publicUrl: "https://example.com/a/b.jpg" } })),
      })),
    },
  })),
}));

describe("getStorage factory", () => {
  const originalEnv = process.env.STORAGE_PROVIDER;

  afterEach(() => {
    resetStorage();
    if (originalEnv === undefined) {
      delete process.env.STORAGE_PROVIDER;
    } else {
      process.env.STORAGE_PROVIDER = originalEnv;
    }
  });

  test("returns SupabaseStorageProvider by default", () => {
    delete process.env.STORAGE_PROVIDER;
    const storage = getStorage();
    expect(storage.constructor.name).toBe("SupabaseStorageProvider");
  });

  test("throws for unknown STORAGE_PROVIDER", () => {
    process.env.STORAGE_PROVIDER = "unknown";
    expect(() => getStorage()).toThrow("Unknown STORAGE_PROVIDER: unknown");
  });
});

describe("SupabaseStorageProvider", () => {
  test("upload delegates to supabase storage", async () => {
    const { getStorage: gs, resetStorage: rs } = require("@/lib/storage");
    rs();
    delete process.env.STORAGE_PROVIDER;
    const storage = gs();
    const result = await storage.upload("avatars", "user1/photo.jpg", Buffer.from("fake"));
    expect(result.url).toBeDefined();
    expect(result.error).toBeUndefined();
  });

  test("getPublicUrl returns URL string", () => {
    const { getStorage: gs, resetStorage: rs } = require("@/lib/storage");
    rs();
    const storage = gs();
    const url = storage.getPublicUrl("avatars", "user1/photo.jpg");
    expect(typeof url).toBe("string");
    expect(url).toContain("example.com");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm test -- --testPathPattern="lib/storage/types"`
Expected: FAIL — cannot find modules

- [ ] **Step 3: Write types, factory, and implementation**

```typescript
// lib/storage/types.ts
export interface StorageProvider {
  upload(
    bucket: string,
    path: string,
    file: File | Buffer
  ): Promise<{ url?: string; error?: string }>;
  delete(bucket: string, paths: string[]): Promise<{ error?: string }>;
  getPublicUrl(bucket: string, path: string): string;
}
```

```typescript
// lib/storage/index.ts
import type { StorageProvider } from "./types";

let cachedProvider: StorageProvider | null = null;

export function getStorage(): StorageProvider {
  if (cachedProvider) return cachedProvider;

  const provider = process.env.STORAGE_PROVIDER || "supabase";

  switch (provider) {
    case "supabase": {
      const { SupabaseStorageProvider } = require("./supabase-storage");
      cachedProvider = new SupabaseStorageProvider();
      return cachedProvider;
    }
    // Phase 5: case "local"
    default:
      throw new Error(`Unknown STORAGE_PROVIDER: ${provider}`);
  }
}

export function resetStorage(): void {
  cachedProvider = null;
}
```

```typescript
// lib/storage/supabase-storage.ts
import type { StorageProvider } from "./types";
import { createApiSupabaseClient } from "@/utils/supabase/api";

export class SupabaseStorageProvider implements StorageProvider {
  private client;

  constructor() {
    this.client = createApiSupabaseClient();
  }

  async upload(
    bucket: string,
    path: string,
    file: File | Buffer
  ): Promise<{ url?: string; error?: string }> {
    const { data, error } = await this.client.storage
      .from(bucket)
      .upload(path, file, { upsert: true });

    if (error) return { error: error.message };
    const url = this.getPublicUrl(bucket, data.path);
    return { url };
  }

  async delete(bucket: string, paths: string[]): Promise<{ error?: string }> {
    const { error } = await this.client.storage.from(bucket).remove(paths);
    return { error: error?.message };
  }

  getPublicUrl(bucket: string, path: string): string {
    const { data } = this.client.storage.from(bucket).getPublicUrl(path);
    return data.publicUrl;
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm test -- --testPathPattern="lib/storage/types"`
Expected: PASS (4 tests)

- [ ] **Step 5: Commit**

```bash
git add lib/storage/types.ts lib/storage/index.ts lib/storage/supabase-storage.ts __tests__/lib/storage/types.test.ts
git commit -m "feat(lib): add StorageProvider with Supabase implementation"
```

---

### Task 7: Run All Tests + Final Verification

**Files:** None (verification only)

- [ ] **Step 1: Run full test suite**

Run: `pnpm test`
Expected: All 218 existing tests PASS + all new tests PASS (estimated 230+ total)

- [ ] **Step 2: Run lint**

Run: `pnpm lint`
Expected: 0 warnings, 0 errors

- [ ] **Step 3: Run build**

Run: `pnpm build`
Expected: Build succeeds — new lib/ files don't break anything (no existing code imports them yet)

- [ ] **Step 4: Verify no existing code was modified**

Run: `git diff HEAD -- app/ components/ utils/`
Expected: Empty — zero changes to existing application code

- [ ] **Step 5: Commit and tag**

```bash
git add -A
git commit -m "test: verify Phase 1 infrastructure — all tests pass, zero app changes"
git tag phase1-complete
```

---

## Summary

| Task | What | Tests |
|------|------|-------|
| 1 | DB types | 4 |
| 2 | DB factory | 3 |
| 3 | SupabaseAdapter | 6 |
| 4 | Auth types + factory | 3 |
| 5 | SupabaseAuthProvider | 4 |
| 6 | Storage types + factory + impl | 4 |
| 7 | Full verification | 0 (run existing) |
| **Total new tests** | | **24** |
