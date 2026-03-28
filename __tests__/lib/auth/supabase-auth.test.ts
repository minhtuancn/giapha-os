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
