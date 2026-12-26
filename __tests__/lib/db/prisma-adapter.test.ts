 

import { PrismaAdapter } from "@/lib/db/prisma-adapter";

// ---------------------------------------------------------------------------
// Mock Prisma client — injected via PrismaAdapter constructor
// ---------------------------------------------------------------------------

function makeMockModel() {
  return {
    findMany: jest.fn(),
    findFirst: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    updateMany: jest.fn(),
    delete: jest.fn(),
    deleteMany: jest.fn(),
    count: jest.fn(),
    upsert: jest.fn(),
  };
}

const mockPerson = makeMockModel();

const mockRefreshToken = makeMockModel();
const mockAuthSession = makeMockModel();

const mockPrismaClient: Record<string, any> = {
  person: mockPerson,
  profile: makeMockModel(),
  relationship: makeMockModel(),
  refreshToken: mockRefreshToken,
  authSession: mockAuthSession,
  $queryRawUnsafe: jest.fn(),
};


test("maps refresh_tokens to the Prisma refreshToken model", async () => {
  mockRefreshToken.findMany.mockResolvedValue([]);

  const adapter = new PrismaAdapter(mockPrismaClient);
  const result = await adapter
    .from("refresh_tokens")
    .select("*")
    .is("revoked_at", null)
    .execute();

  expect(mockRefreshToken.findMany).toHaveBeenCalledWith({
    where: { revoked_at: null },
  });
  expect(result.error).toBeUndefined();
});

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("PrismaAdapter", () => {
  let adapter: PrismaAdapter;

  beforeEach(() => {
    jest.clearAllMocks();
    adapter = new PrismaAdapter(mockPrismaClient);
  });

  // ---- from() shape ----
  test("from() returns object with select, insert, update, delete, upsert", () => {
    const table = adapter.from("persons");
    expect(table).toHaveProperty("select");
    expect(table).toHaveProperty("insert");
    expect(table).toHaveProperty("update");
    expect(table).toHaveProperty("delete");
    expect(table).toHaveProperty("upsert");
  });

  test("from() with unknown table throws on terminal call", async () => {
    const result = await adapter.from("unknown_table").select("*").execute();
    expect(result.error).toContain("unknown table");
  });

  test("maps ocr_configs reads and family_id upserts to the Prisma ocrConfig model", async () => {
    const ocrConfig = makeMockModel();
    const adapter = new PrismaAdapter({ ...mockPrismaClient, ocrConfig });
    const config = {
      family_id: "family-1",
      provider: "google-vision",
      api_key_encrypted: "encrypted-key",
      api_key_hint: "...1234",
      is_active: true,
      created_by: "user-1",
    };
    ocrConfig.findMany.mockResolvedValue([]);
    ocrConfig.upsert.mockResolvedValue(config);

    const readResult = await adapter.from("ocr_configs").select("*").execute();
    const writeResult = await adapter
      .from("ocr_configs")
      .upsert(config, { onConflict: "family_id" })
      .single();

    expect(ocrConfig.findMany).toHaveBeenCalledWith({ where: {} });
    expect(readResult.error).toBeUndefined();
    expect(ocrConfig.upsert).toHaveBeenCalledWith({
      where: { family_id: "family-1" },
      create: config,
      update: config,
    });
    expect(writeResult.data).toEqual(config);
    expect(writeResult.error).toBeUndefined();
  });

  // ---- SELECT / execute ----
  test("from('persons').select('*').execute() calls prisma.person.findMany()", async () => {
    mockPerson.findMany.mockResolvedValue([{ id: "1", full_name: "Nguyen Van A" }]);

    const result = await adapter.from("persons").select("*").execute();

    expect(mockPerson.findMany).toHaveBeenCalledWith({ where: {} });
    expect(result.data).toEqual([{ id: "1", full_name: "Nguyen Van A" }]);
    expect(result.error).toBeUndefined();
  });

  test("select('*, family_id') treats * as select-all (no literal * field)", async () => {
    const mockClient = { person: { findMany: jest.fn().mockResolvedValue([]) } };
    const adapter = new PrismaAdapter(mockClient as any);
    await adapter.from("persons").select("*, family_id").execute();
    const arg = mockClient.person.findMany.mock.calls[0][0];
    expect(arg.select).toBeUndefined();
  });

  test("select('*, relation(...)') does not pass a literal * to Prisma", async () => {
    const mockClient = { person: { findMany: jest.fn().mockResolvedValue([]) } };
    const adapter = new PrismaAdapter(mockClient as any);
    await adapter.from("persons").select("*, author:profiles(id, role)").execute();
    const arg = mockClient.person.findMany.mock.calls[0][0];
    expect(arg.select).toBeUndefined();
  });

  test("select with specific columns passes select to Prisma", async () => {
    mockPerson.findMany.mockResolvedValue([{ id: "1", full_name: "A" }]);

    await adapter.from("persons").select("id, full_name").execute();

    expect(mockPerson.findMany).toHaveBeenCalledWith({
      where: {},
      select: { id: true, full_name: true },
    });
  });

  // ---- SELECT / single ----
  test("from('persons').select('*').eq('id','1').single() calls findFirst", async () => {
    mockPerson.findFirst.mockResolvedValue({ id: "1", full_name: "Test" });

    const result = await adapter.from("persons").select("*").eq("id", "1").single();

    expect(mockPerson.findFirst).toHaveBeenCalledWith({ where: { id: "1" } });
    expect(result.data).toEqual({ id: "1", full_name: "Test" });
    expect(result.error).toBeUndefined();
  });

  test("single() returns error when no rows found", async () => {
    mockPerson.findFirst.mockResolvedValue(null);

    const result = await adapter.from("persons").select("*").eq("id", "999").single();

    expect(result.data).toBeNull();
    expect(result.error).toBe("No rows found");
  });

  // ---- maybeSingle ----
  test("maybeSingle() returns null without error when no rows", async () => {
    mockPerson.findFirst.mockResolvedValue(null);

    const result = await adapter.from("persons").select("*").eq("id", "999").maybeSingle();

    expect(result.data).toBeNull();
    expect(result.error).toBeUndefined();
  });

  // ---- INSERT / single ----
  test("from('persons').insert({...}).single() calls prisma.person.create()", async () => {
    const newPerson = { full_name: "Nguyen Van B", gender: "male" };
    mockPerson.create.mockResolvedValue({ id: "2", ...newPerson });

    const result = await adapter.from("persons").insert(newPerson).single();

    expect(mockPerson.create).toHaveBeenCalledWith({ data: newPerson });
    expect(result.data).toEqual({ id: "2", ...newPerson });
    expect(result.error).toBeUndefined();
  });

  // ---- INSERT / execute with array ----
  test("insert with array creates each record individually", async () => {
    const records = [
      { full_name: "A", gender: "male" },
      { full_name: "B", gender: "female" },
    ];
    mockPerson.create
      .mockResolvedValueOnce({ id: "1", ...records[0] })
      .mockResolvedValueOnce({ id: "2", ...records[1] });

    const result = await adapter.from("persons").insert(records).execute();

    expect(mockPerson.create).toHaveBeenCalledTimes(2);
    expect(result.data).toHaveLength(2);
  });

  // ---- UPDATE / execute ----
  test("from('persons').update({...}).eq('id','1').execute() calls prisma.person.update()", async () => {
    const updated = { id: "1", full_name: "Updated" };
    mockPerson.update.mockResolvedValue(updated);

    const result = await adapter.from("persons").update({ full_name: "Updated" }).eq("id", "1").execute();

    expect(mockPerson.update).toHaveBeenCalledWith({
      where: { id: "1" },
      data: { full_name: "Updated", updated_at: expect.any(Date) },
    });
    expect(result.data).toEqual([updated]);
  });

  // ---- DELETE / execute ----
  test("from('persons').delete().eq('id','1').execute() calls prisma.person.delete()", async () => {
    const deleted = { id: "1", full_name: "Deleted" };
    mockPerson.delete.mockResolvedValue(deleted);

    const result = await adapter.from("persons").delete().eq("id", "1").execute();

    expect(mockPerson.delete).toHaveBeenCalledWith({ where: { id: "1" } });
    expect(result.data).toEqual([deleted]);
  });

  test("update by non-unique user_id calls updateMany", async () => {
    mockRefreshToken.updateMany.mockResolvedValue({ count: 3 });

    const result = await adapter
      .from("refresh_tokens")
      .update({ revoked_at: "now" })
      .eq("user_id", "user-1")
      .execute();

    expect(mockRefreshToken.updateMany).toHaveBeenCalledWith({
      where: { user_id: "user-1" },
      data: { revoked_at: "now" },
    });
    expect(mockRefreshToken.update).not.toHaveBeenCalled();
    expect(result).toMatchObject({ data: [], count: 3, error: undefined });
  });

  test("delete by non-unique user_id calls deleteMany", async () => {
    mockRefreshToken.deleteMany.mockResolvedValue({ count: 2 });

    mockAuthSession.deleteMany.mockResolvedValue({ count: 2 });

    const result = await adapter
      .from("auth_sessions")
      .delete()
      .eq("user_id", "user-1")
      .execute();

    expect(mockAuthSession.deleteMany).toHaveBeenCalledWith({ where: { user_id: "user-1" } });
    expect(mockAuthSession.delete).not.toHaveBeenCalled();
    expect(result).toMatchObject({ data: [], count: 2, error: undefined });
  });

  test("single-field non-id update uses updateMany for models without unique field map", async () => {
    mockPerson.updateMany.mockResolvedValue({ count: 1 });

    const result = await adapter
      .from("persons")
      .update({ full_name: "Updated" })
      .eq("full_name", "Old")
      .execute();

    expect(mockPerson.updateMany).toHaveBeenCalledWith({
      where: { full_name: "Old" },
      data: { full_name: "Updated", updated_at: expect.any(Date) },
    });
    expect(result.count).toBe(1);
  });

  // ---- Filters: neq, gt, gte, lt, lte ----
  test("neq filter translates to { not: value }", async () => {
    mockPerson.findMany.mockResolvedValue([]);

    await adapter.from("persons").select("*").neq("gender", "female").execute();

    expect(mockPerson.findMany).toHaveBeenCalledWith({
      where: { gender: { not: "female" } },
    });
  });

  test("gt filter translates correctly", async () => {
    mockPerson.findMany.mockResolvedValue([]);

    await adapter.from("persons").select("*").gt("birth_year", 1990).execute();

    expect(mockPerson.findMany).toHaveBeenCalledWith({
      where: { birth_year: { gt: 1990 } },
    });
  });

  // ---- ilike ----
  test("ilike translates to contains with mode insensitive", async () => {
    mockPerson.findMany.mockResolvedValue([]);

    await adapter.from("persons").select("*").ilike("full_name", "%nguyen%").execute();

    expect(mockPerson.findMany).toHaveBeenCalledWith({
      where: { full_name: { contains: "nguyen", mode: "insensitive" } },
    });
  });

  // ---- like ----
  test("like translates to contains (case-sensitive)", async () => {
    mockPerson.findMany.mockResolvedValue([]);

    await adapter.from("persons").select("*").like("full_name", "%Nguyen%").execute();

    expect(mockPerson.findMany).toHaveBeenCalledWith({
      where: { full_name: { contains: "Nguyen" } },
    });
  });

  // ---- gte / lt / lte ----
  test("gte filter translates to { gte: value }", async () => {
    mockPerson.findMany.mockResolvedValue([]);

    await adapter.from("persons").select("*").gte("birth_year", 1990).execute();

    expect(mockPerson.findMany).toHaveBeenCalledWith({
      where: { birth_year: { gte: 1990 } },
    });
  });

  test("lt filter translates to { lt: value }", async () => {
    mockPerson.findMany.mockResolvedValue([]);

    await adapter.from("persons").select("*").lt("birth_year", 2000).execute();

    expect(mockPerson.findMany).toHaveBeenCalledWith({
      where: { birth_year: { lt: 2000 } },
    });
  });

  test("lte filter translates to { lte: value }", async () => {
    mockPerson.findMany.mockResolvedValue([]);

    await adapter.from("persons").select("*").lte("birth_year", 2000).execute();

    expect(mockPerson.findMany).toHaveBeenCalledWith({
      where: { birth_year: { lte: 2000 } },
    });
  });

  // ---- Tenant scoping on writes ----
  test("update with tenantId scopes the where clause to family_id", async () => {
    const tenantAdapter = new PrismaAdapter(mockPrismaClient, "family-1");
    mockPerson.update.mockResolvedValue({ id: "1", full_name: "Updated", family_id: "family-1" });

    const result = await tenantAdapter
      .from("persons")
      .update({ full_name: "Updated" })
      .eq("id", "1")
      .execute();

    expect(mockPerson.update).toHaveBeenCalledWith({
      where: { id: "1", AND: [{ family_id: "family-1" }] },
      data: { full_name: "Updated", updated_at: expect.any(Date) },
    });
    expect(result.data).toEqual([{ id: "1", full_name: "Updated", family_id: "family-1" }]);
  });

  test("delete with tenantId scopes the where clause to family_id", async () => {
    const tenantAdapter = new PrismaAdapter(mockPrismaClient, "family-1");
    mockPerson.delete.mockResolvedValue({ id: "1", family_id: "family-1" });

    const result = await tenantAdapter
      .from("persons")
      .delete()
      .eq("id", "1")
      .execute();

    expect(mockPerson.delete).toHaveBeenCalledWith({
      where: { id: "1", AND: [{ family_id: "family-1" }] },
    });
    expect(result.data).toEqual([{ id: "1", family_id: "family-1" }]);
  });

  test("update without tenantId is NOT tenant-scoped", async () => {
    mockPerson.update.mockResolvedValue({ id: "1", full_name: "Updated" });

    await adapter.from("persons").update({ full_name: "Updated" }).eq("id", "1").execute();

    expect(mockPerson.update).toHaveBeenCalledWith({
      where: { id: "1" },
      data: { full_name: "Updated", updated_at: expect.any(Date) },
    });
  });

  // ---- is (not null) ----
  test("is(column, 'null') translates to column: null", async () => {
    mockPerson.findMany.mockResolvedValue([]);

    await adapter.from("persons").select("*").is("death_year", null).execute();

    expect(mockPerson.findMany).toHaveBeenCalledWith({
      where: { death_year: null },
    });
  });

  test("is(column, 'true') translates to column: true", async () => {
    mockPerson.findMany.mockResolvedValue([]);

    await adapter.from("persons").select("*").is("is_active", true as any).execute();

    expect(mockPerson.findMany).toHaveBeenCalledWith({
      where: { is_active: true },
    });
  });

  // ---- or() with in() list containing commas ----
  test("or() parses in() list with commas into Prisma OR", async () => {
    mockPerson.findMany.mockResolvedValue([]);

    await adapter
      .from("persons")
      .select("*")
      .or("id.in.(a,b),gender.eq.male")
      .execute();

    expect(mockPerson.findMany).toHaveBeenCalledWith({
      where: {
        OR: [{ id: { in: ["a", "b"] } }, { gender: "male" }],
      },
    });
  });

  // ---- unknown table throws in getModel ----
  test("from() with unknown table throws on execute", async () => {
    const result = await adapter.from("totally_unknown_table").select("*").execute();
    expect(result.error).toContain("unknown table");
  });

  // ---- in ----
  test("in filter translates to { in: values }", async () => {
    mockPerson.findMany.mockResolvedValue([]);

    await adapter.from("persons").select("*").in("id", ["a", "b", "c"]).execute();

    expect(mockPerson.findMany).toHaveBeenCalledWith({
      where: { id: { in: ["a", "b", "c"] } },
    });
  });

  // ---- is (null) ----
  test("is(column, null) translates to column: null", async () => {
    mockPerson.findMany.mockResolvedValue([]);

    await adapter.from("persons").select("*").is("death_year", null).execute();

    expect(mockPerson.findMany).toHaveBeenCalledWith({
      where: { death_year: null },
    });
  });

  // ---- or ----
  test("or() parses Supabase filter string into Prisma OR", async () => {
    mockPerson.findMany.mockResolvedValue([]);

    await adapter
      .from("persons")
      .select("*")
      .or("gender.eq.male,gender.eq.female")
      .execute();

    expect(mockPerson.findMany).toHaveBeenCalledWith({
      where: {
        OR: [{ gender: "male" }, { gender: "female" }],
      },
    });
  });

  // ---- not ----
  test("not() adds NOT condition", async () => {
    mockPerson.findMany.mockResolvedValue([]);

    await adapter
      .from("persons")
      .select("*")
      .not("id", "in", ["x", "y"])
      .execute();

    expect(mockPerson.findMany).toHaveBeenCalledWith({
      where: {
        NOT: { id: { in: ["x", "y"] } },
      },
    });
  });

  // ---- order ----
  test("order() translates to orderBy", async () => {
    mockPerson.findMany.mockResolvedValue([]);

    await adapter.from("persons").select("*").order("created_at", { ascending: false }).execute();

    // Person keeps plain snake_case columns (no @map), so created_at stays as-is.
    expect(mockPerson.findMany).toHaveBeenCalledWith({
      where: {},
      orderBy: { created_at: "desc" },
    });
  });

  // ---- limit ----
  test("limit() translates to take", async () => {
    mockPerson.findMany.mockResolvedValue([]);

    await adapter.from("persons").select("*").limit(10).execute();

    expect(mockPerson.findMany).toHaveBeenCalledWith({
      where: {},
      take: 10,
    });
  });

  // ---- range ----
  test("range(from, to) translates to skip + take", async () => {
    mockPerson.findMany.mockResolvedValue([]);

    await adapter.from("persons").select("*").range(10, 19).execute();

    expect(mockPerson.findMany).toHaveBeenCalledWith({
      where: {},
      skip: 10,
      take: 10,
    });
  });

  // ---- count mode ----
  test("select with count option returns count", async () => {
    mockPerson.findMany.mockResolvedValue([{ id: "1" }]);
    mockPerson.count.mockResolvedValue(42);

    const result = await adapter
      .from("persons")
      .select("*", { count: "exact" })
      .execute();

    expect(mockPerson.count).toHaveBeenCalled();
    expect(result.count).toBe(42);
  });

  test("select with head + count returns count without data", async () => {
    mockPerson.count.mockResolvedValue(42);

    const result = await adapter
      .from("persons")
      .select("*", { count: "exact", head: true })
      .execute();

    expect(mockPerson.findMany).not.toHaveBeenCalled();
    expect(result.data).toEqual([]);
    expect(result.count).toBe(42);
  });

  // ---- upsert ----
  test("upsert calls prisma.person.upsert()", async () => {
    const record = { id: "1", full_name: "Upserted" };
    mockPerson.upsert.mockResolvedValue(record);

    const result = await adapter
      .from("persons")
      .upsert(record, { onConflict: "id" })
      .single();

    expect(mockPerson.upsert).toHaveBeenCalledWith({
      where: { id: "1" },
      create: record,
      update: record,
    });
    expect(result.data).toEqual(record);
  });

  // ---- rpc ----
  test("rpc() calls $queryRawUnsafe with function name", async () => {
    mockPrismaClient.$queryRawUnsafe.mockResolvedValue([{ allowed: true }]);

    const result = await adapter.rpc("check_permission", { user_id: "abc" });

    expect(mockPrismaClient.$queryRawUnsafe).toHaveBeenCalledWith(
      "SELECT * FROM check_permission($1)",
      "abc"
    );
    expect(result.data).toEqual({ allowed: true });
  });

  test("rpc() without params calls function with no arguments", async () => {
    mockPrismaClient.$queryRawUnsafe.mockResolvedValue([{ version: "1.0" }]);

    const result = await adapter.rpc("get_version");

    expect(mockPrismaClient.$queryRawUnsafe).toHaveBeenCalledWith(
      "SELECT * FROM get_version()"
    );
    expect(result.data).toEqual({ version: "1.0" });
  });

  // ---- error handling ----
  test("execute() catches errors and returns error string", async () => {
    mockPerson.findMany.mockRejectedValue(new Error("Connection failed"));

    const result = await adapter.from("persons").select("*").execute();

    expect(result.data).toEqual([]);
    expect(result.error).toBe("Connection failed");
  });

  test("single() catches errors and returns error string", async () => {
    mockPerson.findFirst.mockRejectedValue(new Error("DB error"));

    const result = await adapter.from("persons").select("*").eq("id", "1").single();

    expect(result.data).toBeNull();
    expect(result.error).toBe("DB error");
  });

  test("insert catches errors", async () => {
    mockPerson.create.mockRejectedValue(new Error("Unique constraint"));

    const result = await adapter.from("persons").insert({ full_name: "X", gender: "male" }).single();

    expect(result.data).toBeNull();
    expect(result.error).toBe("Unique constraint");
  });

  test("update catches errors", async () => {
    mockPerson.update.mockRejectedValue(new Error("Not found"));

    const result = await adapter.from("persons").update({ full_name: "Y" }).eq("id", "999").execute();

    expect(result.data).toEqual([]);
    expect(result.error).toBe("Not found");
  });

  test("delete catches errors", async () => {
    mockPerson.delete.mockRejectedValue(new Error("FK constraint"));

    const result = await adapter.from("persons").delete().eq("id", "1").execute();

    expect(result.data).toEqual([]);
    expect(result.error).toBe("FK constraint");
  });

  // ---- insert with select ----
  test("insert().select().single() passes select to create", async () => {
    mockPerson.create.mockResolvedValue({ id: "1" });

    await adapter.from("persons").insert({ full_name: "A", gender: "male" }).select("id").single();

    expect(mockPerson.create).toHaveBeenCalledWith({
      data: { full_name: "A", gender: "male" },
      select: { id: true },
    });
  });

  // ---- update with select ----
  test("update().select().single() passes select to update", async () => {
    mockPerson.update.mockResolvedValue({ id: "1", full_name: "Updated" });

    await adapter
      .from("persons")
      .update({ full_name: "Updated" })
      .eq("id", "1")
      .select("id, full_name")
      .single();

    expect(mockPerson.update).toHaveBeenCalledWith({
      where: { id: "1" },
      data: { full_name: "Updated", updated_at: expect.any(Date) },
      select: { id: true, full_name: true },
    });
  });
});
