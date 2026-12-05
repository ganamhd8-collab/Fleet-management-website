import type { NextConfig } from "next";

const isGitHubPages = process.env.GITHUB_PAGES === "true";
const isDev = process.env.NODE_ENV !== "production";

function extractOrigin(rawUrl: string | undefined): string | null {
  if (!rawUrl) return null;
  try {
    return new URL(rawUrl.trim()).origin;
  } catch {
    return null;
  }
}

const extraConnectOrigins = [
  extractOrigin(process.env.NEXT_PUBLIC_AUTH_API_URL),
  extractOrigin(process.env.NEXT_PUBLIC_SUBSCRIPTIONS_API_URL),
  extractOrigin(process.env.NEXT_PUBLIC_DEMO_ENDPOINT),
].filter((origin): origin is string => Boolean(origin));

const extraFrameOrigins = [
  extractOrigin(process.env.NEXT_PUBLIC_GPS_APP_URL),
  extractOrigin(process.env.NEXT_PUBLIC_FUEL_APP_URL),
].filter((origin): origin is string => Boolean(origin));

function buildCsp(options: { frameAncestors: "'none'" | "'self'"; allowFrames: boolean }): string {
  const scriptSrc = isDev
    ? "'self' 'unsafe-inline' 'unsafe-eval'"
    : "'self' 'unsafe-inline'";
  const connectSrc = [
    "'self'",
    "https://script.google.com",
    "https://script.googleusercontent.com",
    ...extraConnectOrigins,
  ].join(" ");
  const frameSrc = options.allowFrames
    ? ["'self'", ...extraFrameOrigins].join(" ")
    : "'none'";

  const directives = [
    "default-src 'self'",
    `script-src ${scriptSrc}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https://images.unsplash.com https://d2ol7oe51mr4n9.cloudfront.net",
    "media-src 'self' blob: https://d2ol7oe51mr4n9.cloudfront.net",
    "font-src 'self' data:",
    `connect-src ${connectSrc}`,
    `frame-src ${frameSrc}`,
    `frame-ancestors ${options.frameAncestors}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    ...(isDev ? [] : ["upgrade-insecure-requests"]),
  ];

  return directives.join("; ");
}

const BASE_SECURITY_HEADERS = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Strict-Transport-Security",
    value: "max-age=31536000; includeSubDomains",
  },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(self), payment=()",
  },
];

const NO_STORE_HEADERS = [
  { key: "Cache-Control", value: "no-store, no-cache, must-revalidate, private" },
  { key: "Pragma", value: "no-cache" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  ...(isGitHubPages && {
    output: "export",
    basePath: "/Fleet-management-website",
    assetPrefix: "/Fleet-management-website/",
  }),
  reactStrictMode: true,
  images: {
    unoptimized: true,
  },
  ...(!isGitHubPages && {
    async headers() {
      return [
        {
          source: "/:path*",
          headers: BASE_SECURITY_HEADERS,
        },
        {
          source: "/login",
          headers: [
            { key: "X-Frame-Options", value: "DENY" },
            {
              key: "Content-Security-Policy",
              value: buildCsp({ frameAncestors: "'none'", allowFrames: false }),
            },
            ...NO_STORE_HEADERS,
          ],
        },
        {
          source: "/portal",
          headers: [
            { key: "X-Frame-Options", value: "SAMEORIGIN" },
            {
              key: "Content-Security-Policy",
              value: buildCsp({ frameAncestors: "'self'", allowFrames: true }),
            },
            ...NO_STORE_HEADERS,
          ],
        },
        {
          source: "/portal/:path*",
          headers: [
            { key: "X-Frame-Options", value: "SAMEORIGIN" },
            {
              key: "Content-Security-Policy",
              value: buildCsp({ frameAncestors: "'self'", allowFrames: true }),
            },
            ...NO_STORE_HEADERS,
          ],
        },
        {
          source: "/gps-app/:path*",
          headers: [
            { key: "X-Frame-Options", value: "SAMEORIGIN" },
            // OpenStreetMap blocks map tiles requested without a Referer header,
            // so the GPS app must send its origin (not the full URL) cross-site.
            { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
            ...NO_STORE_HEADERS,
          ],
        },
        {
          source: "/fuel-app/:path*",
          headers: [
            { key: "X-Frame-Options", value: "SAMEORIGIN" },
            { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
            ...NO_STORE_HEADERS,
          ],
        },
        {
          source: "/((?!login|portal|gps-app|fuel-app).*)",
          headers: [
            { key: "X-Frame-Options", value: "SAMEORIGIN" },
            {
              key: "Content-Security-Policy",
              value: buildCsp({ frameAncestors: "'self'", allowFrames: false }),
            },
          ],
        },
      ];
    },
  }),
};

export default nextConfig;
