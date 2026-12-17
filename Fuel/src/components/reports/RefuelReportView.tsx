'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { format, isValid, parseISO } from 'date-fns';
import {
  ArrowRight,
  Banknote,
  Bell,
  CheckCircle2,
  Clock,
  Droplets,
  ExternalLink,
  Fuel,
  MapPin,
  Receipt,
  RotateCcw,
  Search,
  ShieldAlert,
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
  RefuelEventRow,
  RefuelResolutionStatus,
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

function formatEventTimestamp(iso: string, lang: Language): string {
  try {
    const parsed = parseISO(iso);
    if (!isValid(parsed)) return iso;
    return localizeDateString(format(parsed, 'dd MMM yyyy, hh:mm a'), lang);
  } catch {
    return iso;
  }
}

function translateRefuelStatus(status: RefuelResolutionStatus, isAr: boolean): string {
  if (!isAr) return status.charAt(0).toUpperCase() + status.slice(1);
  if (status === 'resolved') return 'تمت المعالجة';
  if (status === 'investigating') return 'قيد التحقيق';
  return 'غير معالَجة';
}

interface DualTankRefuelRow extends RefuelEventRow {
  tankType: TankKind;
  isSyntheticMinor?: boolean;
}

interface RefuelKpiSummary {
  totalVolume: number;
  totalEvents: number;
  totalCostEgp: number;
  avgUnitPrice: number;
  activeUnresolvedCount: number;
}

function aggregateRefuelKpis(rows: DualTankRefuelRow[]): RefuelKpiSummary {
  const totalVolume = rows.reduce((sum, r) => sum + r.volumeAddedLiters, 0);
  const totalEvents = rows.length;
  const totalCostEgp = rows.reduce((sum, r) => sum + r.totalCostEgp, 0);
  const avgUnitPrice = totalVolume > 0 ? totalCostEgp / totalVolume : 0;
  const activeUnresolvedCount = rows.filter((r) => r.resolutionStatus !== 'resolved').length;
  return { totalVolume, totalEvents, totalCostEgp, avgUnitPrice, activeUnresolvedCount };
}

function buildMinorEventTimestamp(iso: string, seed: number): string {
  try {
    const parsed = parseISO(iso);
    if (!isValid(parsed)) return iso;
    const shifted = new Date(parsed.getTime() - (20 + (seed % 50)) * 60_000);
    if (shifted.toISOString().slice(0, 10) !== iso.slice(0, 10)) return iso;
    return shifted.toISOString();
  } catch {
    return iso;
  }
}

function buildDualTankRefuelRows(
  rows: RefuelEventRow[],
  tankCountByVehicle: Map<string, 'single' | 'multi'>,
  isLive: boolean,
  localMinorResolved: Record<string, boolean>
): DualTankRefuelRow[] {
  const expanded: DualTankRefuelRow[] = [];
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
        const factor = 0.36 + (seed % 12) * 0.01;
        const minorId = `${row.id}-MINOR`;
        const tankCapacityLiters = Math.max(40, Math.round(row.tankCapacityLiters * factor));
        const tankBeforePercent = Math.min(
          85,
          Math.max(10, row.tankBeforePercent + ((seed % 7) - 3))
        );
        const tankAfterPercent = Math.min(
          100,
          Math.max(tankBeforePercent + 20, row.tankAfterPercent - (seed % 5))
        );
        const tankBeforeLiters = Number(((tankCapacityLiters * tankBeforePercent) / 100).toFixed(1));
        const tankAfterLiters = Number(((tankCapacityLiters * tankAfterPercent) / 100).toFixed(1));
        const volumeAddedLiters = Number(
          Math.max(5, tankAfterLiters - tankBeforeLiters).toFixed(1)
        );
        const totalCostEgp = Math.round(volumeAddedLiters * row.unitPriceEgp);
        const override = localMinorResolved[minorId];
        const resolutionStatus: RefuelResolutionStatus =
          override === true ? 'resolved' : override === false ? 'unresolved' : row.resolutionStatus;

        expanded.push({
          ...row,
          id: minorId,
          tankType: 'minor',
          isSyntheticMinor: true,
          timestamp: buildMinorEventTimestamp(row.timestamp, seed),
          tankCapacityLiters,
          tankBeforeLiters,
          tankAfterLiters,
          tankBeforePercent,
          tankAfterPercent,
          volumeAddedLiters,
          totalCostEgp,
          receiptRef: row.receiptRef ? `${row.receiptRef}-M` : '',
          linkedAlertId: row.linkedAlertId ? `${row.linkedAlertId}-MINOR` : undefined,
          resolutionStatus,
        });
      }
    }
  }

  return expanded.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
}

function buildRefuelVehicleOptions(
  rows: DualTankRefuelRow[],
  selectedGroup: string,
  allVehiclesLabel: string,
  allInGroupLabel: string,
  lang: Language
): SelectOption[] {
  const pool = selectedGroup === 'all' ? rows : rows.filter((r) => r.fleetGroup === selectedGroup);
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

function filterRefuelRows(
  rows: DualTankRefuelRow[],
  dateRange: { start: string; end: string },
  selectedGroup: string,
  selectedVehicle: string,
  searchQuery: string,
  lang: Language,
  tankFilter: string = 'all'
): DualTankRefuelRow[] {
  const q = searchQuery.trim().toLowerCase();
  return rows.filter((row) => {
    if (row.date < dateRange.start || row.date > dateRange.end) return false;
    if (selectedGroup !== 'all' && row.fleetGroup !== selectedGroup) return false;
    if (selectedVehicle !== 'all' && row.vehicleNo !== selectedVehicle) return false;
    if (tankFilter !== 'all' && row.tankType !== tankFilter) return false;
    if (q) {
      const matches =
        matchesSearch(q, row.vehicleNo) ||
        matchesSearch(q, row.fleetGroup) ||
        matchesSearch(q, translateFleetGroup(row.fleetGroup, lang)) ||
        matchesSearch(q, row.stationName) ||
        matchesSearch(q, row.location) ||
        matchesSearch(q, row.receiptRef) ||
        matchesSearch(q, row.id) ||
        matchesSearch(q, row.linkedAlertId) ||
        matchesTankSearch(q, row.tankType);
      if (!matches) return false;
    }
    return true;
  });
}

interface RefuelFilterExportBarProps {
  sectionLabel: string;
  ariaLabel: string;
  dateRange: { start: string; end: string };
  onDateRangeChange: (start: string, end: string) => void;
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

function RefuelFilterExportBar({
  sectionLabel,
  ariaLabel,
  dateRange,
  onDateRangeChange,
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
}: RefuelFilterExportBarProps) {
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
          <DateRangePicker
            startDate={dateRange.start}
            endDate={dateRange.end}
            onChange={onDateRangeChange}
          />

          <Select
            aria-label={isAr ? 'تصفية حسب مركبة محددة' : 'Filter by specific vehicle'}
            value={selectedVehicle}
            onChange={(e) => onVehicleChange(e.target.value)}
            options={vehicleOptions}
            wrapperClassName="w-full sm:w-48"
          />

          {tankOptions && onTankChange && selectedTank !== undefined ? (
            <Select
              aria-label={isAr ? 'تصفية حسب نوع الخزان' : 'Filter by tank type'}
              value={selectedTank}
              onChange={(e) => onTankChange(e.target.value)}
              options={tankOptions}
              wrapperClassName="w-full sm:w-44"
            />
          ) : null}

          <Input
            aria-label={isAr ? 'بحث في عمليات التزود' : 'Search refuel events'}
            placeholder={
              isAr ? 'ابحث بالمركبة أو المحطة أو الموقع...' : 'Search vehicle, station, location...'
            }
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

        <div className="flex flex-wrap items-center gap-2">
          <ExportReportButton
            onExport={onExport}
            exporting={exporting}
            exportedFormat={exportedFormat}
            disabled={exportDisabled}
            size="md"
            showJson
          />
        </div>
      </div>
    </section>
  );
}

export function RefuelReportView() {
  const { lang, t } = useTranslation();
  const isAr = lang === 'ar';

  // ---- Independent state: Summary Cards ----
  const [cardDateRange, setCardDateRange] = useState(DEFAULT_DATE_RANGE);
  const [cardGroup, setCardGroup] = useState('all');
  const [cardVehicle, setCardVehicle] = useState('all');
  const [cardSearch, setCardSearch] = useState('');

  // ---- Independent state: Figures ----
  const [figureDateRange, setFigureDateRange] = useState(DEFAULT_DATE_RANGE);
  const [figureGroup, setFigureGroup] = useState('all');
  const [figureVehicle, setFigureVehicle] = useState('all');
  const [figureSearch, setFigureSearch] = useState('');

  // ---- Independent state: Table ----
  const [tableDateRange, setTableDateRange] = useState(DEFAULT_DATE_RANGE);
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

  const storeRows = useAppStore((s) => s.refuelEvents);
  const setRefuelAcknowledged = useAppStore((s) => s.setRefuelAcknowledged);
  const focusedRecord = useAppStore((s) => s.focusedRecord);
  const setFocusedRecord = useAppStore((s) => s.setFocusedRecord);

  const focusedRefuelId = focusedRecord?.target === 'refuel' ? focusedRecord.id : null;

  const { data: fetchedData, loading, error, refetch } = useSimulatedFetch(async () => {
    const [, tankCountByVehicle] = await Promise.all([
      api.getRefuelReport(),
      fetchTankCountByVehicle(),
    ]);
    return { tankCountByVehicle };
  }, []);

  const tankCountByVehicle = useMemo(
    () => fetchedData?.tankCountByVehicle ?? new Map<string, 'single' | 'multi'>(),
    [fetchedData]
  );

  const allRows = useMemo<DualTankRefuelRow[]>(
    () => buildDualTankRefuelRows(storeRows, tankCountByVehicle, isLive, localMinorResolved),
    [storeRows, tankCountByVehicle, isLive, localMinorResolved]
  );

  const handleToggleRefuelAck = React.useCallback(
    (row: DualTankRefuelRow, nextChecked: boolean) => {
      if (row.isSyntheticMinor) {
        setLocalMinorResolved((prev) => ({ ...prev, [row.id]: nextChecked }));
      } else {
        setRefuelAcknowledged(row.id, nextChecked);
      }
    },
    [setRefuelAcknowledged]
  );

  const vehicleGroupOptions = useMemo(
    () =>
      VEHICLE_GROUP_VALUES.map((value) => ({
        value,
        label: translateGroupOption(value, lang),
      })),
    [lang]
  );

  const exportColumns = useMemo<ExportColumn<DualTankRefuelRow>[]>(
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
      { key: 'stationName', header: isAr ? 'المحطة' : 'Station' },
      { key: 'location', header: isAr ? 'الموقع' : 'Location' },
      {
        key: 'volumeAddedLiters',
        header: isAr ? 'الكمية المضافة (لتر)' : 'Volume Added (Ltr)',
        format: (val) => Number(val).toFixed(1),
      },
      {
        key: 'unitPriceEgp',
        header: isAr ? 'سعر اللتر (ج.م/لتر)' : 'Unit Price (EGP/L)',
        format: (val) => Number(val).toFixed(2),
      },
      {
        key: 'totalCostEgp',
        header: isAr ? 'التكلفة الإجمالية (ج.م)' : 'Total Cost (EGP)',
      },
      {
        key: 'tankBeforePercent',
        header: isAr ? 'الخزان قبل (%)' : 'Tank Before (%)',
        format: (val, row) => `${val}% (${row.tankBeforeLiters}${isAr ? ' لتر' : 'L'})`,
      },
      {
        key: 'tankAfterPercent',
        header: isAr ? 'الخزان بعد (%)' : 'Tank After (%)',
        format: (val, row) => `${val}% (${row.tankAfterLiters}${isAr ? ' لتر' : 'L'})`,
      },
      { key: 'receiptRef', header: isAr ? 'مرجع الإيصال' : 'Receipt Ref' },
      {
        key: 'linkedAlertId',
        header: isAr ? 'معرّف تنبيه التزود' : 'Linked Alert ID',
        format: (val) => (val ? String(val) : '—'),
      },
      {
        key: 'resolutionStatus',
        header: isAr ? 'الحالة' : 'Status',
        format: (val) => translateRefuelStatus(String(val) as RefuelResolutionStatus, isAr),
      },
    ],
    [isAr, lang, t]
  );

  // ---- Summary Cards Derived Data ----
  const cardVehicleOptions = useMemo(
    () =>
      buildRefuelVehicleOptions(
        allRows,
        cardGroup,
        t.common.allVehicles,
        t.common.allInGroup,
        lang
      ),
    [allRows, cardGroup, lang, t]
  );

  const cardRows = useMemo(
    () => filterRefuelRows(allRows, cardDateRange, cardGroup, cardVehicle, cardSearch, lang),
    [allRows, cardDateRange, cardGroup, cardVehicle, cardSearch, lang]
  );

  const majorKpis = useMemo(
    () => aggregateRefuelKpis(cardRows.filter((r) => r.tankType === 'major')),
    [cardRows]
  );
  const minorKpis = useMemo(
    () => aggregateRefuelKpis(cardRows.filter((r) => r.tankType === 'minor')),
    [cardRows]
  );

  // ---- Figures Derived Data ----
  const figureVehicleOptions = useMemo(
    () =>
      buildRefuelVehicleOptions(
        allRows,
        figureGroup,
        t.common.allVehicles,
        t.common.allInGroup,
        lang
      ),
    [allRows, figureGroup, lang, t]
  );

  const figureRows = useMemo(
    () =>
      filterRefuelRows(allRows, figureDateRange, figureGroup, figureVehicle, figureSearch, lang),
    [allRows, figureDateRange, figureGroup, figureVehicle, figureSearch, lang]
  );

  const chartSeries = useMemo(() => {
    const majorByDate = new Map<string, { volumeLiters: number; costEgp: number; events: number }>();
    const minorByDate = new Map<string, { volumeLiters: number; costEgp: number; events: number }>();
    const dateSet = new Set<string>();

    for (const row of figureRows) {
      dateSet.add(row.date);
      const map = row.tankType === 'minor' ? minorByDate : majorByDate;
      const existing = map.get(row.date) ?? { volumeLiters: 0, costEgp: 0, events: 0 };
      existing.volumeLiters += row.volumeAddedLiters;
      existing.costEgp += row.totalCostEgp;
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
    const empty = { volumeLiters: 0, costEgp: 0, events: 0 };
    const buildSeries = (
      map: Map<string, { volumeLiters: number; costEgp: number; events: number }>
    ) => ({
      volume: sortedDates.map<TimeSeriesDataPoint>((date) => ({
        date,
        value: Number((map.get(date) ?? empty).volumeLiters.toFixed(1)),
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
      buildRefuelVehicleOptions(
        allRows,
        tableGroup,
        t.common.allVehicles,
        t.common.allInGroup,
        lang
      ),
    [allRows, tableGroup, lang, t]
  );

  const tableRows = useMemo(
    () =>
      filterRefuelRows(
        allRows,
        tableDateRange,
        tableGroup,
        tableVehicle,
        tableSearch,
        lang,
        tableTankFilter
      ),
    [allRows, tableDateRange, tableGroup, tableVehicle, tableSearch, lang, tableTankFilter]
  );

  useEffect(() => {
    setCurrentPage(1);
  }, [
    tableDateRange.start,
    tableDateRange.end,
    tableGroup,
    tableVehicle,
    tableTankFilter,
    tableSearch,
  ]);

  // Auto-locate focused refuel event when arriving from Fuel Alerts (Refuel Event)
  useEffect(() => {
    if (!focusedRefuelId || allRows.length === 0) return;
    const idxInTable = tableRows.findIndex((r) => r.id === focusedRefuelId);
    if (idxInTable >= 0) {
      setCurrentPage(Math.floor(idxInTable / PAGE_SIZE) + 1);
    } else {
      setTableDateRange(DEFAULT_DATE_RANGE);
      setTableGroup('all');
      setTableVehicle('all');
      setTableTankFilter('all');
      setTableSearch('');
    }
  }, [focusedRefuelId, allRows.length, tableRows]);

  const totalPages = Math.max(1, Math.ceil(tableRows.length / PAGE_SIZE));
  const paginatedRows = useMemo(() => {
    const startIdx = (currentPage - 1) * PAGE_SIZE;
    return tableRows.slice(startIdx, startIdx + PAGE_SIZE);
  }, [tableRows, currentPage]);

  // ---- Independent Exports ----
  const cardsExport = useExport(
    cardRows,
    `refuel-cards-${cardDateRange.start}_to_${cardDateRange.end}`,
    exportColumns,
    { reportTitle: t.nav.refuelReport, sectionKind: 'cards' }
  );
  const figuresExport = useExport(
    figureRows,
    `refuel-figures-${figureDateRange.start}_to_${figureDateRange.end}`,
    exportColumns,
    { reportTitle: t.nav.refuelReport, sectionKind: 'figures' }
  );
  const tableExport = useExport(
    tableRows,
    `refuel-report-${tableDateRange.start}_to_${tableDateRange.end}`,
    exportColumns,
    { reportTitle: t.nav.refuelReport, sectionKind: 'table' }
  );

  // ---- Filter Handlers & Active Checks ----
  const handleCardGroupChange = (group: string) => {
    setCardGroup(group);
    setCardVehicle('all');
  };
  const handleResetCardFilters = () => {
    setCardDateRange(DEFAULT_DATE_RANGE);
    setCardGroup('all');
    setCardVehicle('all');
    setCardSearch('');
  };
  const hasActiveCardFilters =
    cardDateRange.start !== DEFAULT_DATE_RANGE.start ||
    cardDateRange.end !== DEFAULT_DATE_RANGE.end ||
    cardGroup !== 'all' ||
    cardVehicle !== 'all' ||
    cardSearch.trim() !== '';

  const handleFigureGroupChange = (group: string) => {
    setFigureGroup(group);
    setFigureVehicle('all');
  };
  const handleResetFigureFilters = () => {
    setFigureDateRange(DEFAULT_DATE_RANGE);
    setFigureGroup('all');
    setFigureVehicle('all');
    setFigureSearch('');
  };
  const hasActiveFigureFilters =
    figureDateRange.start !== DEFAULT_DATE_RANGE.start ||
    figureDateRange.end !== DEFAULT_DATE_RANGE.end ||
    figureGroup !== 'all' ||
    figureVehicle !== 'all' ||
    figureSearch.trim() !== '';

  const handleTableGroupChange = (group: string) => {
    setTableGroup(group);
    setTableVehicle('all');
  };
  const handleResetTableFilters = () => {
    setTableDateRange(DEFAULT_DATE_RANGE);
    setTableGroup('all');
    setTableVehicle('all');
    setTableTankFilter('all');
    setTableSearch('');
  };
  const hasActiveTableFilters =
    tableDateRange.start !== DEFAULT_DATE_RANGE.start ||
    tableDateRange.end !== DEFAULT_DATE_RANGE.end ||
    tableGroup !== 'all' ||
    tableVehicle !== 'all' ||
    tableTankFilter !== 'all' ||
    tableSearch.trim() !== '';

  const currencyUnit = isAr ? 'ج.م' : 'EGP';
  const perLUnit = isAr ? '/لتر' : '/L';

  const columns = useMemo<DataTableColumn<DualTankRefuelRow>[]>(
    () => [
      {
        key: 'timestamp',
        header: isAr ? 'التاريخ والوقت' : 'Timestamp',
        sortable: true,
        render: (val, row) => (
          <div>
            <span className="whitespace-nowrap text-xs font-semibold text-ink">
              {formatEventTimestamp(String(val), lang)}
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
        header: isAr ? 'الموقع / المحطة' : 'Location / Station',
        sortable: true,
        render: (val, row) => (
          <div className="max-w-[230px]">
            <p className="truncate text-xs font-semibold text-ink">{row.stationName}</p>
            <p className="mt-0.5 flex items-center gap-1 truncate text-[11px] text-ink-muted">
              <MapPin className="h-3 w-3 shrink-0 text-ocean" aria-hidden="true" />
              <span className="truncate">{String(val)}</span>
            </p>
          </div>
        ),
      },
      {
        key: 'volumeAddedLiters',
        header: isAr ? 'الكمية المضافة' : 'Volume Added',
        align: 'right',
        sortable: true,
        render: (val) => (
          <span className="font-semibold text-ocean-strong">
            +{formatNumber(Number(val), 1)} {t.common.ltr}
          </span>
        ),
      },
      {
        key: 'totalCostEgp',
        header: isAr ? 'التكلفة (ج.م)' : 'Cost (EGP)',
        align: 'right',
        sortable: true,
        render: (val, row) => (
          <div className="text-end">
            <span className="font-semibold text-ink">{formatEgp(Number(val), 0, lang)}</span>
            <p className="text-[11px] text-ink-muted">
              {currencyUnit} {row.unitPriceEgp.toFixed(2)}
              {perLUnit}
            </p>
          </div>
        ),
      },
      {
        key: 'tankAfterPercent',
        header: isAr ? 'مستوى الخزان (قبل ← بعد)' : 'Tank Level (Before → After)',
        sortable: true,
        render: (_val, row) => (
          <div className="min-w-[165px]">
            <div className="flex items-center justify-between gap-2 text-[11px] font-medium">
              <span className="text-ink-muted">{row.tankBeforePercent}%</span>
              <ArrowRight className="h-3 w-3 text-slate rtl:rotate-180" aria-hidden="true" />
              <span className="font-semibold text-success-dark">{row.tankAfterPercent}%</span>
              <span className="text-ink-muted">
                ({row.tankBeforeLiters}
                {isAr ? ' لتر' : 'L'} {isAr ? '←' : '→'} {row.tankAfterLiters}
                {isAr ? ' لتر' : 'L'})
              </span>
            </div>
            <div className="relative mt-1.5 h-2 w-full overflow-hidden rounded-full bg-mist">
              <div
                className="absolute inset-y-0 start-0 rounded-full bg-ocean/35"
                style={{ width: `${Math.min(100, row.tankAfterPercent)}%` }}
              />
              <div
                className="absolute inset-y-0 start-0 rounded-full bg-ocean-strong"
                style={{ width: `${Math.min(100, row.tankBeforePercent)}%` }}
              />
            </div>
          </div>
        ),
      },
      {
        key: 'receiptRef',
        header: isAr ? 'الإيصال' : 'Receipt',
        render: (val) =>
          val ? (
            <Badge variant="neutral" size="sm" icon={<Receipt className="h-3 w-3" />}>
              <span className="font-mono text-[11px]">{String(val)}</span>
            </Badge>
          ) : (
            <span
              className="text-xs text-ink-muted"
              title={isAr ? 'لا يوجد إيصال مسجل' : 'No receipt recorded'}
            >
              —
            </span>
          ),
      },
      {
        key: 'linkedAlertId',
        header: isAr ? 'تنبيه التزود بالوقود' : 'Refuel Alert',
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
                    handleToggleRefuelAck(row, nextChecked);
                    toast.success(
                      nextChecked
                        ? isAr
                          ? `تمت مراجعة عملية التزود ${row.id} (${row.vehicleNo}) ومزامنة تنبيه الوقود.`
                          : `Refuel ${row.id} (${row.vehicleNo}) marked as acknowledged & synced with Fuel Alerts.`
                        : isAr
                          ? `تمت إعادة عملية التزود ${row.id} (${row.vehicleNo}) إلى «غير مراجَع».`
                          : `Refuel ${row.id} (${row.vehicleNo}) marked as unacknowledged in Refuel Report & Fuel Alerts.`
                    );
                  }}
                  aria-label={
                    isAr ? `مراجعة عملية التزود ${row.id}` : `Acknowledge refuel event ${row.id}`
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
        header: isAr ? 'الحالة' : 'Status',
        sortable: true,
        render: (val, row) => {
          const status = val as RefuelResolutionStatus;
          if (status === 'resolved') {
            return (
              <Badge variant="success" size="sm" icon={<CheckCircle2 className="h-3 w-3" />}>
                {translateRefuelStatus(status, isAr)}
              </Badge>
            );
          }
          return (
            <div className="flex items-center gap-2">
              {status === 'investigating' ? (
                <Badge variant="warning" size="sm" icon={<Clock className="h-3 w-3" />}>
                  {translateRefuelStatus(status, isAr)}
                </Badge>
              ) : (
                <Badge variant="danger" size="sm" dot pulse>
                  {translateRefuelStatus(status, isAr)}
                </Badge>
              )}
              <button
                type="button"
                onClick={() => {
                  handleToggleRefuelAck(row, true);
                  toast.success(
                    isAr
                      ? `تمت مراجعة عملية التزود ${row.id} (${row.vehicleNo}) ومزامنة تنبيه الوقود.`
                      : `Refuel ${row.id} (${row.vehicleNo}) acknowledged & synced with Fuel Alerts.`
                  );
                }}
                className="rounded-lg border border-line bg-white px-2 py-1 text-[11px] font-semibold text-ocean-strong transition-colors hover:border-ocean hover:bg-primary-50"
              >
                {t.alerts.acknowledge}
              </button>
            </div>
          );
        },
      },
    ],
    [isAr, lang, t, currencyUnit, perLUnit, handleToggleRefuelAck, setFocusedRecord]
  );

  return (
    <div className="space-y-8">
      {/* Page Title */}
      <div>
        <h2 className="text-xl font-bold text-ink">{t.nav.refuelReport}</h2>
        <p className="mt-1 text-sm text-ink-muted">
          {isAr
            ? 'تتبّع عمليات التزود التي رصدها حساس الوقود ومواقعها والكمية المضافة وتكلفة التزود بالجنيه المصري وارتفاع مستوى الخزان قبل وبعد كل تعبئة.'
            : 'Track the refuels detected by the fuel sensor, where they happened, volume added, EGP refuel cost, and tank level jumps before vs. after each fill-up.'}
        </p>
      </div>

      {loading ? (
        <section
          aria-label={isAr ? 'مؤشرات ملخص التزود بالوقود' : 'Refuel summary KPIs'}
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
          title={isAr ? 'تعذّر تحميل تقرير التزود بالوقود' : 'Unable to load refuel report'}
          message={error}
          onRetry={refetch}
        />
      ) : (
        <>
          {/* ================= Section 1: Summary KPI Cards + Independent Controls ================= */}
          <div className="space-y-4" data-export-section="cards">
            <RefuelFilterExportBar
              sectionLabel={isAr ? 'عناصر تحكم بطاقات الملخص' : 'Summary Cards Controls'}
              ariaLabel={
                isAr
                  ? 'فلاتر وتصدير بطاقات ملخص التزود بالوقود'
                  : 'Refuel summary cards filters and export actions'
              }
              dateRange={cardDateRange}
              onDateRangeChange={(start, end) => setCardDateRange({ start, end })}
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
              aria-label={isAr ? 'مؤشرات ملخص التزود بالوقود' : 'Refuel summary KPIs'}
              className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
            >
              <div className="flex flex-col justify-between rounded-card border border-line/80 bg-white p-5 shadow-card">
                <div className="flex items-start justify-between gap-3">
                  <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">
                    {isAr ? 'إجمالي الوقود المُزوَّد' : 'Total Refueled Volume'}
                  </p>
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-ocean-strong">
                    <Fuel className="h-5 w-5" aria-hidden="true" />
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
                      {formatNumber(majorKpis.totalVolume, 1)} {t.common.ltr}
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
                      {formatNumber(minorKpis.totalVolume, 1)} {t.common.ltr}
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex flex-col justify-between rounded-card border border-line/80 bg-white p-5 shadow-card">
                <div className="flex items-start justify-between gap-3">
                  <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">
                    {isAr ? 'إجمالي عمليات التزود' : 'Total Refuel Events'}
                  </p>
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#ECEFFA] text-royal">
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
                    <p className="mt-1 text-xl font-bold tracking-tight text-ink">
                      {formatNumber(majorKpis.totalEvents, 0)}{' '}
                      <span className="text-xs font-semibold text-ink-muted">{t.common.events}</span>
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
                  </div>
                </div>
              </div>

              <div className="flex flex-col justify-between rounded-card border border-line/80 bg-white p-5 shadow-card">
                <div className="flex items-start justify-between gap-3">
                  <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">
                    {isAr ? 'إجمالي تكلفة التزود' : 'Total Refuel Cost'}
                  </p>
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-success-light text-success-dark">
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
                      {formatEgp(majorKpis.totalCostEgp, 0, lang)}
                    </p>
                    <p className="text-[11px] text-ink-muted">
                      {isAr ? 'متوسط:' : 'Avg:'} {currencyUnit} {majorKpis.avgUnitPrice.toFixed(2)}
                      {perLUnit}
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
                      {formatEgp(minorKpis.totalCostEgp, 0, lang)}
                    </p>
                    <p className="text-[11px] text-ink-muted">
                      {isAr ? 'متوسط:' : 'Avg:'} {currencyUnit} {minorKpis.avgUnitPrice.toFixed(2)}
                      {perLUnit}
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex flex-col justify-between rounded-card border border-line/80 bg-white p-5 shadow-card">
                <div className="flex items-start justify-between gap-3">
                  <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">
                    {isAr ? 'عمليات التزود النشطة / غير المعالَجة' : 'Active / Unresolved Refuels'}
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

          {/* ================= Section 2: Refuel Trend Figures + Independent Controls ================= */}
          <div className="space-y-4" data-export-section="figures">
            <RefuelFilterExportBar
              sectionLabel={isAr ? 'عناصر تحكم الرسوم البيانية' : 'Figures Controls'}
              ariaLabel={
                isAr
                  ? 'فلاتر وتصدير الرسوم البيانية لتقرير التزود'
                  : 'Refuel figures filters and export actions'
              }
              dateRange={figureDateRange}
              onDateRangeChange={(start, end) => setFigureDateRange({ start, end })}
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
                  ? 'الرسوم البيانية لإجمالي كمية التزود وعدد العمليات وإجمالي التكلفة'
                  : 'Total refueled volume, total refuel events, and total refuel cost figures'
              }
              className="grid grid-cols-1 gap-6 xl:grid-cols-3"
            >
              <AreaChart
                title={isAr ? 'إجمالي الوقود المُزوَّد' : 'Total Refueled Volume'}
                subtitle={
                  isAr
                    ? 'حجم الوقود المضاف يوميًا كما قاسه الحساس (لتر)'
                    : 'Fuel added per day, as measured by the sensor (Liters)'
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
                title={isAr ? 'إجمالي عمليات التزود' : 'Total Refuel Events'}
                subtitle={
                  isAr
                    ? 'العدد اليومي لعمليات التزود بالوقود المسجّلة'
                    : 'Daily count of recorded refueling stops'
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
                title={isAr ? 'إجمالي تكلفة التزود' : 'Total Refuel Cost'}
                subtitle={
                  isAr ? 'إجمالي تكلفة التزود اليومية (ج.م)' : 'Daily total refueling cost (EGP)'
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

          {/* ================= Section 3: Refuel Events Log Table + Independent Controls ================= */}
          <div className="space-y-4" data-export-section="table">
            <RefuelFilterExportBar
              sectionLabel={isAr ? 'عناصر تحكم جدول عمليات التزود' : 'Table Controls'}
              ariaLabel={
                isAr
                  ? 'فلاتر وتصدير جدول سجل عمليات التزود بالوقود'
                  : 'Refuel events table filters and export actions'
              }
              dateRange={tableDateRange}
              onDateRangeChange={(start, end) => setTableDateRange({ start, end })}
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

            {focusedRefuelId ? (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-ocean/30 bg-primary-50/70 px-4 py-2.5 text-xs text-ink">
                <span className="font-medium">
                  {isAr
                    ? `عرض عملية التزود المرتبطة من تنبيهات الوقود: `
                    : `Viewing refuel event linked from Fuel Alerts: `}
                  <strong className="font-mono text-ocean-strong">{focusedRefuelId}</strong>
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
              title={isAr ? 'سجل عمليات التزود بالوقود' : 'Refuel Events Log'}
              subtitle={
                isAr
                  ? `عرض ${tableRows.length} عملية تزود رصدها الحساس مع مستويات الخزان قبل وبعد التعبئة وتنبيهات الوقود المرتبطة.`
                  : `Showing ${tableRows.length} detected refueling ${tableRows.length === 1 ? 'event' : 'events'} with tank levels before/after refueling and linked Fuel Alerts.`
              }
              noPadding
            >
              <DataTable
                columns={columns}
                data={paginatedRows}
                rowKey={(row) => row.id}
                rowClassName={(row) =>
                  row.id === focusedRefuelId
                    ? 'bg-primary-50/85 ring-1 ring-inset ring-ocean/40'
                    : row.tankType === 'minor'
                      ? 'bg-amber-50/35 hover:bg-amber-50/65'
                      : ''
                }
                caption={isAr ? 'سجل عمليات التزود بالوقود للأسطول' : 'Fleet refueling event log'}
                emptyMessage={
                  isAr
                    ? 'لا توجد عمليات تزود بالوقود تطابق الفلاتر الحالية.'
                    : 'No refueling events match your current filters.'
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
