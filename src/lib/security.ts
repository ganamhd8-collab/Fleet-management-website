import { ROUTES } from "@/config/routes";

export const MAX_EMAIL_LENGTH = 254;
export const MAX_PASSWORD_LENGTH = 128;

export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CONTROL_CHAR_REGEX = /[\u0000-\u001F\u007F]/;

export const SESSION_STORAGE_KEY = "awa_fleet_auth_session_v1";
export const LEGACY_AUTH_STORAGE_KEY = "awa_fleet_auth_user";
export const AUTH_COOKIE_NAME = "awa_fleet_session";
export const AUTH_MODE_COOKIE_NAME = "awa_fleet_mode";
export const AUTH_BROADCAST_CHANNEL = "awa_fleet_auth_channel";
export const AUTH_LOGOUT_EVENT_KEY = "awa_fleet_auth_logout_event";

const SESSION_INTEGRITY_DOMAIN = "awa-fleet-guards:session:v1";

const CONFIGURED_BASE_PATH =
  process.env.NEXT_PUBLIC_BASE_PATH ||
  (process.env.NEXT_PUBLIC_GITHUB_PAGES === "true" ? "/Fleet-management-website" : "");

export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

export function hasControlChars(value: string): boolean {
  return CONTROL_CHAR_REGEX.test(value);
}

/**
 * Validates post-login redirect paths to prevent open-redirect vulnerabilities.
 * Only internal `/portal` paths are accepted; external URLs, protocol-relative
 * paths (`//evil.com`), backslashes, and login loops fall back safely.
 */
export function getSafeRedirectPath(
  rawPath: string | null | undefined,
  fallback: string = ROUTES.PORTAL
): string {
  if (!rawPath || typeof rawPath !== "string") {
    return fallback;
  }

  let candidate = rawPath.trim();
  if (!candidate || candidate.length > 512) {
    return fallback;
  }

  if (hasControlChars(candidate) || candidate.includes("\\")) {
    return fallback;
  }

  // Strip configured basePath prefix if passed from middleware or static links
  if (CONFIGURED_BASE_PATH && candidate.startsWith(`${CONFIGURED_BASE_PATH}/`)) {
    candidate = candidate.slice(CONFIGURED_BASE_PATH.length);
  }

  // Must be a single-leading-slash relative path (blocks `//evil.com`, `https://`, `javascript:`)
  if (!candidate.startsWith("/") || candidate.startsWith("//")) {
    return fallback;
  }

  // Parse against a dummy origin to normalize dot segments and verify origin stays identical
  try {
    const parsed = new URL(candidate, "https://app.internal");
    if (parsed.origin !== "https://app.internal") {
      return fallback;
    }

    const normalizedPath = parsed.pathname;
    if (normalizedPath === ROUTES.LOGIN || normalizedPath.startsWith(`${ROUTES.LOGIN}/`)) {
      return fallback;
    }

    // Restrict post-login redirects to portal routes
    const isAllowedPortalRoute =
      normalizedPath === ROUTES.PORTAL || normalizedPath.startsWith(`${ROUTES.PORTAL}/`);

    if (!isAllowedPortalRoute) {
      return fallback;
    }

    return `${normalizedPath}${parsed.search}${parsed.hash}`;
  } catch {
    return fallback;
  }
}

/**
 * Performs a full page load to an internal path (instead of client-side routing)
 * so the destination's own security headers apply. A Content-Security-Policy is
 * fixed per document: navigating client-side from `/login` (frame-src 'none')
 * would keep blocking the portal's GPS iframe until a manual refresh.
 */
export function navigateWithFullReload(internalPath: string): void {
  if (typeof window === "undefined") return;
  window.location.replace(`${CONFIGURED_BASE_PATH}${internalPath}`);
}

/**
 * Validates an external link URL so unsafe schemes (`javascript:`, `data:`, etc.)
 * can never be rendered in an anchor `href`.
 */
export function sanitizeExternalUrl(rawUrl: string | null | undefined): string | null {
  if (!rawUrl || typeof rawUrl !== "string") return null;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed === "#" || hasControlChars(trimmed)) return null;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:") {
      return parsed.toString();
    }
    if (
      parsed.protocol === "http:" &&
      (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1")
    ) {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Constant-time string equality check to reduce timing side-channels.
 */
export function timingSafeEqual(a: string, b: string): boolean {
  const maxLen = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;
  for (let i = 0; i < maxLen; i += 1) {
    const charA = i < a.length ? a.charCodeAt(i) : 0;
    const charB = i < b.length ? b.charCodeAt(i) : 0;
    diff |= charA ^ charB;
  }
  return diff === 0;
}

/**
 * Pure-JS SHA-256 fallback used only when Web Crypto `crypto.subtle` is unavailable
 * (e.g., testing on a non-localhost HTTP LAN address).
 */
function sha256FallbackHex(input: string): string {
  const utf8 = new TextEncoder().encode(input);
  const bitLen = utf8.length * 8;
  const totalLen = Math.ceil((utf8.length + 9) / 64) * 64;
  const padded = new Uint8Array(totalLen);
  padded.set(utf8);
  padded[utf8.length] = 0x80;

  const view = new DataView(padded.buffer);
  view.setUint32(totalLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(totalLen - 4, bitLen >>> 0, false);

  const K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ];

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;

  const w = new Uint32Array(64);
  const rotr = (n: number, bits: number) => (n >>> bits) | (n << (32 - bits));

  for (let offset = 0; offset < totalLen; offset += 64) {
    for (let i = 0; i < 16; i += 1) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i += 1) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;

    for (let i = 0; i < 64; i += 1) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K[i] + w[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  return [h0, h1, h2, h3, h4, h5, h6, h7]
    .map((word) => word.toString(16).padStart(8, "0"))
    .join("");
}

export async function sha256Hex(input: string): Promise<string> {
  if (typeof globalThis.crypto !== "undefined" && globalThis.crypto.subtle) {
    const bytes = new TextEncoder().encode(input);
    const digest = await globalThis.crypto.subtle.digest("SHA-256", bytes);
    return Array.from(new Uint8Array(digest))
      .map((byte) => byte.toString(16).padStart(2, "0"))
      .join("");
  }
  return sha256FallbackHex(input);
}

export function generateSessionId(): string {
  if (typeof globalThis.crypto !== "undefined") {
    if (typeof globalThis.crypto.randomUUID === "function") {
      return globalThis.crypto.randomUUID();
    }
    const bytes = new Uint8Array(16);
    globalThis.crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

export async function computeSessionIntegrity(canonicalPayload: string): Promise<string> {
  return sha256Hex(`${SESSION_INTEGRITY_DOMAIN}:${canonicalPayload}`);
}

/**
 * Returns true if the page is running in a browser over plain HTTP on a non-local host.
 */
export function isInsecureAuthContext(): boolean {
  if (typeof window === "undefined") return false;
  const { protocol, hostname } = window.location;
  if (protocol === "https:") return false;
  return hostname !== "localhost" && hostname !== "127.0.0.1" && hostname !== "[::1]";
}

/**
 * Returns true when the current page is embedded inside an iframe (clickjacking check).
 */
export function isEmbeddedInFrame(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.self !== window.top;
  } catch {
    // Accessing window.top threw SecurityError -> definitely inside a cross-origin iframe
    return true;
  }
}
