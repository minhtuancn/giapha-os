import { createServiceRoleClient } from "@/utils/supabase/api";
import type { AuthProvider, AuthResult, AuthUser } from "./types";

export class SupabaseAuthProvider implements AuthProvider {
  private client: ReturnType<typeof createServiceRoleClient>;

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
    if (error) return { error: error.message };
    return {};
  }

  async updatePassword(token: string, newPassword: string): Promise<{ error?: string }> {
    // Verify token first, then update
    const { error: getUserError } = await this.client.auth.getUser(token);
    if (getUserError) return { error: getUserError.message };
    const { error } = await this.client.auth.updateUser({ password: newPassword });
    if (error) return { error: error.message };
    return {};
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
    if (error) return { error: error.message };
    return {};
  }
}
