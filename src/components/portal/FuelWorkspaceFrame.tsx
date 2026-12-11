"use client";

import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { useLanguage } from "@/providers/LanguageProvider";
import { useAuth } from "@/providers/AuthProvider";
import { IconArrow, IconGlobe, serviceIcons } from "@/components/ui/Icons";
import { ROUTES } from "@/config/routes";
import type { ServiceDefinition } from "@/config/services";

const CONFIGURED_FUEL_URL = process.env.NEXT_PUBLIC_FUEL_APP_URL?.trim() || "";

const CONFIGURED_BASE_PATH =
  process.env.NEXT_PUBLIC_BASE_PATH ||
  (process.env.NEXT_PUBLIC_GITHUB_PAGES === "true" ? "/Fleet-management-website" : "");

function resolveFuelAppUrl(): string {
  if (CONFIGURED_FUEL_URL) {
    return CONFIGURED_FUEL_URL;
  }

  if (CONFIGURED_BASE_PATH) {
    return `${CONFIGURED_BASE_PATH}/fuel-app/live-monitoring/`;
  }

  if (
    typeof window !== "undefined" &&
    window.location.pathname.startsWith("/Fleet-management-website/")
  ) {
    return "/Fleet-management-website/fuel-app/live-monitoring/";
  }

  return "/fuel-app/live-monitoring/";
}

function readPreferredLang(fallback: "en" | "ar"): "en" | "ar" {
  if (typeof window === "undefined") return fallback;
  try {
    const saved = window.localStorage.getItem("awafleetguards-lang");
    if (saved === "ar" || saved === "en") return saved;
  } catch {
    // Ignore storage access errors
  }
  return fallback;
}

interface FuelWorkspaceFrameProps {
  service: ServiceDefinition;
  title: string;
}

export default function FuelWorkspaceFrame({ service, title }: FuelWorkspaceFrameProps) {
  const { lang, t, toggle } = useLanguage();
  const { user } = useAuth();
  const isDemoAccount =
    Boolean(user?.isDemo) ||
    user?.id === "usr_002" ||
    user?.email?.toLowerCase() === "demo@awafleet.com";
  const workspaceMode: "demo" | "live" = isDemoAccount ? "demo" : "live";
  const otherLang = lang === "en" ? "ar" : "en";
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const langRef = useRef(lang);
  langRef.current = lang;
  const modeRef = useRef<"demo" | "live">(workspaceMode);
  modeRef.current = workspaceMode;

  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isFrameLoaded, setIsFrameLoaded] = useState(false);

  const appendInitialParams = (
    baseUrl: string,
    targetLang: "en" | "ar",
    mode: "demo" | "live"
  ): string => {
    const sep = baseUrl.includes("?") ? "&" : "?";
    return `${baseUrl}${sep}lang=${targetLang}&mode=${mode}`;
  };

  const [frameSrc, setFrameSrc] = useState<string>(() =>
    appendInitialParams(resolveFuelAppUrl(), readPreferredLang(lang), workspaceMode)
  );

  const ServiceIcon = serviceIcons[service.icon];

  const getExpectedFrameOrigin = (src: string): string => {
    if (typeof window === "undefined") return "";
    try {
      return new URL(src, window.location.origin).origin;
    } catch {
      return window.location.origin;
    }
  };

  const syncLanguageToFrame = (targetLang: "en" | "ar") => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    const targetOrigin = getExpectedFrameOrigin(frameSrc);
    if (!targetOrigin) return;
    win.postMessage({ type: "awa-language-sync", lang: targetLang }, targetOrigin);
    win.postMessage({ type: "awa-mode-sync", mode: modeRef.current }, targetOrigin);
  };

  useEffect(() => {
    setFrameSrc(
      appendInitialParams(resolveFuelAppUrl(), readPreferredLang(langRef.current), workspaceMode)
    );
  }, [workspaceMode]);

  // Push portal language changes to the embedded Fuel Dashboard without reloading it
  useLayoutEffect(() => {
    if (!isFrameLoaded) return;
    syncLanguageToFrame(lang);
  }, [lang, isFrameLoaded, frameSrc]);

  // Listen for the Fuel Dashboard ready handshake with strict origin checks
  useEffect(() => {
    const expectedOrigin = getExpectedFrameOrigin(frameSrc);

    const onMessage = (event: MessageEvent) => {
      if (event.origin !== expectedOrigin) return;
      if (event.source !== iframeRef.current?.contentWindow) return;
      if (!event.data || typeof event.data !== "object") return;
      if (event.data.type === "awa-fuel-ready") {
        syncLanguageToFrame(langRef.current);
      }
    };

    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [frameSrc]);

  // Allow pressing Escape to exit fullscreen mode
  useEffect(() => {
    if (!isFullscreen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsFullscreen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isFullscreen]);

  return (
    <section
      aria-label={title}
      className={
        isFullscreen
          ? "fixed inset-0 z-[70] flex h-dvh w-screen flex-col bg-[#f5f7fa]"
          : "flex h-dvh w-full flex-col bg-[#f5f7fa]"
      }
    >
      {/* Compact Portal Top Bar */}
      <div className="flex h-12 shrink-0 items-center justify-between gap-3 border-b border-line bg-white px-4 sm:px-6">
        <Link
          href={ROUTES.PORTAL}
          className="inline-flex items-center gap-2 rounded-full border border-line bg-white px-3.5 py-1.5 text-xs font-semibold text-ink transition-colors hover:border-ink hover:bg-offwhite sm:text-sm"
        >
          <span className="inline-flex rotate-180" aria-hidden="true">
            <IconArrow className="h-3.5 w-3.5" />
          </span>
          <span>{t.portal.backToServices}</span>
        </Link>

        <div className="flex min-w-0 items-center gap-2">
          <span
            style={{ backgroundColor: service.brandColor }}
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-white"
          >
            <ServiceIcon className="h-4 w-4" />
          </span>
          <h1 className="truncate text-sm font-bold text-ink sm:text-base">{title}</h1>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggle}
            aria-label={t.nav.switchLabel}
            className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-3 py-1.5 text-xs font-semibold text-ink transition-colors hover:border-ink hover:bg-offwhite sm:text-sm"
          >
            <IconGlobe className="h-3.5 w-3.5 shrink-0" />
            <span lang={otherLang}>{t.nav.switchTo}</span>
          </button>

          <button
            type="button"
            onClick={() => setIsFullscreen((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-3.5 py-1.5 text-xs font-semibold text-ink transition-colors hover:border-ink hover:bg-offwhite sm:text-sm"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.8}
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              className="h-3.5 w-3.5 shrink-0"
            >
              {isFullscreen ? (
                <path d="M8 3v3a2 2 0 0 1-2 2H3m18 0h-3a2 2 0 0 1-2-2V3m0 18v-3a2 2 0 0 1 2-2h3M3 16h3a2 2 0 0 1 2 2v3" />
              ) : (
                <path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" />
              )}
            </svg>
            <span className="hidden sm:inline">
              {isFullscreen ? t.portal.exitFullscreen : t.portal.fullscreen}
            </span>
          </button>
        </div>
      </div>

      {/* Embedded Fuel Analytics Dashboard Stage */}
      <div className="relative min-h-0 flex-1 w-full bg-[#f5f7fa]">
        {!isFrameLoaded && (
          <div
            role="status"
            aria-live="polite"
            className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-[#f5f7fa]"
          >
            <div
              aria-hidden="true"
              className="h-9 w-9 animate-spin rounded-full border-2 border-line border-t-ocean-strong"
            />
            <p className="text-sm font-medium text-ink-muted">
              {t.portal.loadingService}
            </p>
          </div>
        )}

        <iframe
          ref={iframeRef}
          src={frameSrc}
          title={title}
          onLoad={() => {
            setIsFrameLoaded(true);
            syncLanguageToFrame(langRef.current);
          }}
          className="block h-full w-full border-0 bg-[#f5f7fa]"
          sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-downloads"
          referrerPolicy="strict-origin-when-cross-origin"
          allow="geolocation; fullscreen"
        />
      </div>
    </section>
  );
}
