"use client";

import React from "react";
import Link from "next/link";
import { useLanguage } from "@/providers/LanguageProvider";
import { getVisibleServices } from "@/config/services";
import Reveal from "@/components/ui/Reveal";
import { IconArrow } from "@/components/ui/Icons";
import ReportPreview from "@/components/ui/ReportPreview";
import ReportOverlays from "@/components/ui/ReportOverlays";
import { assetUrl } from "@/lib/assets";
import HandUnderline from "@/components/ui/HandUnderline";

/**
 * Sample dashboard screenshots per service (AI mockups until the real dashboard is ready).
 * Add a service id here once its image is in /public/images/reports/<id>.webp.
 */
const REPORT_IMAGES: Record<string, string> = {
  gps: assetUrl("/images/reports/gps.webp"),
  maintenance: assetUrl("/images/reports/maintenance.webp"),
  fuel: assetUrl("/images/reports/fuel.webp"),
  driver: assetUrl("/images/reports/driver.webp"),
  documents: assetUrl("/images/reports/documents.webp"),
  cargo: assetUrl("/images/reports/cargo.webp"),
  "ai-assistant": assetUrl("/images/reports/ai-assistant.webp"),
  cameras: assetUrl("/images/reports/cameras.webp"),
};

/** Decorative outline squares around the report, like a product tour */
function Decor() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
      <span className="absolute -top-6 end-[6%] h-14 w-14 rounded-md border-2 border-sky/30" />
      <span className="absolute -bottom-8 start-[10%] h-10 w-10 rounded-md border-2 border-turquoise/40" />
      <span className="absolute top-1/2 -start-8 h-6 w-6 rounded border-2 border-sky/25" />
    </div>
  );
}

export default function Solutions() {
  const { t, lang } = useLanguage();
  const isAr = lang === "ar";

  return (
    <section id="solutions" aria-label={t.solutions.headline} className="section overflow-hidden bg-white border-b border-line">
      <div className="container">
        {/* Section Header */}
        <Reveal className="mx-auto max-w-3xl space-y-4 text-center">
          <h2 className="text-h2 font-bold text-ink [text-wrap:balance]">
            {(() => {
              const { headline, highlight } = t.solutions;
              const i = highlight ? headline.indexOf(highlight) : -1;
              if (i < 0) return headline;
              return (
                <>
                  {headline.slice(0, i)}
                  <HandUnderline>{highlight}</HandUnderline>
                  {headline.slice(i + highlight.length)}
                </>
              );
            })()}
          </h2>
          <p className="mx-auto max-w-prose text-lead text-ink-muted [text-wrap:pretty]">{t.solutions.intro}</p>
        </Reveal>

        {/* One row per service: copy on one side, its report on the other, alternating */}
        <div className="mt-16 space-y-24 md:mt-20 md:space-y-32">
          {getVisibleServices(t.solutions.items).map((item, idx) => {
            const reportFirst = idx % 2 === 1; // even rows: copy then report; odd rows: report then copy
            const img = REPORT_IMAGES[item.id];

            return (
              <article key={item.id} id={`solution-${item.id}`} className="grid items-center gap-12 lg:grid-cols-12 lg:gap-16">
                {/* Copy */}
                <Reveal className={`lg:col-span-5 ${reportFirst ? "lg:order-2" : ""}`}>
                  <h3 className="text-3xl font-bold leading-tight text-ink [text-wrap:balance] sm:text-4xl">{item.title}</h3>
                  <p className="mt-5 text-lg leading-relaxed text-ink-muted [text-wrap:pretty]">{item.description}</p>

                  {item.points?.length > 0 && (
                    <ul className="mt-6 space-y-2.5">
                      {item.points.map((pt) => (
                        <li key={pt} className="text-base text-ink">
                          {pt}
                        </li>
                      ))}
                    </ul>
                  )}

                  <Link
                    href={`/services/${item.id}`}
                    className="group mt-8 inline-flex items-center gap-2 text-base font-semibold text-ocean-strong transition-colors duration-300 hover:text-navy"
                  >
                    {isAr ? "اعرف المزيد" : "Learn more"}
                    <IconArrow className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1 rtl:group-hover:-translate-x-1" />
                  </Link>
                </Reveal>

                {/* Report */}
                <Reveal delay={120} className={`relative lg:col-span-7 ${reportFirst ? "lg:order-1" : ""}`}>
                  <div className="relative mx-auto max-w-[720px] px-3 pb-8 pt-3 sm:px-6">
                    <Decor />
                    {img ? (
                      <div className="relative">
                        <div className="overflow-hidden rounded-2xl bg-white shadow-lift ring-1 ring-line">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={img}
                            alt={isAr ? `عرض توضيحي لتقرير ${item.title} في لوحة تحكم AWA` : `Sample AWA dashboard report: ${item.title}`}
                            width={1586}
                            height={992}
                            loading="lazy"
                            decoding="async"
                            className="block h-auto w-full"
                          />
                        </div>
                        <ReportOverlays id={item.id} lang={lang} />
                      </div>
                    ) : (
                      <div className="mx-auto max-w-[460px] rounded-3xl bg-gradient-to-br from-navy to-royal p-6 sm:p-8">
                        <ReportPreview id={item.id} lang={lang} />
                      </div>
                    )}
                  </div>
                </Reveal>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
