'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { format, formatDistance, formatDistanceToNow, isValid, parseISO } from 'date-fns';
import {
  AlertTriangle,
  CalendarClock,
  Check,
  CheckCheck,
  Droplets,
  ExternalLink,
  Fuel,
  RotateCcw,
  Search,
  SignalHigh,
  TrendingDown,
  X,
} from 'lucide-react';
import { AreaChart } from '@/components/charts';
import { useTranslation } from '@/components/providers/LanguageProvider';
import { ROUTES } from '@/lib/constants';
import { localizeDateString, type Language } from '@/lib/i18n';
import {
  Badge,
  Button,
  Card,
  DataTable,
  DateRangePicker,
  EmptyState,
  ErrorState,
  ExportReportButton,
  Input,
  Pagination,
  Select,
  Skeleton,
  Tooltip,
  toast,
  type BadgeVariant,
  type DataTableColumn,
  type SelectOption,
} from '@/components/ui';
import { useExport, type ExportColumn } from '@/hooks/useExport';
import type { ExportFormat } from '@/lib/reportExporter';
import { useSimulatedFetch } from '@/hooks/useSimulatedFetch';
import { API_CONFIG, api } from '@/services/api';
import { useAppStore } from '@/store/useAppStore';
import { cn } from '@/lib/utils';
import type { AlertItem, AlertType, TankKind, TimeSeriesDataPoint } from '@/types';
import {
  DEFAULT_DATE_RANGE,
  SNAPSHOT_TIME,
  LIVE_DATA,
  daysBetween,
  cairoTodayIso,
} from '@/lib/liveDefaults';
import { isDemoMode } from '@/lib/demoMode';
import { matchesSearch } from '@/lib/search';
import {
  MAJOR_TANK_COLOR,
  MINOR_TANK_COLOR,
  fetchTankCountByVehicle,
  hashSeed,
  matchesTankSearch,
} from '@/components/reports/dualTankReportUtils';

const PAGE_SIZE = 20;
const MOCK_SNAPSHOT_TIME = SNAPSHOT_TIME;

const ALL_ALERT_TYPES: AlertType[] = [
  'full_tank',
  'sudden_decrease',
  'low_level',
  'refuel',
  'mobile_plan_expiration',
  'mobile_data_limit',
];

interface AlertVisualMeta {
  variant: BadgeVariant;
  icon: React.ReactNode;
  cardAccent: string;
  chartColor: string;
}

const ALERT_VISUALS: Record<AlertType, AlertVisualMeta> = {
  full_tank: {
    variant: 'info',
    icon: <Droplets className="h-3.5 w-3.5" />,
    cardAccent: 'bg-primary-50 text-ocean-strong',
    chartColor: '#2A7EBD',
  },
  sudden_decrease: {
    variant: 'danger',
    icon: <TrendingDown className="h-3.5 w-3.5" />,
    cardAccent: 'bg-danger-light text-danger-dark',
    chartColor: '#C2413A',
  },
  low_level: {
    variant: 'warning',
    icon: <AlertTriangle className="h-3.5 w-3.5" />,
    cardAccent: 'bg-warning-light text-warning-dark',
    chartColor: '#C98A1B',
  },
  refuel: {
    variant: 'success',
    icon: <Fuel className="h-3.5 w-3.5" />,
    cardAccent: 'bg-success-light text-success-dark',
    chartColor: '#1E6A4C',
  },
  mobile_plan_expiration: {
    variant: 'warning',
    icon: <CalendarClock className="h-3.5 w-3.5" />,
    cardAccent: 'bg-[#F3EEFA] text-[#6B3FA0]',
    chartColor: '#7C3AED',
  },
  mobile_data_limit: {
    variant: 'danger',
    icon: <SignalHigh className="h-3.5 w-3.5" />,
    cardAccent: 'bg-[#ECEFFA] text-royal',
    chartColor: '#283A88',
  },
};

function formatRelativeTime(isoTimestamp: string, lang: Language): string {
  try {
    const parsed = parseISO(isoTimestamp);
    if (!isValid(parsed)) return isoTimestamp;
    const raw = API_CONFIG.USE_MOCK
      ? formatDistance(parsed, MOCK_SNAPSHOT_TIME, { addSuffix: true })
      : formatDistanceToNow(parsed, { addSuffix: true });
    if (lang === 'en') return raw;
    return raw
      .replace(/^about\s+/i, 'حوالي ')
      .replace(/^over\s+/i, 'أكثر من ')
      .replace(/^almost\s+/i, 'قرابة ')
      .replace(/^less than a minute ago$/i, 'منذ أقل من دقيقة')
      .replace(/^half a minute ago$/i, 'منذ نصف دقيقة')
      .replace(/in\s+(\d+)\s+seconds?/i, 'خلال $1 ثانية')
      .replace(/in\s+(\d+)\s+minutes?/i, 'خلال $1 دقيقة')
      .replace(/in\s+(\d+)\s+hours?/i, 'خلال $1 ساعة')
      .replace(/in\s+(\d+)\s+days?/i, 'خلال $1 يوم')
      .replace(/(\d+)\s+seconds?\s+ago/i, 'منذ $1 ثانية')
      .replace(/(\d+)\s+minutes?\s+ago/i, 'منذ $1 دقيقة')
      .replace(/(\d+)\s+hours?\s+ago/i, 'منذ $1 ساعة')
      .replace(/(\d+)\s+days?\s+ago/i, 'منذ $1 يوم')
      .replace(/(\d+)\s+months?\s+ago/i, 'منذ $1 شهر')
      .replace(/(\d+)\s+years?\s+ago/i, 'منذ $1 سنة')
      .replace(/^حوالي\s+منذ\s+/i, 'منذ حوالي ')
      .replace(/^أكثر من\s+منذ\s+/i, 'منذ أكثر من ')
      .replace(/^قرابة\s+منذ\s+/i, 'منذ قرابة ');
  } catch {
    return isoTimestamp;
  }
}

function formatExactTime(isoTimestamp: string, lang: Language): string {
  try {
    const parsed = parseISO(isoTimestamp);
    if (!isValid(parsed)) return isoTimestamp;
    return localizeDateString(format(parsed, 'dd MMM yyyy, HH:mm'), lang);
  } catch {
    return isoTimestamp;
  }
}

const ALERT_MESSAGES_AR: Record<string, string> = {
  'ALT-1001': 'تم رصد انخفاض غير طبيعي في الوقود بمقدار 28.4 لتر أثناء التوقف في مستودع بونه.',
  'ALT-1031':
    'انتهت صلاحية باقة بيانات شريحة SIM 8920-0145-8821 بتاريخ 31 مايو 2025. يلزم التجديد الفوري للحفاظ على اتصال GPS.',
  'ALT-1032':
    'وصلت شريحة SIM 8920-0145-7740 إلى 97% من حصة البيانات الشهرية (4.85 / 5.00 جيجابايت؛ المتبقي 154 ميجابايت).',
  'ALT-1002': 'انخفض مستوى الخزان إلى 14% (المتبقي 21 لتر)، أقل من حد 20%.',
  'ALT-1003': 'تم التزود بـ +92.5 لتر في محطة HPCL الطريق السريع NH48.',
  'ALT-1004': 'وصل خزان الوقود إلى سعة 100% (300 لتر).',
  'ALT-1005': 'تم رصد انخفاض مفاجئ بمقدار 34.0 لتر خلال 6 دقائق على طريق جايبور الدائري.',
  'ALT-1006': 'مستوى الوقود عند 12% (المتبقي 18 لتر)؛ يُنصح بالتزود الفوري بالوقود.',
  'ALT-1007': 'تم التزود بـ +54.0 لتر في محطة IndianOil للأسطول في جوروجرام.',
  'ALT-1008': 'تم رصد انخفاض غير مبرر في الوقود بمقدار 22.8 لتر بالقرب من ساحة سورات الصناعية.',
  'ALT-1009': 'تم ملء الخزان إلى سعة 100% (220 لتر).',
  'ALT-1010': 'مستوى الخزان أقل من الحد الأدنى: 16% (المتبقي 48 لتر).',
  'ALT-1011': 'تم التزود بـ +48.2 لتر في محطة BPCL السريعة في تشيناي.',
  'ALT-1012': 'احتمال سرقة وقود: انخفاض 31.5 لتر أثناء التوقف الليلي.',
  'ALT-1013': 'وصل الخزان إلى سعة 100% (180 لتر) بعد التزود في المستودع.',
  'ALT-1014': 'انخفض الوقود إلى 18% (المتبقي 36 لتر) على طريق هوسور.',
  'ALT-1015': 'تم التزود بـ +42.0 لتر في محطة Reliance في لكناو.',
  'ALT-1016': 'تم تسجيل انخفاض سريع في الوقود بمقدار 19.6 لتر والمحرك متوقف.',
  'ALT-1017': 'تحذير انخفاض الخزان: 15% (المتبقي 27 لتر) على الطريق الدائري بحيدر آباد.',
  'ALT-1018': 'تم التزود بـ +38.5 لتر في محطة Shell في بنغالورو.',
  'ALT-1019': 'خزان الوقود عند سعة 100% (120 لتر).',
  'ALT-1020': 'تم رصد انخفاض غير طبيعي بمقدار 24.1 لتر؛ تم الفحص للتأكد من قراءة الحساس.',
  'ALT-1021': 'وصل مستوى الخزان إلى 17% (المتبقي 15 لتر) في قطاع 62 بنويدا.',
  'ALT-1022': 'تم التزود بـ +145.0 لتر في ساحة Nayara Energy السريعة.',
  'ALT-1023': 'وصل الخزان إلى سعة 100% (260 لتر) بعد التزود المجدول.',
  'ALT-1024': 'انخفض الوقود دون الحد الأدنى: 13% (المتبقي 39 لتر).',
  'ALT-1025': 'تم تسجيل انخفاض مفاجئ بمقدار 26.0 لتر أثناء التوقف في هاوراه.',
  'ALT-1026': 'تم التزود بـ +132.0 لتر في محطة IOCL لممر الشحن.',
  'ALT-1027': 'وصل الخزان إلى سعة 100% (240 لتر).',
  'ALT-1028': 'مستوى الخزان عند 19% (المتبقي 41 لتر) على مسار الشحن مانيسار.',
  'ALT-1029': 'تم التزود بـ +160.0 لتر في محطة HPCL طريق أودايبور.',
  'ALT-1030': 'وصل الخزان إلى سعة 100% (110 لتر).',
  'ALT-1033':
    'تنتهي باقة بيانات شريحة SIM 8920-0145-3319 خلال يومين (02 يونيو 2025). يُرجى جدولة التجديد لتجنّب انقطاع التتبع.',
  'ALT-1034':
    'استهلكت شريحة SIM 8920-0145-5512 نسبة 100% من سعة البيانات (2.00 / 2.00 جيجابايت). تم تقييد سرعة التتبع.',
  'ALT-1035': 'تنتهي باقة بيانات شريحة SIM 8920-0145-4410 خلال 4 أيام (03 يونيو 2025).',
  'ALT-1036':
    'وصلت شريحة SIM 8920-0145-9024 إلى 90% من حصة البيانات الشهرية (1.80 / 2.00 جيجابايت؛ المتبقي 205 ميجابايت).',
  'ALT-1037':
    'باقة بيانات شريحة SIM 8920-0145-6192 تقترب من الانتهاء في 05 يونيو 2025 (التجديد قيد الانتظار).',
  'ALT-1038':
    'وصلت شريحة SIM 8920-0145-2287 إلى 86% من حصة البيانات الشهرية (4.30 / 5.00 جيجابايت؛ المتبقي 717 ميجابايت).',
  'ALT-1039': 'تنتهي باقة بيانات شريحة SIM 8920-0145-7038 بتاريخ 01 يونيو 2025 (متبقي يوم واحد).',
  'ALT-1040':
    'وصلت شريحة SIM 8920-0145-1904 إلى 92% من حد البيانات الشهري (920 ميجابايت / 1.00 جيجابايت)؛ تم تفعيل باقة إضافية.',
  'ALT-1041':
    'تنتهي باقة بيانات شريحة SIM 8920-0145-8450 بتاريخ 04 يونيو 2025؛ تم التحقق من التجديد التلقائي.',
  'ALT-1042':
    'وصلت شريحة SIM 8920-0145-6671 إلى 85% من حصة البيانات الشهرية (1.70 / 2.00 جيجابايت؛ المتبقي 307 ميجابايت).',
};

interface DualTankAlertItem extends AlertItem {
  tankType: TankKind;
  isSyntheticMinor?: boolean;
}

const TANK_ALERT_TYPES = new Set<AlertType>([
  'full_tank',
  'sudden_decrease',
  'low_level',
  'refuel',
]);

function getAlertMessage(item: AlertItem, lang: Language): string {
  if (lang === 'en') return item.message;
  const baseId = item.id.replace(/-MINOR$/, '');
  const arBase = ALERT_MESSAGES_AR[item.id] ?? ALERT_MESSAGES_AR[baseId];
  if (item.id.endsWith('-MINOR') && arBase) {
    return `الخزان الفرعي — ${arBase}`;
  }
  return arBase ?? item.message;
}

function buildMinorTimestamp(isoTimestamp: string, seed: number): string {
  try {
    const parsed = parseISO(isoTimestamp);
    if (!isValid(parsed)) return isoTimestamp;
    const shiftMinutes = 25 + (seed % 65);
    const shifted = new Date(parsed.getTime() - shiftMinutes * 60_000);
    // Keep on the same calendar day so date-range and trend alignment remain intact
    if (shifted.toISOString().slice(0, 10) !== isoTimestamp.slice(0, 10)) {
      return isoTimestamp;
    }
    return shifted.toISOString();
  } catch {
    return isoTimestamp;
  }
}

function buildDualTankAlerts(
  baseAlerts: AlertItem[],
  tankCountByVehicle: Map<string, 'single' | 'multi'>,
  isLive: boolean,
  localAckIds: Record<string, true>
): DualTankAlertItem[] {
  const result: DualTankAlertItem[] = [];
  const hasAnyExplicitMinor = baseAlerts.some((a) => a.tankType === 'minor');

  for (const item of baseAlerts) {
    if (item.tankType === 'major' || item.tankType === 'minor') {
      result.push({
        ...item,
        tankType: item.tankType,
      });
      continue;
    }

    result.push({
      ...item,
      tankType: 'major',
    });

    // In Demo / Sample mode, generate realistic secondary-tank alerts for two-tank vehicles
    if (!isLive && !hasAnyExplicitMinor && TANK_ALERT_TYPES.has(item.type)) {
      const configured = tankCountByVehicle.get(item.vehicleNo);
      const isMultiTank =
        configured !== undefined ? configured === 'multi' : hashSeed(item.vehicleNo) % 3 === 0;
      const seed = hashSeed(`${item.id}:${item.vehicleNo}`);
      if (isMultiTank && seed % 5 !== 0) {
        const minorId = `${item.id}-MINOR`;
        result.push({
          ...item,
          id: minorId,
          tankType: 'minor',
          isSyntheticMinor: true,
          timestamp: buildMinorTimestamp(item.timestamp, seed),
          status: localAckIds[minorId] ? 'acknowledged' : item.status,
          message: `Minor Tank — ${item.message}`,
        });
      }
    }
  }

  return result.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
}

function translateSeverity(severity: AlertItem['severity'], lang: Language): string {
  if (lang === 'en') return severity;
  if (severity === 'high') return 'مرتفعة';
  if (severity === 'medium') return 'متوسطة';
  return 'منخفضة';
}

function filterAlertsList(
  alerts: DualTankAlertItem[],
  dateRange: { start: string; end: string },
  typeFilter: string,
  statusFilter: string,
  searchQuery: string,
  lang: Language,
  tankFilter: string = 'all'
): DualTankAlertItem[] {
  const q = searchQuery.trim().toLowerCase();
  return alerts.filter((item) => {
    const itemDate = item.timestamp.slice(0, 10);
    if (itemDate < dateRange.start || itemDate > dateRange.end) return false;
    if (typeFilter !== 'all' && item.type !== typeFilter) return false;
    if (statusFilter !== 'all' && item.status !== statusFilter) return false;
    if (tankFilter !== 'all' && item.tankType !== tankFilter) return false;

    if (q) {
      const matchesVehicle = matchesSearch(q, item.vehicleNo);
      const matchesMessage =
        matchesSearch(q, item.message) || matchesSearch(q, getAlertMessage(item, lang));
      const matchesId = matchesSearch(q, item.id);
      const matchesTank = matchesTankSearch(q, item.tankType);
      if (!matchesVehicle && !matchesMessage && !matchesId && !matchesTank) return false;
    }
    return true;
  });
}

interface DualTankAlertCount {
  major: { total: number; active: number };
  minor: { total: number; active: number };
}

function computeDualTankCountsByType(
  items: DualTankAlertItem[]
): Record<AlertType, DualTankAlertCount> {
  const empty = (): DualTankAlertCount => ({
    major: { total: 0, active: 0 },
    minor: { total: 0, active: 0 },
  });
  const counts: Record<AlertType, DualTankAlertCount> = {
    full_tank: empty(),
    sudden_decrease: empty(),
    low_level: empty(),
    refuel: empty(),
    mobile_plan_expiration: empty(),
    mobile_data_limit: empty(),
  };
  items.forEach((a) => {
    const bucket = a.tankType === 'minor' ? counts[a.type].minor : counts[a.type].major;
    bucket.total += 1;
    if (a.status === 'unacknowledged') {
      bucket.active += 1;
    }
  });
  return counts;
}

interface AlertFilterBarProps {
  sectionLabel: string;
  ariaLabel: string;
  typeFilter: string;
  onTypeChange: (value: string) => void;
  typeOptions: SelectOption[];
  statusFilter: string;
  onStatusChange: (value: string) => void;
  statusOptions: SelectOption[];
  tankFilter?: string;
  onTankChange?: (value: string) => void;
  tankOptions?: SelectOption[];
  tankAriaLabel?: string;
  dateRange: { start: string; end: string };
  onDateRangeChange: (start: string, end: string) => void;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  hasActiveFilters: boolean;
  onReset: () => void;
  onExport: (format: ExportFormat, anchorEl?: HTMLElement | null) => void;
  exporting: boolean;
  exportedFormat: ExportFormat | null;
  exportDisabled: boolean;
  typeAriaLabel: string;
  statusAriaLabel: string;
  searchPlaceholder: string;
  resetLabel: string;
}

function AlertFilterBar({
  sectionLabel,
  ariaLabel,
  typeFilter,
  onTypeChange,
  typeOptions,
  statusFilter,
  onStatusChange,
  statusOptions,
  tankFilter,
  onTankChange,
  tankOptions,
  tankAriaLabel,
  dateRange,
  onDateRangeChange,
  searchQuery,
  onSearchChange,
  hasActiveFilters,
  onReset,
  onExport,
  exporting,
  exportedFormat,
  exportDisabled,
  typeAriaLabel,
  statusAriaLabel,
  searchPlaceholder,
  resetLabel,
}: AlertFilterBarProps) {
  return (
    <section
      aria-label={ariaLabel}
      className="space-y-3 rounded-card border border-line/80 bg-white p-4 shadow-card"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
          {sectionLabel}
        </span>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <Select
            aria-label={typeAriaLabel}
            value={typeFilter}
            onChange={(e) => onTypeChange(e.target.value)}
            options={typeOptions}
            wrapperClassName="w-full sm:w-52"
          />
          <Select
            aria-label={statusAriaLabel}
            value={statusFilter}
            onChange={(e) => onStatusChange(e.target.value)}
            options={statusOptions}
            wrapperClassName="w-full sm:w-44"
          />
          {tankOptions && onTankChange && tankFilter !== undefined ? (
            <Select
              aria-label={tankAriaLabel ?? 'Filter by tank'}
              value={tankFilter}
              onChange={(e) => onTankChange(e.target.value)}
              options={tankOptions}
              wrapperClassName="w-full sm:w-44"
            />
          ) : null}
          <DateRangePicker
            startDate={dateRange.start}
            endDate={dateRange.end}
            onChange={onDateRangeChange}
          />
          <Input
            aria-label={searchPlaceholder}
            placeholder={searchPlaceholder}
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            vehicleSuggestions
            leftIcon={<Search className="h-4 w-4" />}
            wrapperClassName="w-full sm:w-56"
          />
          {hasActiveFilters ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={onReset}
              leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
            >
              {resetLabel}
            </Button>
          ) : null}
        </div>

        <ExportReportButton
          onExport={onExport}
          exporting={exporting}
          exportedFormat={exportedFormat}
          disabled={exportDisabled}
        />
      </div>
    </section>
  );
}

export function AlertsView() {
  const { lang, isRTL, t } = useTranslation();
  const isAr = lang === 'ar';

  // ---- Independent filter state: Summary Cards ----
  const [cardTypeFilter, setCardTypeFilter] = useState<string>('all');
  const [cardStatusFilter, setCardStatusFilter] = useState<string>('all');
  const [cardDateRange, setCardDateRange] = useState(DEFAULT_DATE_RANGE);
  const [cardSearchQuery, setCardSearchQuery] = useState('');

  // ---- Independent filter state: Figures ----
  const [figureTypeFilter, setFigureTypeFilter] = useState<string>('all');
  const [figureStatusFilter, setFigureStatusFilter] = useState<string>('all');
  const [figureDateRange, setFigureDateRange] = useState(DEFAULT_DATE_RANGE);
  const [figureSearchQuery, setFigureSearchQuery] = useState('');

  // ---- Independent filter state: Table ----
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [tableTankFilter, setTableTankFilter] = useState<'all' | TankKind>('all');
  const [dateRange, setDateRange] = useState(DEFAULT_DATE_RANGE);
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [localAckIds, setLocalAckIds] = useState<Record<string, true>>({});
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);

  const isLive = LIVE_DATA && !isDemoMode();

  const tankFilterOptions = useMemo<SelectOption[]>(
    () => [
      { value: 'all', label: isAr ? 'جميع الخزانات' : 'All Tanks' },
      { value: 'major', label: t.liveMonitoring.majorTank },
      { value: 'minor', label: t.liveMonitoring.minorTank },
    ],
    [isAr, t]
  );

  const alertTypeOptions = useMemo(
    () => [
      { value: 'all', label: t.alerts.allAlertTypes },
      { value: 'full_tank', label: t.alerts.types.full_tank },
      { value: 'sudden_decrease', label: t.alerts.types.sudden_decrease },
      { value: 'low_level', label: t.alerts.types.low_level },
      { value: 'refuel', label: t.alerts.types.refuel },
      {
        value: 'mobile_plan_expiration',
        label: t.alerts.types.mobile_plan_expiration,
      },
      { value: 'mobile_data_limit', label: t.alerts.types.mobile_data_limit },
    ],
    [t]
  );

  const alertStatusOptions = useMemo(
    () => [
      { value: 'all', label: t.alerts.allStatuses },
      { value: 'unacknowledged', label: t.alerts.unacknowledged },
      { value: 'acknowledged', label: t.alerts.acknowledged },
    ],
    [t]
  );

  const storeAlerts = useAppStore((s) => s.alerts);
  const setAlertStatus = useAppStore((s) => s.setAlertStatus);
  const markAlertsAcknowledged = useAppStore((s) => s.markAlertsAcknowledged);
  const mergeExternalAlerts = useAppStore((s) => s.mergeExternalAlerts);
  const focusedRecord = useAppStore((s) => s.focusedRecord);
  const setFocusedRecord = useAppStore((s) => s.setFocusedRecord);

  const focusedAlertId = focusedRecord?.target === 'alert' ? focusedRecord.id : null;

  const { data, loading, error, refetch } = useSimulatedFetch(async () => {
    const [fetchedAlerts, tankCountByVehicle] = await Promise.all([
      api.getAlerts(),
      fetchTankCountByVehicle(),
    ]);
    return { fetchedAlerts, tankCountByVehicle };
  }, []);

  useEffect(() => {
    if (data?.fetchedAlerts && data.fetchedAlerts.length > 0) {
      mergeExternalAlerts(data.fetchedAlerts);
    }
  }, [data, mergeExternalAlerts]);

  const tankCountByVehicle = useMemo(
    () => data?.tankCountByVehicle ?? new Map<string, 'single' | 'multi'>(),
    [data]
  );

  const alerts = useMemo<DualTankAlertItem[]>(
    () => buildDualTankAlerts(storeAlerts, tankCountByVehicle, isLive, localAckIds),
    [storeAlerts, tankCountByVehicle, isLive, localAckIds]
  );

  const showFeedback = useCallback((msg: string) => {
    setFeedbackMessage(msg);
    toast.success(msg);
    setTimeout(() => {
      setFeedbackMessage((current) => (current === msg ? null : current));
    }, 3000);
  }, []);

  const handleAcknowledge = useCallback(
    (alertId: string, vehicleNo: string) => {
      if (alertId.endsWith('-MINOR')) {
        setLocalAckIds((prev) => ({ ...prev, [alertId]: true }));
      } else {
        setAlertStatus(alertId, 'acknowledged');
      }
      showFeedback(`${t.alerts.ackSingleToast} ${vehicleNo}`);
    },
    [setAlertStatus, showFeedback, t]
  );

  const handleAcknowledgeAllVisible = () => {
    const unack = filteredAlerts.filter((a) => a.status === 'unacknowledged');
    if (unack.length === 0) return;

    const storeIds = unack.filter((a) => !a.isSyntheticMinor).map((a) => a.id);
    const minorIds = unack.filter((a) => a.isSyntheticMinor).map((a) => a.id);
    if (storeIds.length > 0) markAlertsAcknowledged(storeIds);
    if (minorIds.length > 0) {
      setLocalAckIds((prev) => {
        const next = { ...prev };
        minorIds.forEach((id) => {
          next[id] = true;
        });
        return next;
      });
    }
    showFeedback(t.alerts.ackAllToast);
  };

  const toggleExpand = useCallback((id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  }, []);

  // ---- Summary Cards derived data ----
  const cardScopedAlerts = useMemo(
    () => filterAlertsList(alerts, cardDateRange, 'all', cardStatusFilter, cardSearchQuery, lang),
    [alerts, cardDateRange, cardStatusFilter, cardSearchQuery, lang]
  );

  const cardCountsByType = useMemo(
    () => computeDualTankCountsByType(cardScopedAlerts),
    [cardScopedAlerts]
  );

  // ---- Figures derived data ----
  const figureFilteredAlerts = useMemo(
    () =>
      filterAlertsList(
        alerts,
        figureDateRange,
        figureTypeFilter,
        figureStatusFilter,
        figureSearchQuery,
        lang
      ),
    [alerts, figureDateRange, figureTypeFilter, figureStatusFilter, figureSearchQuery, lang]
  );

  const figureCountsByType = useMemo(
    () => computeDualTankCountsByType(figureFilteredAlerts),
    [figureFilteredAlerts]
  );

  const alertTrendSeries = useMemo(() => {
    // live data: every day of the chosen dates (days without alerts are 0, not skipped)
    const today = cairoTodayIso();
    const uniqueDates = isLive
      ? daysBetween(
          figureDateRange.start,
          figureDateRange.end && figureDateRange.end < today ? figureDateRange.end : today
        )
      : Array.from(new Set(figureFilteredAlerts.map((a) => a.timestamp.slice(0, 10)))).sort(
          (a, b) => a.localeCompare(b)
        );

    const major: Record<AlertType, TimeSeriesDataPoint[]> = {
      full_tank: [],
      sudden_decrease: [],
      low_level: [],
      refuel: [],
      mobile_plan_expiration: [],
      mobile_data_limit: [],
    };
    const minor: Record<AlertType, TimeSeriesDataPoint[]> = {
      full_tank: [],
      sudden_decrease: [],
      low_level: [],
      refuel: [],
      mobile_plan_expiration: [],
      mobile_data_limit: [],
    };

    ALL_ALERT_TYPES.forEach((type) => {
      const majorByDate = new Map<string, number>();
      const minorByDate = new Map<string, number>();
      figureFilteredAlerts.forEach((item) => {
        if (item.type !== type) return;
        const d = item.timestamp.slice(0, 10);
        if (item.tankType === 'minor') {
          minorByDate.set(d, (minorByDate.get(d) ?? 0) + 1);
        } else {
          majorByDate.set(d, (majorByDate.get(d) ?? 0) + 1);
        }
      });
      major[type] = uniqueDates.map((date) => ({
        date,
        value: majorByDate.get(date) ?? 0,
      }));
      minor[type] = uniqueDates.map((date) => ({
        date,
        value: minorByDate.get(date) ?? 0,
      }));
    });

    return { major, minor };
  }, [figureFilteredAlerts, figureDateRange, isLive]);

  const visibleFigureTypes = useMemo<AlertType[]>(
    () => (figureTypeFilter === 'all' ? ALL_ALERT_TYPES : [figureTypeFilter as AlertType]),
    [figureTypeFilter]
  );

  // (the alerts of the chosen dates, like the table - not of all time)
  const unacknowledgedCount = useMemo(
    () =>
      filterAlertsList(alerts, dateRange, 'all', 'all', '', lang).filter(
        (a) => a.status === 'unacknowledged'
      ).length,
    [alerts, dateRange, lang]
  );

  // ---- Table derived data ----
  const filteredAlerts = useMemo(
    () =>
      filterAlertsList(
        alerts,
        dateRange,
        typeFilter,
        statusFilter,
        searchQuery,
        lang,
        tableTankFilter
      ),
    [alerts, dateRange, typeFilter, statusFilter, searchQuery, lang, tableTankFilter]
  );

  const hasActiveCardFilters =
    cardTypeFilter !== 'all' ||
    cardStatusFilter !== 'all' ||
    cardDateRange.start !== DEFAULT_DATE_RANGE.start ||
    cardDateRange.end !== DEFAULT_DATE_RANGE.end ||
    cardSearchQuery.trim() !== '';

  const hasActiveFigureFilters =
    figureTypeFilter !== 'all' ||
    figureStatusFilter !== 'all' ||
    figureDateRange.start !== DEFAULT_DATE_RANGE.start ||
    figureDateRange.end !== DEFAULT_DATE_RANGE.end ||
    figureSearchQuery.trim() !== '';

  const hasActiveTableFilters =
    typeFilter !== 'all' ||
    statusFilter !== 'all' ||
    tableTankFilter !== 'all' ||
    dateRange.start !== DEFAULT_DATE_RANGE.start ||
    dateRange.end !== DEFAULT_DATE_RANGE.end ||
    searchQuery.trim() !== '';

  const handleResetCardFilters = () => {
    setCardTypeFilter('all');
    setCardStatusFilter('all');
    setCardDateRange(DEFAULT_DATE_RANGE);
    setCardSearchQuery('');
  };

  const handleResetFigureFilters = () => {
    setFigureTypeFilter('all');
    setFigureStatusFilter('all');
    setFigureDateRange(DEFAULT_DATE_RANGE);
    setFigureSearchQuery('');
  };

  const handleResetTableFilters = () => {
    setTypeFilter('all');
    setStatusFilter('all');
    setTableTankFilter('all');
    setDateRange(DEFAULT_DATE_RANGE);
    setSearchQuery('');
  };

  useEffect(() => {
    setCurrentPage(1);
  }, [typeFilter, statusFilter, tableTankFilter, dateRange.start, dateRange.end, searchQuery]);

  // Auto-locate focused alert when arriving from Leak Report or Refuel Report
  useEffect(() => {
    if (!focusedAlertId || alerts.length === 0) return;
    const idxInFiltered = filteredAlerts.findIndex((a) => a.id === focusedAlertId);
    if (idxInFiltered >= 0) {
      const targetPage = Math.floor(idxInFiltered / PAGE_SIZE) + 1;
      setCurrentPage(targetPage);
    } else {
      // Clear restrictive table filters so the linked alert becomes visible
      setTypeFilter('all');
      setStatusFilter('all');
      setTableTankFilter('all');
      setDateRange(DEFAULT_DATE_RANGE);
      setSearchQuery('');
    }
  }, [focusedAlertId, alerts.length, filteredAlerts]);

  const totalPages = Math.max(1, Math.ceil(filteredAlerts.length / PAGE_SIZE));
  const paginatedAlerts = useMemo(() => {
    const startIdx = (currentPage - 1) * PAGE_SIZE;
    return filteredAlerts.slice(startIdx, startIdx + PAGE_SIZE);
  }, [filteredAlerts, currentPage]);

  const exportColumns = useMemo<ExportColumn<DualTankAlertItem>[]>(
    () => [
      { key: 'id', header: isAr ? 'معرّف التنبيه' : 'Alert ID' },
      {
        key: 'type',
        header: t.alerts.cols.alertType,
        format: (val) => t.alerts.types[val as AlertType] ?? String(val),
      },
      { key: 'vehicleNo', header: t.alerts.cols.vehicle },
      {
        key: 'tankType',
        header: t.liveMonitoring.tankColumn,
        format: (val) =>
          val === 'minor' ? t.liveMonitoring.minorTank : t.liveMonitoring.majorTank,
      },
      {
        key: 'severity',
        header: isAr ? 'الخطورة' : 'Severity',
        format: (val) => translateSeverity(val as AlertItem['severity'], lang),
      },
      {
        key: 'message',
        header: t.alerts.cols.message,
        format: (_val, row) => getAlertMessage(row, lang),
      },
      { key: 'timestamp', header: t.alerts.cols.timestamp },
      {
        key: 'status',
        header: t.alerts.cols.status,
        format: (val) =>
          val === 'unacknowledged' ? t.alerts.unacknowledged : t.alerts.acknowledged,
      },
    ],
    [isAr, lang, t]
  );

  const cardExportRows = useMemo(
    () =>
      cardTypeFilter === 'all'
        ? cardScopedAlerts
        : cardScopedAlerts.filter((a) => a.type === cardTypeFilter),
    [cardScopedAlerts, cardTypeFilter]
  );

  const cardsExport = useExport(
    cardExportRows,
    `fuel-alerts-cards-${cardDateRange.start}_to_${cardDateRange.end}`,
    exportColumns,
    { reportTitle: t.nav.alerts, sectionKind: 'cards' }
  );

  const figuresExport = useExport(
    figureFilteredAlerts,
    `fuel-alerts-figures-${figureDateRange.start}_to_${figureDateRange.end}`,
    exportColumns,
    { reportTitle: t.nav.alerts, sectionKind: 'figures' }
  );

  const tableExport = useExport(
    filteredAlerts,
    `fuel-alerts-report-${dateRange.start}_to_${dateRange.end}`,
    exportColumns,
    { reportTitle: t.nav.alerts, sectionKind: 'table' }
  );

  const columns = useMemo<DataTableColumn<DualTankAlertItem>[]>(
    () => [
      {
        key: 'type',
        header: t.alerts.cols.alertType,
        sortable: true,
        render: (val, row) => {
          const typeKey = val as AlertType;
          const visual = ALERT_VISUALS[typeKey];
          const label = t.alerts.types[typeKey];
          return (
            <Badge
              variant={visual.variant}
              icon={visual.icon}
              aria-label={`${label}, ${translateSeverity(row.severity, lang)}`}
            >
              {label}
            </Badge>
          );
        },
      },
      {
        key: 'vehicleNo',
        header: t.alerts.cols.vehicle,
        sortable: true,
        render: (val) => (
          <span className="font-mono text-xs font-semibold text-ink">{String(val)}</span>
        ),
      },
      {
        key: 'tankType',
        header: t.liveMonitoring.tankColumn,
        sortable: true,
        render: (val) => {
          const isMinor = val === 'minor';
          return (
            <span
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold',
                isMinor
                  ? 'border-amber-300/70 bg-amber-50 text-amber-800'
                  : 'border-ocean/25 bg-primary-50 text-ocean-strong'
              )}
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: isMinor ? MINOR_TANK_COLOR : MAJOR_TANK_COLOR }}
                aria-hidden="true"
              />
              {isMinor ? t.liveMonitoring.minorTank : t.liveMonitoring.majorTank}
            </span>
          );
        },
      },
      {
        key: 'message',
        header: t.alerts.cols.message,
        className: 'whitespace-normal max-w-sm',
        render: (_val, row) => {
          const text = getAlertMessage(row, lang);
          const isExpanded = Boolean(expandedIds[row.id]);
          const isLong = text.length > 62;
          return (
            <div className="text-xs leading-relaxed text-ink">
              <span>{isLong && !isExpanded ? `${text.slice(0, 62)}...` : text}</span>
              {isLong ? (
                <button
                  type="button"
                  onClick={() => toggleExpand(row.id)}
                  className="ms-1.5 font-semibold text-ocean-strong hover:text-royal hover:underline"
                >
                  {isExpanded ? t.alerts.less : t.alerts.more}
                </button>
              ) : null}
            </div>
          );
        },
      },
      {
        key: 'timestamp',
        header: t.alerts.cols.timestamp,
        sortable: true,
        render: (val) => {
          const iso = String(val);
          return (
            <Tooltip content={formatExactTime(iso, lang)} position={isRTL ? 'right' : 'left'}>
              <span className="cursor-help text-xs text-ink-muted">
                {formatRelativeTime(iso, lang)}
              </span>
            </Tooltip>
          );
        },
      },
      {
        key: 'status',
        header: t.alerts.cols.status,
        sortable: true,
        render: (val) =>
          val === 'unacknowledged' ? (
            <Badge variant="info" dot pulse>
              {t.alerts.unacknowledged}
            </Badge>
          ) : (
            <Badge variant="neutral">{t.alerts.acknowledged}</Badge>
          ),
      },
      {
        key: 'action',
        header: t.alerts.cols.action,
        align: 'right',
        render: (_val, row) => (
          <div className="flex flex-wrap items-center justify-end gap-2">
            {row.type === 'sudden_decrease' && row.linkedLeakId ? (
              <Link
                href={ROUTES.LEAK_REPORT}
                onClick={() => setFocusedRecord({ target: 'leak', id: row.linkedLeakId! })}
                className="inline-flex items-center gap-1 rounded-lg border border-danger/30 bg-danger-light/50 px-2.5 py-1 text-[11px] font-semibold text-danger-dark transition-colors hover:border-danger hover:bg-danger-light"
              >
                <span>{isAr ? 'تقرير التسريبات' : 'Leak Report'}</span>
                <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
              </Link>
            ) : null}

            {row.type === 'refuel' && row.linkedRefuelId ? (
              <Link
                href={ROUTES.REFUEL_REPORT}
                onClick={() =>
                  setFocusedRecord({
                    target: 'refuel',
                    id: row.linkedRefuelId!,
                  })
                }
                className="inline-flex items-center gap-1 rounded-lg border border-ocean/30 bg-primary-50 px-2.5 py-1 text-[11px] font-semibold text-ocean-strong transition-colors hover:border-ocean hover:bg-primary-100"
              >
                <span>{isAr ? 'تقرير التزود' : 'Refuel Report'}</span>
                <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
              </Link>
            ) : null}

            {row.status === 'unacknowledged' ? (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => handleAcknowledge(row.id, row.vehicleNo)}
                aria-label={`${t.alerts.acknowledge} ${row.vehicleNo}`}
                leftIcon={<Check className="h-3.5 w-3.5" />}
              >
                {t.alerts.acknowledge}
              </Button>
            ) : (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-ink-muted">
                <CheckCheck className="h-3.5 w-3.5 text-success-dark" aria-hidden="true" />
                {t.alerts.reviewed}
              </span>
            )}
          </div>
        ),
      },
    ],
    [expandedIds, handleAcknowledge, toggleExpand, setFocusedRecord, isAr, isRTL, lang, t]
  );

  const visibleUnackCount = useMemo(
    () => filteredAlerts.filter((a) => a.status === 'unacknowledged').length,
    [filteredAlerts]
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="text-xl font-bold text-ink">{t.alerts.title}</h2>
              {!loading ? (
                <Badge
                  variant={unacknowledgedCount > 0 ? 'danger' : 'success'}
                  dot
                  pulse={unacknowledgedCount > 0}
                >
                  {unacknowledgedCount} {t.alerts.unacknowledgedBadge}
                </Badge>
              ) : null}
            </div>
            <p className="mt-1 text-sm text-ink-muted">{t.alerts.subtitle}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {visibleUnackCount > 0 ? (
            <Button
              variant="secondary"
              size="sm"
              onClick={handleAcknowledgeAllVisible}
              leftIcon={<CheckCheck className="h-4 w-4" />}
            >
              {t.alerts.acknowledgeVisible} ({visibleUnackCount})
            </Button>
          ) : null}
        </div>
      </div>

      {feedbackMessage ? (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center gap-2 rounded-card border border-success/30 bg-success-light px-4 py-2.5 text-sm font-medium text-success-dark animate-fadeIn"
        >
          <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{feedbackMessage}</span>
        </div>
      ) : null}

      {/* ================= Section 1: Summary Cards + Independent Controls ================= */}
      <div data-export-section="cards" className="space-y-4">
        <AlertFilterBar
          sectionLabel={isAr ? 'عناصر تحكم بطاقات الملخص' : 'Summary Cards Controls'}
          ariaLabel={
            isAr ? 'فلاتر وتصدير بطاقات ملخص التنبيهات' : 'Alert summary cards filters and export'
          }
          typeFilter={cardTypeFilter}
          onTypeChange={setCardTypeFilter}
          typeOptions={alertTypeOptions}
          statusFilter={cardStatusFilter}
          onStatusChange={setCardStatusFilter}
          statusOptions={alertStatusOptions}
          dateRange={cardDateRange}
          onDateRangeChange={(start, end) => setCardDateRange({ start, end })}
          searchQuery={cardSearchQuery}
          onSearchChange={setCardSearchQuery}
          hasActiveFilters={hasActiveCardFilters}
          onReset={handleResetCardFilters}
          onExport={cardsExport.exportByFormat}
          exporting={cardsExport.exporting}
          exportedFormat={cardsExport.exportedFormat}
          exportDisabled={loading || cardExportRows.length === 0}
          typeAriaLabel={t.alerts.allAlertTypes}
          statusAriaLabel={t.alerts.allStatuses}
          searchPlaceholder={t.alerts.searchPlaceholder}
          resetLabel={t.common.reset}
        />

        <div className="flex flex-wrap items-center gap-3 px-0.5 text-xs">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-ocean/25 bg-primary-50 px-2.5 py-0.5 font-semibold text-ocean-strong">
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: MAJOR_TANK_COLOR }}
              aria-hidden="true"
            />
            {t.liveMonitoring.majorTank}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/70 bg-amber-50 px-2.5 py-0.5 font-semibold text-amber-800">
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: MINOR_TANK_COLOR }}
              aria-hidden="true"
            />
            {t.liveMonitoring.minorTank}
          </span>
        </div>

        <section
          aria-label={isAr ? 'عدد التنبيهات حسب النوع' : 'Alert counts by type'}
          className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3"
        >
          {ALL_ALERT_TYPES.map((type) => {
            const visual = ALERT_VISUALS[type];
            const isSelected = cardTypeFilter === type;
            const isDimmed = cardTypeFilter !== 'all' && !isSelected;
            const stats = cardCountsByType[type];
            return (
              <button
                key={type}
                type="button"
                onClick={() => setCardTypeFilter((prev) => (prev === type ? 'all' : type))}
                aria-pressed={isSelected}
                className={cn(
                  'flex flex-col justify-between gap-3 rounded-card border bg-white p-4 text-start shadow-card transition-all duration-150 hover:shadow-card-hover',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ocean',
                  isSelected ? 'border-ocean ring-1 ring-ocean/30' : 'border-line/80',
                  isDimmed && 'opacity-60 hover:opacity-100'
                )}
              >
                <div className="flex w-full items-start justify-between gap-3">
                  <p className="truncate text-xs font-semibold uppercase tracking-wide text-ink-muted">
                    {t.alerts.types[type]}
                  </p>
                  <span
                    aria-hidden="true"
                    className={cn(
                      'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl',
                      visual.cardAccent
                    )}
                  >
                    {visual.icon}
                  </span>
                </div>

                <div className="w-full space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-ocean/25 bg-primary-50 px-2 py-0.5 text-[11px] font-semibold text-ocean-strong">
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: MAJOR_TANK_COLOR }}
                        aria-hidden="true"
                      />
                      {t.liveMonitoring.majorTank}
                    </span>
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-xl font-bold text-ink">{stats.major.total}</span>
                      <span className="text-[11px] font-medium text-ink-muted">
                        ({stats.major.active} {t.alerts.activeLabel})
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 border-t border-line/60 pt-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/70 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: MINOR_TANK_COLOR }}
                        aria-hidden="true"
                      />
                      {t.liveMonitoring.minorTank}
                    </span>
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-base font-bold text-ink">{stats.minor.total}</span>
                      <span className="text-[11px] font-medium text-ink-muted">
                        ({stats.minor.active} {t.alerts.activeLabel})
                      </span>
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </section>
      </div>

      {/* ================= Section 2: Alert Activity Figures + Independent Controls ================= */}
      <div data-export-section="figures" className="space-y-4">
        <AlertFilterBar
          sectionLabel={isAr ? 'عناصر تحكم الرسوم البيانية' : 'Figures Controls'}
          ariaLabel={
            isAr ? 'فلاتر وتصدير الرسوم البيانية للتنبيهات' : 'Alert figures filters and export'
          }
          typeFilter={figureTypeFilter}
          onTypeChange={setFigureTypeFilter}
          typeOptions={alertTypeOptions}
          statusFilter={figureStatusFilter}
          onStatusChange={setFigureStatusFilter}
          statusOptions={alertStatusOptions}
          dateRange={figureDateRange}
          onDateRangeChange={(start, end) => setFigureDateRange({ start, end })}
          searchQuery={figureSearchQuery}
          onSearchChange={setFigureSearchQuery}
          hasActiveFilters={hasActiveFigureFilters}
          onReset={handleResetFigureFilters}
          onExport={figuresExport.exportByFormat}
          exporting={figuresExport.exporting}
          exportedFormat={figuresExport.exportedFormat}
          exportDisabled={loading || figureFilteredAlerts.length === 0}
          typeAriaLabel={t.alerts.allAlertTypes}
          statusAriaLabel={t.alerts.allStatuses}
          searchPlaceholder={t.alerts.searchPlaceholder}
          resetLabel={t.common.reset}
        />

        <section aria-label={t.alerts.figuresTitle} className="space-y-3">
          <div>
            <h3 className="text-base font-semibold text-ink">{t.alerts.figuresTitle}</h3>
            <p className="text-xs text-ink-muted">{t.alerts.figuresSubtitle}</p>
          </div>
          <div
            className={cn(
              'grid grid-cols-1 gap-6',
              visibleFigureTypes.length > 1 && 'md:grid-cols-2 xl:grid-cols-3'
            )}
          >
            {visibleFigureTypes.map((type) => {
              const stats = figureCountsByType[type];
              return (
                <AreaChart
                  key={type}
                  title={t.alerts.types[type]}
                  subtitle={`${t.liveMonitoring.majorTank}: ${stats.major.total} (${stats.major.active} ${t.alerts.activeLabel}) · ${t.liveMonitoring.minorTank}: ${stats.minor.total} (${stats.minor.active} ${t.alerts.activeLabel})`}
                  data={alertTrendSeries.major[type]}
                  color={MAJOR_TANK_COLOR}
                  seriesLabel={t.liveMonitoring.majorTank}
                  secondaryData={alertTrendSeries.minor[type]}
                  secondaryColor={MINOR_TANK_COLOR}
                  secondaryLabel={t.liveMonitoring.minorTank}
                  valueType="count"
                  showTimeframeToggle={false}
                  loading={loading}
                />
              );
            })}
          </div>
        </section>
      </div>

      {/* ================= Section 3: Alerts Table + Independent Controls ================= */}
      <div data-export-section="table" className="space-y-4">
        <AlertFilterBar
          sectionLabel={isAr ? 'عناصر تحكم جدول التنبيهات' : 'Table Controls'}
          ariaLabel={isAr ? 'فلاتر وتصدير جدول التنبيهات' : 'Alert table filters and export'}
          typeFilter={typeFilter}
          onTypeChange={setTypeFilter}
          typeOptions={alertTypeOptions}
          statusFilter={statusFilter}
          onStatusChange={setStatusFilter}
          statusOptions={alertStatusOptions}
          tankFilter={tableTankFilter}
          onTankChange={(val) => setTableTankFilter(val as 'all' | TankKind)}
          tankOptions={tankFilterOptions}
          tankAriaLabel={isAr ? 'تصفية حسب نوع الخزان' : 'Filter by tank type'}
          dateRange={dateRange}
          onDateRangeChange={(start, end) => setDateRange({ start, end })}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          hasActiveFilters={hasActiveTableFilters}
          onReset={handleResetTableFilters}
          onExport={tableExport.exportByFormat}
          exporting={tableExport.exporting}
          exportedFormat={tableExport.exportedFormat}
          exportDisabled={loading || filteredAlerts.length === 0}
          typeAriaLabel={t.alerts.allAlertTypes}
          statusAriaLabel={t.alerts.allStatuses}
          searchPlaceholder={t.alerts.searchPlaceholder}
          resetLabel={t.common.reset}
        />

        {focusedAlertId ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-ocean/30 bg-primary-50/70 px-4 py-2.5 text-xs text-ink">
            <span className="font-medium">
              {isAr ? `عرض التنبيه المرتبط: ` : `Viewing linked alert: `}
              <strong className="font-mono text-ocean-strong">{focusedAlertId}</strong>
            </span>
            <button
              type="button"
              onClick={() => setFocusedRecord(null)}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 font-semibold text-ocean-strong transition-colors hover:bg-primary-100"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isAr ? 'إلغاء التمييز' : 'Clear highlight'}</span>
            </button>
          </div>
        ) : null}

        <Card noPadding>
          {loading ? (
            <Skeleton variant="table-row" count={10} />
          ) : error ? (
            <ErrorState
              title={t.alerts.loadError}
              message={error}
              onRetry={refetch}
              className="border-0 shadow-none"
            />
          ) : (
            <>
              <div className="hidden md:block">
                <DataTable
                  columns={columns}
                  data={paginatedAlerts}
                  rowKey={(row) => row.id}
                  rowClassName={(row) =>
                    row.id === focusedAlertId
                      ? 'bg-primary-50/85 ring-1 ring-inset ring-ocean/40'
                      : row.tankType === 'minor'
                        ? 'bg-amber-50/35 hover:bg-amber-50/65'
                        : row.status === 'unacknowledged'
                          ? 'bg-primary-50/35'
                          : ''
                  }
                  caption={t.alerts.title}
                  emptyMessage={t.alerts.emptyMessage}
                />
              </div>

              <div className="divide-y divide-line/70 md:hidden">
                {paginatedAlerts.length === 0 ? (
                  <EmptyState compact title={t.alerts.emptyTitle} message={t.alerts.emptyMessage} />
                ) : (
                  paginatedAlerts.map((item) => {
                    const visual = ALERT_VISUALS[item.type];
                    const isMinor = item.tankType === 'minor';
                    return (
                      <div
                        key={item.id}
                        className={cn(
                          'space-y-2.5 p-4',
                          item.id === focusedAlertId
                            ? 'bg-primary-50/85 ring-1 ring-inset ring-ocean/40'
                            : isMinor
                              ? 'bg-amber-50/35'
                              : item.status === 'unacknowledged' && 'bg-primary-50/30'
                        )}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Badge variant={visual.variant} icon={visual.icon} size="sm">
                              {t.alerts.types[item.type]}
                            </Badge>
                            <span
                              className={cn(
                                'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold',
                                isMinor
                                  ? 'border-amber-300/70 bg-amber-50 text-amber-800'
                                  : 'border-ocean/25 bg-primary-50 text-ocean-strong'
                              )}
                            >
                              <span
                                className="h-1.5 w-1.5 rounded-full"
                                style={{
                                  backgroundColor: isMinor ? MINOR_TANK_COLOR : MAJOR_TANK_COLOR,
                                }}
                                aria-hidden="true"
                              />
                              {isMinor ? t.liveMonitoring.minorTank : t.liveMonitoring.majorTank}
                            </span>
                          </div>
                          <span className="font-mono text-xs font-bold text-ink">
                            {item.vehicleNo}
                          </span>
                        </div>

                        <p className="text-xs leading-relaxed text-ink">
                          {getAlertMessage(item, lang)}
                        </p>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                          <span className="text-[11px] text-ink-muted">
                            {formatRelativeTime(item.timestamp, lang)} &middot;{' '}
                            {formatExactTime(item.timestamp, lang)}
                          </span>

                          <div className="flex flex-wrap items-center gap-2">
                            {item.type === 'sudden_decrease' && item.linkedLeakId ? (
                              <Link
                                href={ROUTES.LEAK_REPORT}
                                onClick={() =>
                                  setFocusedRecord({
                                    target: 'leak',
                                    id: item.linkedLeakId!,
                                  })
                                }
                                className="inline-flex items-center gap-1 rounded-lg border border-danger/30 bg-danger-light/50 px-2.5 py-1 text-[11px] font-semibold text-danger-dark transition-colors hover:border-danger hover:bg-danger-light"
                              >
                                <span>{isAr ? 'تقرير التسريبات' : 'Leak Report'}</span>
                                <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                              </Link>
                            ) : null}

                            {item.type === 'refuel' && item.linkedRefuelId ? (
                              <Link
                                href={ROUTES.REFUEL_REPORT}
                                onClick={() =>
                                  setFocusedRecord({
                                    target: 'refuel',
                                    id: item.linkedRefuelId!,
                                  })
                                }
                                className="inline-flex items-center gap-1 rounded-lg border border-ocean/30 bg-primary-50 px-2.5 py-1 text-[11px] font-semibold text-ocean-strong transition-colors hover:border-ocean hover:bg-primary-100"
                              >
                                <span>{isAr ? 'تقرير التزود' : 'Refuel Report'}</span>
                                <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                              </Link>
                            ) : null}

                            {item.status === 'unacknowledged' ? (
                              <Button
                                variant="secondary"
                                size="sm"
                                onClick={() => handleAcknowledge(item.id, item.vehicleNo)}
                                leftIcon={<Check className="h-3.5 w-3.5" />}
                              >
                                {t.alerts.acknowledge}
                              </Button>
                            ) : (
                              <Badge variant="neutral" size="sm">
                                {t.alerts.acknowledged}
                              </Badge>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </>
          )}

          {!loading && !error && filteredAlerts.length > 0 ? (
            <Card.Footer className="bg-offwhite/60">
              <Pagination
                currentPage={currentPage}
                totalPages={totalPages}
                totalItems={filteredAlerts.length}
                pageSize={PAGE_SIZE}
                onPageChange={setCurrentPage}
                className="w-full"
              />
            </Card.Footer>
          ) : null}
        </Card>
      </div>
    </div>
  );
}
