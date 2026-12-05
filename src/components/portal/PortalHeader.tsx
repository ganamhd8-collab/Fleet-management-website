"use client";

import React from "react";
import { useLanguage } from "@/providers/LanguageProvider";
import { IconLogout } from "@/components/ui/Icons";
import { assetUrl } from "@/lib/assets";
import { useAuth } from "@/providers/AuthProvider";

export default function PortalHeader() {
  const { t, lang } = useLanguage();
  const { user, logout } = useAuth();

  const isFoxAccount =
    user?.id === "usr_003" || user?.email?.toLowerCase() === "fox@awafleet.com";

  const displayName = isFoxAccount
    ? t.portal.fleetBrand
    : lang === "ar" && user?.id === "usr_001"
      ? "أحمد حسن"
      : lang === "ar" && user?.id === "usr_002"
        ? "سارة إبراهيم"
        : (user?.name ?? "");

  const greetingSeparator = lang === "ar" ? "، " : ", ";

  return (
    <header className="border-b border-line bg-offwhite/70">
      <div className="container flex flex-col gap-4 py-7 sm:flex-row sm:items-center sm:justify-between sm:py-8">
        <div className="min-w-0">
          <h1 className="break-words text-h3 font-bold text-ink sm:text-[1.875rem]">
            {t.portal.greeting}
            {displayName ? `${greetingSeparator}${displayName}` : ""}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3.5 self-start sm:self-auto">
          {isFoxAccount && (
            <div className="flex h-12 items-center justify-center rounded-xl border border-line bg-white px-3.5 py-1.5 shadow-sm">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={assetUrl("/images/clients/fox.png")}
                alt={lang === "ar" ? "شركة فوكس" : "Fox Company"}
                className="h-9 w-auto object-contain"
              />
            </div>
          )}

          <button
            type="button"
            onClick={logout}
            aria-label={t.portal.signOutLabel}
            className="btn-ghost-dark shrink-0 bg-white !px-5 !text-sm hover:bg-mist active:scale-[0.98]"
          >
            <IconLogout className="h-4 w-4 shrink-0" />
            <span>{t.portal.signOut}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
