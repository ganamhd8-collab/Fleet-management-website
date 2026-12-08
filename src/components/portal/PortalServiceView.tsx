"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLanguage } from "@/providers/LanguageProvider";
import FuelWorkspaceFrame from "@/components/portal/FuelWorkspaceFrame";
import GpsWorkspaceFrame from "@/components/portal/GpsWorkspaceFrame";
import { IconArrow } from "@/components/ui/Icons";
import { ROUTES } from "@/config/routes";
import { HIDDEN_SERVICE_IDS, type ServiceDefinition } from "@/config/services";
import { useSubscription } from "@/providers/SubscriptionProvider";

interface PortalServiceViewProps {
  service: ServiceDefinition;
}

export default function PortalServiceView({ service }: PortalServiceViewProps) {
  const router = useRouter();
  const { isServiceActive, isLoaded } = useSubscription();
  const { t } = useLanguage();

  const hasAccess = !HIDDEN_SERVICE_IDS.has(service.id) && isServiceActive(service.id);

  useEffect(() => {
    if (isLoaded && !hasAccess) {
      router.replace(ROUTES.PORTAL);
    }
  }, [isLoaded, hasAccess, router]);

  if (!isLoaded) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="container flex min-h-[60vh] flex-col items-center justify-center gap-4 py-16 text-center text-ink"
      >
        <div
          aria-hidden="true"
          className="h-9 w-9 animate-spin rounded-full border-2 border-line border-t-ocean-strong"
        />
        <p className="text-sm font-medium text-ink-muted">
          {t.portal.loadingService}
        </p>
      </div>
    );
  }

  if (!hasAccess) {
    return null;
  }

  const dictItem = t.solutions.items.find((item) => item.id === service.id);
  const serviceTitle = dictItem?.title ?? service.title;

  if (service.id === "gps") {
    return <GpsWorkspaceFrame service={service} title={serviceTitle} />;
  }

  if (service.id === "fuel") {
    return <FuelWorkspaceFrame service={service} title={serviceTitle} />;
  }

  return (
    <section
      aria-labelledby="portal-service-heading"
      className="container flex min-h-screen flex-col items-center justify-center py-16 text-center"
    >
      {/* Colored Brand Accent Bar */}
      <div
        aria-hidden="true"
        className="mx-auto mb-8 h-1.5 w-20 rounded-full"
        style={{ backgroundColor: service.brandColor }}
      />

      <h1
        id="portal-service-heading"
        className="max-w-3xl text-h2 font-bold text-ink"
      >
        {dictItem?.title ?? service.title}
      </h1>

      <p className="mx-auto mt-4 max-w-prose text-lead text-ink-muted">
        {dictItem?.description ?? service.description}
      </p>

      {/* Coming Soon Status Badge */}
      <div className="mt-10 inline-flex items-center gap-2.5 rounded-full border border-line bg-offwhite px-6 py-3 text-sm font-medium text-ink">
        <span className="relative flex h-2.5 w-2.5" aria-hidden="true">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-ocean opacity-75 motion-reduce:animate-none" />
          <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-ocean-strong" />
        </span>
        <span>{t.portal.comingSoonBadge}</span>
      </div>

      {/* Back to Portal */}
      <div className="mt-10">
        <Link href={ROUTES.PORTAL} className="btn-ghost-dark">
          <span className="inline-flex rotate-180" aria-hidden="true">
            <IconArrow className="h-4 w-4" />
          </span>
          <span>{t.portal.backToServices}</span>
        </Link>
      </div>
    </section>
  );
}
