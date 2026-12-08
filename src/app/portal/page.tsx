"use client";

import React from "react";
import { useLanguage } from "@/providers/LanguageProvider";
import PortalHeader from "@/components/portal/PortalHeader";
import PortalLoadingSkeleton from "@/components/portal/PortalLoadingSkeleton";
import ServiceCard from "@/components/portal/ServiceCard";
import Reveal from "@/components/ui/Reveal";
import { getVisibleServices, SERVICE_CATALOG } from "@/config/services";
import { useAuth } from "@/providers/AuthProvider";
import { useSubscription } from "@/providers/SubscriptionProvider";

export default function PortalPage() {
  const { user } = useAuth();
  const { isServiceActive, isLoaded } = useSubscription();
  const { t, lang } = useLanguage();

  if (!user || !isLoaded) {
    return <PortalLoadingSkeleton variant="portal" />;
  }

  return (
    <div className="bg-white pb-20">
      <PortalHeader />

      <section
        aria-labelledby="portal-services-heading"
        className="container pt-10 sm:pt-12"
      >
        <Reveal>
          <h2 id="portal-services-heading" className="text-h2 font-bold text-ink">
            {t.portal.sectionTitle}
          </h2>
        </Reveal>

        {/* 4x2 Desktop / 2-col Tablet / 1-col Mobile — matches Solutions grid */}
        <div
          role="list"
          className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-4"
        >
          {getVisibleServices(SERVICE_CATALOG).map((service, idx) => {
            const dictItem = t.solutions.items.find(
              (item) => item.id === service.id
            );

            return (
              <div key={service.id} role="listitem" className="h-full">
                <Reveal delay={idx * 75} className="h-full">
                  <ServiceCard
                    service={service}
                    isSubscribed={isServiceActive(service.id)}
                    dictionaryItem={dictItem}
                    lang={lang}
                  />
                </Reveal>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
