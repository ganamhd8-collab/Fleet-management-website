'use client';

import { create } from 'zustand';

export type ThemeMode = 'light' | 'dark';
export type DensityMode = 'comfortable' | 'compact';
export type DefaultDatePresetKey = 'this_month' | 'last_7_days' | 'last_90_days' | 'current_year';
export type PreferredExportFormat = 'csv' | 'json';

export const SETTINGS_STORAGE_KEY = 'awa-fuel-settings-v1';

export interface FuelSettingsData {
  // General Preferences
  theme: ThemeMode;
  density: DensityMode;
  sidebarDefaultCollapsed: boolean;

  // Alerts & Notifications (Local UI visibility preferences)
  showLowFuelAlerts: boolean;
  showLeakAlerts: boolean;
  showRefuelAlerts: boolean;
  showNotificationBadges: boolean;

  // Reports & Export Preferences
  defaultDatePreset: DefaultDatePresetKey;
  preferredExportFormat: PreferredExportFormat;
  csvIncludeBom: boolean;
  includeDateInFilename: boolean;
}

export const DEFAULT_FUEL_SETTINGS: FuelSettingsData = {
  theme: 'light',
  density: 'comfortable',
  sidebarDefaultCollapsed: false,
  showLowFuelAlerts: true,
  showLeakAlerts: true,
  showRefuelAlerts: true,
  showNotificationBadges: true,
  defaultDatePreset: 'this_month',
  preferredExportFormat: 'csv',
  csvIncludeBom: true,
  includeDateInFilename: true,
};

function persistSettings(next: FuelSettingsData): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage write errors (e.g. private browsing quota)
  }
}

export function loadPersistedSettings(): FuelSettingsData {
  if (typeof window === 'undefined') return { ...DEFAULT_FUEL_SETTINGS };
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_FUEL_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<FuelSettingsData>;
    return {
      theme: parsed.theme === 'dark' ? 'dark' : 'light',
      density: parsed.density === 'compact' ? 'compact' : 'comfortable',
      sidebarDefaultCollapsed: Boolean(parsed.sidebarDefaultCollapsed),
      showLowFuelAlerts: parsed.showLowFuelAlerts !== false,
      showLeakAlerts: parsed.showLeakAlerts !== false,
      showRefuelAlerts: parsed.showRefuelAlerts !== false,
      showNotificationBadges: parsed.showNotificationBadges !== false,
      defaultDatePreset:
        parsed.defaultDatePreset === 'last_7_days' ||
        parsed.defaultDatePreset === 'last_90_days' ||
        parsed.defaultDatePreset === 'current_year'
          ? parsed.defaultDatePreset
          : 'this_month',
      preferredExportFormat: parsed.preferredExportFormat === 'json' ? 'json' : 'csv',
      csvIncludeBom: parsed.csvIncludeBom !== false,
      includeDateInFilename: parsed.includeDateInFilename !== false,
    };
  } catch {
    return { ...DEFAULT_FUEL_SETTINGS };
  }
}

export interface SettingsStoreState extends FuelSettingsData {
  hydrated: boolean;
  hydrate: () => void;
  updateSetting: <K extends keyof FuelSettingsData>(key: K, value: FuelSettingsData[K]) => void;
  resetSettings: () => void;
}

function extractData(state: SettingsStoreState): FuelSettingsData {
  return {
    theme: state.theme,
    density: state.density,
    sidebarDefaultCollapsed: state.sidebarDefaultCollapsed,
    showLowFuelAlerts: state.showLowFuelAlerts,
    showLeakAlerts: state.showLeakAlerts,
    showRefuelAlerts: state.showRefuelAlerts,
    showNotificationBadges: state.showNotificationBadges,
    defaultDatePreset: state.defaultDatePreset,
    preferredExportFormat: state.preferredExportFormat,
    csvIncludeBom: state.csvIncludeBom,
    includeDateInFilename: state.includeDateInFilename,
  };
}

export const useSettingsStore = create<SettingsStoreState>((set, get) => ({
  ...DEFAULT_FUEL_SETTINGS,
  hydrated: false,

  hydrate: () => {
    const loaded = loadPersistedSettings();
    set({ ...loaded, hydrated: true });
  },

  updateSetting: (key, value) => {
    set({ [key]: value } as Partial<SettingsStoreState>);
    persistSettings(extractData(get()));
  },

  resetSettings: () => {
    set({ ...DEFAULT_FUEL_SETTINGS });
    persistSettings({ ...DEFAULT_FUEL_SETTINGS });
  },
}));
