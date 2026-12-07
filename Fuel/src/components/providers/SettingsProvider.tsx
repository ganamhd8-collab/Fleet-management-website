'use client';

import React, { useEffect, useRef } from 'react';
import { DATE_PRESETS } from '@/lib/liveDefaults';
import { useAppStore } from '@/store/useAppStore';
import { useSettingsStore, type DefaultDatePresetKey } from '@/store/useSettingsStore';

export function resolveDateRangeForPreset(preset: DefaultDatePresetKey): { start: string; end: string } {
  // DATE_PRESETS order in liveDefaults.ts:
  // [0]=This month, [1]=Last 7 days, [2]=Last month, [3]=Last 90 days, [4]=Current year
  const indexMap: Record<DefaultDatePresetKey, number> = {
    this_month: 0,
    last_7_days: 1,
    last_90_days: 3,
    current_year: 4,
  };
  const chosen = DATE_PRESETS[indexMap[preset]] ?? DATE_PRESETS[0];
  return { start: chosen.start, end: chosen.end };
}

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const hydrate = useSettingsStore((s) => s.hydrate);
  const hydrated = useSettingsStore((s) => s.hydrated);
  const theme = useSettingsStore((s) => s.theme);
  const density = useSettingsStore((s) => s.density);
  const sidebarDefaultCollapsed = useSettingsStore((s) => s.sidebarDefaultCollapsed);
  const defaultDatePreset = useSettingsStore((s) => s.defaultDatePreset);
  const setSidebarCollapsed = useAppStore((s) => s.setSidebarCollapsed);
  const setDateRange = useAppStore((s) => s.setDateRange);
  const appliedInitialRef = useRef(false);

  // Hydrate persisted settings from localStorage on client mount
  useEffect(() => {
    hydrate();
  }, [hydrate]);

  // Apply Dark Mode and Compact Density classes to <html>
  useEffect(() => {
    if (!hydrated) return;
    const root = document.documentElement;
    root.classList.toggle('fuel-dark', theme === 'dark');
    root.classList.toggle('fuel-compact', density === 'compact');
  }, [hydrated, theme, density]);

  // Apply initial default sidebar state & default date range once after hydration
  useEffect(() => {
    if (!hydrated || appliedInitialRef.current) return;
    appliedInitialRef.current = true;
    if (sidebarDefaultCollapsed) {
      setSidebarCollapsed(true);
    }
    if (defaultDatePreset !== 'this_month') {
      const range = resolveDateRangeForPreset(defaultDatePreset);
      setDateRange(range.start, range.end);
    }
  }, [hydrated, sidebarDefaultCollapsed, defaultDatePreset, setSidebarCollapsed, setDateRange]);

  return <>{children}</>;
}
