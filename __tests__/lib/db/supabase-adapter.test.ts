import { SupabaseAdapter } from "@/lib/db/supabase-adapter";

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
  obj.single = jest.fn(() => Promise.resolve({ data: { id: "1" }, error: null }));
  obj.maybeSingle = jest.fn(() => Promise.resolve({ data: null, error: null }));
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
    adapter.from("persons").select("*").eq("gender", "male").order("birth_year", { ascending: true }).limit(10);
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
    expect(mockSupabaseClient.rpc).toHaveBeenCalledWith("check_and_increment_ai_quota", undefined);
    expect(result.data).toEqual({ allowed: true });
  });

  test("rpc() with params delegates correctly", async () => {
    await adapter.rpc("set_user_role", { target_user_id: "abc", new_role: "editor" });
    expect(mockSupabaseClient.rpc).toHaveBeenCalledWith("set_user_role", { target_user_id: "abc", new_role: "editor" });
  });
});
