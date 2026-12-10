'use client';

import React from 'react';
import {
  Bell,
  Download,
  FileBarChart2,
  Globe,
  Info,
  Moon,
  RotateCcw,
  SlidersHorizontal,
  Sun,
} from 'lucide-react';
import { Badge, Button, Card, CardBody, CardHeader, Select, toast } from '@/components/ui';
import { useTranslation } from '@/components/providers/LanguageProvider';
import { resolveDateRangeForPreset } from '@/components/providers/SettingsProvider';
import { FUEL_PRICE_EGP_PER_LITER, LIVE_DATA } from '@/lib/liveDefaults';
import { useDemoMode } from '@/hooks/useDemoMode';
import { useAppStore } from '@/store/useAppStore';
import {
  useSettingsStore,
  type DefaultDatePresetKey,
  type DensityMode,
  type PreferredExportFormat,
  type ThemeMode,
} from '@/store/useSettingsStore';
import { cn } from '@/lib/utils';

interface ToggleRowProps {
  id: string;
  label: string;
  description: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}

function ToggleRow({ id, label, description, checked, onChange }: ToggleRowProps) {
  return (
    <div className="flex items-start justify-between gap-4 py-3.5 first:pt-0 last:pb-0">
      <div className="min-w-0">
        <label htmlFor={id} className="block cursor-pointer text-sm font-medium text-ink">
          {label}
        </label>
        <p className="mt-0.5 text-xs text-ink-muted">{description}</p>
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        data-testid={id}
        onClick={() => onChange(!checked)}
        className={cn(
          'relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ocean focus-visible:ring-offset-2',
          checked ? 'bg-ocean-strong' : 'bg-gray-300'
        )}
      >
        <span
          aria-hidden="true"
          className={cn(
            'pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform duration-200',
            checked ? 'ltr:translate-x-5 rtl:-translate-x-5' : 'translate-x-0'
          )}
        />
      </button>
    </div>
  );
}

export function SettingsView() {
  const { lang, setLanguage } = useTranslation();
  const isAr = lang === 'ar';
  const isDemo = useDemoMode();

  const setSidebarCollapsed = useAppStore((s) => s.setSidebarCollapsed);
  const setDateRange = useAppStore((s) => s.setDateRange);

  const theme = useSettingsStore((s) => s.theme);
  const density = useSettingsStore((s) => s.density);
  const sidebarDefaultCollapsed = useSettingsStore((s) => s.sidebarDefaultCollapsed);
  const showLowFuelAlerts = useSettingsStore((s) => s.showLowFuelAlerts);
  const showLeakAlerts = useSettingsStore((s) => s.showLeakAlerts);
  const showRefuelAlerts = useSettingsStore((s) => s.showRefuelAlerts);
  const showNotificationBadges = useSettingsStore((s) => s.showNotificationBadges);
  const defaultDatePreset = useSettingsStore((s) => s.defaultDatePreset);
  const preferredExportFormat = useSettingsStore((s) => s.preferredExportFormat);
  const csvIncludeBom = useSettingsStore((s) => s.csvIncludeBom);
  const includeDateInFilename = useSettingsStore((s) => s.includeDateInFilename);
  const updateSetting = useSettingsStore((s) => s.updateSetting);
  const resetSettings = useSettingsStore((s) => s.resetSettings);

  const notifySaved = () => {
    toast.success(isAr ? 'تم حفظ الإعدادات محليًا بنجاح' : 'Settings saved locally');
  };

  const handleLanguageChange = (nextLang: 'en' | 'ar') => {
    setLanguage(nextLang);
    try {
      window.localStorage.setItem('awafleetguards-lang', nextLang);
    } catch {
      // Ignore storage errors
    }
    toast.success(
      nextLang === 'ar'
        ? 'تم التبديل إلى اللغة العربية (RTL)'
        : 'Switched language to English (LTR)'
    );
  };

  const handleThemeChange = (nextTheme: ThemeMode) => {
    updateSetting('theme', nextTheme);
    notifySaved();
  };

  const handleDensityChange = (nextDensity: DensityMode) => {
    updateSetting('density', nextDensity);
    notifySaved();
  };

  const handleSidebarDefaultChange = (collapsed: boolean) => {
    updateSetting('sidebarDefaultCollapsed', collapsed);
    setSidebarCollapsed(collapsed);
    notifySaved();
  };

  const handleDefaultDatePresetChange = (preset: DefaultDatePresetKey) => {
    updateSetting('defaultDatePreset', preset);
    const range = resolveDateRangeForPreset(preset);
    setDateRange(range.start, range.end);
    notifySaved();
  };

  const handleReset = () => {
    resetSettings();
    setSidebarCollapsed(false);
    const defaultRange = resolveDateRangeForPreset('this_month');
    setDateRange(defaultRange.start, defaultRange.end);
    toast.success(
      isAr ? 'تمت استعادة الإعدادات الافتراضية' : 'All settings restored to defaults'
    );
  };

  const datePresetOptions = [
    { value: 'this_month', label: isAr ? 'هذا الشهر (الافتراضي)' : 'This Month (Default)' },
    { value: 'last_7_days', label: isAr ? 'آخر 7 أيام' : 'Last 7 Days' },
    { value: 'last_90_days', label: isAr ? 'آخر 90 يومًا' : 'Last 90 Days' },
    { value: 'current_year', label: isAr ? 'السنة الحالية' : 'Current Year' },
  ];

  const exportFormatOptions = [
    { value: 'csv', label: isAr ? 'CSV (متوافق مع Excel)' : 'CSV (Excel Compatible)' },
    { value: 'json', label: isAr ? 'JSON (بيانات منظمة)' : 'JSON (Structured Data)' },
  ];

  return (
    <div className="mx-auto max-w-4xl space-y-6 pb-8">
      {/* Page Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h2 className="text-xl font-bold text-ink">{isAr ? 'الإعدادات' : 'Settings'}</h2>
            <Badge variant="info" size="sm">
              {isAr ? 'تفضيلات محلية للمتصفح' : 'Local Browser Preferences'}
            </Badge>
          </div>
          <p className="mt-1 text-sm text-ink-muted">
            {isAr
              ? 'تخصيص اللغة والمظهر وتنبيهات الواجهة وتفضيلات التقارير والتصدير. تُحفظ التغييرات تلقائيًا في هذا المتصفح.'
              : 'Customize language, theme, notification visibility, and reporting/export preferences. Changes are saved automatically in this browser.'}
          </p>
        </div>

        <Button
          type="button"
          variant="secondary"
          size="sm"
          data-testid="settings-reset-btn"
          onClick={handleReset}
          className="inline-flex items-center gap-1.5"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          <span>{isAr ? 'استعادة الافتراضي' : 'Reset to Defaults'}</span>
        </Button>
      </div>

      {/* Section 1: General Preferences */}
      <Card>
        <CardHeader className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary-50 text-ocean-strong">
              <SlidersHorizontal className="h-4.5 w-4.5" aria-hidden="true" />
            </span>
            <div>
              <h3 className="text-base font-semibold text-ink">
                {isAr ? 'التفضيلات العامة' : 'General Preferences'}
              </h3>
              <p className="text-xs text-ink-muted">
                {isAr
                  ? 'اللغة واتجاه الصفحة والمظهر وكثافة العرض'
                  : 'Language, page direction, color theme, and layout density'}
              </p>
            </div>
          </div>
        </CardHeader>

        <CardBody className="divide-y divide-line">
          {/* Language & Automatic Layout Direction */}
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4">
            <div>
              <div className="flex items-center gap-2 text-sm font-medium text-ink">
                <Globe className="h-4 w-4 text-ocean-strong" aria-hidden="true" />
                <span>{isAr ? 'اللغة واتجاه الصفحة' : 'Language & Layout Direction'}</span>
              </div>
              <p className="mt-0.5 text-xs text-ink-muted">
                {isAr
                  ? 'الاتجاه الحالي: من اليمين إلى اليسار (RTL) تلقائيًا مع العربية'
                  : 'Active layout direction: Left-to-Right (LTR) automatically synced with English'}
              </p>
            </div>
            <div className="inline-flex rounded-xl border border-line bg-offwhite p-1" role="group">
              <button
                type="button"
                data-testid="settings-lang-en"
                aria-pressed={lang === 'en'}
                onClick={() => handleLanguageChange('en')}
                className={cn(
                  'rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors',
                  lang === 'en'
                    ? 'bg-ocean-strong text-white shadow-sm'
                    : 'text-ink-muted hover:text-ink'
                )}
              >
                English (LTR)
              </button>
              <button
                type="button"
                data-testid="settings-lang-ar"
                aria-pressed={lang === 'ar'}
                onClick={() => handleLanguageChange('ar')}
                className={cn(
                  'rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors',
                  lang === 'ar'
                    ? 'bg-ocean-strong text-white shadow-sm'
                    : 'text-ink-muted hover:text-ink'
                )}
              >
                العربية (RTL)
              </button>
            </div>
          </div>

          {/* Theme Selection: Light / Dark */}
          <div className="flex flex-wrap items-center justify-between gap-4 py-4">
            <div>
              <div className="text-sm font-medium text-ink">
                {isAr ? 'مظهر الواجهة' : 'Appearance Theme'}
              </div>
              <p className="mt-0.5 text-xs text-ink-muted">
                {isAr
                  ? 'التبديل بين الوضع الفاتح (الأبيض) والوضع الداكن عبر لوحة الوقود بالكامل'
                  : 'Switch between Light (White) Mode and Dark Mode across the entire Fuel Dashboard'}
              </p>
            </div>
            <div className="inline-flex rounded-xl border border-line bg-offwhite p-1" role="group">
              <button
                type="button"
                data-testid="settings-theme-light"
                aria-pressed={theme === 'light'}
                onClick={() => handleThemeChange('light')}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors',
                  theme === 'light'
                    ? 'bg-ocean-strong text-white shadow-sm'
                    : 'text-ink-muted hover:text-ink'
                )}
              >
                <Sun className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isAr ? 'فاتح' : 'Light'}</span>
              </button>
              <button
                type="button"
                data-testid="settings-theme-dark"
                aria-pressed={theme === 'dark'}
                onClick={() => handleThemeChange('dark')}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors',
                  theme === 'dark'
                    ? 'bg-ocean-strong text-white shadow-sm'
                    : 'text-ink-muted hover:text-ink'
                )}
              >
                <Moon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isAr ? 'داكن' : 'Dark'}</span>
              </button>
            </div>
          </div>

          {/* Layout Density */}
          <div className="flex flex-wrap items-center justify-between gap-4 py-4">
            <div>
              <div className="text-sm font-medium text-ink">
                {isAr ? 'كثافة العرض' : 'Display Density'}
              </div>
              <p className="mt-0.5 text-xs text-ink-muted">
                {isAr
                  ? 'اختر العرض المريح أو المضغوط للجداول والبطاقات'
                  : 'Choose comfortable spacing or compact tables and panels for smaller screens'}
              </p>
            </div>
            <div className="inline-flex rounded-xl border border-line bg-offwhite p-1" role="group">
              <button
                type="button"
                data-testid="settings-density-comfortable"
                aria-pressed={density === 'comfortable'}
                onClick={() => handleDensityChange('comfortable')}
                className={cn(
                  'rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors',
                  density === 'comfortable'
                    ? 'bg-ocean-strong text-white shadow-sm'
                    : 'text-ink-muted hover:text-ink'
                )}
              >
                {isAr ? 'مريح' : 'Comfortable'}
              </button>
              <button
                type="button"
                data-testid="settings-density-compact"
                aria-pressed={density === 'compact'}
                onClick={() => handleDensityChange('compact')}
                className={cn(
                  'rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors',
                  density === 'compact'
                    ? 'bg-ocean-strong text-white shadow-sm'
                    : 'text-ink-muted hover:text-ink'
                )}
              >
                {isAr ? 'مضغوط' : 'Compact'}
              </button>
            </div>
          </div>

          {/* Default Sidebar State */}
          <div className="pt-4">
            <ToggleRow
              id="settings-sidebar-collapsed"
              label={isAr ? 'بدء القائمة الجانبية مطوية' : 'Start with Collapsed Sidebar'}
              description={
                isAr
                  ? 'توفير مساحة أوسع للخريطة والتقارير عند فتح لوحة التحكم'
                  : 'Keep the left navigation sidebar collapsed by default for a wider map and report workspace'
              }
              checked={sidebarDefaultCollapsed}
              onChange={handleSidebarDefaultChange}
            />
          </div>
        </CardBody>
      </Card>

      {/* Section 2: Alerts & Notifications */}
      <Card>
        <CardHeader className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary-50 text-ocean-strong">
              <Bell className="h-4.5 w-4.5" aria-hidden="true" />
            </span>
            <div>
              <h3 className="text-base font-semibold text-ink">
                {isAr ? 'التنبيهات والإشعارات' : 'Alerts & Notifications'}
              </h3>
              <p className="text-xs text-ink-muted">
                {isAr
                  ? 'التحكم في عرض إشعارات الشريط العلوي لكل نوع تنبيه (لا يغيّر قواعد الكشف على الخادم)'
                  : 'Control header bell notification counts by alert category (server-side detection rules remain unchanged)'}
              </p>
            </div>
          </div>
        </CardHeader>

        <CardBody className="divide-y divide-line">
          <ToggleRow
            id="settings-notify-badges"
            label={isAr ? 'إظهار عداد الإشعارات في الشريط العلوي' : 'Show Header Notification Counter Badge'}
            description={
              isAr
                ? 'عرض أو إخفاء شارة عدد التنبيهات غير المقروءة على أيقونة الجرس'
                : 'Show or hide the unread alerts counter badge on the header bell icon'
            }
            checked={showNotificationBadges}
            onChange={(val) => {
              updateSetting('showNotificationBadges', val);
              notifySaved();
            }}
          />
          <ToggleRow
            id="settings-alert-leak"
            label={isAr ? 'إشعارات تسريب الوقود' : 'Fuel Leak Alert Notifications'}
            description={
              isAr
                ? 'تضمين تنبيهات النقص المفاجئ / التسريب في عداد التنبيهات'
                : 'Include sudden fuel drop / leak alerts in the header notification counter'
            }
            checked={showLeakAlerts}
            onChange={(val) => {
              updateSetting('showLeakAlerts', val);
              notifySaved();
            }}
          />
          <ToggleRow
            id="settings-alert-refuel"
            label={isAr ? 'إشعارات التزود بالوقود' : 'Refueling Alert Notifications'}
            description={
              isAr
                ? 'تضمين أحداث التزود بالوقود في عداد التنبيهات'
                : 'Include refueling event alerts in the header notification counter'
            }
            checked={showRefuelAlerts}
            onChange={(val) => {
              updateSetting('showRefuelAlerts', val);
              notifySaved();
            }}
          />
          <ToggleRow
            id="settings-alert-lowfuel"
            label={isAr ? 'إشعارات انخفاض مستوى الوقود' : 'Low-Fuel Alert Notifications'}
            description={
              isAr
                ? 'تضمين تنبيهات انخفاض مستوى الخزان في عداد التنبيهات'
                : 'Include low-tank level alerts in the header notification counter'
            }
            checked={showLowFuelAlerts}
            onChange={(val) => {
              updateSetting('showLowFuelAlerts', val);
              notifySaved();
            }}
          />
        </CardBody>
      </Card>

      {/* Section 3: Reports & Export Preferences */}
      <Card>
        <CardHeader className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary-50 text-ocean-strong">
              <FileBarChart2 className="h-4.5 w-4.5" aria-hidden="true" />
            </span>
            <div>
              <h3 className="text-base font-semibold text-ink">
                {isAr ? 'التقارير والتصدير' : 'Reports & Export Preferences'}
              </h3>
              <p className="text-xs text-ink-muted">
                {isAr
                  ? 'الفترة الزمنية الافتراضية للتقارير وخيارات تنزيل ملفات CSV و JSON'
                  : 'Default reporting date range and CSV / JSON download options'}
              </p>
            </div>
          </div>
        </CardHeader>

        <CardBody className="divide-y divide-line">
          <div className="grid grid-cols-1 gap-4 pb-4 sm:grid-cols-2">
            <div>
              <Select
                label={isAr ? 'الفترة الزمنية الافتراضية للتقارير' : 'Default Reporting Date Range'}
                options={datePresetOptions}
                value={defaultDatePreset}
                data-testid="settings-default-date-range"
                onChange={(e) => handleDefaultDatePresetChange(e.target.value as DefaultDatePresetKey)}
              />
              <p className="mt-1 text-xs text-ink-muted">
                {isAr
                  ? 'يُطبق فورًا على فلاتر اللوحة ويبقى محفوظًا بعد إعادة التحميل'
                  : 'Applied immediately to dashboard filters and restored on next load'}
              </p>
            </div>

            <div>
              <Select
                label={isAr ? 'صيغة التصدير المفضلة' : 'Preferred Export Format'}
                options={exportFormatOptions}
                value={preferredExportFormat}
                data-testid="settings-export-format"
                onChange={(e) => {
                  updateSetting('preferredExportFormat', e.target.value as PreferredExportFormat);
                  notifySaved();
                }}
              />
              <p className="mt-1 text-xs text-ink-muted">
                {isAr
                  ? 'الصيغة المفضلة لتنزيل جداول تقارير الوقود'
                  : 'Saved preference for downloading Fuel Analytics report tables'}
              </p>
            </div>
          </div>

          <div className="pt-1">
            <ToggleRow
              id="settings-export-bom"
              label={isAr ? 'تضمين UTF-8 BOM في ملفات CSV' : 'Include UTF-8 BOM in CSV Exports'}
              description={
                isAr
                  ? 'يضمن عرض النصوص العربية والرموز بشكل سليم عند فتح الملف في Microsoft Excel'
                  : 'Ensures Arabic text and currency symbols display properly when opened in Microsoft Excel'
              }
              checked={csvIncludeBom}
              onChange={(val) => {
                updateSetting('csvIncludeBom', val);
                notifySaved();
              }}
            />
            <ToggleRow
              id="settings-export-datestamp"
              label={isAr ? 'إضافة التاريخ إلى اسم الملف المصدّر' : 'Include Date Stamp in Exported Filenames'}
              description={
                isAr
                  ? 'مثال: daily-fuel-report-2026-12-07.csv لسهولة الأرشفة'
                  : 'Appends today’s Cairo date (e.g. daily-fuel-report-2026-12-07.csv) for clean archiving'
              }
              checked={includeDateInFilename}
              onChange={(val) => {
                updateSetting('includeDateInFilename', val);
                notifySaved();
              }}
            />
          </div>
        </CardBody>
      </Card>

      {/* Read-Only System Parameters Reference (Transparency — Server-Controlled Values) */}
      <Card>
        <CardBody className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-2.5">
            <Info className="mt-0.5 h-4.5 w-4.5 shrink-0 text-ocean-strong" aria-hidden="true" />
            <div>
              <div className="flex items-center gap-2 text-sm font-semibold text-ink">
                <span>{isAr ? 'إعدادات النظام (للقراءة فقط من الخادم)' : 'System Parameters (Server-Controlled · Read-Only)'}</span>
              </div>
              <p className="mt-1 text-xs text-ink-muted">
                {isAr
                  ? 'يتم حساب أسعار الوقود وقواعد اكتشاف التسريب والتزود على خادم مراقبة الوقود لضمان دقة التقارير واتساقها عبر جميع المستخدمين.'
                  : 'Fuel pricing and leak/refuel detection thresholds are controlled by the Fuel Monitor server to keep all KPIs and financial reports accurate and consistent.'}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap gap-2 sm:justify-end">
            <Badge variant="neutral" size="sm">
              <Download className="me-1 h-3 w-3" aria-hidden="true" />
              {isAr ? `سعر الديزل: ${FUEL_PRICE_EGP_PER_LITER} ج.م/لتر` : `Diesel: ${FUEL_PRICE_EGP_PER_LITER} EGP/L`}
            </Badge>
            <Badge variant="neutral" size="sm">
              {isAr ? 'التوقيت: القاهرة (Africa/Cairo)' : 'Timezone: Africa/Cairo'}
            </Badge>
            <Badge variant={LIVE_DATA || isDemo ? 'success' : 'warning'} size="sm">
              {LIVE_DATA || isDemo
                ? (isAr ? 'بيانات مباشرة' : 'Live API')
                : (isAr ? 'بيانات تجريبية' : 'Sample Mode')}
            </Badge>
          </div>
        </CardBody>
      </Card>
    </div>
  );
}
