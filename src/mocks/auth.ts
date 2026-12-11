// MOCK LAYER — Replace with .NET Auth API integration before production.
// ---------------------------------------------------------------------------
// All mock credentials and simulated authentication logic are isolated here.
// Passwords are stored as salted SHA-256 digests (never plaintext) and verified
// with constant-time comparison so raw test passwords do not appear in bundles.
// ---------------------------------------------------------------------------

import {
  hasControlChars,
  MAX_EMAIL_LENGTH,
  MAX_PASSWORD_LENGTH,
  normalizeEmail,
  sha256Hex,
  timingSafeEqual,
} from "@/lib/security";

export interface MockUser {
  id: string;
  email: string;
  name: string;
  company: string;
  role: string;
  isDemo?: boolean;
}

export interface MockUserRecord {
  email: string;
  passwordSalt: string;
  passwordHash: string;
  user: MockUser;
}

export type MockLoginResponse = { user: MockUser } | { error: string };

const MIN_AUTH_DELAY_MS = 800;
const MAX_AUTH_DELAY_MS = 1200;

const DUMMY_SALT = "awa_salt_unknown_v1";
const DUMMY_HASH = "0".repeat(64);

export const INVALID_CREDENTIALS_ERROR = "Invalid email or password";

/**
 * Predefined test accounts for frontend verification (salted SHA-256 digests).
 * - admin@awafleet.com -> Subscribed to Real-Time GPS Tracking & Intelligent Fuel Monitoring
 * - demo@awafleet.com  -> Demo Account (subscribed to GPS & Fuel with 100% isolated dummy data)
 * - fox@awafleet.com   -> Fox Company Fleet (subscribed to GPS & Fuel, displays Fox branding & live data)
 */
export const MOCK_USERS: readonly MockUserRecord[] = [
  {
    email: "admin@awafleet.com",
    passwordSalt: "awa_salt_usr_001_v1",
    passwordHash: "b7f7dda593fc025f9c65a5c109d7b501ea1339264e28e22874603929116edf86",
    user: {
      id: "usr_001",
      email: "admin@awafleet.com",
      name: "Ahmed Hassan",
      company: "AWA Fleet Operations",
      role: "Fleet Manager",
    },
  },
  {
    email: "demo@awafleet.com",
    passwordSalt: "awa_salt_usr_002_v1",
    passwordHash: "bc76acb30ad95199850b4363c222cb88d57a5b73e03e8d02e21ff940ccc5fdfa",
    user: {
      id: "usr_002",
      email: "demo@awafleet.com",
      name: "NileLine Logistics",
      company: "NileLine Logistics",
      role: "Fleet Manager",
      isDemo: true,
    },
  },
  {
    email: "fox@awafleet.com",
    passwordSalt: "awa_salt_usr_003_v1",
    passwordHash: "f7a7c5f041b1e71808911fd079afa23cc4068c36d3b339d30226ef9cf944d64f",
    user: {
      id: "usr_003",
      email: "fox@awafleet.com",
      name: "Fox Company Fleet",
      company: "Fox Company",
      role: "Fleet Manager",
    },
  },
] as const;

function simulateNetworkDelay(minMs: number, maxMs: number): Promise<void> {
  const duration = minMs + Math.floor(Math.random() * (maxMs - minMs + 1));
  return new Promise((resolve) => {
    setTimeout(resolve, duration);
  });
}

/**
 * Simulates a POST /api/auth/login request against the mock user directory.
 * Uses constant-time digest verification and uniform responses to prevent
 * user enumeration and plaintext password exposure in client bundles.
 */
export async function mockLogin(email: string, password: string): Promise<MockLoginResponse> {
  await simulateNetworkDelay(MIN_AUTH_DELAY_MS, MAX_AUTH_DELAY_MS);

  if (
    typeof email !== "string" ||
    typeof password !== "string" ||
    email.length > MAX_EMAIL_LENGTH ||
    password.length === 0 ||
    password.length > MAX_PASSWORD_LENGTH ||
    hasControlChars(email) ||
    hasControlChars(password)
  ) {
    return { error: INVALID_CREDENTIALS_ERROR };
  }

  const normalizedEmail = normalizeEmail(email);
  const candidateRecord = MOCK_USERS.find(
    (entry) => entry.email.toLowerCase() === normalizedEmail
  );

  // Always hash and compare even for unknown accounts to equalize timing.
  const salt = candidateRecord ? candidateRecord.passwordSalt : DUMMY_SALT;
  const expectedHash = candidateRecord ? candidateRecord.passwordHash : DUMMY_HASH;
  const computedHash = await sha256Hex(`${salt}:${password}`);
  const isPasswordValid = timingSafeEqual(computedHash, expectedHash);

  if (!candidateRecord || !isPasswordValid) {
    return { error: INVALID_CREDENTIALS_ERROR };
  }

  return {
    user: { ...candidateRecord.user },
  };
}
