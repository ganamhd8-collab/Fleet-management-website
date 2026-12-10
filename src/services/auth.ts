/**
 * Abstract authentication service interface — currently backed by mocks.
 * When the .NET Auth endpoints are ready, implement this interface against
 * the real API (e.g. `src/services/dotnet-auth.ts`) and swap the import in
 * `src/providers/AuthProvider.tsx`.
 */

export const INVALID_CREDENTIALS_ERROR = "Invalid email or password";

export interface User {
  id: string;
  email: string;
  name: string;
  company: string;
  role: string;
  /** When true, all portal dashboards render isolated dummy/demo data and never call live client APIs. */
  isDemo?: boolean;
}

export interface AuthResult {
  success: boolean;
  user?: User;
  error?: string;
  token?: string; // Reserved for future server-managed session/JWT handling
}

export interface AuthService {
  login(email: string, password: string): Promise<AuthResult>;
  logout(): Promise<void>;
  getCurrentUser(): Promise<User | null>;
}
