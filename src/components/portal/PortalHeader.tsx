"use client";

import React from "react";
import { useLanguage } from "@/providers/LanguageProvider";
import { IconLogout } from "@/components/ui/Icons";
import { useAuth } from "@/providers/AuthProvider";

const BASE_PATH =
  process.env.NEXT_PUBLIC_BASE_PATH ||
  (process.env.NEXT_PUBLIC_GITHUB_PAGES === "true" ? "/Fleet-management-website" : "");

export default function PortalHeader() {
  const { t } = useLanguage();
  const { logout } = useAuth();

  return (
    <header className="border-b border-line bg-offwhite/70">
      <div className="container flex flex-col gap-4 py-7 sm:flex-row sm:items-center sm:justify-between sm:py-8">
        <div className="min-w-0">
          <h1 className="break-words text-h3 font-bold text-ink sm:text-[1.875rem]">
            {t.portal.greeting}, {t.portal.fleetBrand}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3.5 self-start sm:self-auto">
          <div className="flex h-12 items-center justify-center rounded-xl border border-line bg-white px-3.5 py-1.5 shadow-sm">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`${BASE_PATH}/assets/clients/fox.png`}
              alt="Fox Company"
              className="h-9 w-auto object-contain"
            />
          </div>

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
