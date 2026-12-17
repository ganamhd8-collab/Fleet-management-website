'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { format, isValid, parseISO } from 'date-fns';
import {
  AlertTriangle,
  Calendar,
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
  type Language,
} from '@/lib/i18n';
import { formatEgp, formatNumber } from '@/lib/utils';
import { api } from '@/services/api';
import type { DailyReportRow, TankKind } from '@/types';
import { ReportPageLayout } from './ReportPageLayout';
import { ReportSummaryStrip, type ReportMetricsSummary } from './ReportSummaryStrip';
import { ReportFiguresGrid, type ReportFiguresSeries } from './ReportFiguresGrid';
import { FUEL_PRICE_EGP_PER_LITER, LAST_FULL_DAY, LIVE_DATA } from '@/lib/liveDefaults';
import { isDemoMode } from '@/lib/demoMode';
import { matchesSearch } from '@/lib/search';

const PAGE_SIZE = 15;
const MAJOR_TANK_COLOR = '#2A7EBD';
const MINOR_TANK_COLOR = '#D97706';

interface DailyReportRowWithCost extends DailyReportRow {
  rowId: string;
  tankType: TankKind;
  hasMinorTank: boolean;
  totalFuelConsumedCostEgp: number;
}

function hashSeed(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i += 1) {
    hash = (hash * 31 + input.charCodeAt(i)) % 997;
  }
  return hash;
}

const VEHICLE_GROUP_VALUES = [
  'all',
  'Heavy Vehicles',
  'Light Vehicles',
  'Group A',
  'Group B',
] as const;

function formatReportDate(isoDate: string, lang: Language): string {
  try {
    const parsed = parseISO(isoDate);
    if (!isValid(parsed)) return isoDate;
    return localizeDateString(format(parsed, 'MMM dd, yyyy'), lang);
  } catch {
    return isoDate;
  }
}

function expandDailyRowsWithTanks(
  rawRows: DailyReportRow[],
  tankCountByVehicle: Map<string, 'single' | 'multi'>,
  isLive: boolean
): DailyReportRowWithCost[] {
  const expanded: DailyReportRowWithCost[] = [];
  const vehiclesWithExplicitMinor = new Set(
    rawRows.filter((r) => r.tankType === 'minor').map((r) => r.name)
  );

  for (const row of rawRows) {
    // If backend already emits explicit tankType rows, preserve them cleanly
    if (row.tankType === 'major' || row.tankType === 'minor') {
      const configured = tankCountByVehicle.get(row.name);
      const hasMinor =
        typeof row.hasMinorTank === 'boolean'
          ? row.hasMinorTank
          : row.tankType === 'minor' ||
            vehiclesWithExplicitMinor.has(row.name) ||
            configured === 'multi';
      expanded.push({
        ...row,
        rowId: `${row.tripId}::${row.tankType}`,
        tankType: row.tankType,
        hasMinorTank: hasMinor,
        totalFuelConsumedCostEgp: Math.round(row.fuelConsumedLiters * FUEL_PRICE_EGP_PER_LITER),
      });
      continue;
    }

    const configured = tankCountByVehicle.get(row.name);
    const hasMinorTank =
      typeof row.hasMinorTank === 'boolean'
        ? row.hasMinorTank
        : Boolean(row.minorTank) ||
          (configured !== undefined ? configured === 'multi' : row.fleetGroup === 'Heavy Vehicles');

    // Major Tank row (single-tank vehicles & primary tank on two-tank vehicles)
    expanded.push({
      ...row,
      rowId: `${row.tripId}::major`,
      tankType: 'major',
      hasMinorTank,
      totalFuelConsumedCostEgp: Math.round(row.fuelConsumedLiters * FUEL_PRICE_EGP_PER_LITER),
    });

    // Minor Tank row (secondary tank on two-tank vehicles only)
    if (hasMinorTank) {
      if (row.minorTank) {
        const m = row.minorTank;
        expanded.push({
          ...row,
          rowId: `${row.tripId}::minor`,
          tankType: 'minor',
          hasMinorTank: true,
          operatingHours: Number((m.operatingHours || 0).toFixed(1)),
          totalDistance: Math.round(m.totalDistance || 0),
          fuelConsumedLiters: Number((m.fuelConsumedLiters || 0).toFixed(1)),
          fuelRateKmPerL:
            m.fuelRateKmPerL ||
            (m.fuelConsumedLiters > 0 ? m.totalDistance / m.fuelConsumedLiters : 0),
          refuelCount: m.refuelCount || 0,
          totalRefueledLiters: Number((m.totalRefueledLiters || 0).toFixed(1)),
          leakEvents: m.leakEvents || 0,
          leakedLiters: Number((m.leakedLiters || 0).toFixed(1)),
          totalRefuelCostEgp: Math.round(m.totalRefuelCostEgp || 0),
          totalLeakCostEgp: Math.round(m.totalLeakCostEgp || 0),
          totalFuelConsumedCostEgp: Math.round(
            (m.fuelConsumedLiters || 0) * FUEL_PRICE_EGP_PER_LITER
          ),
        });
      } else if (isLive) {
        // Live mode without minor-tank backend payload yet: clean zeroed secondary tank row
        expanded.push({
          ...row,
          rowId: `${row.tripId}::minor`,
          tankType: 'minor',
          hasMinorTank: true,
          operatingHours: 0,
          totalDistance: 0,
          fuelConsumedLiters: 0,
          fuelRateKmPerL: 0,
          refuelCount: 0,
          totalRefueledLiters: 0,
          leakEvents: 0,
          leakedLiters: 0,
          totalRefuelCostEgp: 0,
          totalLeakCostEgp: 0,
          totalFuelConsumedCostEgp: 0,
        });
      } else {
        // Demo / Sample mode: proportional secondary tank values for two-tank vehicles
        const seedFactor = 0.34 + (hashSeed(`${row.name}:${row.tripId}`) % 13) * 0.01;
        const minorHours = Number((row.operatingHours * seedFactor).toFixed(1));
        const minorDistance = Math.round(row.totalDistance * (seedFactor * 0.96));
        const minorFuel = Number((row.fuelConsumedLiters * seedFactor).toFixed(1));
        const minorRate = minorFuel > 0 ? Number((minorDistance / minorFuel).toFixed(2)) : 0;
        const minorRefuelCount = row.refuelCount > 0 ? Math.max(1, Math.round(row.refuelCount * seedFactor)) : 0;
        const minorRefueledLiters =
          minorRefuelCount > 0 ? Number((row.totalRefueledLiters * seedFactor).toFixed(1)) : 0;
        const minorRefuelCostEgp = Math.round(minorRefueledLiters * FUEL_PRICE_EGP_PER_LITER);
        const minorLeakEvents = row.leakEvents > 1 ? 1 : 0;
        const minorLeakedLiters =
          minorLeakEvents > 0 ? Number((row.leakedLiters * 0.35).toFixed(1)) : 0;
        const minorLeakCostEgp = Math.round(minorLeakedLiters * FUEL_PRICE_EGP_PER_LITER);

        expanded.push({
          ...row,
          rowId: `${row.tripId}::minor`,
          tankType: 'minor',
          hasMinorTank: true,
          operatingHours: minorHours,
          totalDistance: minorDistance,
          fuelConsumedLiters: minorFuel,
          fuelRateKmPerL: minorRate,
          refuelCount: minorRefuelCount,
          totalRefueledLiters: minorRefueledLiters,
          leakEvents: minorLeakEvents,
          leakedLiters: minorLeakedLiters,
          totalRefuelCostEgp: minorRefuelCostEgp,
          totalLeakCostEgp: minorLeakCostEgp,
          totalFuelConsumedCostEgp: Math.round(minorFuel * FUEL_PRICE_EGP_PER_LITER),
        });
      }
    }
  }

  return expanded;
}

function aggregateDailySummary(rows: DailyReportRowWithCost[]): ReportMetricsSummary {
  const totals = rows.reduce(
    (acc, row) => ({
      operatingHours: acc.operatingHours + row.operatingHours,
      totalDistance: acc.totalDistance + row.totalDistance,
      fuelConsumedLiters: acc.fuelConsumedLiters + row.fuelConsumedLiters,
      refuelCount: acc.refuelCount + row.refuelCount,
      totalRefueledLiters: acc.totalRefueledLiters + row.totalRefueledLiters,
      leakEvents: acc.leakEvents + row.leakEvents,
      leakedLiters: acc.leakedLiters + row.leakedLiters,
      totalRefuelCostEgp: acc.totalRefuelCostEgp + row.totalRefuelCostEgp,
      totalLeakCostEgp: acc.totalLeakCostEgp + row.totalLeakCostEgp,
    }),
    {
      operatingHours: 0,
      totalDistance: 0,
      fuelConsumedLiters: 0,
      refuelCount: 0,
      totalRefueledLiters: 0,
      leakEvents: 0,
      leakedLiters: 0,
      totalRefuelCostEgp: 0,
      totalLeakCostEgp: 0,
    }
  );

  const fuelRateKmPerL =
    totals.fuelConsumedLiters > 0 ? totals.totalDistance / totals.fuelConsumedLiters : 0;

  return {
    operatingHours: Number(totals.operatingHours.toFixed(1)),
    totalDistance: totals.totalDistance,
    totalFuelConsumedLiters: Number(totals.fuelConsumedLiters.toFixed(1)),
    totalFuelConsumedCostEgp: Math.round(totals.fuelConsumedLiters * FUEL_PRICE_EGP_PER_LITER),
    fuelRateKmPerL,
    refuelCount: totals.refuelCount,
    totalRefueledLiters: Number(totals.totalRefueledLiters.toFixed(1)),
    leakEvents: totals.leakEvents,
    leakedLiters: Number(totals.leakedLiters.toFixed(1)),
    totalRefuelCostEgp: totals.totalRefuelCostEgp,
    totalLeakCostEgp: totals.totalLeakCostEgp,
  };
}

function buildDailyFiguresSeriesBySlot(
  rows: DailyReportRowWithCost[],
  allSlots: string[]
): ReportFiguresSeries {
  type SlotBucket = {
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

  const bySlot = new Map<string, SlotBucket>();
  allSlots.forEach((slot) => {
    bySlot.set(slot, {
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
    const slot = `${row.date}T${row.startTime}`;
    const cur = bySlot.get(slot) ?? {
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
    bySlot.set(slot, cur);
  }

  const sortedSlots = Array.from(bySlot.entries()).sort(([a], [b]) => a.localeCompare(b));

  return {
    operatingHours: sortedSlots.map(([date, v]) => ({
      date,
      value: Number(v.operatingHours.toFixed(1)),
    })),
    totalDistance: sortedSlots.map(([date, v]) => ({ date, value: v.totalDistance })),
    totalFuelConsumedLiters: sortedSlots.map(([date, v]) => ({
      date,
      value: Number(v.fuelConsumedLiters.toFixed(1)),
    })),
    totalFuelConsumedCostEgp: sortedSlots.map(([date, v]) => ({
      date,
      value: Math.round(v.totalFuelConsumedCostEgp),
    })),
    fuelRateKmPerL: sortedSlots.map(([date, v]) => ({
      date,
      value:
        v.fuelConsumedLiters > 0
          ? Number((v.totalDistance / v.fuelConsumedLiters).toFixed(2))
          : 0,
    })),
    refuelCount: sortedSlots.map(([date, v]) => ({ date, value: v.refuelCount })),
    totalRefueledLiters: sortedSlots.map(([date, v]) => ({
      date,
      value: Number(v.totalRefueledLiters.toFixed(1)),
    })),
    leakedLiters: sortedSlots.map(([date, v]) => ({
      date,
      value: Number(v.leakedLiters.toFixed(1)),
    })),
    totalRefuelCostEgp: sortedSlots.map(([date, v]) => ({
      date,
      value: Math.round(v.totalRefuelCostEgp),
    })),
    totalLeakCostEgp: sortedSlots.map(([date, v]) => ({
      date,
      value: Math.round(v.totalLeakCostEgp),
    })),
  };
}

function filterDailyRows(
  rows: DailyReportRowWithCost[],
  selectedDay: string,
  selectedGroup: string,
  selectedVehicle: string,
  searchQuery: string,
  selectedTank: 'all' | TankKind = 'all'
): DailyReportRowWithCost[] {
  const q = searchQuery.trim().toLowerCase();
  return rows.filter((row) => {
    if (selectedDay && row.date !== selectedDay) return false;
    if (selectedGroup !== 'all' && row.fleetGroup !== selectedGroup) return false;
    if (selectedVehicle !== 'all' && row.name !== selectedVehicle) return false;
    if (selectedTank !== 'all' && row.tankType !== selectedTank) return false;
    if (q) {
      const matchesTrip = matchesSearch(q, row.tripId);
      const matchesName = matchesSearch(q, row.name);
      const matchesGroup = matchesSearch(q, row.fleetGroup);
      const matchesDevice = matchesSearch(q, row.deviceId);
      const matchesInvoice = matchesSearch(q, row.invoiceRef);
      const tankLabelEn = row.tankType === 'major' ? 'major tank' : 'minor tank';
      const tankLabelAr = row.tankType === 'major' ? 'الخزان الرئيسي' : 'الخزان الفرعي';
      const matchesTank = tankLabelEn.includes(q) || tankLabelAr.includes(q);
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

function buildDailyVehicleOptions(
  rows: DailyReportRow[],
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

interface DailyFilterExportBarProps {
  sectionLabel: string;
  ariaLabel: string;
  selectedDay: string;
  onDayChange: (day: string) => void;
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

function DailyFilterExportBar({
  sectionLabel,
  ariaLabel,
  selectedDay,
  onDayChange,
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
}: DailyFilterExportBarProps) {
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
          <label className="inline-flex h-10 items-center gap-2 rounded-xl border border-line bg-white px-3 text-sm font-medium text-ink shadow-sm transition-colors hover:border-slate focus-within:border-ocean focus-within:ring-2 focus-within:ring-ocean/20">
            <Calendar className="h-4 w-4 shrink-0 text-ocean-strong" aria-hidden="true" />
            <span className="sr-only">{isAr ? 'تصفية حسب اليوم' : 'Filter by Day'}</span>
            <input
              type="date"
              aria-label={isAr ? 'تصفية حسب اليوم' : 'Filter by Day'}
              value={selectedDay}
              onChange={(e) => onDayChange(e.target.value)}
              className="bg-transparent text-sm font-medium text-ink focus:outline-none"
            />
          </label>

          <Select
            aria-label={isAr ? 'تصفية حسب مركبة محددة' : 'Filter by specific vehicle'}
            value={selectedVehicle}
            onChange={(e) => onVehicleChange(e.target.value)}
            options={vehicleOptions}
            wrapperClassName="w-full sm:w-48"
          />

          <Input
            aria-label={isAr ? 'بحث في الرحلات اليومية' : 'Search daily trips'}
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

export function DailyReportView() {
  const { lang, t } = useTranslation();
  const isAr = lang === 'ar';

  // ---- Independent filter state: Summary Cards ----
  const [cardDay, setCardDay] = useState(LAST_FULL_DAY);
  const [cardGroup, setCardGroup] = useState('all');
  const [cardVehicle, setCardVehicle] = useState('all');
  const [cardSearch, setCardSearch] = useState('');

  // ---- Independent filter state: Figures ----
  const [figureDay, setFigureDay] = useState(LAST_FULL_DAY);
  const [figureGroup, setFigureGroup] = useState('all');
  const [figureVehicle, setFigureVehicle] = useState('all');
  const [figureSearch, setFigureSearch] = useState('');

  // ---- Independent filter state: Table ----
  const [selectedDay, setSelectedDay] = useState(LAST_FULL_DAY);
  const [selectedGroup, setSelectedGroup] = useState('all');
  const [selectedVehicle, setSelectedVehicle] = useState('all');
  const [selectedTank, setSelectedTank] = useState<'all' | TankKind>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);

  const { data, loading, error, refetch } = useSimulatedFetch(async () => {
    const [dailyRows, vehicleProfiles, tankConfigs] = await Promise.all([
      api.getDailyReport(),
      api.getVehicleProfiles().catch(() => []),
      api.getTankConfigs().catch(() => []),
    ]);

    const vehicleNoById = new Map(vehicleProfiles.map((p) => [p.id, p.vehicleNo]));
    const tankCountByVehicle = new Map<string, 'single' | 'multi'>();
    tankConfigs.forEach((cfg) => {
      const plate = vehicleNoById.get(cfg.vehicleId);
      if (plate) tankCountByVehicle.set(plate, cfg.tankCount);
    });

    return { dailyRows, tankCountByVehicle };
  }, []);

  const allRows = useMemo<DailyReportRowWithCost[]>(() => {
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

  const vehicleGroupOptions = useMemo(
    () =>
      VEHICLE_GROUP_VALUES.map((value) => ({
        value,
        label: translateGroupOption(value, lang),
      })),
    [lang]
  );

  const exportColumns = useMemo<ExportColumn<DailyReportRowWithCost>[]>(
    () => [
      { key: 'tripId', header: isAr ? 'رقم الرحلة' : 'Trip ID' },
      { key: 'date', header: isAr ? 'اليوم' : 'Day' },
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

  // ---- Derived rows & vehicle options per section ----
  const cardVehicleOptions = useMemo(
    () =>
      buildDailyVehicleOptions(
        allRows,
        cardGroup,
        t.common.allVehicles,
        t.common.allInGroup,
        lang
      ),
    [allRows, cardGroup, lang, t]
  );

  const cardFilteredRows = useMemo(
    () => filterDailyRows(allRows, cardDay, cardGroup, cardVehicle, cardSearch),
    [allRows, cardDay, cardGroup, cardVehicle, cardSearch]
  );

  const figureVehicleOptions = useMemo(
    () =>
      buildDailyVehicleOptions(
        allRows,
        figureGroup,
        t.common.allVehicles,
        t.common.allInGroup,
        lang
      ),
    [allRows, figureGroup, lang, t]
  );

  const figureFilteredRows = useMemo(
    () => filterDailyRows(allRows, figureDay, figureGroup, figureVehicle, figureSearch),
    [allRows, figureDay, figureGroup, figureVehicle, figureSearch]
  );

  const vehicleOptions = useMemo(
    () =>
      buildDailyVehicleOptions(
        allRows,
        selectedGroup,
        t.common.allVehicles,
        t.common.allInGroup,
        lang
      ),
    [allRows, selectedGroup, lang, t]
  );

  const filteredRows = useMemo(
    () =>
      filterDailyRows(allRows, selectedDay, selectedGroup, selectedVehicle, searchQuery, selectedTank),
    [allRows, selectedDay, selectedGroup, selectedVehicle, searchQuery, selectedTank]
  );

  useEffect(() => {
    setCurrentPage(1);
  }, [selectedDay, selectedGroup, selectedVehicle, selectedTank, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const paginatedRows = useMemo(() => {
    const startIdx = (currentPage - 1) * PAGE_SIZE;
    return filteredRows.slice(startIdx, startIdx + PAGE_SIZE);
  }, [filteredRows, currentPage]);

  const summaryMetrics = useMemo(
    () => aggregateDailySummary(cardFilteredRows.filter((row) => row.tankType === 'major')),
    [cardFilteredRows]
  );

  const minorSummaryMetrics = useMemo(
    () => aggregateDailySummary(cardFilteredRows.filter((row) => row.tankType === 'minor')),
    [cardFilteredRows]
  );

  const { figuresSeries, minorFiguresSeries } = useMemo(() => {
    const slotSet = new Set<string>();
    figureFilteredRows.forEach((row) => {
      slotSet.add(`${row.date}T${row.startTime}`);
    });
    const allSlots = Array.from(slotSet).sort();
    const majorRows = figureFilteredRows.filter((row) => row.tankType === 'major');
    const minorRows = figureFilteredRows.filter((row) => row.tankType === 'minor');
    return {
      figuresSeries: buildDailyFiguresSeriesBySlot(majorRows, allSlots),
      minorFiguresSeries: buildDailyFiguresSeriesBySlot(minorRows, allSlots),
    };
  }, [figureFilteredRows]);

  const figuresSubtitle = useMemo(() => {
    const scope =
      figureVehicle !== 'all'
        ? figureVehicle
        : figureGroup !== 'all'
          ? translateFleetGroup(figureGroup, lang)
          : t.common.allVehicles;
    return `${scope} · ${formatReportDate(figureDay, lang)}`;
  }, [figureVehicle, figureGroup, figureDay, lang, t]);

  const cardsExport = useExport(
    cardFilteredRows,
    `daily-cards-fuel-report-${cardDay || 'day'}`,
    exportColumns,
    { reportTitle: t.nav.dailyReport, sectionKind: 'cards' }
  );

  const figuresExport = useExport(
    figureFilteredRows,
    `daily-figures-fuel-report-${figureDay || 'day'}`,
    exportColumns,
    { reportTitle: t.nav.dailyReport, sectionKind: 'figures' }
  );

  const tableExport = useExport(
    filteredRows,
    `daily-trips-fuel-report-${selectedDay || 'day'}`,
    exportColumns,
    { reportTitle: t.nav.dailyReport, sectionKind: 'table' }
  );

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

  const columns = useMemo<DataTableColumn<DailyReportRowWithCost>[]>(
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
                {row.startTime} – {row.endTime}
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
      title={t.nav.dailyReport}
      subtitle={
        isAr
          ? 'تقرير اليوم (من 12 صباحًا إلى 12 صباحًا) — صف لكل مركبة لكل يوم مكتمل، من أول حركة إلى آخر حركة، مع التصفية حسب اليوم أو مجموعة المركبات أو مركبة محددة.'
          : 'The day from midnight to midnight — one row per vehicle per finished day (first to last drive), filtered by day, vehicle group, or specific vehicle.'
      }
      onExport={tableExport.exportByFormat}
      exporting={tableExport.exporting}
      exportedFormat={tableExport.exportedFormat}
      exportDisabled={loading || filteredRows.length === 0}
      mlBadge
      mlBadgeTooltip={t.reports.daily.mlTooltip}
      summaryStats={
        !loading && !error ? (
          <div className="space-y-4">
            <DailyFilterExportBar
              sectionLabel={isAr ? 'عناصر تحكم بطاقات الملخص' : 'Summary Cards Controls'}
              ariaLabel={
                isAr
                  ? 'فلاتر وتصدير بطاقات الملخص للتقرير اليومي'
                  : 'Daily report summary cards filters and export actions'
              }
              selectedDay={cardDay}
              onDayChange={setCardDay}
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
              exportDisabled={loading || cardFilteredRows.length === 0}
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
            <DailyFilterExportBar
              sectionLabel={isAr ? 'عناصر تحكم الرسوم البيانية' : 'Figures Controls'}
              ariaLabel={
                isAr
                  ? 'فلاتر وتصدير الرسوم البيانية للتقرير اليومي'
                  : 'Daily report figures filters and export actions'
              }
              selectedDay={figureDay}
              onDayChange={setFigureDay}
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
              exportDisabled={loading || figureFilteredRows.length === 0}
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
          <label className="inline-flex h-10 items-center gap-2 rounded-xl border border-line bg-white px-3 text-sm font-medium text-ink shadow-sm transition-colors hover:border-slate focus-within:border-ocean focus-within:ring-2 focus-within:ring-ocean/20">
            <Calendar className="h-4 w-4 shrink-0 text-ocean-strong" aria-hidden="true" />
            <span className="sr-only">{isAr ? 'تصفية حسب اليوم' : 'Filter by Day'}</span>
            <input
              type="date"
              aria-label={isAr ? 'تصفية حسب اليوم' : 'Filter by Day'}
              value={selectedDay}
              onChange={(e) => setSelectedDay(e.target.value)}
              className="bg-transparent text-sm font-medium text-ink focus:outline-none"
            />
          </label>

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
            aria-label={isAr ? 'بحث في الرحلات اليومية' : 'Search daily trips'}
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
        !loading && !error && filteredRows.length > 0 ? (
          <Pagination
            currentPage={currentPage}
            totalPages={totalPages}
            totalItems={filteredRows.length}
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
          title={t.reports.daily.loadError}
          message={error}
          onRetry={refetch}
          className="border-0 shadow-none"
        />
      ) : (
        <DataTable
          columns={columns}
          data={paginatedRows}
          rowKey={(row) => row.rowId}
          rowClassName={(row) =>
            row.tankType === 'minor' ? 'bg-amber-50/35 hover:bg-amber-50/65' : ''
          }
          caption={
            isAr
              ? `الرحلات المكتملة بتاريخ ${formatReportDate(selectedDay, lang)}`
              : `Completed trips for ${formatReportDate(selectedDay, lang)}`
          }
          emptyMessage={
            isAr
              ? `لا توجد رحلات مكتملة مسجّلة بتاريخ ${formatReportDate(selectedDay, lang)}. جرّب اختيار يوم بين 28 مايو و31 مايو 2025.`
              : `No completed trips logged for ${formatReportDate(selectedDay, lang)}. Try selecting a day between May 28 and May 31, 2025.`
          }
        />
      )}
    </ReportPageLayout>
  );
}
