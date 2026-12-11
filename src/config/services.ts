import { ROUTES } from "@/config/routes";

/**
 * Canonical identifiers for the 8 core AWA Fleet Guards services.
 * Matches `t.solutions.items[].id` in `src/content/dictionary.ts`
 * and `cardColors` in `src/components/sections/Solutions.tsx`.
 */
export type ServiceId =
  | "gps"
  | "maintenance"
  | "fuel"
  | "driver"
  | "documents"
  | "cargo"
  | "ai-assistant"
  | "cameras";

export interface ServiceDefinition {
  /** Stable service ID matching Landing Page dictionary & entitlement contracts. */
  id: ServiceId;
  /** URL-safe slug used in portal service routes. */
  slug: string;
  /** Default English title (localized display text comes from dictionary.ts). */
  title: string;
  /** Default English description (localized display text comes from dictionary.ts). */
  description: string;
  /** Icon identifier for UI icon resolution. */
  icon: ServiceId;
  /** Portal module route derived from centralized route config. */
  route: ReturnType<typeof ROUTES.SERVICE>;
  /** Official brand hex color from Solutions.tsx cardColors. */
  brandColor: string;
  /** Human-readable brand color token name. */
  brandColorName: string;
  /** Whether the service is currently available in the portal. */
  isAvailable: boolean;
}

export interface ResolvedService extends ServiceDefinition {
  /** Derived solely from the user's subscription entitlement payload. */
  isSubscribed: boolean;
}

/**
 * Services temporarily hidden from the public marketing website (Landing & About pages).
 * Authenticated portal users still keep full access to all subscribed services in `/portal`.
 * Remove an ID from this set to re-enable it on the public website immediately.
 */
export const HIDDEN_SERVICE_IDS: ReadonlySet<ServiceId> = new Set<ServiceId>(["gps"]);

/** Preferred display order for visible services (Intelligent Fuel Monitoring first). */
export const SERVICE_DISPLAY_ORDER: readonly ServiceId[] = [
  "fuel",
  "maintenance",
  "driver",
  "documents",
  "cargo",
  "ai-assistant",
  "cameras",
  "gps",
];

/** Filters out temporarily hidden services and sorts visible items by SERVICE_DISPLAY_ORDER. */
export function getVisibleServices<T extends { id: string }>(items: readonly T[]): T[] {
  const rank = new Map<string, number>(
    SERVICE_DISPLAY_ORDER.map((id, index) => [id, index])
  );
  return items
    .filter((item) => !HIDDEN_SERVICE_IDS.has(item.id as ServiceId))
    .sort((a, b) => (rank.get(a.id) ?? 99) - (rank.get(b.id) ?? 99));
}

/**
 * Single source of truth for the 8 core fleet services rendered in the Services Portal.
 */
export const SERVICE_CATALOG: readonly ServiceDefinition[] = [
  {
    id: "gps",
    slug: "gps-tracking",
    title: "Real-Time GPS Tracking",
    description:
      "Know where your vehicles are, monitor their movements in real time, and gain better visibility over every journey.",
    icon: "gps",
    route: ROUTES.SERVICE("gps-tracking"),
    brandColor: "#14213D",
    brandColorName: "Midnight Navy",
    isAvailable: true,
  },
  {
    id: "maintenance",
    slug: "predictive-maintenance",
    title: "Predictive Maintenance",
    description:
      "Move beyond reactive maintenance. Monitor vehicle health indicators, identify potential issues early, and plan maintenance before unexpected breakdowns disrupt your operations.",
    icon: "maintenance",
    route: ROUTES.SERVICE("predictive-maintenance"),
    brandColor: "#283A88",
    brandColorName: "Royal Indigo",
    isAvailable: false,
  },
  {
    id: "fuel",
    slug: "fuel-monitoring",
    title: "Intelligent Fuel Monitoring",
    description:
      "Monitor fuel levels and consumption through dedicated sensors and intelligent monitoring tools. Identify unusual changes and gain better control over fuel expenses.",
    icon: "fuel",
    route: ROUTES.SERVICE("fuel-monitoring"),
    brandColor: "#2A7EBD",
    brandColorName: "Corporate Blue",
    isAvailable: true,
  },
  {
    id: "driver",
    slug: "driver-behavior",
    title: "Driver Behavior Monitoring",
    description:
      "Understand how your vehicles are being driven. Monitor driving patterns, identify risky behaviors, and use actionable insights to improve road safety and fleet performance.",
    icon: "driver",
    route: ROUTES.SERVICE("driver-behavior"),
    brandColor: "#329BCF",
    brandColorName: "Sky Blue",
    isAvailable: false,
  },
  {
    id: "documents",
    slug: "insurance-licensing",
    title: "Insurance & Licensing Management",
    description:
      "Keep vehicle documents organized, monitor insurance and licensing expiry dates, and receive timely reminders to stay ahead of renewals and administrative requirements.",
    icon: "documents",
    route: ROUTES.SERVICE("insurance-licensing"),
    brandColor: "#8493A5",
    brandColorName: "Slate Gray",
    isAvailable: false,
  },
  {
    id: "cargo",
    slug: "cargo-cold-chain",
    title: "Cargo Condition & Cold-Chain Monitoring",
    description:
      "Monitor real-time internal temperature, humidity, door-open events, and shock levels for sensitive or refrigerated cargo with instant breach alerts.",
    icon: "cargo",
    route: ROUTES.SERVICE("cargo-cold-chain"),
    brandColor: "#48B0B8",
    brandColorName: "Deep Turquoise",
    isAvailable: false,
  },
  {
    id: "ai-assistant",
    slug: "ai-chatbot",
    title: "AI Vehicle Behavior & Asset Intelligence Chatbot",
    description:
      "Ask plain-language questions about any vehicle's operating behavior, fuel efficiency drift, or component wear to get instant ML-powered diagnoses and health scores.",
    icon: "ai-assistant",
    route: ROUTES.SERVICE("ai-chatbot"),
    brandColor: "#65C2C8",
    brandColorName: "Turquoise",
    isAvailable: false,
  },
  {
    id: "cameras",
    slug: "camera-surveillance",
    title: "Indoor & Outdoor Fleet Camera Surveillance",
    description:
      "Gain complete 360-degree visual visibility with dual-facing HD dashcams monitoring both road conditions ahead and in-cabin driver safety in real time.",
    icon: "cameras",
    route: ROUTES.SERVICE("camera-surveillance"),
    brandColor: "#7FC4A5",
    brandColorName: "Mint Green",
    isAvailable: false,
  },
] as const;

const serviceByIdMap = new Map<string, ServiceDefinition>(
  SERVICE_CATALOG.map((service) => [service.id, service])
);

const serviceBySlugMap = new Map<string, ServiceDefinition>(
  SERVICE_CATALOG.map((service) => [service.slug, service])
);

export function getServiceById(id: string): ServiceDefinition | undefined {
  return serviceByIdMap.get(id);
}

export function getServiceBySlug(slug: string): ServiceDefinition | undefined {
  return serviceBySlugMap.get(slug);
}

/**
 * Merges the static 8-service catalog with a user's entitlement records.
 * Accepts entitlements keyed by either canonical `id` (e.g. "gps") or `slug` (e.g. "gps-tracking")
 * to stay resilient against final .NET contract naming.
 */
export function mergeServicesWithEntitlements(
  entitlements: ReadonlyArray<{ serviceId: string; isActive: boolean }>
): ResolvedService[] {
  const activeLookup = new Map<string, boolean>();
  for (const item of entitlements) {
    activeLookup.set(item.serviceId, item.isActive);
  }

  return SERVICE_CATALOG.map((service) => ({
    ...service,
    isSubscribed:
      service.isAvailable &&
      Boolean(activeLookup.get(service.id) ?? activeLookup.get(service.slug) ?? false),
  }));
}
