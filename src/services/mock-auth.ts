import { mockLogin } from "@/mocks/auth";
import {
  AUTH_COOKIE_NAME,
  AUTH_MODE_COOKIE_NAME,
  computeSessionIntegrity,
  generateSessionId,
  LEGACY_AUTH_STORAGE_KEY,
  SESSION_STORAGE_KEY,
  timingSafeEqual,
} from "@/lib/security";
import type { AuthResult, AuthService, User } from "@/services/auth";

// MOCK IMPLEMENTATION — Swap with `.NET` Auth API adapter when ready.

interface StoredSession {
  version: 2;
  sessionId: string;
  user: User;
  issuedAt: number;
  integrity: string;
}

let currentSession: StoredSession | null = null;

function isValidUser(value: unknown): value is User {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.id === "string" &&
    candidate.id.length > 0 &&
    typeof candidate.email === "string" &&
    candidate.email.length > 0 &&
    typeof candidate.name === "string" &&
    typeof candidate.company === "string" &&
    typeof candidate.role === "string" &&
    (candidate.isDemo === undefined || typeof candidate.isDemo === "boolean")
  );
}

function isValidStoredSessionShape(value: unknown): value is StoredSession {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Record<string, unknown>;
  return (
    candidate.version === 2 &&
    typeof candidate.sessionId === "string" &&
    candidate.sessionId.length >= 8 &&
    isValidUser(candidate.user) &&
    typeof candidate.issuedAt === "number" &&
    Number.isFinite(candidate.issuedAt) &&
    typeof candidate.integrity === "string" &&
    candidate.integrity.length === 64
  );
}

function buildCanonicalPayload(session: Omit<StoredSession, "integrity">): string {
  return JSON.stringify([
    session.version,
    session.sessionId,
    session.user.id,
    session.user.email,
    session.user.name,
    session.user.company,
    session.user.role,
    Boolean(session.user.isDemo),
    session.issuedAt,
  ]);
}

function clearLegacyLocalStorage(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(LEGACY_AUTH_STORAGE_KEY);
  } catch {
    // Ignore storage errors in restricted browser modes
  }
}

function setSessionIndicatorCookie(session: StoredSession | null): void {
  if (typeof document === "undefined") return;
  const secureFlag =
    typeof window !== "undefined" && window.location.protocol === "https:" ? "; Secure" : "";

  if (!session) {
    document.cookie = `${AUTH_COOKIE_NAME}=; Path=/; Max-Age=0; SameSite=Lax${secureFlag}`;
    document.cookie = `${AUTH_MODE_COOKIE_NAME}=; Path=/; Max-Age=0; SameSite=Lax${secureFlag}`;
    return;
  }

  // Store only an opaque non-PII session indicator for server middleware checks
  // (session cookie with no Max-Age: remains valid until explicit logout or browser close).
  document.cookie = `${AUTH_COOKIE_NAME}=${encodeURIComponent(session.sessionId)}; Path=/; SameSite=Lax${secureFlag}`;
  const modeValue = session.user.isDemo ? "demo" : "live";
  document.cookie = `${AUTH_MODE_COOKIE_NAME}=${modeValue}; Path=/; SameSite=Lax${secureFlag}`;
}

function writeStoredSession(session: StoredSession | null): void {
  clearLegacyLocalStorage();
  setSessionIndicatorCookie(session);

  if (typeof window === "undefined") return;
  try {
    if (session) {
      window.sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
    } else {
      window.sessionStorage.removeItem(SESSION_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors in restricted browser modes
  }
}

async function signSession(
  unsigned: Omit<StoredSession, "integrity">
): Promise<StoredSession> {
  const integrity = await computeSessionIntegrity(buildCanonicalPayload(unsigned));
  return { ...unsigned, integrity };
}

async function readAndVerifyStoredSession(): Promise<StoredSession | null> {
  clearLegacyLocalStorage();
  if (typeof window === "undefined") return null;

  try {
    const raw = window.sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) {
      setSessionIndicatorCookie(null);
      return null;
    }

    const parsed: unknown = JSON.parse(raw);
    if (!isValidStoredSessionShape(parsed)) {
      writeStoredSession(null);
      return null;
    }

    const expectedIntegrity = await computeSessionIntegrity(
      buildCanonicalPayload({
        version: parsed.version,
        sessionId: parsed.sessionId,
        user: parsed.user,
        issuedAt: parsed.issuedAt,
      })
    );

    if (!timingSafeEqual(parsed.integrity, expectedIntegrity)) {
      writeStoredSession(null);
      return null;
    }

    setSessionIndicatorCookie(parsed);
    return parsed;
  } catch {
    writeStoredSession(null);
    return null;
  }
}

export const authService: AuthService = {
  async login(email: string, password: string): Promise<AuthResult> {
    const response = await mockLogin(email, password);
    if ("error" in response) {
      return {
        success: false,
        error: response.error,
      };
    }

    const session = await signSession({
      version: 2,
      sessionId: generateSessionId(),
      user: { ...response.user },
      issuedAt: Date.now(),
    });

    currentSession = session;
    writeStoredSession(session);

    return {
      success: true,
      user: { ...session.user },
    };
  },

  async logout(): Promise<void> {
    currentSession = null;
    writeStoredSession(null);
  },

  async getCurrentUser(): Promise<User | null> {
    if (currentSession) {
      setSessionIndicatorCookie(currentSession);
      return { ...currentSession.user };
    }

    currentSession = await readAndVerifyStoredSession();
    return currentSession ? { ...currentSession.user } : null;
  },
};
