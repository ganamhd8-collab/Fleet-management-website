'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { format, isValid, parseISO } from 'date-fns';
import {
  AlertTriangle,
  Calendar,
  ChevronDown,
  Clock,
  Receipt,
  RotateCcw,
  Search,
} from 'lucide-react';
import {
  Badge,
  Button,
  DataTable,
  ErrorState,
  ExportReportButton,
  Input,
  Pagination,
  Select,
  Skeleton,
  type DataTableColumn,
  type SelectOption,
} from '@/components/ui';
import { useTranslation } from '@/components/providers/LanguageProvider';
import { useExport, type ExportColumn } from '@/hooks/useExport';
import type { ExportFormat } from '@/lib/reportExporter';
import { useSimulatedFetch } from '@/hooks/useSimulatedFetch';
import {
  localizeDateString,
  translateFleetGroup,
  translateGroupOption,
  translateMonthLabel,
  type Language,
} from '@/lib/i18n';
import { formatEgp, formatNumber } from '@/lib/utils';
import type { TankKind } from '@/types';
import { ReportPageLayout } from './ReportPageLayout';
import { ReportSummaryStrip } from './ReportSummaryStrip';
import { ReportFiguresGrid, type ReportFiguresSeries } from './ReportFiguresGrid';
import {
  MAJOR_TANK_COLOR,
  MINOR_TANK_COLOR,
  aggregateDailySummary,
  expandDailyRowsWithTanks,
  fetchDailyRowsWithTankConfigs,
  matchesTankSearch,
  type DualTankDailyRow,
} from './dualTankReportUtils';
import { CURRENT_YEAR, CURRENT_MONTH_NUM, LIVE_DATA } from '@/lib/liveDefaults';
import { isDemoMode } from '@/lib/demoMode';
import { matchesSearch } from '@/lib/search';

const PAGE_SIZE = 10;

const MONTH_ITEMS = [
  { num: '01', name: 'January' },
  { num: '02', name: 'February' },
  { num: '03', name: 'March' },
  { num: '04', name: 'April' },
  { num: '05', name: 'May' },
  { num: '06', name: 'June' },
  { num: '07', name: 'July' },
  { num: '08', name: 'August' },
  { num: '09', name: 'September' },
  { num: '10', name: 'October' },
  { num: '11', name: 'November' },
  { num: '12', name: 'December' },
] as const;

const YEAR_VALUES = ['2026', '2025', '2024', '2023', '2022'] as const;

const VEHICLE_GROUP_VALUES = [
  'all',
  'Heavy Vehicles',
  'Light Vehicles',
  'Group A',
  'Group B',
] as const;

function getMonthLabel(monthNum: string, year: string): string {
  const monthName = MONTH_ITEMS.find((m) => m.num === monthNum)?.name ?? 'May';
  return `${monthName} ${year}`;
}

function getMonthCode(monthNum: string, year: string): string {
  return `${year}-${monthNum}`;
}

function formatTripDate(isoDate: string, lang: Language): string {
  try {
    const parsed = parseISO(isoDate);
    if (!isValid(parsed)) return isoDate;
    return localizeDateString(format(parsed, 'MMM dd, yyyy'), lang);
  } catch {
    return isoDate;
  }
}

function buildMonthlyFiguresByDate(
  rows: DualTankDailyRow[],
  allDates: string[]
): ReportFiguresSeries {
  type Bucket = {
    operatingHours: number;
    totalDistance: number;
    fuelConsumedLiters: number;
    totalFuelConsumedCostEgp: number;
    refuelCount: number;
    totalRefueledLiters: number;
    leakedLiters: number;
    totalRefuelCostEgp: number;
    totalLeakCostEgp: number;
  };

  const byDate = new Map<string, Bucket>();
  allDates.forEach((date) => {
    byDate.set(date, {
      operatingHours: 0,
      totalDistance: 0,
      fuelConsumedLiters: 0,
      totalFuelConsumedCostEgp: 0,
      refuelCount: 0,
      totalRefueledLiters: 0,
      leakedLiters: 0,
      totalRefuelCostEgp: 0,
      totalLeakCostEgp: 0,
    });
  });

  for (const row of rows) {
    const cur = byDate.get(row.date) ?? {
      operatingHours: 0,
      totalDistance: 0,
      fuelConsumedLiters: 0,
      totalFuelConsumedCostEgp: 0,
      refuelCount: 0,
      totalRefueledLiters: 0,
      leakedLiters: 0,
      totalRefuelCostEgp: 0,
      totalLeakCostEgp: 0,
    };
    cur.operatingHours += row.operatingHours;
    cur.totalDistance += row.totalDistance;
    cur.fuelConsumedLiters += row.fuelConsumedLiters;
    cur.totalFuelConsumedCostEgp += row.totalFuelConsumedCostEgp;
    cur.refuelCount += row.refuelCount;
    cur.totalRefueledLiters += row.totalRefueledLiters;
    cur.leakedLiters += row.leakedLiters;
    cur.totalRefuelCostEgp += row.totalRefuelCostEgp;
    cur.totalLeakCostEgp += row.totalLeakCostEgp;
    byDate.set(row.date, cur);
  }

  const sorted = Array.from(byDate.entries()).sort(([a], [b]) => a.localeCompare(b));
  return {
    operatingHours: sorted.map(([date, v]) => ({
      date,
      value: Number(v.operatingHours.toFixed(1)),
    })),
    totalDistance: sorted.map(([date, v]) => ({ date, value: v.totalDistance })),
    totalFuelConsumedLiters: sorted.map(([date, v]) => ({
      date,
      value: Number(v.fuelConsumedLiters.toFixed(1)),
    })),
    totalFuelConsumedCostEgp: sorted.map(([date, v]) => ({
      date,
      value: Math.round(v.totalFuelConsumedCostEgp),
    })),
    fuelRateKmPerL: sorted.map(([date, v]) => ({
      date,
      value:
        v.fuelConsumedLiters > 0
          ? Number((v.totalDistance / v.fuelConsumedLiters).toFixed(2))
          : 0,
    })),
    refuelCount: sorted.map(([date, v]) => ({ date, value: v.refuelCount })),
    totalRefueledLiters: sorted.map(([date, v]) => ({
      date,
      value: Number(v.totalRefueledLiters.toFixed(1)),
    })),
    leakedLiters: sorted.map(([date, v]) => ({
      date,
      value: Number(v.leakedLiters.toFixed(1)),
    })),
    totalRefuelCostEgp: sorted.map(([date, v]) => ({
      date,
      value: Math.round(v.totalRefuelCostEgp),
    })),
    totalLeakCostEgp: sorted.map(([date, v]) => ({
      date,
      value: Math.round(v.totalLeakCostEgp),
    })),
  };
}

function filterMonthlyTripRows(
  rows: DualTankDailyRow[],
  monthCode: string,
  selectedGroup: string,
  selectedVehicle: string,
  searchQuery: string,
  lang: Language,
  selectedTank: 'all' | TankKind = 'all'
): DualTankDailyRow[] {
  const q = searchQuery.trim().toLowerCase();
  return rows.filter((row) => {
    if (!row.date.startsWith(monthCode)) return false;
    if (selectedGroup !== 'all' && row.fleetGroup !== selectedGroup) return false;
    if (selectedVehicle !== 'all' && row.name !== selectedVehicle) return false;
    if (selectedTank !== 'all' && row.tankType !== selectedTank) return false;
    if (q) {
      const matchesTrip = matchesSearch(q, row.tripId);
      const matchesName = matchesSearch(q, row.name);
      const matchesGroup =
        matchesSearch(q, row.fleetGroup) ||
        matchesSearch(q, translateFleetGroup(row.fleetGroup, lang));
      const matchesDevice = matchesSearch(q, row.deviceId);
      const matchesInvoice = matchesSearch(q, row.invoiceRef);
      const matchesTank = matchesTankSearch(q, row.tankType);
      if (
        !matchesTrip &&
        !matchesName &&
        !matchesGroup &&
        !matchesDevice &&
        !matchesInvoice &&
        !matchesTank
      ) {
        return false;
      }
    }
    return true;
  });
}

function buildMonthlyVehicleOptions(
  rows: DualTankDailyRow[],
  selectedGroup: string,
  allVehiclesLabel: string,
  allInGroupLabel: string,
  lang: Language
): SelectOption[] {
  const pool =
    selectedGroup === 'all'
      ? rows
      : rows.filter((row) => row.fleetGroup === selectedGroup);
  const names = Array.from(new Set(pool.map((row) => row.name))).sort();
  return [
    {
      value: 'all',
      label:
        selectedGroup === 'all'
          ? allVehiclesLabel
          : `${allInGroupLabel} ${translateFleetGroup(selectedGroup, lang)}`,
    },
    ...names.map((name) => ({ value: name, label: name })),
  ];
}

interface MonthYearSelectorProps {
  monthNum: string;
  year: string;
  onMonthChange: (monthNum: string) => void;
  onYearChange: (year: string) => void;
  monthOptions: SelectOption[];
  isAr: boolean;
}

function MonthYearSelector({
  monthNum,
  year,
  onMonthChange,
  onYearChange,
  monthOptions,
  isAr,
}: MonthYearSelectorProps) {
  return (
    <div
      role="group"
      aria-label={isAr ? 'اختر الشهر والسنة' : 'Select month and year'}
      className="inline-flex h-10 items-center rounded-xl border border-line bg-white px-2.5 shadow-sm transition-colors hover:border-slate focus-within:border-ocean focus-within:ring-2 focus-within:ring-ocean/20"
    >
      <Calendar className="me-2 h-4 w-4 shrink-0 text-ocean-strong" aria-hidden="true" />

      <div className="relative flex items-center">
        <select
          aria-label={isAr ? 'اختر الشهر' : 'Select month'}
          value={monthNum}
          onChange={(e) => onMonthChange(e.target.value)}
          className="h-8 appearance-none bg-transparent pe-5 ps-1 text-sm font-medium text-ink focus:outline-none"
        >
          {monthOptions.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
        <ChevronDown
          className="pointer-events-none absolute end-0.5 h-3.5 w-3.5 text-slate"
          aria-hidden="true"
        />
      </div>

      <span className="mx-2 h-4 w-px bg-line" aria-hidden="true" />

      <div className="relative flex items-center">
        <select
          aria-label={isAr ? 'اختر السنة' : 'Select year'}
          value={year}
          onChange={(e) => onYearChange(e.target.value)}
          className="h-8 appearance-none bg-transparent pe-5 ps-1 text-sm font-semibold text-ink focus:outline-none"
        >
          {YEAR_VALUES.map((yr) => (
            <option key={yr} value={yr}>
              {yr}
            </option>
          ))}
        </select>
        <ChevronDown
          className="pointer-events-none absolute end-0.5 h-3.5 w-3.5 text-slate"
          aria-hidden="true"
        />
      </div>
    </div>
  );
}

interface MonthlyFilterExportBarProps {
  sectionLabel: string;
  ariaLabel: string;
  monthNum: string;
  year: string;
  onMonthChange: (monthNum: string) => void;
  onYearChange: (year: string) => void;
  monthOptions: SelectOption[];
  selectedGroup?: string;
  onGroupChange?: (group: string) => void;
  groupOptions?: SelectOption[];
  selectedVehicle: string;
  onVehicleChange: (vehicle: string) => void;
  vehicleOptions: SelectOption[];
  searchQuery: string;
  onSearchChange: (q: string) => void;
  hasActiveScope: boolean;
  onReset: () => void;
  onExport: (format: ExportFormat, anchorEl?: HTMLElement | null) => void;
  exporting: boolean;
  exportedFormat: ExportFormat | null;
  exportDisabled: boolean;
  isAr: boolean;
  resetLabel: string;
}

function MonthlyFilterExportBar({
  sectionLabel,
  ariaLabel,
  monthNum,
  year,
  onMonthChange,
  onYearChange,
  monthOptions,
  selectedVehicle,
  onVehicleChange,
  vehicleOptions,
  searchQuery,
  onSearchChange,
  hasActiveScope,
  onReset,
  onExport,
  exporting,
  exportedFormat,
  exportDisabled,
  isAr,
  resetLabel,
}: MonthlyFilterExportBarProps) {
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

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-wrap items-end gap-3">
          <MonthYearSelector
            monthNum={monthNum}
            year={year}
            onMonthChange={onMonthChange}
            onYearChange={onYearChange}
            monthOptions={monthOptions}
            isAr={isAr}
          />

          <Select
            aria-label={isAr ? 'تصفية حسب مركبة محددة' : 'Filter by specific vehicle'}
            value={selectedVehicle}
            onChange={(e) => onVehicleChange(e.target.value)}
            options={vehicleOptions}
            wrapperClassName="w-full sm:w-48"
          />

          <Input
            aria-label={isAr ? 'بحث في التقرير الشهري' : 'Search monthly report'}
            placeholder={
              isAr
                ? 'ابحث برقم الرحلة أو المركبة أو الفاتورة...'
                : 'Search trip ID, vehicle, invoice...'
            }
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            vehicleSuggestions
            leftIcon={<Search className="h-4 w-4" />}
            wrapperClassName="w-full sm:w-56"
          />

          {hasActiveScope ? (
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

        <div className="flex flex-wrap items-center gap-2">
          <ExportReportButton
            onExport={onExport}
            exporting={exporting}
            exportedFormat={exportedFormat}
            disabled={exportDisabled}
            showJson
          />
        </div>
      </div>
    </section>
  );
}

export function MonthlyReportView() {
  const { lang, t } = useTranslation();
  const isAr = lang === 'ar';

  // ---- Independent filter state: Summary Cards ----
  const [cardMonthNum, setCardMonthNum] = useState(CURRENT_MONTH_NUM);
  const [cardYear, setCardYear] = useState(CURRENT_YEAR);
  const [cardGroup, setCardGroup] = useState('all');
  const [cardVehicle, setCardVehicle] = useState('all');
  const [cardSearch, setCardSearch] = useState('');

  // ---- Independent filter state: Figures ----
  const [figureMonthNum, setFigureMonthNum] = useState(CURRENT_MONTH_NUM);
  const [figureYear, setFigureYear] = useState(CURRENT_YEAR);
  const [figureGroup, setFigureGroup] = useState('all');
  const [figureVehicle, setFigureVehicle] = useState('all');
  const [figureSearch, setFigureSearch] = useState('');

  // ---- Independent filter state: Table ----
  const [selectedMonthNum, setSelectedMonthNum] = useState(CURRENT_MONTH_NUM);
  const [selectedYear, setSelectedYear] = useState(CURRENT_YEAR);
  const [selectedGroup, setSelectedGroup] = useState('all');
  const [selectedVehicle, setSelectedVehicle] = useState('all');
  const [selectedTank, setSelectedTank] = useState<'all' | TankKind>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);

  const { data, loading, error, refetch } = useSimulatedFetch(
    () => fetchDailyRowsWithTankConfigs(),
    []
  );

  const allCompletedTrips = useMemo<DualTankDailyRow[]>(() => {
    if (!data) return [];
    const isLive = LIVE_DATA && !isDemoMode();
    return expandDailyRowsWithTanks(data.dailyRows, data.tankCountByVehicle, isLive);
  }, [data]);

  const majorTankLabel = t.liveMonitoring.majorTank;
  const minorTankLabel = t.liveMonitoring.minorTank;

  const tankFilterOptions = useMemo<SelectOption[]>(
    () => [
      { value: 'all', label: isAr ? 'جميع الخزانات' : 'All Tanks' },
      { value: 'major', label: majorTankLabel },
      { value: 'minor', label: minorTankLabel },
    ],
    [isAr, majorTankLabel, minorTankLabel]
  );

  const monthOptions = useMemo<SelectOption[]>(
    () =>
      MONTH_ITEMS.map((item) => ({
        value: item.num,
        label: translateMonthLabel(item.name, lang),
      })),
    [lang]
  );

  const vehicleGroupOptions = useMemo(
    () =>
      VEHICLE_GROUP_VALUES.map((value) => ({
        value,
        label: translateGroupOption(value, lang),
      })),
    [lang]
  );

  const tripExportColumns = useMemo<ExportColumn<DualTankDailyRow>[]>(
    () => [
      { key: 'tripId', header: isAr ? 'رقم الرحلة' : 'Trip ID' },
      { key: 'date', header: isAr ? 'التاريخ' : 'Date' },
      { key: 'startTime', header: isAr ? 'وقت البداية' : 'Start Time' },
      { key: 'endTime', header: isAr ? 'وقت النهاية' : 'End Time' },
      { key: 'name', header: isAr ? 'المركبة' : 'Vehicle' },
      {
        key: 'tankType',
        header: t.liveMonitoring.tankColumn,
        format: (val) => (val === 'minor' ? minorTankLabel : majorTankLabel),
      },
      {
        key: 'fleetGroup',
        header: isAr ? 'مجموعة المركبات' : 'Vehicle Group',
        format: (val) => translateFleetGroup(String(val), lang),
      },
      {
        key: 'operatingHours',
        header: isAr ? 'ساعات التشغيل' : 'Operating Hours (hrs)',
        format: (val) => Number(val).toFixed(1),
      },
      { key: 'totalDistance', header: isAr ? 'إجمالي المسافة (كم)' : 'Total Distance (km)' },
      {
        key: 'fuelConsumedLiters',
        header: isAr ? 'إجمالي الوقود المستهلك (لتر)' : 'Total Fuel Consumed (Liters)',
        format: (val) => Number(val).toFixed(1),
      },
      {
        key: 'totalFuelConsumedCostEgp',
        header: isAr ? 'إجمالي تكلفة الوقود المستهلك (ج.م)' : 'Total Fuel Consumed Cost (EGP)',
      },
      {
        key: 'fuelRateKmPerL',
        header: isAr ? 'معدل الوقود (كم/لتر)' : 'Fuel Rate (km/L)',
        format: (val) => Number(val).toFixed(2),
      },
      { key: 'refuelCount', header: isAr ? 'عدد عمليات التزود' : 'Refueling Count' },
      {
        key: 'totalRefueledLiters',
        header: isAr ? 'إجمالي الوقود المُزوَّد (لتر)' : 'Total Refueled Amount (Liters)',
        format: (val) => Number(val).toFixed(1),
      },
      {
        key: 'leakedLiters',
        header: isAr ? 'تسريب الوقود (لتر)' : 'Fuel Leak (Liters)',
        format: (val) => Number(val).toFixed(1),
      },
      { key: 'leakEvents', header: isAr ? 'حالات التسريب' : 'Fuel Leak Events' },
      {
        key: 'totalRefuelCostEgp',
        header: isAr ? 'إجمالي تكلفة التزود (ج.م)' : 'Total Refuel Cost (EGP)',
      },
      {
        key: 'totalLeakCostEgp',
        header: isAr ? 'إجمالي تكلفة التسريب (ج.م)' : 'Total Leak Cost (EGP)',
      },
      { key: 'invoiceRef', header: isAr ? 'مرجع الفاتورة' : 'Invoice Ref' },
    ],
    [isAr, lang, t, majorTankLabel, minorTankLabel]
  );

  // ---- Derived month labels & codes per section ----
  const cardMonthCode = getMonthCode(cardMonthNum, cardYear);

  const figureMonthLabel = getMonthLabel(figureMonthNum, figureYear);
  const figureMonthCode = getMonthCode(figureMonthNum, figureYear);
  const localizedFigureMonth = translateMonthLabel(figureMonthLabel, lang);

  const selectedMonth = getMonthLabel(selectedMonthNum, selectedYear);
  const monthCode = getMonthCode(selectedMonthNum, selectedYear);
  const localizedSelectedMonth = translateMonthLabel(selectedMonth, lang);

  // ---- Derived options & filtered rows: Summary Cards ----
  const cardVehicleOptions = useMemo(
    () =>
      buildMonthlyVehicleOptions(
        allCompletedTrips,
        cardGroup,
        t.common.allVehicles,
        t.common.allInGroup,
        lang
      ),
    [allCompletedTrips, cardGroup, lang, t]
  );

  const cardFilteredTripRows = useMemo(
    () =>
      filterMonthlyTripRows(
        allCompletedTrips,
        cardMonthCode,
        cardGroup,
        cardVehicle,
        cardSearch,
        lang
      ),
    [allCompletedTrips, cardMonthCode, cardGroup, cardVehicle, cardSearch, lang]
  );

  // ---- Derived options & filtered rows: Figures ----
  const figureVehicleOptions = useMemo(
    () =>
      buildMonthlyVehicleOptions(
        allCompletedTrips,
        figureGroup,
        t.common.allVehicles,
        t.common.allInGroup,
        lang
      ),
    [allCompletedTrips, figureGroup, lang, t]
  );

  const figureFilteredTripRows = useMemo(
    () =>
      filterMonthlyTripRows(
        allCompletedTrips,
        figureMonthCode,
        figureGroup,
        figureVehicle,
        figureSearch,
        lang
      ),
    [allCompletedTrips, figureMonthCode, figureGroup, figureVehicle, figureSearch, lang]
  );

  // ---- Derived options & filtered rows: Table ----
  const vehicleOptions = useMemo(
    () =>
      buildMonthlyVehicleOptions(
        allCompletedTrips,
        selectedGroup,
        t.common.allVehicles,
        t.common.allInGroup,
        lang
      ),
    [allCompletedTrips, selectedGroup, lang, t]
  );

  const filteredTripRows = useMemo(
    () =>
      filterMonthlyTripRows(
        allCompletedTrips,
        monthCode,
        selectedGroup,
        selectedVehicle,
        searchQuery,
        lang,
        selectedTank
      ),
    [allCompletedTrips, monthCode, selectedGroup, selectedVehicle, searchQuery, lang, selectedTank]
  );

  useEffect(() => {
    setCurrentPage(1);
  }, [selectedMonthNum, selectedYear, selectedGroup, selectedVehicle, selectedTank, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredTripRows.length / PAGE_SIZE));
  const paginatedTripRows = useMemo(() => {
    const startIdx = (currentPage - 1) * PAGE_SIZE;
    return filteredTripRows.slice(startIdx, startIdx + PAGE_SIZE);
  }, [filteredTripRows, currentPage]);

  // ---- Summary Cards Metrics (Dual-Tank: Major Tank & Minor Tank) ----
  const summaryMetrics = useMemo(
    () => aggregateDailySummary(cardFilteredTripRows.filter((row) => row.tankType === 'major')),
    [cardFilteredTripRows]
  );

  const minorSummaryMetrics = useMemo(
    () => aggregateDailySummary(cardFilteredTripRows.filter((row) => row.tankType === 'minor')),
    [cardFilteredTripRows]
  );

  // ---- Figures Time Series (Dual-Tank: Major Tank & Minor Tank aggregated per date) ----
  const { figuresSeries, minorFiguresSeries } = useMemo(() => {
    const dateSet = new Set<string>();
    figureFilteredTripRows.forEach((row) => dateSet.add(row.date));
    const allDates = Array.from(dateSet).sort();
    return {
      figuresSeries: buildMonthlyFiguresByDate(
        figureFilteredTripRows.filter((row) => row.tankType === 'major'),
        allDates
      ),
      minorFiguresSeries: buildMonthlyFiguresByDate(
        figureFilteredTripRows.filter((row) => row.tankType === 'minor'),
        allDates
      ),
    };
  }, [figureFilteredTripRows]);

  const figuresSubtitle = useMemo(() => {
    const scope =
      figureVehicle !== 'all'
        ? figureVehicle
        : figureGroup !== 'all'
          ? translateFleetGroup(figureGroup, lang)
          : t.common.allVehicles;
    return `${scope} · ${localizedFigureMonth}`;
  }, [figureVehicle, figureGroup, localizedFigureMonth, lang, t]);

  // ---- Independent exports for Cards, Figures, and Table ----
  const cardsExport = useExport(
    cardFilteredTripRows,
    `monthly-cards-fuel-report-trips-${cardMonthCode}`,
    tripExportColumns,
    { reportTitle: t.nav.monthlyReport, sectionKind: 'cards' }
  );
  const figuresExport = useExport(
    figureFilteredTripRows,
    `monthly-figures-fuel-report-trips-${figureMonthCode}`,
    tripExportColumns,
    { reportTitle: t.nav.monthlyReport, sectionKind: 'figures' }
  );
  const tableExport = useExport(
    filteredTripRows,
    `monthly-fuel-report-trips-${monthCode}`,
    tripExportColumns,
    { reportTitle: t.nav.monthlyReport, sectionKind: 'table' }
  );

  // ---- Filter Handlers ----
  const handleCardGroupChange = (group: string) => {
    setCardGroup(group);
    setCardVehicle('all');
  };

  const handleResetCardFilters = () => {
    setCardGroup('all');
    setCardVehicle('all');
    setCardSearch('');
  };

  const handleFigureGroupChange = (group: string) => {
    setFigureGroup(group);
    setFigureVehicle('all');
  };

  const handleResetFigureFilters = () => {
    setFigureGroup('all');
    setFigureVehicle('all');
    setFigureSearch('');
  };

  const handleGroupChange = (group: string) => {
    setSelectedGroup(group);
    setSelectedVehicle('all');
  };

  const handleResetFilters = () => {
    setSelectedGroup('all');
    setSelectedVehicle('all');
    setSelectedTank('all');
    setSearchQuery('');
  };

  const hasActiveCardScope =
    cardGroup !== 'all' || cardVehicle !== 'all' || cardSearch.trim() !== '';
  const hasActiveFigureScope =
    figureGroup !== 'all' || figureVehicle !== 'all' || figureSearch.trim() !== '';
  const hasActiveScope =
    selectedGroup !== 'all' ||
    selectedVehicle !== 'all' ||
    selectedTank !== 'all' ||
    searchQuery.trim() !== '';

  const tripColumns = useMemo<DataTableColumn<DualTankDailyRow>[]>(
    () => [
      {
        key: 'tripId',
        header: isAr ? 'الرحلة' : 'Trip',
        sortable: true,
        render: (val, row) => (
          <div>
            <span className="font-mono text-xs font-semibold text-ocean-strong">
              {String(val)}
            </span>
            <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-ink-muted">
              <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>
                {formatTripDate(row.date, lang)} · {row.startTime} – {row.endTime}
              </span>
            </p>
          </div>
        ),
      },
      {
        key: 'name',
        header: isAr ? 'المركبة' : 'Vehicle',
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
          const isMajor = val === 'major';
          return (
            <span
              className={
                isMajor
                  ? 'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-ocean/25 bg-primary-50 px-2.5 py-0.5 text-xs font-semibold text-ocean-strong'
                  : 'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-amber-300/70 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800'
              }
            >
              <span
                aria-hidden="true"
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: isMajor ? MAJOR_TANK_COLOR : MINOR_TANK_COLOR }}
              />
              <span>{isMajor ? majorTankLabel : minorTankLabel}</span>
            </span>
          );
        },
      },
      {
        key: 'fleetGroup',
        header: isAr ? 'مجموعة المركبات' : 'Vehicle Group',
        sortable: true,
        render: (val) => (
          <Badge variant="neutral" size="sm">
            {translateFleetGroup(String(val), lang)}
          </Badge>
        ),
      },
      {
        key: 'operatingHours',
        header: isAr ? 'ساعات التشغيل' : 'Operating Hours',
        align: 'right',
        sortable: true,
        render: (val) => `${formatNumber(Number(val), 1)} ${t.common.hrs}`,
      },
      {
        key: 'totalDistance',
        header: isAr ? 'إجمالي المسافة (كم)' : 'Total Distance (km)',
        align: 'right',
        sortable: true,
        render: (val) => `${formatNumber(Number(val), 0)} ${t.common.km}`,
      },
      {
        key: 'fuelConsumedLiters',
        header: isAr ? 'إجمالي الوقود المستهلك (لتر)' : 'Total Fuel Consumed (Ltr)',
        align: 'right',
        sortable: true,
        render: (val) => (
          <span className="font-semibold text-ink">
            {formatNumber(Number(val), 1)} {t.common.ltr}
          </span>
        ),
      },
      {
        key: 'totalFuelConsumedCostEgp',
        header: isAr ? 'إجمالي تكلفة الوقود المستهلك (ج.م)' : 'Total Fuel Consumed Cost (EGP)',
        align: 'right',
        sortable: true,
        render: (val) => (
          <span className="font-semibold text-ocean-strong">
            {formatEgp(Number(val), 0, lang)}
          </span>
        ),
      },
      {
        key: 'fuelRateKmPerL',
        header: isAr ? 'معدل الوقود (كم/لتر)' : 'Fuel Rate (km/L)',
        align: 'right',
        sortable: true,
        render: (val) => (
          <span className="font-semibold text-success-dark">
            {Number(val).toFixed(2)} {t.common.kmPerL}
          </span>
        ),
      },
      {
        key: 'refuelCount',
        header: isAr ? 'عدد عمليات التزود' : 'Refueling Count',
        align: 'right',
        sortable: true,
        render: (val) => formatNumber(Number(val), 0),
      },
      {
        key: 'totalRefueledLiters',
        header: isAr ? 'إجمالي الوقود المُزوَّد (لتر)' : 'Total Refueled (Ltr)',
        align: 'right',
        sortable: true,
        render: (val) => `${formatNumber(Number(val), 1)} ${t.common.ltr}`,
      },
      {
        key: 'leakedLiters',
        header: isAr ? 'تسريب الوقود' : 'Fuel Leak',
        align: 'right',
        sortable: true,
        render: (val, row) => {
          const liters = Number(val);
          if (row.leakEvents > 0 || liters > 0) {
            return (
              <Badge variant="danger" size="sm" icon={<AlertTriangle className="h-3 w-3" />}>
                {formatNumber(liters, 1)} {t.common.ltr} ({row.leakEvents})
              </Badge>
            );
          }
          return <span className="text-ink-muted">0 {t.common.ltr}</span>;
        },
      },
      {
        key: 'totalRefuelCostEgp',
        header: isAr ? 'إجمالي تكلفة التزود (ج.م)' : 'Total Refuel Cost (EGP)',
        align: 'right',
        sortable: true,
        render: (val) => (
          <span className="font-semibold text-ink">{formatEgp(Number(val), 0, lang)}</span>
        ),
      },
      {
        key: 'totalLeakCostEgp',
        header: isAr ? 'إجمالي تكلفة التسريب (ج.م)' : 'Total Leak Cost (EGP)',
        align: 'right',
        sortable: true,
        render: (val) => {
          const cost = Number(val);
          return cost > 0 ? (
            <span className="font-semibold text-danger-dark">{formatEgp(cost, 0, lang)}</span>
          ) : (
            <span className="text-ink-muted">{formatEgp(0, 0, lang)}</span>
          );
        },
      },
      {
        key: 'invoiceRef',
        header: isAr ? 'الفاتورة' : 'Invoice',
        render: (val) => (
          <Badge variant="neutral" size="sm" icon={<Receipt className="h-3 w-3" />}>
            <span className="font-mono text-[11px]">{String(val)}</span>
          </Badge>
        ),
      },
    ],
    [isAr, lang, t, majorTankLabel, minorTankLabel]
  );

  return (
    <ReportPageLayout
      title={t.nav.monthlyReport}
      subtitle={
        isAr
          ? `تحليلات ${localizedSelectedMonth} — صف لكل مركبة لكل يوم مكتمل (اليوم الحالي يظهر بعد انتهائه)، مع التصفية حسب الشهر والسنة أو مجموعة المركبات أو مركبة محددة.`
          : `${localizedSelectedMonth} — one row per vehicle per finished day (today is added once it ends), filtered by month/year, vehicle group, or specific vehicle.`
      }
      onExport={tableExport.exportByFormat}
      exporting={tableExport.exporting}
      exportedFormat={tableExport.exportedFormat}
      exportDisabled={loading || filteredTripRows.length === 0}
      mlBadge
      mlBadgeTooltip={t.reports.monthly.mlTooltip}
      summaryStats={
        !loading && !error ? (
          <div className="space-y-4">
            <MonthlyFilterExportBar
              sectionLabel={isAr ? 'عناصر تحكم بطاقات الملخص' : 'Summary Cards Controls'}
              ariaLabel={
                isAr
                  ? 'فلاتر وتصدير بطاقات الملخص للتقرير الشهري'
                  : 'Monthly report summary cards filters and export actions'
              }
              monthNum={cardMonthNum}
              year={cardYear}
              onMonthChange={setCardMonthNum}
              onYearChange={setCardYear}
              monthOptions={monthOptions}
              selectedGroup={cardGroup}
              onGroupChange={handleCardGroupChange}
              groupOptions={vehicleGroupOptions}
              selectedVehicle={cardVehicle}
              onVehicleChange={setCardVehicle}
              vehicleOptions={cardVehicleOptions}
              searchQuery={cardSearch}
              onSearchChange={setCardSearch}
              hasActiveScope={hasActiveCardScope}
              onReset={handleResetCardFilters}
              onExport={cardsExport.exportByFormat}
              exporting={cardsExport.exporting}
              exportedFormat={cardsExport.exportedFormat}
              exportDisabled={loading || cardFilteredTripRows.length === 0}
              isAr={isAr}
              resetLabel={t.common.reset}
            />
            <ReportSummaryStrip
              metrics={summaryMetrics}
              minorMetrics={minorSummaryMetrics}
            />
          </div>
        ) : undefined
      }
      figures={
        !loading && !error ? (
          <div className="space-y-4">
            <MonthlyFilterExportBar
              sectionLabel={isAr ? 'عناصر تحكم الرسوم البيانية' : 'Figures Controls'}
              ariaLabel={
                isAr
                  ? 'فلاتر وتصدير الرسوم البيانية للتقرير الشهري'
                  : 'Monthly report figures filters and export actions'
              }
              monthNum={figureMonthNum}
              year={figureYear}
              onMonthChange={setFigureMonthNum}
              onYearChange={setFigureYear}
              monthOptions={monthOptions}
              selectedGroup={figureGroup}
              onGroupChange={handleFigureGroupChange}
              groupOptions={vehicleGroupOptions}
              selectedVehicle={figureVehicle}
              onVehicleChange={setFigureVehicle}
              vehicleOptions={figureVehicleOptions}
              searchQuery={figureSearch}
              onSearchChange={setFigureSearch}
              hasActiveScope={hasActiveFigureScope}
              onReset={handleResetFigureFilters}
              onExport={figuresExport.exportByFormat}
              exporting={figuresExport.exporting}
              exportedFormat={figuresExport.exportedFormat}
              exportDisabled={loading || figureFilteredTripRows.length === 0}
              isAr={isAr}
              resetLabel={t.common.reset}
            />
            <ReportFiguresGrid
              series={figuresSeries}
              minorSeries={minorFiguresSeries}
              subtitle={figuresSubtitle}
            />
          </div>
        ) : undefined
      }
      filterControls={
        <>
          <MonthYearSelector
            monthNum={selectedMonthNum}
            year={selectedYear}
            onMonthChange={setSelectedMonthNum}
            onYearChange={setSelectedYear}
            monthOptions={monthOptions}
            isAr={isAr}
          />

          <Select
            aria-label={isAr ? 'تصفية حسب مجموعة المركبات' : 'Filter by vehicle group'}
            value={selectedGroup}
            onChange={(e) => handleGroupChange(e.target.value)}
            options={vehicleGroupOptions}
            wrapperClassName="w-full sm:w-48"
          />

          <Select
            aria-label={isAr ? 'تصفية حسب مركبة محددة' : 'Filter by specific vehicle'}
            value={selectedVehicle}
            onChange={(e) => setSelectedVehicle(e.target.value)}
            options={vehicleOptions}
            wrapperClassName="w-full sm:w-44"
          />

          <Select
            aria-label={t.liveMonitoring.tankColumn}
            value={selectedTank}
            onChange={(e) => setSelectedTank(e.target.value as 'all' | TankKind)}
            options={tankFilterOptions}
            wrapperClassName="w-full sm:w-40"
          />

          <Input
            aria-label={isAr ? 'بحث في التقرير الشهري' : 'Search monthly report'}
            placeholder={
              isAr
                ? 'ابحث برقم الرحلة أو المركبة أو الفاتورة...'
                : 'Search trip ID, vehicle, invoice...'
            }
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            vehicleSuggestions
            leftIcon={<Search className="h-4 w-4" />}
            wrapperClassName="w-full sm:w-56"
          />

          {hasActiveScope ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={handleResetFilters}
              leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
            >
              {t.common.reset}
            </Button>
          ) : null}
        </>
      }
      pagination={
        !loading && !error && filteredTripRows.length > 0 ? (
          <Pagination
            currentPage={currentPage}
            totalPages={totalPages}
            totalItems={filteredTripRows.length}
            pageSize={PAGE_SIZE}
            onPageChange={setCurrentPage}
            className="w-full"
          />
        ) : undefined
      }
    >
      {loading ? (
        <Skeleton variant="table-row" count={10} />
      ) : error ? (
        <ErrorState
          title={t.reports.monthly.loadError}
          message={error}
          onRetry={refetch}
          className="border-0 shadow-none"
        />
      ) : (
        <DataTable
          columns={tripColumns}
          data={paginatedTripRows}
          rowKey={(row) => row.rowId}
          rowClassName={(row) =>
            row.tankType === 'minor' ? 'bg-amber-50/35 hover:bg-amber-50/65' : ''
          }
          caption={
            isAr
              ? `الرحلات المكتملة الفردية لشهر ${localizedSelectedMonth}`
              : `Individual completed trips for ${localizedSelectedMonth}`
          }
          emptyMessage={
            isAr
              ? `لا توجد رحلات مكتملة مسجّلة لشهر ${localizedSelectedMonth}. اختر مايو 2025 أو أبريل 2025 لعرض سجلات الرحلات.`
              : `No completed trips recorded for ${localizedSelectedMonth}. Select May 2025 or April 2025 to inspect trip logs.`
          }
        />
      )}
    </ReportPageLayout>
  );
}
