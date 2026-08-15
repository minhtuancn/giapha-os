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
  resetPasswordWithToken(token: string, newPassword: string): Promise<{ error?: string }>;
  updatePassword(token: string, newPassword: string): Promise<{ error?: string }>;
  createUser(email: string, password: string): Promise<AuthResult>;
  deleteUser(userId: string): Promise<{ error?: string }>;
}
