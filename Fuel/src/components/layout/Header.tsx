'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Bell, Globe, Menu, Settings, Truck } from 'lucide-react';
import { useTranslation } from '@/components/providers/LanguageProvider';
import { useDemoMode } from '@/hooks/useDemoMode';
import { ROUTES } from '@/lib/constants';
import { getNavLabelByPath } from '@/lib/i18n';
import { isBadgeAlert, useAppStore } from '@/store/useAppStore';
import { useSettingsStore } from '@/store/useSettingsStore';
import { cn } from '@/lib/utils';

const BASE_PATH = (process.env.NEXT_PUBLIC_BASE_PATH || '').replace(/\/+$/, '');

export function Header() {
  const pathname = usePathname() ?? '/';
  const mobileSidebarOpen = useAppStore((s) => s.mobileSidebarOpen);
  const toggleMobileSidebar = useAppStore((s) => s.toggleMobileSidebar);
  const alerts = useAppStore((s) => s.alerts);
  const showNotificationBadges = useSettingsStore((s) => s.showNotificationBadges);
  const showLeakAlerts = useSettingsStore((s) => s.showLeakAlerts);
  const showRefuelAlerts = useSettingsStore((s) => s.showRefuelAlerts);
  const showLowFuelAlerts = useSettingsStore((s) => s.showLowFuelAlerts);
  const unreadAlertsCount = showNotificationBadges
    ? alerts.filter((a) => {
        if (!isBadgeAlert(a)) return false;
        if (a.type === 'sudden_decrease' && !showLeakAlerts) return false;
        if (a.type === 'refuel' && !showRefuelAlerts) return false;
        if (a.type === 'low_level' && !showLowFuelAlerts) return false;
        return true;
      }).length
    : 0;
  const { lang, setLanguage, t } = useTranslation();
  const isAr = lang === 'ar';
  const isDemo = useDemoMode();
  const brandName = isDemo ? (isAr ? 'النيل للوجستيات' : 'NileLine Logistics') : t.brand.name;
  const brandManager = isDemo ? (isAr ? 'النيل للوجستيات' : 'NileLine Logistics') : t.brand.fleetManager;
  const brandOps = isDemo ? (isAr ? 'عمليات الأسطول' : 'Fleet Operations') : t.brand.operations;

  const pageTitle = getNavLabelByPath(pathname, lang);

  return (
    <header className="sticky top-0 z-10 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-line bg-white px-4 sm:px-6">
      {/* Start: Mobile menu button + dynamic page title */}
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={toggleMobileSidebar}
          aria-label={t.brand.toggleMenu}
          aria-expanded={mobileSidebarOpen}
          className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-line bg-white text-ink-muted transition-colors hover:bg-mist hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ocean md:hidden"
        >
          <Menu className="h-5 w-5" aria-hidden="true" />
        </button>

        <Link
          href={ROUTES.LIVE_MONITORING}
          aria-label={brandName}
          className="flex h-8 w-11 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-line/70 bg-white px-1 py-0.5 shadow-sm md:hidden"
        >
          {isDemo ? (
            <Truck className="h-4 w-4 text-ocean-strong" aria-hidden="true" />
          ) : (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={`${BASE_PATH}/live-monitoring-dashboard/fox-logo.png`}
              alt={brandName}
              className="h-full w-full object-contain"
            />
          )}
        </Link>

        <h1 className="truncate text-lg font-semibold text-ink sm:text-xl">
          {pageTitle}
        </h1>
      </div>

      {/* End: Language Switcher, Notifications & User Profile */}
      <div className="flex shrink-0 items-center gap-2.5 sm:gap-3">
        {/* Global EN / AR Language Switcher */}
        <div
          role="group"
          aria-label="Language switcher"
          className="inline-flex items-center rounded-full border border-line bg-offwhite p-0.5 shadow-sm"
        >
          <Globe className="mx-2 hidden h-3.5 w-3.5 text-ocean-strong sm:block" aria-hidden="true" />
          <button
            type="button"
            onClick={() => setLanguage('en')}
            aria-pressed={lang === 'en'}
            className={cn(
              'rounded-full px-2.5 py-1 text-xs font-semibold transition-all duration-150',
              lang === 'en'
                ? 'bg-ocean-strong text-white shadow-sm'
                : 'text-ink-muted hover:text-ink'
            )}
          >
            EN
          </button>
          <button
            type="button"
            onClick={() => setLanguage('ar')}
            aria-pressed={lang === 'ar'}
            className={cn(
              'rounded-full px-2.5 py-1 text-xs font-semibold transition-all duration-150',
              lang === 'ar'
                ? 'bg-ocean-strong text-white shadow-sm'
                : 'text-ink-muted hover:text-ink'
            )}
          >
            AR
          </button>
        </div>

        <Link
          href={ROUTES.ALERTS}
          aria-label={
            unreadAlertsCount > 0
              ? `${t.brand.viewAlerts} (${
                  isAr
                    ? `${unreadAlertsCount} غير مقروءة`
                    : `${unreadAlertsCount} unread`
                })`
              : t.brand.viewAlerts
          }
          title={t.brand.viewAlerts}
          className={cn(
            'relative inline-flex h-9 w-9 items-center justify-center rounded-xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ocean',
            pathname === ROUTES.ALERTS
              ? 'bg-primary-50 text-ocean-strong'
              : 'text-ink-muted hover:bg-mist hover:text-ink'
          )}
        >
          <Bell className="h-5 w-5" aria-hidden="true" />
          {unreadAlertsCount > 0 ? (
            <span
              aria-hidden="true"
              className="absolute -end-0.5 -top-0.5 flex h-4 min-w-[1rem] items-center justify-center rounded-full bg-danger px-1 text-[10px] font-bold leading-none text-white ring-2 ring-white"
            >
              {unreadAlertsCount > 99 ? '99+' : unreadAlertsCount}
            </span>
          ) : null}
        </Link>

        <Link
          href={ROUTES.SETTINGS}
          aria-label={isAr ? 'الإعدادات' : 'Settings'}
          title={isAr ? 'الإعدادات' : 'Settings'}
          aria-current={pathname === ROUTES.SETTINGS ? 'page' : undefined}
          className={cn(
            'inline-flex h-9 w-9 items-center justify-center rounded-xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ocean',
            pathname === ROUTES.SETTINGS
              ? 'bg-primary-50 text-ocean-strong'
              : 'text-ink-muted hover:bg-mist hover:text-ink'
          )}
        >
          <Settings className="h-5 w-5" aria-hidden="true" />
        </Link>

        <div className="flex items-center gap-2.5 border-s border-line ps-3">
          {isDemo ? (
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-ocean/25 bg-primary-50 text-ocean-strong shadow-sm">
              <Truck className="h-4 w-4" aria-hidden="true" />
            </div>
          ) : (
            <div className="flex h-9 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-line/70 bg-white px-1 py-0.5 shadow-sm">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`${BASE_PATH}/live-monitoring-dashboard/fox-logo.png`}
                alt={brandName}
                className="h-full w-full object-contain"
              />
            </div>
          )}
          <div className="hidden text-start sm:block">
            <p className="text-sm font-medium leading-none text-ink">{brandManager}</p>
            <p className="mt-1 text-xs leading-none text-ink-muted">{brandOps}</p>
          </div>
        </div>
      </div>
    </header>
  );
}
