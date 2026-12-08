"use client";

import React, { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import LoginForm from "@/components/auth/LoginForm";
import { useLanguage } from "@/providers/LanguageProvider";
import GlassStoreBadges from "@/components/ui/GlassStoreBadges";
import { IconArrow, IconGlobe } from "@/components/ui/Icons";
import { ROUTES } from "@/config/routes";
import { siteConfig } from "@/config/site";
import { assetUrl, BASE_PATH } from "@/lib/assets";
import { getSafeRedirectPath, isEmbeddedInFrame, navigateWithFullReload } from "@/lib/security";
import { useAuth } from "@/providers/AuthProvider";

/**
 * Login background film. Deduplicated to share the canonical hero film in /public/videos.
 * Phones get the lighter 720p copy of the same film.
 */
const LOGIN_MEDIA = {
  desktopVideoSrc: assetUrl("/videos/hero-desktop.mp4"),
  mobileVideoSrc: assetUrl("/videos/hero-mobile.mp4"),
  posterSrc: assetUrl("/videos/hero-poster.webp"),
} as const;

function AuthenticatedRedirectGuard() {
  const searchParams = useSearchParams();
  const { isAuthenticated } = useAuth();

  useEffect(() => {
    if (isAuthenticated) {
      const target = getSafeRedirectPath(searchParams.get("next"), ROUTES.PORTAL);
      navigateWithFullReload(target);
    }
  }, [isAuthenticated, searchParams]);

  return null;
}

export default function LoginPage() {
  const { t, lang, toggle } = useLanguage();
  const otherLang = lang === "en" ? "ar" : "en";

  const videoRef = useRef<HTMLVideoElement>(null);
  const [isFramed, setIsFramed] = useState(false);

  // Clickjacking defense for static deployments (e.g., GitHub Pages) where HTTP
  // X-Frame-Options / frame-ancestors headers cannot be injected by the host.
  useEffect(() => {
    if (isEmbeddedInFrame()) {
      setIsFramed(true);
    }
  }, []);

  // Autoplay the background film. Browsers only allow autoplay for muted video, and
  // React doesn't always write the `muted` attribute into the HTML, so set it here
  // and retry play() at every point the browser may have blocked it.
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    v.muted = true;
    v.defaultMuted = true;
    v.setAttribute("muted", "");
    v.setAttribute("playsinline", "");

    const tryPlay = () => {
      if (!v.paused) return;
      const p = v.play();
      if (p) p.catch(() => {});
    };

    tryPlay();
    v.addEventListener("loadeddata", tryPlay);
    v.addEventListener("canplay", tryPlay);

    const onVisible = () => {
      if (document.visibilityState === "visible") tryPlay();
    };
    document.addEventListener("visibilitychange", onVisible);

    const onFirstInteraction = () => {
      tryPlay();
      window.removeEventListener("touchstart", onFirstInteraction);
      window.removeEventListener("pointerdown", onFirstInteraction);
    };
    window.addEventListener("touchstart", onFirstInteraction, { passive: true });
    window.addEventListener("pointerdown", onFirstInteraction);

    return () => {
      v.removeEventListener("loadeddata", tryPlay);
      v.removeEventListener("canplay", tryPlay);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("touchstart", onFirstInteraction);
      window.removeEventListener("pointerdown", onFirstInteraction);
    };
  }, []);

  return (
    <div className="relative isolate flex min-h-[100svh] w-full flex-col justify-between overflow-hidden bg-navy-950 text-white">
      <Suspense fallback={null}>
        <AuthenticatedRedirectGuard />
      </Suspense>

      {/* Background Media Layer: static poster always underneath for fast LCP & fallbacks */}
      <div className="pointer-events-none absolute inset-0 -z-20 overflow-hidden">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={LOGIN_MEDIA.posterSrc}
          alt=""
          aria-hidden="true"
          fetchPriority="high"
          className="login-poster h-full w-full object-cover object-center"
        />

        <video
          ref={videoRef}
          className="login-video absolute inset-0 h-full w-full object-cover object-center"
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
          poster={LOGIN_MEDIA.posterSrc}
          aria-label={t.login.videoLabel}
        >
          <source src={LOGIN_MEDIA.mobileVideoSrc} type="video/mp4" media="(max-width: 767px)" />
          <source src={LOGIN_MEDIA.desktopVideoSrc} type="video/mp4" />
        </video>
      </div>

      {/* Subtle Dark Gradient Readability Overlay (tuned for nighttime fleet video + WCAG AA contrast) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10"
        style={{
          background:
            "radial-gradient(ellipse 58% 52% at 50% 50%, rgba(13, 22, 41, 0.32), rgba(13, 22, 41, 0.62) 78%), linear-gradient(to bottom, rgba(13, 22, 41, 0.64) 0%, rgba(20, 33, 61, 0.34) 48%, rgba(13, 22, 41, 0.72) 100%)",
        }}
      />

      {/* Minimal Header Consistent with Site Theme */}
      <header className="relative z-10 w-full">
        <div className="container flex h-14 sm:h-16 items-center justify-between gap-4">
          <Link
            href={ROUTES.HOME}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-white/20 bg-navy-950/40 px-4 text-sm font-medium text-white/90 backdrop-blur-md transition-colors hover:border-white/40 hover:bg-white/10 hover:text-white"
          >
            <span className="inline-flex -scale-x-100" aria-hidden="true">
              <IconArrow className="h-4 w-4" />
            </span>
            <span>{t.login.backHome}</span>
          </Link>

          <button
            type="button"
            onClick={toggle}
            aria-label={t.nav.switchLabel}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-white/20 bg-navy-950/40 px-4 text-sm font-semibold text-white/90 backdrop-blur-md transition-colors hover:border-white/40 hover:bg-white/10 hover:text-white"
          >
            <IconGlobe className="h-4 w-4" />
            <span lang={otherLang}>{t.nav.switchTo}</span>
          </button>
        </div>
      </header>

      {/* Centered Login Card & App Store Badges */}
      <main className="relative z-10 flex flex-1 items-center justify-center px-5 py-2 sm:py-3">
        <div className="flex w-full max-w-[460px] flex-col items-center">
          {isFramed ? (
            <div
              role="alert"
              className="w-full rounded-panel border border-danger/50 bg-navy-950/90 p-7 text-center shadow-lift backdrop-blur-xl"
            >
              <h1 className="text-h4 font-bold text-white">{t.login.frameBlockedTitle}</h1>
              <p className="mt-3 text-sm text-white/80">{t.login.frameBlockedDesc}</p>
              <a
                href={`${BASE_PATH}${ROUTES.LOGIN}`}
                target="_top"
                rel="noopener noreferrer"
                className="btn-primary mt-6 inline-flex w-full justify-center"
              >
                {t.login.openDirectly}
              </a>
            </div>
          ) : (
            <Suspense
              fallback={
                <div className="h-[460px] w-full animate-pulse rounded-panel border border-white/[0.16] bg-navy-950/60 backdrop-blur-xl" />
              }
            >
              <LoginForm />
            </Suspense>
          )}
          <GlassStoreBadges className="mt-3.5 sm:mt-4" />
        </div>
      </main>

      {/* Minimal Footer Consistent with Site Theme */}
      <footer className="relative z-10 w-full py-2.5 sm:py-3">
        <div className="container text-center text-xs text-white/60">
          © {new Date().getFullYear()} {siteConfig.brandName}. {t.footer.rights}
        </div>
      </footer>
    </div>
  );
}
