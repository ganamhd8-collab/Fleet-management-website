'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { format, isValid, parseISO } from 'date-fns';
import {
  AlertTriangle,
  Banknote,
  Bell,
  CheckCircle2,
  Cpu,
  Droplets,
  ExternalLink,
  MapPin,
  RotateCcw,
  Search,
  ShieldAlert,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { AreaChart } from '@/components/charts';
import {
  Badge,
  Button,
  Card,
  DataTable,
  DateRangePicker,
  ErrorState,
  ExportReportButton,
  Input,
  Pagination,
  Select,
  Skeleton,
  Tooltip,
  toast,
  type DataTableColumn,
  type SelectOption,
} from '@/components/ui';
import { useTranslation } from '@/components/providers/LanguageProvider';
import { useExport, type ExportColumn } from '@/hooks/useExport';
import { useSimulatedFetch } from '@/hooks/useSimulatedFetch';
import { ROUTES } from '@/lib/constants';
import {
  localizeDateString,
  translateFleetGroup,
  translateGroupOption,
  type Language,
} from '@/lib/i18n';
import type { ExportFormat } from '@/lib/reportExporter';
import { cn, formatEgp, formatNumber } from '@/lib/utils';
import { api } from '@/services/api';
import { useAppStore } from '@/store/useAppStore';
import type {
  LeakIncidentRow,
  LeakResolutionStatus,
  TankKind,
  TimeSeriesDataPoint,
} from '@/types';
import { DEFAULT_DATE_RANGE, LIVE_DATA, daysBetween, cairoTodayIso } from '@/lib/liveDefaults';
import { isDemoMode } from '@/lib/demoMode';
import { matchesSearch } from '@/lib/search';
import {
  MAJOR_TANK_COLOR,
  MINOR_TANK_COLOR,
  fetchTankCountByVehicle,
  hashSeed,
  matchesTankSearch,
} from './dualTankReportUtils';

const PAGE_SIZE = 10;

const VEHICLE_GROUP_VALUES = [
  'all',
  'Heavy Vehicles',
  'Light Vehicles',
  'Group A',
  'Group B',
] as const;

function formatIncidentTimestamp(iso: string, lang: Language): string {
  try {
    const parsed = parseISO(iso);
    if (!isValid(parsed)) return iso;
    return localizeDateString(format(parsed, 'dd MMM yyyy, hh:mm a'), lang);
  } catch {
    return iso;
  }
}

function translateLeakLevel(sev: string, isAr: boolean): string {
  if (!isAr) return sev.charAt(0).toUpperCase() + sev.slice(1);
  if (sev === 'high') return 'مرتفع';
  if (sev === 'medium') return 'متوسط';
  return 'منخفض';
}

function translateLeakStatus(status: LeakResolutionStatus, isAr: boolean): string {
  if (!isAr) return status.charAt(0).toUpperCase() + status.slice(1);
  if (status === 'resolved') return 'تمت المعالجة';
  if (status === 'investigating') return 'قيد التحقيق';
  return 'غير معالَج';
}

interface DualTankLeakRow extends LeakIncidentRow {
  tankType: TankKind;
  isSyntheticMinor?: boolean;
}

interface LeakKpiSummary {
  totalLeakedVolume: number;
  totalEvents: number;
  totalLeakCostEgp: number;
  activeUnresolvedCount: number;
  highSeverityCount: number;
}

function aggregateLeakKpis(rows: DualTankLeakRow[]): LeakKpiSummary {
  const totalLeakedVolume = rows.reduce((sum, r) => sum + r.volumeLostLiters, 0);
  const totalEvents = rows.length;
  const totalLeakCostEgp = rows.reduce((sum, r) => sum + r.estimatedLossEgp, 0);
  const activeUnresolvedCount = rows.filter((r) => r.resolutionStatus !== 'resolved').length;
  const highSeverityCount = rows.filter((r) => r.severity === 'high').length;
  return {
    totalLeakedVolume,
    totalEvents,
    totalLeakCostEgp,
    activeUnresolvedCount,
    highSeverityCount,
  };
}

function buildMinorLeakTimestamp(iso: string, seed: number): string {
  try {
    const parsed = parseISO(iso);
    if (!isValid(parsed)) return iso;
    const shifted = new Date(parsed.getTime() - (22 + (seed % 55)) * 60_000);
    if (shifted.toISOString().slice(0, 10) !== iso.slice(0, 10)) return iso;
    return shifted.toISOString();
  } catch {
    return iso;
  }
}

function buildDualTankLeakRows(
  rows: LeakIncidentRow[],
  tankCountByVehicle: Map<string, 'single' | 'multi'>,
  isLive: boolean,
  localMinorResolved: Record<string, boolean>
): DualTankLeakRow[] {
  const expanded: DualTankLeakRow[] = [];
  const hasAnyExplicitMinor = rows.some((r) => r.tankType === 'minor');

  for (const row of rows) {
    if (row.tankType === 'major' || row.tankType === 'minor') {
      expanded.push({ ...row, tankType: row.tankType });
      continue;
    }

    expanded.push({ ...row, tankType: 'major' });

    if (!isLive && !hasAnyExplicitMinor) {
      const configured = tankCountByVehicle.get(row.vehicleNo);
      const isMultiTank =
        configured !== undefined ? configured === 'multi' : row.fleetGroup === 'Heavy Vehicles';
      const seed = hashSeed(`${row.id}:${row.vehicleNo}`);
      if (isMultiTank && seed % 4 !== 0) {
        const factor = 0.35 + (seed % 14) * 0.01;
        const minorId = `${row.id}-MINOR`;
        const volumeLostLiters = Number(Math.max(2, row.volumeLostLiters * factor).toFixed(1));
        const unitPrice =
          row.volumeLostLiters > 0 ? row.estimatedLossEgp / row.volumeLostLiters : 15.5;
        const estimatedLossEgp = Math.round(volumeLostLiters * unitPrice);
        const dropRateLitersPerMin = Number(
          Math.max(0.5, row.dropRateLitersPerMin * (0.65 + (seed % 5) * 0.05)).toFixed(1)
        );
        const override = localMinorResolved[minorId];
        const resolutionStatus: LeakResolutionStatus =
          override === true ? 'resolved' : override === false ? 'unresolved' : row.resolutionStatus;

        expanded.push({
          ...row,
          id: minorId,
          tankType: 'minor',
          isSyntheticMinor: true,
          timestamp: buildMinorLeakTimestamp(row.timestamp, seed),
          volumeLostLiters,
          estimatedLossEgp,
          dropRateLitersPerMin,
          notes: `Minor Tank — ${row.notes}`,
          linkedAlertId: row.linkedAlertId ? `${row.linkedAlertId}-MINOR` : undefined,
          resolutionStatus,
        });
      }
    }
  }

  return expanded.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
}

function buildLeakVehicleOptions(
  incidents: DualTankLeakRow[],
  selectedGroup: string,
  allVehiclesLabel: string,
  allInGroupLabel: string,
  lang: Language
): SelectOption[] {
  const pool =
    selectedGroup === 'all' ? incidents : incidents.filter((r) => r.fleetGroup === selectedGroup);
  const names = Array.from(new Set(pool.map((r) => r.vehicleNo))).sort();
  return [
    {
      value: 'all',
      label:
        selectedGroup === 'all'
          ? allVehiclesLabel
          : `${allInGroupLabel} ${translateFleetGroup(selectedGroup, lang)}`,
    },
    ...names.map((v) => ({ value: v, label: v })),
  ];
}

function filterLeakRows(
  incidents: DualTankLeakRow[],
  dateRange: { start: string; end: string },
  selectedSeverity: string,
  selectedStatus: string,
  selectedGroup: string,
  selectedVehicle: string,
  searchQuery: string,
  lang: Language,
  tankFilter: string = 'all'
): DualTankLeakRow[] {
  const q = searchQuery.trim().toLowerCase();
  return incidents.filter((row) => {
    if (row.date < dateRange.start || row.date > dateRange.end) return false;
    if (selectedSeverity !== 'all' && row.severity !== selectedSeverity) return false;
    if (selectedStatus === 'active' && row.resolutionStatus === 'resolved') return false;
    if (
      selectedStatus !== 'all' &&
      selectedStatus !== 'active' &&
      row.resolutionStatus !== selectedStatus
    ) {
      return false;
    }
    if (selectedGroup !== 'all' && row.fleetGroup !== selectedGroup) return false;
    if (selectedVehicle !== 'all' && row.vehicleNo !== selectedVehicle) return false;
    if (tankFilter !== 'all' && row.tankType !== tankFilter) return false;
    if (q) {
      const matches =
        matchesSearch(q, row.id) ||
        matchesSearch(q, row.vehicleNo) ||
        matchesSearch(q, row.fleetGroup) ||
        matchesSearch(q, translateFleetGroup(row.fleetGroup, lang)) ||
        matchesSearch(q, row.location) ||
        matchesSearch(q, row.notes) ||
        matchesSearch(q, row.linkedAlertId) ||
        matchesTankSearch(q, row.tankType);
      if (!matches) return false;
    }
    return true;
  });
}

interface LeakFilterExportBarProps {
  sectionLabel: string;
  ariaLabel: string;
  matchCount: number;
  dateRange: { start: string; end: string };
  onDateRangeChange: (start: string, end: string) => void;
  selectedSeverity: string;
  onSeverityChange: (severity: string) => void;
  leakLevelOptions: SelectOption[];
  selectedStatus: string;
  onStatusChange: (status: string) => void;
  statusOptions: SelectOption[];
  selectedGroup?: string;
  onGroupChange?: (group: string) => void;
  groupOptions?: SelectOption[];
  selectedVehicle: string;
  onVehicleChange: (vehicle: string) => void;
  vehicleOptions: SelectOption[];
  selectedTank?: string;
  onTankChange?: (tank: string) => void;
  tankOptions?: SelectOption[];
  searchQuery: string;
  onSearchChange: (value: string) => void;
  hasActiveFilters: boolean;
  onReset: () => void;
  onExport: (format: ExportFormat, anchorEl?: HTMLElement | null) => void;
  exporting: boolean;
  exportedFormat: ExportFormat | null;
  exportDisabled: boolean;
  isAr: boolean;
  resetLabel: string;
}

function LeakFilterExportBar({
  sectionLabel,
  ariaLabel,
  matchCount,
  dateRange,
  onDateRangeChange,
  selectedSeverity,
  onSeverityChange,
  leakLevelOptions,
  selectedStatus,
  onStatusChange,
  statusOptions,
  selectedVehicle,
  onVehicleChange,
  vehicleOptions,
  selectedTank,
  onTankChange,
  tankOptions,
  searchQuery,
  onSearchChange,
  hasActiveFilters,
  onReset,
  onExport,
  exporting,
  exportedFormat,
  exportDisabled,
  isAr,
  resetLabel,
}: LeakFilterExportBarProps) {
  const matchCountLabel = isAr
    ? `${formatNumber(matchCount, 0)} ${matchCount === 1 ? 'حادثة' : 'حوادث'}`
    : `${formatNumber(matchCount, 0)} ${matchCount === 1 ? 'incident' : 'incidents'}`;
  const hasTankSelect = Boolean(tankOptions && onTankChange && selectedTank !== undefined);

  return (
    <section
      aria-label={ariaLabel}
      className="rounded-card border border-line/80 bg-white p-4 shadow-card"
    >
      {/* Top Header Row: Section Title + Match Pill + Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line/60 pb-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary-50 text-ocean-strong">
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
          <span className="text-xs font-semibold uppercase tracking-wider text-ink">
            {sectionLabel}
          </span>
          <Badge variant="neutral" size="sm">
            {matchCountLabel}
          </Badge>
        </div>

        <div className="flex flex-wrap items-center gap-2">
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

          <ExportReportButton
            onExport={onExport}
            exporting={exporting}
            exportedFormat={exportedFormat}
            disabled={exportDisabled}
            size="sm"
            showJson
          />
        </div>
      </div>

      {/* Row 1: Date Range + Full-Width Search */}
      <div className="mt-3 flex flex-col gap-2.5 lg:flex-row lg:items-center">
        <DateRangePicker
          startDate={dateRange.start}
          endDate={dateRange.end}
          onChange={onDateRangeChange}
          className="shrink-0"
        />

        <Input
          aria-label={isAr ? 'بحث في حوادث التسريب' : 'Search leak incidents'}
          placeholder={
            isAr ? 'ابحث بالمركبة أو الموقع أو الملاحظات...' : 'Search vehicle, location, notes...'
          }
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          vehicleSuggestions
          leftIcon={<Search className="h-4 w-4" />}
          wrapperClassName="w-full lg:flex-1"
        />
      </div>

      {/* Row 2: Balanced Filter Grid */}
      <div
        className={cn(
          'mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2',
          hasTankSelect ? 'lg:grid-cols-4' : 'lg:grid-cols-3'
        )}
      >
        <Select
          aria-label={isAr ? 'تصفية حسب مستوى التسريب' : 'Filter by leak level'}
          value={selectedSeverity}
          onChange={(e) => onSeverityChange(e.target.value)}
          options={leakLevelOptions}
          wrapperClassName="w-full"
        />

        <Select
          aria-label={isAr ? 'تصفية حسب حالة المعالجة' : 'Filter by resolution status'}
          value={selectedStatus}
          onChange={(e) => onStatusChange(e.target.value)}
          options={statusOptions}
          wrapperClassName="w-full"
        />

        <Select
          aria-label={isAr ? 'تصفية حسب مركبة محددة' : 'Filter by specific vehicle'}
          value={selectedVehicle}
          onChange={(e) => onVehicleChange(e.target.value)}
          options={vehicleOptions}
          wrapperClassName="w-full"
        />

        {hasTankSelect ? (
          <Select
            aria-label={isAr ? 'تصفية حسب نوع الخزان' : 'Filter by tank type'}
            value={selectedTank!}
            onChange={(e) => onTankChange!(e.target.value)}
            options={tankOptions!}
            wrapperClassName="w-full"
          />
        ) : null}
      </div>
    </section>
  );
}

export function LeakReportView() {
  const { lang, t } = useTranslation();
  const isAr = lang === 'ar';

  // ---- Independent state: Summary Cards ----
  const [cardDateRange, setCardDateRange] = useState(DEFAULT_DATE_RANGE);
  const [cardSeverity, setCardSeverity] = useState('all');
  const [cardStatus, setCardStatus] = useState('all');
  const [cardGroup, setCardGroup] = useState('all');
  const [cardVehicle, setCardVehicle] = useState('all');
  const [cardSearch, setCardSearch] = useState('');

  // ---- Independent state: Figures ----
  const [figureDateRange, setFigureDateRange] = useState(DEFAULT_DATE_RANGE);
  const [figureSeverity, setFigureSeverity] = useState('all');
  const [figureStatus, setFigureStatus] = useState('all');
  const [figureGroup, setFigureGroup] = useState('all');
  const [figureVehicle, setFigureVehicle] = useState('all');
  const [figureSearch, setFigureSearch] = useState('');

  // ---- Independent state: Table ----
  const [tableDateRange, setTableDateRange] = useState(DEFAULT_DATE_RANGE);
  const [tableSeverity, setTableSeverity] = useState('all');
  const [tableStatus, setTableStatus] = useState('all');
  const [tableGroup, setTableGroup] = useState('all');
  const [tableVehicle, setTableVehicle] = useState('all');
  const [tableTankFilter, setTableTankFilter] = useState<'all' | TankKind>('all');
  const [tableSearch, setTableSearch] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [localMinorResolved, setLocalMinorResolved] = useState<Record<string, boolean>>({});

  const isLive = LIVE_DATA && !isDemoMode();

  const tankFilterOptions = useMemo<SelectOption[]>(
    () => [
      { value: 'all', label: isAr ? 'جميع الخزانات' : 'All Tanks' },
      { value: 'major', label: t.liveMonitoring.majorTank },
      { value: 'minor', label: t.liveMonitoring.minorTank },
    ],
    [isAr, t]
  );

  const storeIncidents = useAppStore((s) => s.leakIncidents);
  const setLeakAcknowledged = useAppStore((s) => s.setLeakAcknowledged);
  const focusedRecord = useAppStore((s) => s.focusedRecord);
  const setFocusedRecord = useAppStore((s) => s.setFocusedRecord);

  const focusedLeakId = focusedRecord?.target === 'leak' ? focusedRecord.id : null;

  const { data: fetchedData, loading, error, refetch } = useSimulatedFetch(async () => {
    const [, tankCountByVehicle] = await Promise.all([
      api.getLeakReport(),
      fetchTankCountByVehicle(),
    ]);
    return { tankCountByVehicle };
  }, []);

  const tankCountByVehicle = useMemo(
    () => fetchedData?.tankCountByVehicle ?? new Map<string, 'single' | 'multi'>(),
    [fetchedData]
  );

  const incidents = useMemo<DualTankLeakRow[]>(
    () => buildDualTankLeakRows(storeIncidents, tankCountByVehicle, isLive, localMinorResolved),
    [storeIncidents, tankCountByVehicle, isLive, localMinorResolved]
  );

  const handleToggleLeakAck = React.useCallback(
    (row: DualTankLeakRow, nextChecked: boolean) => {
      if (row.isSyntheticMinor) {
        setLocalMinorResolved((prev) => ({ ...prev, [row.id]: nextChecked }));
      } else {
        setLeakAcknowledged(row.id, nextChecked);
      }
    },
    [setLeakAcknowledged]
  );

  const leakLevelOptions = useMemo<SelectOption[]>(
    () => [
      {
        value: 'all',
        label: isAr ? 'جميع مستويات التسريب' : 'All Leak Levels',
      },
      { value: 'high', label: isAr ? 'مستوى تسريب مرتفع' : 'High Leak Level' },
      {
        value: 'medium',
        label: isAr ? 'مستوى تسريب متوسط' : 'Medium Leak Level',
      },
      { value: 'low', label: isAr ? 'مستوى تسريب منخفض' : 'Low Leak Level' },
    ],
    [isAr]
  );

  const statusOptions = useMemo<SelectOption[]>(
    () => [
      { value: 'all', label: isAr ? 'جميع الحالات' : 'All Statuses' },
      {
        value: 'active',
        label: isAr ? 'نشط / غير معالَج' : 'Active / Unresolved',
      },
      {
        value: 'unresolved',
        label: isAr ? 'غير معالَج فقط' : 'Unresolved Only',
      },
      { value: 'investigating', label: isAr ? 'قيد التحقيق' : 'Investigating' },
      { value: 'resolved', label: isAr ? 'تمت المعالجة' : 'Resolved' },
    ],
    [isAr]
  );

  const vehicleGroupOptions = useMemo<SelectOption[]>(
    () =>
      VEHICLE_GROUP_VALUES.map((value) => ({
        value,
        label: translateGroupOption(value, lang),
      })),
    [lang]
  );

  const exportColumns = useMemo<ExportColumn<DualTankLeakRow>[]>(
    () => [
      { key: 'id', header: isAr ? 'رقم الحدث' : 'Event ID' },
      { key: 'timestamp', header: isAr ? 'التاريخ والوقت' : 'Timestamp' },
      { key: 'vehicleNo', header: isAr ? 'المركبة' : 'Vehicle' },
      {
        key: 'tankType',
        header: t.liveMonitoring.tankColumn,
        format: (val) =>
          val === 'minor' ? t.liveMonitoring.minorTank : t.liveMonitoring.majorTank,
      },
      {
        key: 'fleetGroup',
        header: isAr ? 'مجموعة المركبات' : 'Vehicle Group',
        format: (val) => translateFleetGroup(String(val), lang),
      },
      { key: 'location', header: isAr ? 'الموقع' : 'Location' },
      {
        key: 'severity',
        header: isAr ? 'مستوى التسريب' : 'Leak Level',
        format: (val) => (isAr ? translateLeakLevel(String(val), true) : String(val).toUpperCase()),
      },
      {
        key: 'dropRateLitersPerMin',
        header: isAr ? 'معدل الانخفاض (لتر/دقيقة)' : 'Drop Rate (L/min)',
        format: (val) => Number(val).toFixed(1),
      },
      {
        key: 'volumeLostLiters',
        header: isAr ? 'الكمية المفقودة (لتر)' : 'Volume Lost (Ltr)',
        format: (val) => Number(val).toFixed(1),
      },
      {
        key: 'estimatedLossEgp',
        header: isAr ? 'إجمالي تكلفة التسريب (ج.م)' : 'Total Leak Cost (EGP)',
      },
      {
        key: 'detectionSource',
        header: isAr ? 'طريقة الاكتشاف' : 'Detection Method',
        format: (val) =>
          val === 'ml_sidecar'
            ? isAr
              ? 'ذكاء اصطناعي / ML'
              : 'ML / Sidecar'
            : isAr
              ? 'قواعد تلقائية'
              : 'Rule-Based',
      },
      {
        key: 'resolutionStatus',
        header: isAr ? 'حالة المعالجة' : 'Resolution Status',
        format: (val) => translateLeakStatus(String(val) as LeakResolutionStatus, isAr),
      },
      {
        key: 'linkedAlertId',
        header: isAr ? 'معرّف التنبيه المرتبط' : 'Linked Alert ID',
        format: (val) => (val ? String(val) : '—'),
      },
      { key: 'notes', header: isAr ? 'الملاحظات' : 'Notes' },
    ],
    [isAr, lang, t]
  );

  // ---- Summary Cards Derived Data ----
  const cardVehicleOptions = useMemo(
    () =>
      buildLeakVehicleOptions(
        incidents,
        cardGroup,
        t.common.allVehicles,
        t.common.allInGroup,
        lang
      ),
    [incidents, cardGroup, lang, t]
  );

  const cardRows = useMemo(
    () =>
      filterLeakRows(
        incidents,
        cardDateRange,
        cardSeverity,
        cardStatus,
        cardGroup,
        cardVehicle,
        cardSearch,
        lang
      ),
    [incidents, cardDateRange, cardSeverity, cardStatus, cardGroup, cardVehicle, cardSearch, lang]
  );

  const majorKpis = useMemo(
    () => aggregateLeakKpis(cardRows.filter((r) => r.tankType === 'major')),
    [cardRows]
  );
  const minorKpis = useMemo(
    () => aggregateLeakKpis(cardRows.filter((r) => r.tankType === 'minor')),
    [cardRows]
  );

  // ---- Figures Derived Data ----
  const figureVehicleOptions = useMemo(
    () =>
      buildLeakVehicleOptions(
        incidents,
        figureGroup,
        t.common.allVehicles,
        t.common.allInGroup,
        lang
      ),
    [incidents, figureGroup, lang, t]
  );

  const figureRows = useMemo(
    () =>
      filterLeakRows(
        incidents,
        figureDateRange,
        figureSeverity,
        figureStatus,
        figureGroup,
        figureVehicle,
        figureSearch,
        lang
      ),
    [
      incidents,
      figureDateRange,
      figureSeverity,
      figureStatus,
      figureGroup,
      figureVehicle,
      figureSearch,
      lang,
    ]
  );

  const chartSeries = useMemo(() => {
    const majorByDate = new Map<
      string,
      { volumeLostLiters: number; costEgp: number; events: number }
    >();
    const minorByDate = new Map<
      string,
      { volumeLostLiters: number; costEgp: number; events: number }
    >();
    const dateSet = new Set<string>();

    for (const row of figureRows) {
      dateSet.add(row.date);
      const map = row.tankType === 'minor' ? minorByDate : majorByDate;
      const existing = map.get(row.date) ?? { volumeLostLiters: 0, costEgp: 0, events: 0 };
      existing.volumeLostLiters += row.volumeLostLiters;
      existing.costEgp += row.estimatedLossEgp;
      existing.events += 1;
      map.set(row.date, existing);
    }

    // days without an event are 0 (else the line joins the event days as if every day had them)
    if (isLive) {
      const today = cairoTodayIso();
      const end = figureDateRange.end && figureDateRange.end < today ? figureDateRange.end : today;
      for (const day of daysBetween(figureDateRange.start, end)) {
        dateSet.add(day);
      }
    }
    const sortedDates = Array.from(dateSet).sort((a, b) => a.localeCompare(b));
    const empty = { volumeLostLiters: 0, costEgp: 0, events: 0 };
    const buildSeries = (
      map: Map<string, { volumeLostLiters: number; costEgp: number; events: number }>
    ) => ({
      volume: sortedDates.map<TimeSeriesDataPoint>((date) => ({
        date,
        value: Number((map.get(date) ?? empty).volumeLostLiters.toFixed(1)),
      })),
      events: sortedDates.map<TimeSeriesDataPoint>((date) => ({
        date,
        value: (map.get(date) ?? empty).events,
      })),
      cost: sortedDates.map<TimeSeriesDataPoint>((date) => ({
        date,
        value: Math.round((map.get(date) ?? empty).costEgp),
      })),
    });

    return {
      major: buildSeries(majorByDate),
      minor: buildSeries(minorByDate),
    };
  }, [figureRows, figureDateRange, isLive]);

  // ---- Table Derived Data ----
  const tableVehicleOptions = useMemo(
    () =>
      buildLeakVehicleOptions(
        incidents,
        tableGroup,
        t.common.allVehicles,
        t.common.allInGroup,
        lang
      ),
    [incidents, tableGroup, lang, t]
  );

  const tableRows = useMemo(
    () =>
      filterLeakRows(
        incidents,
        tableDateRange,
        tableSeverity,
        tableStatus,
        tableGroup,
        tableVehicle,
        tableSearch,
        lang,
        tableTankFilter
      ),
    [
      incidents,
      tableDateRange,
      tableSeverity,
      tableStatus,
      tableGroup,
      tableVehicle,
      tableSearch,
      lang,
      tableTankFilter,
    ]
  );

  useEffect(() => {
    setCurrentPage(1);
  }, [
    tableDateRange.start,
    tableDateRange.end,
    tableSeverity,
    tableStatus,
    tableGroup,
    tableVehicle,
    tableTankFilter,
    tableSearch,
  ]);

  // Auto-locate focused leak incident when arriving from Fuel Alerts (Sudden Decrease)
  useEffect(() => {
    if (!focusedLeakId || incidents.length === 0) return;
    const idxInTable = tableRows.findIndex((r) => r.id === focusedLeakId);
    if (idxInTable >= 0) {
      setCurrentPage(Math.floor(idxInTable / PAGE_SIZE) + 1);
    } else {
      setTableDateRange(DEFAULT_DATE_RANGE);
      setTableSeverity('all');
      setTableStatus('all');
      setTableGroup('all');
      setTableVehicle('all');
      setTableTankFilter('all');
      setTableSearch('');
    }
  }, [focusedLeakId, incidents.length, tableRows]);

  const totalPages = Math.max(1, Math.ceil(tableRows.length / PAGE_SIZE));
  const paginatedRows = useMemo(() => {
    const startIdx = (currentPage - 1) * PAGE_SIZE;
    return tableRows.slice(startIdx, startIdx + PAGE_SIZE);
  }, [tableRows, currentPage]);

  // ---- Independent Exports ----
  const cardsExport = useExport(
    cardRows,
    `leak-cards-${cardDateRange.start}_to_${cardDateRange.end}`,
    exportColumns,
    { reportTitle: t.nav.leakReport, sectionKind: 'cards' }
  );
  const figuresExport = useExport(
    figureRows,
    `leak-figures-${figureDateRange.start}_to_${figureDateRange.end}`,
    exportColumns,
    { reportTitle: t.nav.leakReport, sectionKind: 'figures' }
  );
  const tableExport = useExport(
    tableRows,
    `leak-report-${tableDateRange.start}_to_${tableDateRange.end}`,
    exportColumns,
    { reportTitle: t.nav.leakReport, sectionKind: 'table' }
  );

  // ---- Handlers & Active Checks ----
  const handleCardGroupChange = (group: string) => {
    setCardGroup(group);
    setCardVehicle('all');
  };
  const handleResetCardFilters = () => {
    setCardDateRange(DEFAULT_DATE_RANGE);
    setCardSeverity('all');
    setCardStatus('all');
    setCardGroup('all');
    setCardVehicle('all');
    setCardSearch('');
  };
  const hasActiveCardFilters =
    cardDateRange.start !== DEFAULT_DATE_RANGE.start ||
    cardDateRange.end !== DEFAULT_DATE_RANGE.end ||
    cardSeverity !== 'all' ||
    cardStatus !== 'all' ||
    cardGroup !== 'all' ||
    cardVehicle !== 'all' ||
    cardSearch.trim() !== '';

  const handleFigureGroupChange = (group: string) => {
    setFigureGroup(group);
    setFigureVehicle('all');
  };
  const handleResetFigureFilters = () => {
    setFigureDateRange(DEFAULT_DATE_RANGE);
    setFigureSeverity('all');
    setFigureStatus('all');
    setFigureGroup('all');
    setFigureVehicle('all');
    setFigureSearch('');
  };
  const hasActiveFigureFilters =
    figureDateRange.start !== DEFAULT_DATE_RANGE.start ||
    figureDateRange.end !== DEFAULT_DATE_RANGE.end ||
    figureSeverity !== 'all' ||
    figureStatus !== 'all' ||
    figureGroup !== 'all' ||
    figureVehicle !== 'all' ||
    figureSearch.trim() !== '';

  const handleTableGroupChange = (group: string) => {
    setTableGroup(group);
    setTableVehicle('all');
  };
  const handleResetTableFilters = () => {
    setTableDateRange(DEFAULT_DATE_RANGE);
    setTableSeverity('all');
    setTableStatus('all');
    setTableGroup('all');
    setTableVehicle('all');
    setTableTankFilter('all');
    setTableSearch('');
  };
  const hasActiveTableFilters =
    tableDateRange.start !== DEFAULT_DATE_RANGE.start ||
    tableDateRange.end !== DEFAULT_DATE_RANGE.end ||
    tableSeverity !== 'all' ||
    tableStatus !== 'all' ||
    tableGroup !== 'all' ||
    tableVehicle !== 'all' ||
    tableTankFilter !== 'all' ||
    tableSearch.trim() !== '';

  const handleMarkResolved = (row: DualTankLeakRow) => {
    handleToggleLeakAck(row, true);
    toast.success(
      isAr
        ? `تمت مراجعة ومعالجة حادثة التسريب ${row.id} (${row.vehicleNo}) ومزامنة التنبيه المرتبط.`
        : `Leak incident ${row.id} (${row.vehicleNo}) marked as acknowledged & resolved (synced with Fuel Alerts).`
    );
  };

  const columns = useMemo<DataTableColumn<DualTankLeakRow>[]>(
    () => [
      {
        key: 'timestamp',
        header: isAr ? 'التاريخ والوقت' : 'Timestamp',
        sortable: true,
        render: (val, row) => (
          <div>
            <span className="whitespace-nowrap text-xs font-semibold text-ink">
              {formatIncidentTimestamp(String(val), lang)}
            </span>
            <p className="font-mono text-[11px] text-ink-muted">{row.id}</p>
          </div>
        ),
      },
      {
        key: 'vehicleNo',
        header: isAr ? 'المركبة' : 'Vehicle',
        sortable: true,
        render: (val, row) => (
          <div>
            <span className="font-mono text-xs font-semibold text-ink">{String(val)}</span>
            <div className="mt-0.5">
              <Badge variant="neutral" size="sm">
                {translateFleetGroup(row.fleetGroup, lang)}
              </Badge>
            </div>
          </div>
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
        key: 'location',
        header: isAr ? 'الموقع' : 'Location',
        sortable: true,
        render: (val, row) => (
          <Tooltip
            content={
              isAr
                ? `انخفاض ${formatNumber(row.volumeLostLiters, 1)} لتر بمعدل ${row.dropRateLitersPerMin.toFixed(1)} لتر/دقيقة (${row.confidencePercent}% ثقة)`
                : row.notes
            }
            position="top"
          >
            <div className="max-w-[220px] cursor-help">
              <p className="flex items-center gap-1 truncate text-xs font-medium text-ink">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-danger" aria-hidden="true" />
                <span className="truncate">{String(val)}</span>
              </p>
              <p className="mt-0.5 truncate text-[11px] text-ink-muted">
                {isAr
                  ? `انخفاض ${formatNumber(row.volumeLostLiters, 1)} لتر — ثقة ${row.confidencePercent}%`
                  : row.notes}
              </p>
            </div>
          </Tooltip>
        ),
      },
      {
        key: 'severity',
        header: isAr ? 'مستوى التسريب' : 'Leak Level',
        sortable: true,
        render: (val) => {
          const sev = String(val);
          const variant = sev === 'high' ? 'danger' : sev === 'medium' ? 'warning' : 'info';
          return (
            <Badge variant={variant} size="sm" dot pulse={sev === 'high'}>
              {translateLeakLevel(sev, isAr)}
            </Badge>
          );
        },
      },
      {
        key: 'volumeLostLiters',
        header: isAr ? 'معدل الانخفاض / الكمية المفقودة' : 'Drop Rate / Volume Lost',
        align: 'right',
        sortable: true,
        render: (val, row) => (
          <div className="text-end">
            <span className="font-semibold text-danger-dark">
              -{formatNumber(Number(val), 1)} {t.common.ltr}
            </span>
            <p className="text-[11px] text-ink-muted">
              {row.dropRateLitersPerMin.toFixed(1)} {isAr ? 'لتر/دقيقة' : 'L/min'}
            </p>
          </div>
        ),
      },
      {
        key: 'estimatedLossEgp',
        header: isAr ? 'الخسارة المقدّرة' : 'Estimated Loss',
        align: 'right',
        sortable: true,
        render: (val) => (
          <span className="font-semibold text-ink">{formatEgp(Number(val), 0, lang)}</span>
        ),
      },
      {
        key: 'detectionSource',
        header: isAr ? 'الاكتشاف' : 'Detection',
        sortable: true,
        render: (val, row) =>
          val === 'ml_sidecar' ? (
            <Badge variant="info" size="sm" icon={<Cpu className="h-3 w-3" />}>
              {isAr ? 'ذكاء اصطناعي / ML' : 'ML / Sidecar'} ({row.confidencePercent}%)
            </Badge>
          ) : (
            <Badge variant="warning" size="sm" icon={<ShieldAlert className="h-3 w-3" />}>
              {isAr ? 'قواعد تلقائية' : 'Rule-Based'} ({row.confidencePercent}%)
            </Badge>
          ),
      },
      {
        key: 'linkedAlertId',
        header: isAr ? 'تنبيه الانخفاض المفاجئ' : 'Sudden Decrease Alert',
        render: (_val, row) => {
          const isAcknowledged = row.resolutionStatus === 'resolved';

          return (
            <div className="space-y-1.5">
              <label className="inline-flex cursor-pointer items-center gap-2 select-none">
                <input
                  type="checkbox"
                  checked={isAcknowledged}
                  onChange={(e) => {
                    const nextChecked = e.target.checked;
                    handleToggleLeakAck(row, nextChecked);
                    toast.success(
                      nextChecked
                        ? isAr
                          ? `تمت مراجعة حادثة التسريب ${row.id} (${row.vehicleNo}) ومزامنة تنبيه الوقود.`
                          : `Leak ${row.id} (${row.vehicleNo}) marked as acknowledged & synced with Fuel Alerts.`
                        : isAr
                          ? `تمت إعادة حادثة التسريب ${row.id} (${row.vehicleNo}) إلى «غير مراجَع».`
                          : `Leak ${row.id} (${row.vehicleNo}) marked as unacknowledged in Leak Report & Fuel Alerts.`
                    );
                  }}
                  aria-label={
                    isAr ? `مراجعة حادثة التسريب ${row.id}` : `Acknowledge leak incident ${row.id}`
                  }
                  className="h-4 w-4 cursor-pointer rounded border-line text-ocean-strong accent-ocean-strong focus:ring-2 focus:ring-ocean focus:ring-offset-1"
                />
                {isAcknowledged ? (
                  <Badge variant="success" size="sm">
                    {t.alerts.acknowledged}
                  </Badge>
                ) : (
                  <Badge variant="danger" size="sm" dot pulse>
                    {t.alerts.unacknowledged}
                  </Badge>
                )}
              </label>

              {row.linkedAlertId ? (
                <div>
                  <Link
                    href={ROUTES.ALERTS}
                    onClick={() =>
                      setFocusedRecord({
                        target: 'alert',
                        id: row.linkedAlertId!,
                      })
                    }
                    className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-ocean-strong transition-colors hover:text-royal hover:underline"
                  >
                    <Bell className="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span>{row.linkedAlertId}</span>
                    <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                  </Link>
                </div>
              ) : null}
            </div>
          );
        },
      },
      {
        key: 'resolutionStatus',
        header: isAr ? 'حالة المعالجة' : 'Resolution Status',
        sortable: true,
        render: (val, row) => {
          const status = String(val) as LeakResolutionStatus;
          if (status === 'resolved') {
            return (
              <Badge variant="success" size="sm" icon={<CheckCircle2 className="h-3 w-3" />}>
                {translateLeakStatus(status, isAr)}
              </Badge>
            );
          }
          return (
            <div className="flex items-center gap-2">
              <Badge
                variant={status === 'unresolved' ? 'danger' : 'warning'}
                size="sm"
                dot
                pulse={status === 'unresolved'}
              >
                {translateLeakStatus(status, isAr)}
              </Badge>
              <button
                type="button"
                onClick={() => handleMarkResolved(row)}
                className="rounded-lg border border-line bg-white px-2 py-1 text-[11px] font-semibold text-ocean-strong transition-colors hover:border-ocean hover:bg-primary-50"
              >
                {isAr ? 'معالجة' : 'Resolve'}
              </button>
            </div>
          );
        },
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [isAr, lang, t, handleToggleLeakAck, setFocusedRecord]
  );

  return (
    <div className="space-y-8">
      {/* Page Title */}
      <div>
        <h2 className="text-xl font-bold text-ink">{t.nav.leakReport}</h2>
        <p className="mt-1 text-sm text-ink-muted">
          {isAr
            ? 'نقص الوقود الذي رصدته فحوص نظام مراقبة الوقود (كل حالة تُثبت بمقارنة القياس مع بيانات GPS والمحرك قبل إرسالها)، مع تقدير الخسارة بالجنيه المصري ومتابعة المعالجة.'
            : "Fuel losses found by the fuel monitor's checks (each one proven against the GPS and engine data before it is reported), with estimated EGP loss and resolution tracking."}
        </p>
      </div>

      {loading ? (
        <section
          aria-label={isAr ? 'مؤشرات ملخص التسريبات' : 'Leak summary KPIs'}
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
        >
          <Skeleton variant="card" />
          <Skeleton variant="card" />
          <Skeleton variant="card" />
          <Skeleton variant="card" />
        </section>
      ) : error ? (
        <ErrorState
          compact
          title={isAr ? 'تعذّر تحميل تقرير التسريبات' : 'Unable to load leak report'}
          message={error}
          onRetry={refetch}
        />
      ) : (
        <>
          {/* ================= Section 1: Summary KPI Cards + Independent Controls ================= */}
          <div className="space-y-4" data-export-section="cards">
            <LeakFilterExportBar
              sectionLabel={isAr ? 'عناصر تحكم بطاقات الملخص' : 'Summary Cards Controls'}
              ariaLabel={
                isAr
                  ? 'فلاتر وتصدير بطاقات ملخص التسريبات'
                  : 'Leak summary cards filters and export actions'
              }
              matchCount={cardRows.length}
              dateRange={cardDateRange}
              onDateRangeChange={(start, end) => setCardDateRange({ start, end })}
              selectedSeverity={cardSeverity}
              onSeverityChange={setCardSeverity}
              leakLevelOptions={leakLevelOptions}
              selectedStatus={cardStatus}
              onStatusChange={setCardStatus}
              statusOptions={statusOptions}
              selectedGroup={cardGroup}
              onGroupChange={handleCardGroupChange}
              groupOptions={vehicleGroupOptions}
              selectedVehicle={cardVehicle}
              onVehicleChange={setCardVehicle}
              vehicleOptions={cardVehicleOptions}
              searchQuery={cardSearch}
              onSearchChange={setCardSearch}
              hasActiveFilters={hasActiveCardFilters}
              onReset={handleResetCardFilters}
              onExport={cardsExport.exportByFormat}
              exporting={cardsExport.exporting}
              exportedFormat={cardsExport.exportedFormat}
              exportDisabled={cardRows.length === 0}
              isAr={isAr}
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
              aria-label={isAr ? 'مؤشرات ملخص التسريبات' : 'Leak summary KPIs'}
              className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
            >
              <div className="flex flex-col justify-between rounded-card border border-line/80 bg-white p-5 shadow-card">
                <div className="flex items-start justify-between gap-3">
                  <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">
                    {isAr ? 'إجمالي الكمية المسرَّبة المقدّرة' : 'Total Estimated Leaked Volume'}
                  </p>
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-danger-light text-danger-dark">
                    <Droplets className="h-5 w-5" aria-hidden="true" />
                  </span>
                </div>
                <div className="mt-3 space-y-2.5">
                  <div>
                    <span className="inline-flex items-center gap-1 rounded-full border border-ocean/25 bg-primary-50 px-2 py-0.5 text-[10px] font-semibold text-ocean-strong">
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: MAJOR_TANK_COLOR }}
                        aria-hidden="true"
                      />
                      {t.liveMonitoring.majorTank}
                    </span>
                    <p className="mt-1 text-xl font-bold tracking-tight text-danger-dark">
                      {formatNumber(majorKpis.totalLeakedVolume, 1)} {t.common.ltr}
                    </p>
                  </div>
                  <div className="border-t border-line/60 pt-2">
                    <span className="inline-flex items-center gap-1 rounded-full border border-amber-300/70 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: MINOR_TANK_COLOR }}
                        aria-hidden="true"
                      />
                      {t.liveMonitoring.minorTank}
                    </span>
                    <p className="mt-1 text-base font-bold tracking-tight text-danger-dark">
                      {formatNumber(minorKpis.totalLeakedVolume, 1)} {t.common.ltr}
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex flex-col justify-between rounded-card border border-line/80 bg-white p-5 shadow-card">
                <div className="flex items-start justify-between gap-3">
                  <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">
                    {isAr ? 'إجمالي حالات التسريب' : 'Total Leak Events'}
                  </p>
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-warning-light text-warning-dark">
                    <AlertTriangle className="h-5 w-5" aria-hidden="true" />
                  </span>
                </div>
                <div className="mt-3 space-y-2.5">
                  <div>
                    <span className="inline-flex items-center gap-1 rounded-full border border-ocean/25 bg-primary-50 px-2 py-0.5 text-[10px] font-semibold text-ocean-strong">
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: MAJOR_TANK_COLOR }}
                        aria-hidden="true"
                      />
                      {t.liveMonitoring.majorTank}
                    </span>
                    <p className="mt-1 text-xl font-bold tracking-tight text-ink">
                      {formatNumber(majorKpis.totalEvents, 0)}{' '}
                      <span className="text-xs font-semibold text-ink-muted">{t.common.events}</span>
                    </p>
                    <p className="text-[11px] text-ink-muted">
                      {isAr
                        ? `${majorKpis.highSeverityCount} حالة عالية الخطورة`
                        : `${majorKpis.highSeverityCount} high-level`}
                    </p>
                  </div>
                  <div className="border-t border-line/60 pt-2">
                    <span className="inline-flex items-center gap-1 rounded-full border border-amber-300/70 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: MINOR_TANK_COLOR }}
                        aria-hidden="true"
                      />
                      {t.liveMonitoring.minorTank}
                    </span>
                    <p className="mt-1 text-base font-bold tracking-tight text-ink">
                      {formatNumber(minorKpis.totalEvents, 0)}{' '}
                      <span className="text-xs font-semibold text-ink-muted">{t.common.events}</span>
                    </p>
                    <p className="text-[11px] text-ink-muted">
                      {isAr
                        ? `${minorKpis.highSeverityCount} حالة عالية الخطورة`
                        : `${minorKpis.highSeverityCount} high-level`}
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex flex-col justify-between rounded-card border border-line/80 bg-white p-5 shadow-card">
                <div className="flex items-start justify-between gap-3">
                  <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">
                    {isAr ? 'إجمالي تكلفة التسريب' : 'Total Leak Cost'}
                  </p>
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-danger-light text-danger-dark">
                    <Banknote className="h-5 w-5" aria-hidden="true" />
                  </span>
                </div>
                <div className="mt-3 space-y-2.5">
                  <div>
                    <span className="inline-flex items-center gap-1 rounded-full border border-ocean/25 bg-primary-50 px-2 py-0.5 text-[10px] font-semibold text-ocean-strong">
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: MAJOR_TANK_COLOR }}
                        aria-hidden="true"
                      />
                      {t.liveMonitoring.majorTank}
                    </span>
                    <p className="mt-1 text-xl font-bold tracking-tight text-ink">
                      {formatEgp(majorKpis.totalLeakCostEgp, 0, lang)}
                    </p>
                  </div>
                  <div className="border-t border-line/60 pt-2">
                    <span className="inline-flex items-center gap-1 rounded-full border border-amber-300/70 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: MINOR_TANK_COLOR }}
                        aria-hidden="true"
                      />
                      {t.liveMonitoring.minorTank}
                    </span>
                    <p className="mt-1 text-base font-bold tracking-tight text-ink">
                      {formatEgp(minorKpis.totalLeakCostEgp, 0, lang)}
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex flex-col justify-between rounded-card border border-line/80 bg-white p-5 shadow-card">
                <div className="flex items-start justify-between gap-3">
                  <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">
                    {isAr ? 'التسريبات النشطة / غير المعالَجة' : 'Active / Unresolved Leaks'}
                  </p>
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#ECEFFA] text-royal">
                    <ShieldAlert className="h-5 w-5" aria-hidden="true" />
                  </span>
                </div>
                <div className="mt-3 space-y-2.5">
                  <div>
                    <span className="inline-flex items-center gap-1 rounded-full border border-ocean/25 bg-primary-50 px-2 py-0.5 text-[10px] font-semibold text-ocean-strong">
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: MAJOR_TANK_COLOR }}
                        aria-hidden="true"
                      />
                      {t.liveMonitoring.majorTank}
                    </span>
                    <div className="mt-1 flex items-center gap-2">
                      <p
                        className={
                          majorKpis.activeUnresolvedCount > 0
                            ? 'text-xl font-bold tracking-tight text-danger-dark'
                            : 'text-xl font-bold tracking-tight text-success-dark'
                        }
                      >
                        {formatNumber(majorKpis.activeUnresolvedCount, 0)}
                      </p>
                      <Badge
                        variant={majorKpis.activeUnresolvedCount > 0 ? 'danger' : 'success'}
                        size="sm"
                        dot
                        pulse={majorKpis.activeUnresolvedCount > 0}
                      >
                        {majorKpis.activeUnresolvedCount > 0
                          ? isAr
                            ? 'يلزم إجراء'
                            : 'Action Required'
                          : isAr
                            ? 'تمت المعالجة'
                            : 'All Resolved'}
                      </Badge>
                    </div>
                  </div>
                  <div className="border-t border-line/60 pt-2">
                    <span className="inline-flex items-center gap-1 rounded-full border border-amber-300/70 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: MINOR_TANK_COLOR }}
                        aria-hidden="true"
                      />
                      {t.liveMonitoring.minorTank}
                    </span>
                    <div className="mt-1 flex items-center gap-2">
                      <p
                        className={
                          minorKpis.activeUnresolvedCount > 0
                            ? 'text-base font-bold tracking-tight text-danger-dark'
                            : 'text-base font-bold tracking-tight text-success-dark'
                        }
                      >
                        {formatNumber(minorKpis.activeUnresolvedCount, 0)}
                      </p>
                      <Badge
                        variant={minorKpis.activeUnresolvedCount > 0 ? 'danger' : 'success'}
                        size="sm"
                        dot={minorKpis.activeUnresolvedCount > 0}
                      >
                        {minorKpis.activeUnresolvedCount > 0
                          ? isAr
                            ? 'يلزم إجراء'
                            : 'Action Required'
                          : isAr
                            ? 'تمت المعالجة'
                            : 'All Resolved'}
                      </Badge>
                    </div>
                  </div>
                </div>
              </div>
            </section>
          </div>

          {/* ================= Section 2: Leak Trend Figures + Independent Controls ================= */}
          <div className="space-y-4" data-export-section="figures">
            <LeakFilterExportBar
              sectionLabel={isAr ? 'عناصر تحكم الرسوم البيانية' : 'Figures Controls'}
              ariaLabel={
                isAr
                  ? 'فلاتر وتصدير الرسوم البيانية لتقرير التسريبات'
                  : 'Leak figures filters and export actions'
              }
              matchCount={figureRows.length}
              dateRange={figureDateRange}
              onDateRangeChange={(start, end) => setFigureDateRange({ start, end })}
              selectedSeverity={figureSeverity}
              onSeverityChange={setFigureSeverity}
              leakLevelOptions={leakLevelOptions}
              selectedStatus={figureStatus}
              onStatusChange={setFigureStatus}
              statusOptions={statusOptions}
              selectedGroup={figureGroup}
              onGroupChange={handleFigureGroupChange}
              groupOptions={vehicleGroupOptions}
              selectedVehicle={figureVehicle}
              onVehicleChange={setFigureVehicle}
              vehicleOptions={figureVehicleOptions}
              searchQuery={figureSearch}
              onSearchChange={setFigureSearch}
              hasActiveFilters={hasActiveFigureFilters}
              onReset={handleResetFigureFilters}
              onExport={figuresExport.exportByFormat}
              exporting={figuresExport.exporting}
              exportedFormat={figuresExport.exportedFormat}
              exportDisabled={figureRows.length === 0}
              isAr={isAr}
              resetLabel={t.common.reset}
            />

            <section
              aria-label={
                isAr
                  ? 'الرسوم البيانية للكمية المسرَّبة وعدد الحالات وتكلفة التسريب'
                  : 'Total estimated leaked volume, total leak events, and total leak cost figures'
              }
              className="grid grid-cols-1 gap-6 xl:grid-cols-3"
            >
              <AreaChart
                title={isAr ? 'إجمالي الكمية المسرَّبة المقدّرة' : 'Total Estimated Leaked Volume'}
                subtitle={
                  isAr
                    ? 'حجم الوقود المفقود غير المبرر يوميًا (لتر)'
                    : 'Daily unexplained fuel volume lost (Liters)'
                }
                data={chartSeries.major.volume}
                color={MAJOR_TANK_COLOR}
                seriesLabel={t.liveMonitoring.majorTank}
                secondaryData={chartSeries.minor.volume}
                secondaryColor={MINOR_TANK_COLOR}
                secondaryLabel={t.liveMonitoring.minorTank}
                valueType="liters"
                showTimeframeToggle={false}
              />
              <AreaChart
                title={isAr ? 'إجمالي حالات التسريب' : 'Total Leak Events'}
                subtitle={
                  isAr
                    ? 'العدد اليومي لحالات تسريب الوقود المكتشفة'
                    : 'Daily count of detected fuel leak events'
                }
                data={chartSeries.major.events}
                color={MAJOR_TANK_COLOR}
                seriesLabel={t.liveMonitoring.majorTank}
                secondaryData={chartSeries.minor.events}
                secondaryColor={MINOR_TANK_COLOR}
                secondaryLabel={t.liveMonitoring.minorTank}
                valueType="count"
                showTimeframeToggle={false}
              />
              <AreaChart
                title={isAr ? 'إجمالي تكلفة التسريب' : 'Total Leak Cost'}
                subtitle={
                  isAr
                    ? 'الخسارة المالية اليومية المقدّرة من التسريبات (ج.م)'
                    : 'Daily estimated financial loss from leaks (EGP)'
                }
                data={chartSeries.major.cost}
                color={MAJOR_TANK_COLOR}
                seriesLabel={t.liveMonitoring.majorTank}
                secondaryData={chartSeries.minor.cost}
                secondaryColor={MINOR_TANK_COLOR}
                secondaryLabel={t.liveMonitoring.minorTank}
                valueType="egp"
                showTimeframeToggle={false}
              />
            </section>
          </div>

          {/* ================= Section 3: Leak Incident Log Table + Independent Controls ================= */}
          <div className="space-y-4" data-export-section="table">
            <LeakFilterExportBar
              sectionLabel={isAr ? 'عناصر تحكم جدول حوادث التسريب' : 'Table Controls'}
              ariaLabel={
                isAr
                  ? 'فلاتر وتصدير جدول سجل حوادث التسريب'
                  : 'Leak incidents table filters and export actions'
              }
              matchCount={tableRows.length}
              dateRange={tableDateRange}
              onDateRangeChange={(start, end) => setTableDateRange({ start, end })}
              selectedSeverity={tableSeverity}
              onSeverityChange={setTableSeverity}
              leakLevelOptions={leakLevelOptions}
              selectedStatus={tableStatus}
              onStatusChange={setTableStatus}
              statusOptions={statusOptions}
              selectedGroup={tableGroup}
              onGroupChange={handleTableGroupChange}
              groupOptions={vehicleGroupOptions}
              selectedVehicle={tableVehicle}
              onVehicleChange={setTableVehicle}
              vehicleOptions={tableVehicleOptions}
              selectedTank={tableTankFilter}
              onTankChange={(val) => setTableTankFilter(val as 'all' | TankKind)}
              tankOptions={tankFilterOptions}
              searchQuery={tableSearch}
              onSearchChange={setTableSearch}
              hasActiveFilters={hasActiveTableFilters}
              onReset={handleResetTableFilters}
              onExport={tableExport.exportByFormat}
              exporting={tableExport.exporting}
              exportedFormat={tableExport.exportedFormat}
              exportDisabled={tableRows.length === 0}
              isAr={isAr}
              resetLabel={t.common.reset}
            />

            {focusedLeakId ? (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-ocean/30 bg-primary-50/70 px-4 py-2.5 text-xs text-ink">
                <span className="font-medium">
                  {isAr
                    ? `عرض حادثة التسريب المرتبطة من تنبيهات الوقود: `
                    : `Viewing leak incident linked from Fuel Alerts: `}
                  <strong className="font-mono text-ocean-strong">{focusedLeakId}</strong>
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

            <Card
              title={isAr ? 'سجل حوادث التسريب' : 'Leak Incident Log'}
              subtitle={
                isAr
                  ? `عرض ${tableRows.length} حادثة تسريب — مرّر المؤشر على الموقع لعرض التشخيص أو راجع تنبيه الانخفاض المفاجئ أو انقر «معالجة» لإغلاق حالة نشطة.`
                  : `Showing ${tableRows.length} leak ${tableRows.length === 1 ? 'incident' : 'incidents'} — hover a location to read diagnostics, toggle linked alert acknowledgment, or click Resolve to close an active case.`
              }
              noPadding
            >
              <DataTable
                columns={columns}
                data={paginatedRows}
                rowKey={(row) => row.id}
                rowClassName={(row) =>
                  row.id === focusedLeakId
                    ? 'bg-primary-50/85 ring-1 ring-inset ring-ocean/40'
                    : row.tankType === 'minor'
                      ? 'bg-amber-50/35 hover:bg-amber-50/65'
                      : row.resolutionStatus === 'unresolved' && row.severity === 'high'
                        ? 'bg-danger-light/25 hover:bg-danger-light/40'
                        : ''
                }
                caption={isAr ? 'سجل حوادث تسريب الوقود للأسطول' : 'Fleet fuel leak incident log'}
                emptyMessage={
                  isAr
                    ? 'لا توجد حوادث تسريب تطابق الفلاتر الحالية.'
                    : 'No leak incidents match your current filters.'
                }
              />
              {tableRows.length > 0 ? (
                <Card.Footer className="bg-offwhite/60">
                  <Pagination
                    currentPage={currentPage}
                    totalPages={totalPages}
                    totalItems={tableRows.length}
                    pageSize={PAGE_SIZE}
                    onPageChange={setCurrentPage}
                    className="w-full"
                  />
                </Card.Footer>
              ) : null}
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
