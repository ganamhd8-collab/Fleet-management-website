// MOCK LAYER — Replace with .NET Subscription API integration
// ---------------------------------------------------------------------------
// Entitlement payloads match the planned .NET contract (PRD Section 6.2) so
// real API responses map into the Services Portal with zero UI changes.
// ---------------------------------------------------------------------------

import { SERVICE_CATALOG, type ServiceId } from "@/config/services";

export interface SubscriptionEntitlement {
  serviceId: ServiceId;
  isActive: boolean;
}

export interface UserSubscription {
  userId: string;
  plan: string;
  subscriptions: SubscriptionEntitlement[];
}

const MIN_SUBSCRIPTION_DELAY_MS = 400;
const MAX_SUBSCRIPTION_DELAY_MS = 600;

function buildEntitlements(activeIds: ReadonlySet<ServiceId>): SubscriptionEntitlement[] {
  return SERVICE_CATALOG.map((service) => ({
    serviceId: service.id,
    isActive: activeIds.has(service.id),
  }));
}

const SUBSCRIBED_SERVICE_IDS = new Set<ServiceId>(["gps", "fuel"]);
const UNSUBSCRIBED_SERVICE_IDS = new Set<ServiceId>();

/**
 * Predefined per-user subscription entitlements:
 * - usr_001 (admin@awafleet.com): Subscribed to Real-Time GPS Tracking & Intelligent Fuel Monitoring
 * - usr_002 (demo@awafleet.com):  Not subscribed to either available service
 * - usr_003 (fox@awafleet.com):   Subscribed to Real-Time GPS Tracking & Intelligent Fuel Monitoring
 */
export const MOCK_SUBSCRIPTIONS: Readonly<Record<string, UserSubscription>> = {
  usr_001: {
    userId: "usr_001",
    plan: "Subscribed Plan",
    subscriptions: buildEntitlements(SUBSCRIBED_SERVICE_IDS),
  },
  usr_002: {
    userId: "usr_002",
    plan: "Unsubscribed",
    subscriptions: buildEntitlements(UNSUBSCRIBED_SERVICE_IDS),
  },
  usr_003: {
    userId: "usr_003",
    plan: "Subscribed Plan",
    subscriptions: buildEntitlements(SUBSCRIBED_SERVICE_IDS),
  },
};

function simulateNetworkDelay(minMs: number, maxMs: number): Promise<void> {
  const duration = minMs + Math.floor(Math.random() * (maxMs - minMs + 1));
  return new Promise((resolve) => {
    setTimeout(resolve, duration);
  });
}

/**
 * Simulates a GET /api/subscriptions/{userId} request returning the user's
 * service entitlements. Returns all services inactive for unrecognized users.
 */
export async function mockGetSubscriptions(userId: string): Promise<UserSubscription> {
  await simulateNetworkDelay(MIN_SUBSCRIPTION_DELAY_MS, MAX_SUBSCRIPTION_DELAY_MS);

  const record = MOCK_SUBSCRIPTIONS[userId];
  if (!record) {
    return {
      userId,
      plan: "None",
      subscriptions: buildEntitlements(new Set<ServiceId>()),
    };
  }

  return {
    userId: record.userId,
    plan: record.plan,
    subscriptions: record.subscriptions.map((entry) => ({ ...entry })),
  };
}
