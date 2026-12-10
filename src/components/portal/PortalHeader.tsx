"use client";

import React from "react";
import { useLanguage } from "@/providers/LanguageProvider";
import { IconGlobe, IconLogout } from "@/components/ui/Icons";
import Logo from "@/components/ui/Logo";
import { assetUrl } from "@/lib/assets";
import { useAuth } from "@/providers/AuthProvider";

export default function PortalHeader() {
  const { t, lang, toggle } = useLanguage();
  const { user, logout } = useAuth();
  const otherLang = lang === "en" ? "ar" : "en";

  const isFoxAccount =
    user?.id === "usr_003" || user?.email?.toLowerCase() === "fox@awafleet.com";
  const isDemoAccount =
    Boolean(user?.isDemo) ||
    user?.id === "usr_002" ||
    user?.email?.toLowerCase() === "demo@awafleet.com";

  const displayName = isFoxAccount
    ? t.portal.fleetBrand
    : isDemoAccount
      ? lang === "ar"
        ? "أسطول النيل للوجستيات"
        : "NileLine Logistics Fleet"
      : lang === "ar" && user?.id === "usr_001"
        ? "أحمد حسن"
        : (user?.name ?? "");

  const greetingSeparator = lang === "ar" ? "، " : ", ";

  return (
    <header className="border-b border-line bg-offwhite/80">
      <div className="container flex flex-col gap-4 py-5 sm:flex-row sm:items-center sm:justify-between sm:py-6">
        <div className="flex min-w-0 items-center gap-4">
          <div className="shrink-0 border-e border-line pe-4">
            <Logo tone="dark" className="h-[40px] sm:h-[44px] w-auto" />
          </div>
          <h1 className="min-w-0 break-words text-xl font-bold text-ink sm:text-2xl">
            {t.portal.greeting}
            {displayName ? `${greetingSeparator}${displayName}` : ""}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3 self-start sm:self-auto">
          {isFoxAccount && (
            <div className="flex h-11 items-center justify-center rounded-xl border border-line bg-white px-3.5 py-1.5 shadow-sm">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={assetUrl("/images/clients/fox.png")}
                alt={lang === "ar" ? "شركة فوكس" : "Fox Company"}
                className="h-8 w-auto object-contain"
              />
            </div>
          )}

          <button
            type="button"
            onClick={toggle}
            aria-label={t.nav.switchLabel}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-line bg-white px-4 text-sm font-semibold text-ink transition-colors hover:border-ink hover:bg-mist active:scale-[0.98]"
          >
            <IconGlobe className="h-4 w-4 shrink-0" />
            <span lang={otherLang}>{t.nav.switchTo}</span>
          </button>

          <button
            type="button"
            onClick={logout}
            aria-label={t.portal.signOutLabel}
            className="btn-ghost-dark !min-h-[44px] shrink-0 bg-white !px-5 !text-sm hover:bg-mist active:scale-[0.98]"
          >
            <IconLogout className="h-4 w-4 shrink-0" />
            <span>{t.portal.signOut}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
