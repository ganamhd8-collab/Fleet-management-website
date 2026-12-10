import { NextResponse, type NextRequest } from "next/server";
import { ROUTES } from "@/config/routes";
import {
  AUTH_COOKIE_NAME,
  AUTH_MODE_COOKIE_NAME,
  getSafeRedirectPath,
} from "@/lib/security";

/**
 * Validates the presence and basic format of the session indicator cookie.
 * NOTE: This middleware runs on standard Next.js server deployments (Node/Vercel).
 * On static exports (GitHub Pages), `PortalLayout` and the embedded GPS app guard
 * enforce equivalent client-side checks.
 */
function hasActiveSessionCookie(request: NextRequest): boolean {
  const rawValue = request.cookies.get(AUTH_COOKIE_NAME)?.value;
  if (!rawValue) return false;

  let decoded: string;
  try {
    decoded = decodeURIComponent(rawValue).trim();
  } catch {
    return false;
  }

  if (!decoded || /[\u0000-\u001F\u007F]/.test(decoded)) {
    return false;
  }

  // Accept both the current opaque `<sessionId>` format and legacy `<sessionId>.<timestamp>` format.
  const dotIndex = decoded.lastIndexOf(".");
  const sessionId = dotIndex > 0 ? decoded.slice(0, dotIndex) : decoded;
  return sessionId.length >= 8;
}

function isDemoSessionCookie(request: NextRequest): boolean {
  return request.cookies.get(AUTH_MODE_COOKIE_NAME)?.value === "demo";
}

/**
 * The GPS map's data calls (/api/tracksolid/*, /api/geocode/*) are forwarded to the GPS API server
 * (GPS_API_URL, e.g. https://gps-api.awafleetguards.com) with its key (GPS_API_KEY) added here, on the
 * server: the key never reaches the browser. Only signed-in users (the same session cookie the GPS page
 * itself needs) are forwarded; the website's cookies are not passed on.
 */
const GPS_API_PREFIXES = ["/api/tracksolid/", "/api/geocode/"];

function forwardGpsApi(request: NextRequest): NextResponse {
  const json = (status: number, error: string) =>
    NextResponse.json({ error }, { status, headers: { "Cache-Control": "no-store" } });

  if (!hasActiveSessionCookie(request)) return json(401, "Unauthorized");
  if (isDemoSessionCookie(request)) return json(403, "Demo session uses simulated data only");
  if (request.method !== "GET") return json(405, "Method not allowed");

  const base = process.env.GPS_API_URL?.trim();
  const key = process.env.GPS_API_KEY?.trim();
  if (!base || !key) return json(503, "GPS service is not configured");

  let target: URL;
  try {
    target = new URL(request.nextUrl.pathname + request.nextUrl.search, base);
  } catch {
    return json(503, "GPS service address is not valid");
  }

  const headers = new Headers();
  headers.set("x-api-key", key);
  headers.set("accept", "application/json");
  const lang = request.headers.get("accept-language");
  if (lang) headers.set("accept-language", lang);

  return NextResponse.rewrite(target, { request: { headers } });
}

/**
 * The fuel dashboard's data calls (/api/fuel/*) are forwarded to the Fuel Monitor server's website API
 * (FUEL_API_URL + /api/web/*) with its key (FUEL_API_KEY) added here, on the server, exactly like the GPS
 * calls above: the key never reaches the browser, only signed-in users are forwarded, read-only apart from
 * acknowledging alerts.
 */
const FUEL_API_PREFIX = "/api/fuel/";
const DEFAULT_FUEL_API_URL = "https://fleetfuel-trial.duckdns.org";

function forwardFuelApi(request: NextRequest): NextResponse {
  const json = (status: number, error: string) =>
    NextResponse.json({ error }, { status, headers: { "Cache-Control": "no-store" } });

  if (!hasActiveSessionCookie(request)) return json(401, "Unauthorized");
  if (isDemoSessionCookie(request)) return json(403, "Demo session uses simulated data only");

  // Read-only, except acknowledging alerts (saved on the server so it stays after a reload). That POST must
  // come from this site's own pages (same Origin), so another site cannot make a signed-in browser send it.
  const isAck = request.nextUrl.pathname === `${FUEL_API_PREFIX}alerts/acknowledge`;
  if (isAck && request.method === "POST") {
    const origin = request.headers.get("origin");
    const host = request.headers.get("x-forwarded-host") || request.headers.get("host") || request.nextUrl.host;
    let originHost = "";
    try {
      originHost = origin ? new URL(origin).host : "";
    } catch {
      originHost = "invalid";
    }
    if (origin && originHost !== host) return json(403, "Forbidden");
  } else if (request.method !== "GET") {
    return json(405, "Method not allowed");
  }

  // The Fuel Monitor server shares the GPS server's key (both run on the same server), so the website needs no
  // extra secret; FUEL_API_URL / FUEL_API_KEY override these when set.
  const base = process.env.FUEL_API_URL?.trim() || DEFAULT_FUEL_API_URL;
  const key = process.env.FUEL_API_KEY?.trim() || process.env.GPS_API_KEY?.trim();
  if (!base || !key) return json(503, "Fuel service is not configured");

  let target: URL;
  try {
    const rest = request.nextUrl.pathname.slice(FUEL_API_PREFIX.length);
    target = new URL(`/api/web/${rest}${request.nextUrl.search}`, base);
  } catch {
    return json(503, "Fuel service address is not valid");
  }

  const headers = new Headers();
  headers.set("x-api-key", key);
  headers.set("accept", "application/json");
  if (isAck) headers.set("content-type", "application/json");
  return NextResponse.rewrite(target, { request: { headers } });
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (GPS_API_PREFIXES.some((prefix) => pathname.startsWith(prefix))) {
    return forwardGpsApi(request);
  }

  if (pathname.startsWith(FUEL_API_PREFIX)) {
    return forwardFuelApi(request);
  }

  const isPortalRoute = pathname === ROUTES.PORTAL || pathname.startsWith(`${ROUTES.PORTAL}/`);
  const isGpsAssetRoute = pathname === "/gps-app" || pathname.startsWith("/gps-app/");
  const isFuelAssetRoute = pathname === "/fuel-app" || pathname.startsWith("/fuel-app/");

  if (isPortalRoute || isGpsAssetRoute || isFuelAssetRoute) {
    const lastSegment = pathname.split("/").filter(Boolean).pop() ?? "";
    const hasFileExtension = lastSegment.includes(".");

    if (!hasActiveSessionCookie(request)) {
      // For non-HTML embedded subresources (JS/CSS/images/data), fail closed with 401
      if (
        (isGpsAssetRoute || isFuelAssetRoute) &&
        hasFileExtension &&
        !pathname.endsWith(".html")
      ) {
        return new NextResponse("Unauthorized", {
          status: 401,
          headers: { "Cache-Control": "no-store" },
        });
      }

      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = ROUTES.LOGIN;
      loginUrl.search = "";

      const requestedTarget = isGpsAssetRoute
        ? ROUTES.SERVICE("gps-tracking")
        : isFuelAssetRoute
          ? ROUTES.SERVICE("fuel-monitoring")
          : getSafeRedirectPath(pathname, ROUTES.PORTAL);

      if (requestedTarget && requestedTarget !== ROUTES.PORTAL) {
        loginUrl.searchParams.set("next", requestedTarget);
      }

      const redirectResponse = NextResponse.redirect(loginUrl);
      redirectResponse.headers.set("Cache-Control", "no-store, max-age=0");
      return redirectResponse;
    }

    // Rewrite Fuel static-export directory URLs (e.g. /fuel-app/live-monitoring/)
    // to their index.html file so local Next.js dev server resolves them cleanly.
    if (isFuelAssetRoute && !hasFileExtension) {
      const rewriteUrl = request.nextUrl.clone();
      rewriteUrl.pathname = pathname.endsWith("/")
        ? `${pathname}index.html`
        : `${pathname}/index.html`;
      const response = NextResponse.rewrite(rewriteUrl);
      response.headers.set("Cache-Control", "no-store, no-cache, must-revalidate, private");
      response.headers.set("X-Frame-Options", "SAMEORIGIN");
      return response;
    }

    const response = NextResponse.next();
    response.headers.set("Cache-Control", "no-store, no-cache, must-revalidate, private");
    response.headers.set("X-Frame-Options", "SAMEORIGIN");
    return response;
  }

  if (pathname === ROUTES.LOGIN) {
    const response = NextResponse.next();
    response.headers.set("X-Frame-Options", "DENY");
    response.headers.set("Cache-Control", "no-store, no-cache, must-revalidate, private");
    return response;
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/login",
    "/portal",
    "/portal/:path*",
    "/gps-app/:path*",
    "/fuel-app",
    "/fuel-app/:path*",
    "/api/tracksolid/:path*",
    "/api/geocode/:path*",
    "/api/fuel/:path*",
  ],
};
