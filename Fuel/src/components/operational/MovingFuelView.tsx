'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { differenceInMilliseconds, format, isValid, parseISO } from 'date-fns';
import {
  Award,
  CalendarClock,
  Droplets,
  Flame,
  Fuel,
  Gauge,
  RotateCcw,
  Route,
  Search,
  Timer,
  Truck,
} from 'lucide-react';
import { AreaChart } from '@/components/charts';
import { useTranslation } from '@/components/providers/LanguageProvider';
import {
  Badge,
  Button,
  Card,
  DataTable,
  DateTimePeriodPicker,
  ErrorState,
  ExportReportButton,
  Input,
  MetricCard,
  Pagination,
  Select,
  Skeleton,
  formatDateTimePeriod,
  getDefaultTodayPeriod,
  toast,
  type DataTableColumn,
  type MetricCardTrend,
  type SelectOption,
} from '@/components/ui';
import { useSimulatedFetch } from '@/hooks/useSimulatedFetch';
import { localizeDateString, translateFleetGroup, type Language } from '@/lib/i18n';
import { exportFormattedReport, type ExportFormat } from '@/lib/reportExporter';
import { formatNumber } from '@/lib/utils';
import { api } from '@/services/api';
import type { MovingFuelData, MovingFuelVehicle, TimeSeriesDataPoint } from '@/types';
import { CURRENT_MONTH_LABEL, LIVE_DATA, cairoTodayIso, daysBetween } from '@/lib/liveDefaults';
import { isDemoMode } from '@/lib/demoMode';
import { matchesSearch } from '@/lib/search';

const TABLE_PAGE_SIZE = 31;

interface MovingVehicleRow extends MovingFuelVehicle {
  fleetGroup: string;
  efficiency: number;
  consumptionPer100km: number;
  refuelCount: number;
  totalRefueledLiters: number;
  isTopPerformer: boolean;
}

interface MovingVehicleDailyRow extends MovingVehicleRow {
  rowId: string;
  date: string;
}

function formatTableDate(isoDate: string, lang: Language): string {
  try {
    const parsed = parseISO(isoDate);
    if (!isValid(parsed)) return isoDate;
    return localizeDateString(format(parsed, 'MMM dd, yyyy'), lang);
  } catch {
    return isoDate;
  }
}

function getSelectedRangeDays(startDateTime: string, endDateTime: string): string[] {
  const rawStart = startDateTime?.slice(0, 10) || '';
  const rawEnd = endDateTime?.slice(0, 10) || rawStart;
  if (!rawStart) return [cairoTodayIso()];
  const startDay = rawStart;
  const endDay = rawEnd && rawEnd >= rawStart ? rawEnd : rawStart;
  const days = daysBetween(startDay, endDay);
  return days.length > 0 ? days : [startDay];
}

function distributeIntegerByWeights(total: number, weights: number[]): number[] {
  if (weights.length === 0) return [];
  if (total <= 0) return weights.map(() => 0);
  const weightSum = weights.reduce((s, w) => s + w, 0) || 1;
  const exact = weights.map((w) => (total * w) / weightSum);
  const floors = exact.map((val) => Math.floor(val));
  let remainder = total - floors.reduce((s, n) => s + n, 0);
  const order = exact
    .map((val, idx) => ({ idx, frac: val - floors[idx] }))
    .sort((a, b) => b.frac - a.frac);
  for (let i = 0; i < remainder && i < order.length; i += 1) {
    floors[order[i].idx] += 1;
  }
  return floors;
}

function buildDailyBreakdownRows(
  vehicles: MovingVehicleRow[],
  rangeDays: string[],
  useLiveDailyOnly: boolean
): MovingVehicleDailyRow[] {
  if (vehicles.length === 0 || rangeDays.length === 0) return [];

  const rows: MovingVehicleDailyRow[] = [];

  for (const vehicle of vehicles) {
    const hasDailyFeed = Array.isArray(vehicle.daily);

    if (hasDailyFeed || useLiveDailyOnly) {
      const dailyMap = new Map<
        string,
        { hours: number; km: number; fuel: number; refuels: number; refuelL: number }
      >();

      (vehicle.daily ?? []).forEach((d) => {
        const key = d.date.slice(0, 10);
        const existing = dailyMap.get(key) ?? {
          hours: 0,
          km: 0,
          fuel: 0,
          refuels: 0,
          refuelL: 0,
        };
        existing.hours += d.hours || 0;
        existing.km += d.km || 0;
        existing.fuel += d.fuel || 0;
        existing.refuels += d.refuels || 0;
        existing.refuelL += d.refuelL || 0;
        dailyMap.set(key, existing);
      });

      // Fallback for single-day live payloads where backend omits the daily array
      if (
        dailyMap.size === 0 &&
        rangeDays.length === 1 &&
        (vehicle.operatingHours > 0 || vehicle.distance > 0 || vehicle.fuel > 0)
      ) {
        dailyMap.set(rangeDays[0], {
          hours: vehicle.operatingHours,
          km: vehicle.distance,
          fuel: vehicle.fuel,
          refuels: vehicle.refuelCount,
          refuelL: vehicle.totalRefueledLiters,
        });
      }

      for (const day of rangeDays) {
        const entry = dailyMap.get(day);
        const operatingHours = Number((entry?.hours ?? 0).toFixed(1));
        const distance = Number((entry?.km ?? 0).toFixed(1));
        const fuel = Number((entry?.fuel ?? 0).toFixed(1));
        const refuelCount = entry?.refuels ?? 0;
        const totalRefueledLiters = Number((entry?.refuelL ?? 0).toFixed(1));
        const efficiency = fuel > 0 ? distance / fuel : 0;
        const consumptionPer100km = distance > 0 ? (fuel / distance) * 100 : 0;

        rows.push({
          ...vehicle,
          rowId: `${day}::${vehicle.vehicleNo}`,
          date: day,
          operatingHours,
          distance,
          fuel,
          efficiency,
          consumptionPer100km,
          refuelCount,
          totalRefueledLiters,
          isTopPerformer: vehicle.isTopPerformer && efficiency > 0,
        });
      }
      continue;
    }

    // Sample / Demo mode: deterministic per-day breakdown across every individual day in range
    if (rangeDays.length === 1) {
      const day = rangeDays[0];
      rows.push({
        ...vehicle,
        rowId: `${day}::${vehicle.vehicleNo}`,
        date: day,
        isTopPerformer: vehicle.isTopPerformer && vehicle.efficiency > 0,
      });
      continue;
    }

    const baseSeed = hashSeed(vehicle.vehicleNo);
    const hoursWeights = rangeDays.map((day, idx) => {
      const s = hashSeed(`${vehicle.vehicleNo}:${day}`) + baseSeed * 0.1;
      return Math.max(0.45, 1 + 0.18 * Math.sin(idx * 0.9 + s * 0.05) + 0.08 * Math.cos(idx * 1.7));
    });
    const distWeights = rangeDays.map((day, idx) => {
      const s = hashSeed(`${vehicle.vehicleNo}:d:${day}`);
      return Math.max(0.45, 1 + 0.2 * Math.sin(idx * 0.85 + s * 0.04) + 0.08 * Math.cos(idx * 1.5));
    });
    const fuelWeights = distWeights.map((dw, idx) => {
      const rateWave = 1 + 0.05 * Math.sin(idx * 1.1 + baseSeed * 0.07);
      return Math.max(0.4, dw * rateWave);
    });

    const sumH = hoursWeights.reduce((s, w) => s + w, 0) || 1;
    const sumD = distWeights.reduce((s, w) => s + w, 0) || 1;
    const sumF = fuelWeights.reduce((s, w) => s + w, 0) || 1;
    const dailyRefuelCounts = distributeIntegerByWeights(vehicle.refuelCount, fuelWeights);
    const totalAssignedRefuels = dailyRefuelCounts.reduce((s, n) => s + n, 0);

    rangeDays.forEach((day, idx) => {
      const operatingHours = Number(((vehicle.operatingHours * hoursWeights[idx]) / sumH).toFixed(1));
      const distance = Math.max(0, Math.round((vehicle.distance * distWeights[idx]) / sumD));
      const fuel = Number(((vehicle.fuel * fuelWeights[idx]) / sumF).toFixed(1));
      const refuelCount = dailyRefuelCounts[idx] ?? 0;
      const totalRefueledLiters =
        totalAssignedRefuels > 0
          ? Number(((vehicle.totalRefueledLiters * refuelCount) / totalAssignedRefuels).toFixed(1))
          : 0;
      const efficiency = fuel > 0 ? distance / fuel : 0;
      const consumptionPer100km = distance > 0 ? (fuel / distance) * 100 : 0;

      rows.push({
        ...vehicle,
        rowId: `${day}::${vehicle.vehicleNo}`,
        date: day,
        operatingHours,
        distance,
        fuel,
        efficiency,
        consumptionPer100km,
        refuelCount,
        totalRefueledLiters,
        isTopPerformer: vehicle.isTopPerformer && efficiency > 0,
      });
    });
  }

  return rows.sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    return a.vehicleNo.localeCompare(b.vehicleNo);
  });
}

interface PeriodSnapshot {
  movingFuel: MovingFuelData;
  groupByVehicle: Map<string, string>;
  refuelsByVehicle: Map<string, { refuelCount: number; totalRefueledLiters: number }>;
  totalActiveVehicles: number;
}

async function fetchPeriodSnapshot(start: string, end: string): Promise<PeriodSnapshot> {
  const periodFilters = {
    dateRange: { start, end },
    vehicleGroup: 'all',
    customFilter: 'none',
  };

  const [movingFuel, vehicleSummaries, kpis, monthlyRows] = await Promise.all([
    api.getMovingFuelData(periodFilters),
    api.getVehicleSummary(periodFilters),
    api.getKPIs(periodFilters),
    api.getMonthlyReport({ month: CURRENT_MONTH_LABEL }),
  ]);

  const groupByVehicle = new Map(
    vehicleSummaries.map((v) => [v.vehicleNo, v.fleetGroup ?? 'General'])
  );
  const refuelsByVehicle = new Map(
    monthlyRows.map((m) => [
      m.name,
      {
        refuelCount: m.refuelCount,
        totalRefueledLiters: m.totalRefueledLiters,
      },
    ])
  );
  const totalActiveVehicles = kpis.find((k) => k.id === 'total-vehicles')?.value ?? 120;

  return {
    movingFuel,
    groupByVehicle,
    refuelsByVehicle,
    totalActiveVehicles,
  };
}

function buildMovingRows(snapshot: PeriodSnapshot | null): MovingVehicleRow[] {
  if (!snapshot) return [];

  const withMetrics = snapshot.movingFuel.vehicles.map((v) => {
    const refuelInfo = snapshot.refuelsByVehicle.get(v.vehicleNo);
    return {
      ...v,
      fleetGroup: snapshot.groupByVehicle.get(v.vehicleNo) ?? 'General',
      efficiency: v.fuel > 0 ? v.distance / v.fuel : 0,
      consumptionPer100km: v.distance > 0 ? (v.fuel / v.distance) * 100 : 0,
      // live data: the refuels of the chosen days, from the server
      refuelCount: LIVE_DATA
        ? (v.refuelCount ?? 0)
        : (refuelInfo?.refuelCount ?? Math.max(1, Math.round(v.fuel / 110))),
      totalRefueledLiters: LIVE_DATA
        ? (v.totalRefueledLiters ?? 0)
        : (refuelInfo?.totalRefueledLiters ?? Number((v.fuel * 1.035).toFixed(1))),
    };
  });

  const top3Ids = new Set(
    [...withMetrics]
      .sort((a, b) => b.efficiency - a.efficiency)
      .slice(0, 3)
      .map((v) => v.vehicleNo)
  );

  return withMetrics.map((v) => ({
    ...v,
    isTopPerformer: top3Ids.has(v.vehicleNo),
  }));
}

function buildVehicleOptions(
  rows: MovingVehicleRow[],
  selectedGroup: string,
  allVehiclesLabel: string,
  allInGroupPrefix: string,
  translatedGroup: string
): SelectOption[] {
  const pool = selectedGroup === 'all' ? rows : rows.filter((v) => v.fleetGroup === selectedGroup);

  return [
    {
      value: 'all',
      label: selectedGroup === 'all' ? allVehiclesLabel : `${allInGroupPrefix} ${translatedGroup}`,
    },
    ...pool
      .map((v) => v.vehicleNo)
      .sort()
      .map((vehicleNo) => ({ value: vehicleNo, label: vehicleNo })),
  ];
}

function hashSeed(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i += 1) {
    hash = (hash * 31 + input.charCodeAt(i)) % 997;
  }
  return hash;
}

interface MetricTrendSeries {
  operatingHours: TimeSeriesDataPoint[];
  distanceTraveled: TimeSeriesDataPoint[];
  totalFuelConsumed: TimeSeriesDataPoint[];
  fuelRateKmPerL: TimeSeriesDataPoint[];
  fuelRateLPer100km: TimeSeriesDataPoint[];
  refuelCount: TimeSeriesDataPoint[];
  totalRefueledLiters: TimeSeriesDataPoint[];
}

function buildMetricTrendSeries(
  startDateTime: string,
  endDateTime: string,
  totals: {
    operatingHours: number;
    distance: number;
    fuel: number;
    efficiencyKmPerL: number;
    consumptionLPer100km: number;
    refuelCount: number;
    totalRefueledLiters: number;
  },
  scopeKey: string
): MetricTrendSeries {
  const now = new Date();
  const parsedStart = startDateTime ? parseISO(startDateTime) : null;
  const parsedEnd = endDateTime ? parseISO(endDateTime) : null;

  const endMs = parsedEnd && isValid(parsedEnd) ? parsedEnd.getTime() : now.getTime();
  const rawStartMs =
    parsedStart && isValid(parsedStart) ? parsedStart.getTime() : endMs - 12 * 60 * 60 * 1000;
  const startMs = rawStartMs < endMs ? rawStartMs : endMs - 12 * 60 * 60 * 1000;

  const diffMs = differenceInMilliseconds(endMs, startMs);
  const twoDaysMs = 48 * 60 * 60 * 1000;
  const isIntraday = diffMs <= twoDaysMs;

  const pointCount = isIntraday
    ? 12
    : Math.min(31, Math.max(7, Math.round(diffMs / (24 * 60 * 60 * 1000)) + 1));

  const seed = hashSeed(scopeKey);
  const stepMs = pointCount > 1 ? (endMs - startMs) / (pointCount - 1) : 0;

  const baseHoursPerPoint = totals.operatingHours / pointCount;
  const baseDistancePerPoint = totals.distance / pointCount;
  const baseFuelPerPoint = totals.fuel / pointCount;
  const baseKmPerL = totals.efficiencyKmPerL;
  const baseRefuelCountPerPoint = totals.refuelCount / pointCount;
  const baseRefueledLitersPerPoint = totals.totalRefueledLiters / pointCount;

  const operatingHours: TimeSeriesDataPoint[] = [];
  const distanceTraveled: TimeSeriesDataPoint[] = [];
  const totalFuelConsumed: TimeSeriesDataPoint[] = [];
  const fuelRateKmPerL: TimeSeriesDataPoint[] = [];
  const fuelRateLPer100km: TimeSeriesDataPoint[] = [];
  const refuelCount: TimeSeriesDataPoint[] = [];
  const totalRefueledLiters: TimeSeriesDataPoint[] = [];

  for (let i = 0; i < pointCount; i += 1) {
    const pointDate = new Date(startMs + stepMs * i);
    const dateKey = isIntraday
      ? format(pointDate, "yyyy-MM-dd'T'HH:mm")
      : format(pointDate, 'yyyy-MM-dd');

    const phase = i * 0.85 + seed * 0.05;
    const activityWave = 1 + 0.14 * Math.sin(phase) + 0.07 * Math.cos(phase * 1.9 + 0.6);
    const distanceWave = 1 + 0.16 * Math.sin(phase + 0.4) + 0.08 * Math.cos(phase * 1.7 + 1.1);
    const fuelWave = 1 + 0.15 * Math.sin(phase + 0.65) + 0.07 * Math.cos(phase * 1.8 + 0.9);
    const rateWave = 1 + 0.06 * Math.sin(phase * 0.9 + 1.2) + 0.03 * Math.cos(phase * 2.1);
    const refuelWave = 1 + 0.18 * Math.sin(phase + 0.9) + 0.09 * Math.cos(phase * 1.6 + 0.3);

    const hoursVal = Number(Math.max(0, baseHoursPerPoint * activityWave).toFixed(1));
    const distVal = Math.max(0, Math.round(baseDistancePerPoint * distanceWave));
    const fuelVal = Number(Math.max(0, baseFuelPerPoint * fuelWave).toFixed(1));
    const kmPerLVal = baseKmPerL > 0 ? Number(Math.max(0.5, baseKmPerL * rateWave).toFixed(2)) : 0;
    const lPer100Val =
      kmPerLVal > 0
        ? Number((100 / kmPerLVal).toFixed(2))
        : Number(totals.consumptionLPer100km.toFixed(2));
    const refuelCountVal =
      totals.refuelCount > 0 ? Math.max(0, Math.round(baseRefuelCountPerPoint * refuelWave)) : 0;
    const refueledLitersVal = Number(
      Math.max(0, baseRefueledLitersPerPoint * refuelWave).toFixed(1)
    );

    operatingHours.push({ date: dateKey, value: hoursVal });
    distanceTraveled.push({ date: dateKey, value: distVal });
    totalFuelConsumed.push({ date: dateKey, value: fuelVal });
    fuelRateKmPerL.push({ date: dateKey, value: kmPerLVal });
    fuelRateLPer100km.push({ date: dateKey, value: lPer100Val });
    refuelCount.push({ date: dateKey, value: refuelCountVal });
    totalRefueledLiters.push({ date: dateKey, value: refueledLitersVal });
  }

  return {
    operatingHours,
    distanceTraveled,
    totalFuelConsumed,
    fuelRateKmPerL,
    fuelRateLPer100km,
    refuelCount,
    totalRefueledLiters,
  };
}

/** The period of the same length just before [start, end] ('yyyy-MM-ddTHH:mm' local times). */
function previousPeriod(start: string, end: string): [string, string] | null {
  const s = parseISO(start);
  const e = parseISO(end);
  if (!isValid(s) || !isValid(e) || e <= s) return null;
  const ms = e.getTime() - s.getTime();
  const fmt = (d: Date) => format(d, "yyyy-MM-dd'T'HH:mm");
  return [fmt(new Date(s.getTime() - ms - 60_000)), fmt(new Date(s.getTime() - 60_000))];
}

/** Live data: the real figures of the chosen vehicles, one point per day (per month past 62 days). */
function buildLiveMetricTrendSeries(rows: MovingVehicleRow[]): MetricTrendSeries {
  type B = {
    hours: number;
    km: number;
    fuel: number;
    refuels: number;
    refuelL: number;
  };
  const days = new Set<string>();
  rows.forEach((r) => (r.daily ?? []).forEach((d) => days.add(d.date)));
  const monthly = days.size > 62;
  const buckets = new Map<string, B>();
  rows.forEach((r) =>
    (r.daily ?? []).forEach((d) => {
      const key = monthly ? d.date.slice(0, 7) + '-01' : d.date;
      const b = buckets.get(key) ?? {
        hours: 0,
        km: 0,
        fuel: 0,
        refuels: 0,
        refuelL: 0,
      };
      b.hours += d.hours || 0;
      b.km += d.km || 0;
      b.fuel += d.fuel || 0;
      b.refuels += d.refuels || 0;
      b.refuelL += d.refuelL || 0;
      buckets.set(key, b);
    })
  );
  const keys = Array.from(buckets.keys()).sort();
  const pick = (f: (b: B) => number) => keys.map((k) => ({ date: k, value: f(buckets.get(k)!) }));
  return {
    operatingHours: pick((b) => Number(b.hours.toFixed(1))),
    distanceTraveled: pick((b) => Number(b.km.toFixed(1))),
    totalFuelConsumed: pick((b) => Number(b.fuel.toFixed(1))),
    // (a day under 5 km or 1 L has no meaningful rate: shown as 0)
    fuelRateKmPerL: pick((b) =>
      b.km >= 5 && b.fuel >= 1 ? Number((b.km / b.fuel).toFixed(2)) : 0
    ),
    fuelRateLPer100km: pick((b) =>
      b.km >= 5 && b.fuel >= 1 ? Number(((b.fuel / b.km) * 100).toFixed(2)) : 0
    ),
    refuelCount: pick((b) => b.refuels),
    totalRefueledLiters: pick((b) => Number(b.refuelL.toFixed(1))),
  };
}

interface ReportControlBarProps {
  ariaLabel: string;
  sectionLabel: string;
  startDateTime: string;
  endDateTime: string;
  onPeriodChange: (start: string, end: string) => void;
  selectedGroup: string;
  onGroupChange: (group: string) => void;
  groupOptions: SelectOption[];
  selectedVehicle: string;
  onVehicleChange: (vehicle: string) => void;
  vehicleOptions: SelectOption[];
  activeVehiclesLabel: string;
  activeVehiclesText: string;
  hasActiveScope: boolean;
  onReset: () => void;
  resetLabel: string;
  onExport?: (format: ExportFormat, anchorEl?: HTMLElement | null) => void;
  exporting?: boolean;
  exportedFormat?: ExportFormat | null;
  exportDisabled?: boolean;
  exportLabel?: string;
}

function ReportControlBar({
  ariaLabel,
  sectionLabel,
  startDateTime,
  endDateTime,
  onPeriodChange,
  selectedGroup,
  onGroupChange,
  groupOptions,
  selectedVehicle,
  onVehicleChange,
  vehicleOptions,
  activeVehiclesLabel,
  activeVehiclesText,
  hasActiveScope,
  onReset,
  resetLabel,
  onExport,
  exporting = false,
  exportedFormat = null,
  exportDisabled = false,
  exportLabel = '',
}: ReportControlBarProps) {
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
          <DateTimePeriodPicker
            startDateTime={startDateTime}
            endDateTime={endDateTime}
            onChange={onPeriodChange}
          />

          <Select
            aria-label={sectionLabel}
            value={selectedGroup}
            onChange={(e) => onGroupChange(e.target.value)}
            options={groupOptions}
            wrapperClassName="w-full sm:w-44"
          />

          <Select
            aria-label={sectionLabel}
            value={selectedVehicle}
            onChange={(e) => onVehicleChange(e.target.value)}
            options={vehicleOptions}
            wrapperClassName="w-full sm:w-44"
          />

          <div
            aria-label={`${activeVehiclesText} ${activeVehiclesLabel}`}
            className="inline-flex h-10 items-center gap-2.5 rounded-xl border border-ocean/20 bg-primary-50/70 px-3.5"
          >
            <span className="relative flex h-2.5 w-2.5 shrink-0" aria-hidden="true">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-75" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-success" />
            </span>
            <Truck className="h-4 w-4 shrink-0 text-ocean-strong" aria-hidden="true" />
            <span className="text-xs font-medium text-ink-muted">{activeVehiclesText}</span>
            <span className="text-sm font-bold text-ink">{activeVehiclesLabel}</span>
          </div>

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

        {onExport ? (
          <ExportReportButton
            onExport={onExport}
            exporting={exporting}
            exportedFormat={exportedFormat}
            disabled={exportDisabled}
            label={exportLabel || undefined}
          />
        ) : null}
      </div>
    </section>
  );
}

export function MovingFuelView() {
  const { lang, t } = useTranslation();

  // ---- Independent state for Summary Cards ----
  const [cardStartDateTime, setCardStartDateTime] = useState<string>('');
  const [cardEndDateTime, setCardEndDateTime] = useState<string>('');
  const [cardGroup, setCardGroup] = useState<string>('all');
  const [cardVehicle, setCardVehicle] = useState<string>('all');
  const [exportingCards, setExportingCards] = useState(false);
  const [exportedCardsFormat, setExportedCardsFormat] = useState<ExportFormat | null>(null);

  // ---- Independent state for Trend Figures (Charts) ----
  const [chartStartDateTime, setChartStartDateTime] = useState<string>('');
  const [chartEndDateTime, setChartEndDateTime] = useState<string>('');
  const [chartGroup, setChartGroup] = useState<string>('all');
  const [chartVehicle, setChartVehicle] = useState<string>('all');
  const [exportingCharts, setExportingCharts] = useState(false);
  const [exportedChartsFormat, setExportedChartsFormat] = useState<ExportFormat | null>(null);

  // ---- Independent state for Vehicle Breakdown Table ----
  const [tableStartDateTime, setTableStartDateTime] = useState<string>('');
  const [tableEndDateTime, setTableEndDateTime] = useState<string>('');
  const [tableGroup, setTableGroup] = useState<string>('all');
  const [tableVehicle, setTableVehicle] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [tablePage, setTablePage] = useState<number>(1);
  const [exportingTable, setExportingTable] = useState(false);
  const [exportedTableFormat, setExportedTableFormat] = useState<ExportFormat | null>(null);

  useEffect(() => {
    const { start, end } = getDefaultTodayPeriod();
    setCardStartDateTime(start);
    setCardEndDateTime(end);
    setChartStartDateTime(start);
    setChartEndDateTime(end);
    setTableStartDateTime(start);
    setTableEndDateTime(end);
  }, []);

  const groupOptions = useMemo<SelectOption[]>(
    () => [
      { value: 'all', label: t.common.allGroups },
      {
        value: 'Heavy Vehicles',
        label: translateFleetGroup('Heavy Vehicles', lang),
      },
      {
        value: 'Light Vehicles',
        label: translateFleetGroup('Light Vehicles', lang),
      },
      { value: 'Group A', label: translateFleetGroup('Group A', lang) },
      { value: 'Group B', label: translateFleetGroup('Group B', lang) },
    ],
    [lang, t]
  );

  const cardPeriodDisplayLabel = useMemo(
    () => formatDateTimePeriod(cardStartDateTime, cardEndDateTime, lang),
    [cardStartDateTime, cardEndDateTime, lang]
  );

  const chartPeriodDisplayLabel = useMemo(
    () => formatDateTimePeriod(chartStartDateTime, chartEndDateTime, lang),
    [chartStartDateTime, chartEndDateTime, lang]
  );

  const tablePeriodDisplayLabel = useMemo(
    () => formatDateTimePeriod(tableStartDateTime, tableEndDateTime, lang),
    [tableStartDateTime, tableEndDateTime, lang]
  );

  // ---- Independent data fetch for Summary Cards ----
  const {
    data: cardData,
    loading: cardsLoading,
    error: cardsError,
    refetch: refetchCards,
  } = useSimulatedFetch(
    () => fetchPeriodSnapshot(cardStartDateTime, cardEndDateTime),
    [cardStartDateTime, cardEndDateTime]
  );

  // ---- The same-length period just before (for the cards' "vs previous period", live data only) ----
  const prevCardPeriod = useMemo(
    () => previousPeriod(cardStartDateTime, cardEndDateTime),
    [cardStartDateTime, cardEndDateTime]
  );
  const { data: prevCardData } = useSimulatedFetch(
    () =>
      LIVE_DATA && prevCardPeriod
        ? fetchPeriodSnapshot(prevCardPeriod[0], prevCardPeriod[1])
        : Promise.resolve(null),
    [prevCardPeriod?.[0], prevCardPeriod?.[1]]
  );

  // ---- Independent data fetch for Trend Figures ----
  const {
    data: chartData,
    loading: chartsLoading,
    error: chartsError,
    refetch: refetchCharts,
  } = useSimulatedFetch(
    () => fetchPeriodSnapshot(chartStartDateTime, chartEndDateTime),
    [chartStartDateTime, chartEndDateTime]
  );

  // ---- Independent data fetch for Vehicle Table ----
  const {
    data: tableData,
    loading: tableLoading,
    error: tableError,
    refetch: refetchTable,
  } = useSimulatedFetch(
    () => fetchPeriodSnapshot(tableStartDateTime, tableEndDateTime),
    [tableStartDateTime, tableEndDateTime]
  );

  // ---- Summary Cards Derived Data ----
  const cardAllRows = useMemo(() => buildMovingRows(cardData), [cardData]);

  const cardVehicleOptions = useMemo(
    () =>
      buildVehicleOptions(
        cardAllRows,
        cardGroup,
        t.common.allVehicles,
        t.common.allInGroup,
        translateFleetGroup(cardGroup, lang)
      ),
    [cardAllRows, cardGroup, lang, t]
  );

  const cardScopedRows = useMemo(() => {
    return cardAllRows.filter((row) => {
      if (cardGroup !== 'all' && row.fleetGroup !== cardGroup) return false;
      if (cardVehicle !== 'all' && row.vehicleNo !== cardVehicle) return false;
      return true;
    });
  }, [cardAllRows, cardGroup, cardVehicle]);

  const summaryMetrics = useMemo(() => {
    if (!cardData) {
      return {
        operatingHours: 0,
        distance: 0,
        fuel: 0,
        efficiencyKmPerL: 0,
        consumptionLPer100km: 0,
        refuelCount: 0,
        totalRefueledLiters: 0,
        activeVehiclesLabel: '120',
      };
    }

    const isFleetWide = !LIVE_DATA && cardGroup === 'all' && cardVehicle === 'all';
    if (isFleetWide) {
      const efficiencyKmPerL = cardData.movingFuel.efficiencyRatio;
      const sampleFuel = cardAllRows.reduce((sum, r) => sum + r.fuel, 0);
      const scaleFactor = sampleFuel > 0 ? cardData.movingFuel.totalFuel / sampleFuel : 1;
      const sampleRefuelCount = cardAllRows.reduce((sum, r) => sum + r.refuelCount, 0);
      const sampleRefueledLiters = cardAllRows.reduce((sum, r) => sum + r.totalRefueledLiters, 0);

      return {
        operatingHours: cardData.movingFuel.totalOperatingHours,
        distance: cardData.movingFuel.totalDistance,
        fuel: cardData.movingFuel.totalFuel,
        efficiencyKmPerL,
        consumptionLPer100km: efficiencyKmPerL > 0 ? 100 / efficiencyKmPerL : 0,
        refuelCount: Math.round(sampleRefuelCount * scaleFactor),
        totalRefueledLiters: Number((sampleRefueledLiters * scaleFactor).toFixed(1)),
        activeVehiclesLabel: String(cardData.totalActiveVehicles),
      };
    }

    const operatingHours = cardScopedRows.reduce((sum, r) => sum + r.operatingHours, 0);
    const distance = cardScopedRows.reduce((sum, r) => sum + r.distance, 0);
    const fuel = cardScopedRows.reduce((sum, r) => sum + r.fuel, 0);
    const efficiencyKmPerL = fuel > 0 ? distance / fuel : 0;
    const consumptionLPer100km = distance > 0 ? (fuel / distance) * 100 : 0;
    const refuelCount = cardScopedRows.reduce((sum, r) => sum + r.refuelCount, 0);
    const totalRefueledLiters = Number(
      cardScopedRows.reduce((sum, r) => sum + r.totalRefueledLiters, 0).toFixed(1)
    );

    return {
      operatingHours,
      distance,
      fuel,
      efficiencyKmPerL,
      consumptionLPer100km,
      refuelCount,
      totalRefueledLiters,
      activeVehiclesLabel: `${cardScopedRows.length} / ${cardData.totalActiveVehicles}`,
    };
  }, [cardData, cardAllRows, cardScopedRows, cardGroup, cardVehicle]);

  // real change vs the previous period of the same length (no badge when there is nothing to compare with)
  const cardTrends = useMemo(() => {
    const none = {} as Record<string, MetricCardTrend | undefined>;
    if (!LIVE_DATA || !prevCardData) return none;
    const prev = buildMovingRows(prevCardData).filter(
      (row) =>
        (cardGroup === 'all' || row.fleetGroup === cardGroup) &&
        (cardVehicle === 'all' || row.vehicleNo === cardVehicle)
    );
    const sum = (f: (r: MovingVehicleRow) => number) => prev.reduce((acc, r) => acc + f(r), 0);
    const p = {
      operatingHours: sum((r) => r.operatingHours),
      distance: sum((r) => r.distance),
      fuel: sum((r) => r.fuel),
      refuelCount: sum((r) => r.refuelCount),
      totalRefueledLiters: sum((r) => r.totalRefueledLiters),
    };
    const pKmL = p.fuel > 0 ? p.distance / p.fuel : 0;
    const pL100 = p.distance > 0 ? (p.fuel / p.distance) * 100 : 0;
    const label = lang === 'ar' ? 'عن الفترة السابقة' : 'vs previous period';
    const mk = (now: number, before: number): MetricCardTrend | undefined => {
      if (!(before > 0)) return undefined;
      const value = Number((((now - before) / before) * 100).toFixed(1));
      return { value, direction: value >= 0 ? 'up' : 'down', label };
    };
    return {
      operatingHours: mk(summaryMetrics.operatingHours, p.operatingHours),
      distance: mk(summaryMetrics.distance, p.distance),
      fuel: mk(summaryMetrics.fuel, p.fuel),
      kmPerL: mk(summaryMetrics.efficiencyKmPerL, pKmL),
      lPer100: mk(summaryMetrics.consumptionLPer100km, pL100),
      refuelCount: mk(summaryMetrics.refuelCount, p.refuelCount),
      refueled: mk(summaryMetrics.totalRefueledLiters, p.totalRefueledLiters),
    };
  }, [prevCardData, cardGroup, cardVehicle, summaryMetrics, lang]);
  const liveOr = (key: string, sample: MetricCardTrend): MetricCardTrend | undefined =>
    LIVE_DATA ? cardTrends[key] : sample;

  // ---- Trend Figures Derived Data ----
  const chartAllRows = useMemo(() => buildMovingRows(chartData), [chartData]);

  const chartVehicleOptions = useMemo(
    () =>
      buildVehicleOptions(
        chartAllRows,
        chartGroup,
        t.common.allVehicles,
        t.common.allInGroup,
        translateFleetGroup(chartGroup, lang)
      ),
    [chartAllRows, chartGroup, lang, t]
  );

  const chartScopedRows = useMemo(() => {
    return chartAllRows.filter((row) => {
      if (chartGroup !== 'all' && row.fleetGroup !== chartGroup) return false;
      if (chartVehicle !== 'all' && row.vehicleNo !== chartVehicle) return false;
      return true;
    });
  }, [chartAllRows, chartGroup, chartVehicle]);

  const chartMetricsTotals = useMemo(() => {
    if (!chartData) {
      return {
        operatingHours: 0,
        distance: 0,
        fuel: 0,
        efficiencyKmPerL: 0,
        consumptionLPer100km: 0,
        refuelCount: 0,
        totalRefueledLiters: 0,
        activeVehiclesLabel: '120',
      };
    }

    const isFleetWide = !LIVE_DATA && chartGroup === 'all' && chartVehicle === 'all';
    if (isFleetWide) {
      const efficiencyKmPerL = chartData.movingFuel.efficiencyRatio;
      const sampleFuel = chartAllRows.reduce((sum, r) => sum + r.fuel, 0);
      const scaleFactor = sampleFuel > 0 ? chartData.movingFuel.totalFuel / sampleFuel : 1;
      const sampleRefuelCount = chartAllRows.reduce((sum, r) => sum + r.refuelCount, 0);
      const sampleRefueledLiters = chartAllRows.reduce((sum, r) => sum + r.totalRefueledLiters, 0);

      return {
        operatingHours: chartData.movingFuel.totalOperatingHours,
        distance: chartData.movingFuel.totalDistance,
        fuel: chartData.movingFuel.totalFuel,
        efficiencyKmPerL,
        consumptionLPer100km: efficiencyKmPerL > 0 ? 100 / efficiencyKmPerL : 0,
        refuelCount: Math.round(sampleRefuelCount * scaleFactor),
        totalRefueledLiters: Number((sampleRefueledLiters * scaleFactor).toFixed(1)),
        activeVehiclesLabel: String(chartData.totalActiveVehicles),
      };
    }

    const operatingHours = chartScopedRows.reduce((sum, r) => sum + r.operatingHours, 0);
    const distance = chartScopedRows.reduce((sum, r) => sum + r.distance, 0);
    const fuel = chartScopedRows.reduce((sum, r) => sum + r.fuel, 0);
    const efficiencyKmPerL = fuel > 0 ? distance / fuel : 0;
    const consumptionLPer100km = distance > 0 ? (fuel / distance) * 100 : 0;
    const refuelCount = chartScopedRows.reduce((sum, r) => sum + r.refuelCount, 0);
    const totalRefueledLiters = Number(
      chartScopedRows.reduce((sum, r) => sum + r.totalRefueledLiters, 0).toFixed(1)
    );

    return {
      operatingHours,
      distance,
      fuel,
      efficiencyKmPerL,
      consumptionLPer100km,
      refuelCount,
      totalRefueledLiters,
      activeVehiclesLabel: `${chartScopedRows.length} / ${chartData.totalActiveVehicles}`,
    };
  }, [chartData, chartAllRows, chartScopedRows, chartGroup, chartVehicle]);

  const chartTrendSeries = useMemo(() => {
    if (!chartData) {
      return {
        operatingHours: [] as TimeSeriesDataPoint[],
        distanceTraveled: [] as TimeSeriesDataPoint[],
        totalFuelConsumed: [] as TimeSeriesDataPoint[],
        fuelRateKmPerL: [] as TimeSeriesDataPoint[],
        fuelRateLPer100km: [] as TimeSeriesDataPoint[],
        refuelCount: [] as TimeSeriesDataPoint[],
        totalRefueledLiters: [] as TimeSeriesDataPoint[],
      };
    }

    if (LIVE_DATA) return buildLiveMetricTrendSeries(chartScopedRows);
    return buildMetricTrendSeries(
      chartStartDateTime,
      chartEndDateTime,
      chartMetricsTotals,
      `${chartGroup}:${chartVehicle}`
    );
  }, [
    chartData,
    chartStartDateTime,
    chartEndDateTime,
    chartMetricsTotals,
    chartGroup,
    chartVehicle,
    chartScopedRows,
  ]);

  const chartScopeSubtitle = useMemo(() => {
    if (chartVehicle !== 'all') return `${chartVehicle} · ${chartPeriodDisplayLabel}`;
    if (chartGroup !== 'all') {
      return `${translateFleetGroup(chartGroup, lang)} · ${chartPeriodDisplayLabel}`;
    }
    return `${t.common.allVehicles} · ${chartPeriodDisplayLabel}`;
  }, [chartGroup, chartVehicle, chartPeriodDisplayLabel, lang, t]);

  // ---- Vehicle Breakdown Table Derived Data (Day-by-Day across selected range) ----
  const tableAllRows = useMemo(() => buildMovingRows(tableData), [tableData]);

  const tableVehicleOptions = useMemo(
    () =>
      buildVehicleOptions(
        tableAllRows,
        tableGroup,
        t.common.allVehicles,
        t.common.allInGroup,
        translateFleetGroup(tableGroup, lang)
      ),
    [tableAllRows, tableGroup, lang, t]
  );

  const tableScopedVehicles = useMemo(() => {
    return tableAllRows.filter((row) => {
      if (tableGroup !== 'all' && row.fleetGroup !== tableGroup) return false;
      if (tableVehicle !== 'all' && row.vehicleNo !== tableVehicle) return false;
      return true;
    });
  }, [tableAllRows, tableGroup, tableVehicle]);

  const tableRangeDays = useMemo(
    () => getSelectedRangeDays(tableStartDateTime, tableEndDateTime),
    [tableStartDateTime, tableEndDateTime]
  );

  const tableDailyRows = useMemo(() => {
    const useLiveDailyOnly = LIVE_DATA && !isDemoMode();
    return buildDailyBreakdownRows(tableScopedVehicles, tableRangeDays, useLiveDailyOnly);
  }, [tableScopedVehicles, tableRangeDays]);

  const tableRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return tableDailyRows;
    return tableDailyRows.filter(
      (row) =>
        matchesSearch(q, row.vehicleNo) ||
        matchesSearch(q, row.fleetGroup) ||
        row.date.toLowerCase().includes(q) ||
        formatTableDate(row.date, lang).toLowerCase().includes(q)
    );
  }, [tableDailyRows, searchQuery, lang]);

  useEffect(() => {
    setTablePage(1);
  }, [tableStartDateTime, tableEndDateTime, tableGroup, tableVehicle, searchQuery]);

  const totalTablePages = Math.max(1, Math.ceil(tableRows.length / TABLE_PAGE_SIZE));
  const paginatedTableRows = useMemo(() => {
    const startIdx = (tablePage - 1) * TABLE_PAGE_SIZE;
    return tableRows.slice(startIdx, startIdx + TABLE_PAGE_SIZE);
  }, [tableRows, tablePage]);

  const tableActiveVehiclesLabel = useMemo(() => {
    if (!tableData) return '120';
    const isFleetWide = tableGroup === 'all' && tableVehicle === 'all';
    if (isFleetWide) return String(tableData.totalActiveVehicles);
    return `${tableScopedVehicles.length} / ${tableData.totalActiveVehicles}`;
  }, [tableData, tableGroup, tableVehicle, tableScopedVehicles.length]);

  // ---- Handlers: Summary Cards ----
  const handleCardGroupChange = (group: string) => {
    setCardGroup(group);
    setCardVehicle('all');
  };

  const handleCardPeriodChange = (start: string, end: string) => {
    setCardStartDateTime(start);
    setCardEndDateTime(end);
  };

  const handleResetCardFilters = () => {
    setCardGroup('all');
    setCardVehicle('all');
  };

  // ---- Handlers: Trend Figures ----
  const handleChartGroupChange = (group: string) => {
    setChartGroup(group);
    setChartVehicle('all');
  };

  const handleChartPeriodChange = (start: string, end: string) => {
    setChartStartDateTime(start);
    setChartEndDateTime(end);
  };

  const handleResetChartFilters = () => {
    setChartGroup('all');
    setChartVehicle('all');
  };

  // ---- Handlers: Vehicle Breakdown Table ----
  const handleTableGroupChange = (group: string) => {
    setTableGroup(group);
    setTableVehicle('all');
  };

  const handleTablePeriodChange = (start: string, end: string) => {
    setTableStartDateTime(start);
    setTableEndDateTime(end);
  };

  const handleResetTableFilters = () => {
    setTableGroup('all');
    setTableVehicle('all');
    setSearchQuery('');
  };

  const isAr = lang === 'ar';

  const handleExportCardsReport = async (format: ExportFormat, anchorEl?: HTMLElement | null) => {
    if (!cardData) return;
    setExportingCards(true);
    try {
      const startStamp = cardStartDateTime ? cardStartDateTime.replace(':', '-') : 'start';
      const endStamp = cardEndDateTime ? cardEndDateTime.replace(':', '-') : 'end';
      const cards = [
        {
          label: t.fuelConsumption.operatingHours,
          value: `${formatNumber(summaryMetrics.operatingHours)} ${t.common.hrs}`,
          subtitle: t.fuelConsumption.operatingHoursSub,
        },
        {
          label: t.fuelConsumption.distanceTraveled,
          value: `${formatNumber(summaryMetrics.distance)} ${t.common.km}`,
          subtitle: t.fuelConsumption.distanceTraveledSub,
        },
        {
          label: isAr ? 'إجمالي الوقود المستهلك' : 'Total Fuel Consumed',
          value: `${formatNumber(summaryMetrics.fuel, 1)} ${t.common.ltr}`,
          subtitle: isAr
            ? 'إجمالي كمية الوقود المستهلكة خلال الفترة المحددة'
            : 'Total fuel volume consumed across selected period',
        },
        {
          label: isAr ? 'معدل الوقود (كم/لتر)' : 'Fuel Rate (km/L)',
          value: `${summaryMetrics.efficiencyKmPerL.toFixed(2)} ${t.common.kmPerL}`,
          subtitle: t.fuelConsumption.fuelEfficiencySub,
        },
        {
          label: isAr ? 'معدل الوقود (لتر/100كم)' : 'Fuel Rate (L/100km)',
          value: `${summaryMetrics.consumptionLPer100km.toFixed(2)} ${t.common.lPer100km}`,
          subtitle: `${t.fuelConsumption.fuelConsumptionSubPrefix} (${formatNumber(summaryMetrics.fuel, 1)} ${t.common.ltr})`,
        },
        {
          label: isAr ? 'عدد عمليات التزود' : 'Refueling Count',
          value: `${formatNumber(summaryMetrics.refuelCount, 0)} ${t.common.events}`,
          subtitle: isAr
            ? 'عمليات التزود التي رصدها حساس الوقود'
            : 'Sensor-detected refueling events',
        },
        {
          label: isAr ? 'إجمالي الوقود المُزوَّد' : 'Total Refueled',
          value: `${formatNumber(summaryMetrics.totalRefueledLiters, 1)} ${t.common.ltr}`,
          subtitle:
            summaryMetrics.refuelCount > 0
              ? isAr
                ? `المتوسط ${formatNumber(summaryMetrics.totalRefueledLiters / summaryMetrics.refuelCount, 1)} ${t.common.ltr} / عملية`
                : `Avg ${formatNumber(summaryMetrics.totalRefueledLiters / summaryMetrics.refuelCount, 1)} ${t.common.ltr} / refuel`
              : undefined,
        },
      ];

      await exportFormattedReport(format, {
        title: t.nav.fuelConsumptionReport,
        sectionKind: 'cards',
        filenameBase: `fuel-consumption-cards-${startStamp}_to_${endStamp}`,
        lang,
        metadata: [
          { label: isAr ? 'الفترة الزمنية' : 'Time Period', value: cardPeriodDisplayLabel },
          {
            label: isAr ? 'مجموعة المركبات' : 'Vehicle Group',
            value: cardGroup === 'all' ? t.common.allGroups : translateFleetGroup(cardGroup, lang),
          },
          {
            label: isAr ? 'المركبة المحددة' : 'Vehicle',
            value: cardVehicle === 'all' ? t.common.allVehicles : cardVehicle,
          },
          { label: t.common.activeVehicles.replace(/:$/, ''), value: summaryMetrics.activeVehiclesLabel },
        ],
        cards,
        columns: isAr ? ['المؤشر', 'القيمة', 'الوصف'] : ['Metric', 'Value', 'Description'],
        rows: cards.map((c) => [c.label, c.value, c.subtitle || '—']),
        anchorEl,
      });

      setExportedCardsFormat(format);
      toast.success(
        format === 'pdf'
          ? t.common.exportPdfToast
          : format === 'excel'
            ? t.common.exportExcelToast
            : t.common.exportCsvToast
      );
      setTimeout(() => setExportedCardsFormat(null), 2500);
    } catch {
      toast.error(t.common.exportErrorToast);
    } finally {
      setExportingCards(false);
    }
  };

  const handleExportChartsReport = async (format: ExportFormat, anchorEl?: HTMLElement | null) => {
    if (!chartData || chartTrendSeries.operatingHours.length === 0) return;
    setExportingCharts(true);
    try {
      const startStamp = chartStartDateTime ? chartStartDateTime.replace(':', '-') : 'start';
      const endStamp = chartEndDateTime ? chartEndDateTime.replace(':', '-') : 'end';
      const columns = isAr
        ? [
            'التاريخ / الوقت',
            'ساعات التشغيل',
            'المسافة (كم)',
            'الوقود المستهلك (لتر)',
            'معدل الوقود (كم/لتر)',
            'معدل الوقود (لتر/100كم)',
            'عمليات التزود',
            'الوقود المُزوَّد (لتر)',
          ]
        : [
            'Date / Time',
            'Operating Hours',
            'Distance (km)',
            'Fuel Consumed (L)',
            'Fuel Rate (km/L)',
            'Fuel Rate (L/100km)',
            'Refuels',
            'Total Refueled (L)',
          ];

      const rows = chartTrendSeries.operatingHours.map((pt, idx) => [
        pt.date,
        pt.value,
        chartTrendSeries.distanceTraveled[idx]?.value ?? 0,
        chartTrendSeries.totalFuelConsumed[idx]?.value ?? 0,
        chartTrendSeries.fuelRateKmPerL[idx]?.value ?? 0,
        chartTrendSeries.fuelRateLPer100km[idx]?.value ?? 0,
        chartTrendSeries.refuelCount[idx]?.value ?? 0,
        chartTrendSeries.totalRefueledLiters[idx]?.value ?? 0,
      ]);

      await exportFormattedReport(format, {
        title: t.nav.fuelConsumptionReport,
        sectionKind: 'figures',
        filenameBase: `fuel-consumption-figures-${startStamp}_to_${endStamp}`,
        lang,
        metadata: [
          { label: isAr ? 'الفترة الزمنية' : 'Time Period', value: chartPeriodDisplayLabel },
          {
            label: isAr ? 'مجموعة المركبات' : 'Vehicle Group',
            value: chartGroup === 'all' ? t.common.allGroups : translateFleetGroup(chartGroup, lang),
          },
          {
            label: isAr ? 'المركبة المحددة' : 'Vehicle',
            value: chartVehicle === 'all' ? t.common.allVehicles : chartVehicle,
          },
          { label: t.common.activeVehicles.replace(/:$/, ''), value: chartMetricsTotals.activeVehiclesLabel },
        ],
        columns,
        rows,
        anchorEl,
      });

      setExportedChartsFormat(format);
      toast.success(
        format === 'pdf'
          ? t.common.exportPdfToast
          : format === 'excel'
            ? t.common.exportExcelToast
            : t.common.exportCsvToast
      );
      setTimeout(() => setExportedChartsFormat(null), 2500);
    } catch {
      toast.error(t.common.exportErrorToast);
    } finally {
      setExportingCharts(false);
    }
  };

  const handleExportTableReport = async (format: ExportFormat, anchorEl?: HTMLElement | null) => {
    if (tableRows.length === 0) return;
    setExportingTable(true);
    try {
      const startStamp = tableStartDateTime ? tableStartDateTime.replace(':', '-') : 'start';
      const endStamp = tableEndDateTime ? tableEndDateTime.replace(':', '-') : 'end';
      const columns = isAr
        ? [
            'التاريخ',
            'رقم المركبة',
            'مجموعة الأسطول',
            'ساعات التشغيل',
            'المسافة (كم)',
            'الوقود المستهلك (لتر)',
            'معدل الوقود (كم/لتر)',
            'معدل الوقود (لتر/100كم)',
            'عمليات التزود',
            'الوقود المُزوَّد (لتر)',
          ]
        : [
            'Date',
            'Vehicle No.',
            'Fleet Group',
            'Operating Hours',
            'Distance (km)',
            'Fuel Consumed (L)',
            'Fuel Rate (km/L)',
            'Fuel Rate (L/100km)',
            'Refuels',
            'Total Refueled (L)',
          ];

      const rows = tableRows.map((row) => [
        formatTableDate(row.date, lang),
        row.vehicleNo,
        translateFleetGroup(row.fleetGroup, lang),
        row.operatingHours,
        row.distance,
        Number(row.fuel.toFixed(1)),
        Number(row.efficiency.toFixed(2)),
        Number(row.consumptionPer100km.toFixed(2)),
        row.refuelCount,
        Number(row.totalRefueledLiters.toFixed(1)),
      ]);

      await exportFormattedReport(format, {
        title: t.nav.fuelConsumptionReport,
        sectionKind: 'table',
        filenameBase: `fuel-consumption-table-${startStamp}_to_${endStamp}`,
        lang,
        metadata: [
          { label: isAr ? 'الفترة الزمنية' : 'Time Period', value: tablePeriodDisplayLabel },
          {
            label: isAr ? 'مجموعة المركبات' : 'Vehicle Group',
            value: tableGroup === 'all' ? t.common.allGroups : translateFleetGroup(tableGroup, lang),
          },
          {
            label: isAr ? 'المركبة المحددة' : 'Vehicle',
            value: tableVehicle === 'all' ? t.common.allVehicles : tableVehicle,
          },
          { label: t.common.activeVehicles.replace(/:$/, ''), value: tableActiveVehiclesLabel },
        ],
        columns,
        rows,
        rawRecords: tableRows,
        anchorEl,
      });

      setExportedTableFormat(format);
      toast.success(
        format === 'pdf'
          ? t.common.exportPdfToast
          : format === 'excel'
            ? t.common.exportExcelToast
            : t.common.exportCsvToast
      );
      setTimeout(() => setExportedTableFormat(null), 2500);
    } catch {
      toast.error(t.common.exportErrorToast);
    } finally {
      setExportingTable(false);
    }
  };

  const hasActiveCardScope = cardGroup !== 'all' || cardVehicle !== 'all';
  const hasActiveChartScope = chartGroup !== 'all' || chartVehicle !== 'all';
  const hasActiveTableScope =
    tableGroup !== 'all' || tableVehicle !== 'all' || searchQuery.trim() !== '';

  const columns = useMemo<DataTableColumn<MovingVehicleDailyRow>[]>(
    () => [
      {
        key: 'date',
        header: isAr ? 'التاريخ' : 'Date',
        sortable: true,
        render: (val) => (
          <span className="whitespace-nowrap font-medium text-ink">
            {formatTableDate(String(val), lang)}
          </span>
        ),
      },
      {
        key: 'vehicleNo',
        header: t.fuelConsumption.cols.vehicleNo,
        sortable: true,
        render: (val, row) => (
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs font-semibold text-ink">{String(val)}</span>
            {row.isTopPerformer ? (
              <Badge variant="success" size="sm" icon={<Award className="h-3 w-3" />}>
                {t.fuelConsumption.topEfficiency}
              </Badge>
            ) : null}
          </div>
        ),
      },
      {
        key: 'fleetGroup',
        header: t.fuelConsumption.cols.fleetGroup,
        sortable: true,
        render: (val) => (
          <Badge variant="neutral" size="sm">
            {translateFleetGroup(String(val), lang)}
          </Badge>
        ),
      },
      {
        key: 'operatingHours',
        header: t.fuelConsumption.cols.operatingHours,
        align: 'right',
        sortable: true,
        render: (val) => `${formatNumber(Number(val))} ${t.common.hrs}`,
      },
      {
        key: 'distance',
        header: t.fuelConsumption.cols.distance,
        align: 'right',
        sortable: true,
        render: (val) => `${formatNumber(Number(val))} ${t.common.km}`,
      },
      {
        key: 'fuel',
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
        key: 'efficiency',
        header: isAr ? 'معدل الوقود (كم/لتر)' : 'Fuel Rate (km/L)',
        align: 'right',
        sortable: true,
        render: (val, row) => (
          <span
            className={
              row.isTopPerformer
                ? 'inline-flex items-center rounded-full bg-success-light px-2.5 py-0.5 text-xs font-semibold text-success-dark'
                : 'font-semibold text-ink'
            }
          >
            {Number(val).toFixed(2)} {t.common.kmPerL}
          </span>
        ),
      },
      {
        key: 'consumptionPer100km',
        header: isAr ? 'معدل الوقود (لتر/100كم)' : 'Fuel Rate (L/100km)',
        align: 'right',
        sortable: true,
        render: (val) => (
          <span className="font-medium text-ink">
            {Number(val).toFixed(2)} {t.common.lPer100km}
          </span>
        ),
      },
      {
        key: 'refuelCount',
        header: isAr ? 'عدد عمليات التزود' : 'Refueling Count',
        align: 'right',
        sortable: true,
        render: (val) => (
          <span className="font-medium text-ink">{formatNumber(Number(val), 0)}</span>
        ),
      },
      {
        key: 'totalRefueledLiters',
        header: isAr ? 'إجمالي الوقود المُزوَّد (لتر)' : 'Total Refueled (Ltr)',
        align: 'right',
        sortable: true,
        render: (val) => (
          <span className="font-semibold text-ink">
            {formatNumber(Number(val), 1)} {t.common.ltr}
          </span>
        ),
      },
    ],
    [isAr, lang, t]
  );

  return (
    <div className="space-y-8">
      {/* ================= Section 1: Standalone Summary Cards ================= */}
      <div data-export-section="cards" className="space-y-4">
        <ReportControlBar
          ariaLabel={isAr ? 'عناصر تحكم بطاقات الملخص' : 'Summary cards controls'}
          sectionLabel={isAr ? 'عناصر تحكم بطاقات الملخص' : 'Summary Cards Controls'}
          startDateTime={cardStartDateTime}
          endDateTime={cardEndDateTime}
          onPeriodChange={handleCardPeriodChange}
          selectedGroup={cardGroup}
          onGroupChange={handleCardGroupChange}
          groupOptions={groupOptions}
          selectedVehicle={cardVehicle}
          onVehicleChange={setCardVehicle}
          vehicleOptions={cardVehicleOptions}
          activeVehiclesLabel={summaryMetrics.activeVehiclesLabel}
          activeVehiclesText={t.common.activeVehicles}
          hasActiveScope={hasActiveCardScope}
          onReset={handleResetCardFilters}
          resetLabel={t.common.reset}
          onExport={handleExportCardsReport}
          exporting={exportingCards}
          exportedFormat={exportedCardsFormat}
          exportDisabled={cardsLoading || !cardData}
          exportLabel={t.common.exportReport}
        />

        {cardsLoading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            <Skeleton variant="card" />
            <Skeleton variant="card" />
            <Skeleton variant="card" />
            <Skeleton variant="card" />
            <Skeleton variant="card" />
            <Skeleton variant="card" />
            <Skeleton variant="card" />
          </div>
        ) : cardsError || !cardData ? (
          <ErrorState
            compact
            title={isAr ? 'تعذّر تحميل مؤشرات الملخص' : 'Unable to load summary metrics'}
            message={cardsError ?? t.common.errorMessage}
            onRetry={refetchCards}
          />
        ) : (
          <section
            aria-label={isAr ? 'مؤشرات ملخص استهلاك الوقود' : 'Fuel consumption summary metrics'}
            className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
          >
            <MetricCard
              title={t.fuelConsumption.operatingHours}
              value={`${formatNumber(summaryMetrics.operatingHours)} ${t.common.hrs}`}
              subtitle={t.fuelConsumption.operatingHoursSub}
              icon={<Timer className="h-6 w-6" />}
              color="primary"
              trend={liveOr('operatingHours', {
                value: 4.2,
                direction: 'up',
                label: t.fuelConsumption.utilization,
              })}
            />
            <MetricCard
              title={t.fuelConsumption.distanceTraveled}
              value={`${formatNumber(summaryMetrics.distance)} ${t.common.km}`}
              subtitle={t.fuelConsumption.distanceTraveledSub}
              icon={<Route className="h-6 w-6" />}
              color="success"
              trend={liveOr('distance', {
                value: 6.1,
                direction: 'up',
                label: t.liveMonitoring.vsLastMonth,
              })}
            />
            <MetricCard
              title={isAr ? 'إجمالي الوقود المستهلك' : 'Total Fuel Consumed'}
              value={`${formatNumber(summaryMetrics.fuel, 1)} ${t.common.ltr}`}
              subtitle={
                isAr
                  ? 'إجمالي كمية الوقود المستهلكة خلال الفترة المحددة'
                  : 'Total fuel volume consumed across selected period'
              }
              icon={<Flame className="h-6 w-6" />}
              color="danger"
              trend={liveOr('fuel', {
                value: -1.8,
                direction: 'down',
                label: t.liveMonitoring.vsLastMonth,
              })}
            />
            <MetricCard
              title={isAr ? 'معدل الوقود (كم/لتر)' : 'Fuel Rate (km/L)'}
              value={`${summaryMetrics.efficiencyKmPerL.toFixed(2)} ${t.common.kmPerL}`}
              subtitle={t.fuelConsumption.fuelEfficiencySub}
              icon={<Gauge className="h-6 w-6" />}
              color="info"
              trend={liveOr('kmPerL', {
                value: 2.4,
                direction: 'up',
                label: t.fuelConsumption.efficiencyLabel,
              })}
            />
            <MetricCard
              title={isAr ? 'معدل الوقود (لتر/100كم)' : 'Fuel Rate (L/100km)'}
              value={`${summaryMetrics.consumptionLPer100km.toFixed(2)} ${t.common.lPer100km}`}
              subtitle={`${t.fuelConsumption.fuelConsumptionSubPrefix} (${formatNumber(summaryMetrics.fuel, 1)} ${t.common.ltr} ${t.fuelConsumption.totalSuffix})`}
              icon={<Fuel className="h-6 w-6" />}
              color="warning"
              trend={liveOr('lPer100', {
                value: -1.8,
                direction: 'down',
                label: t.fuelConsumption.per100km,
              })}
            />
            <MetricCard
              title={isAr ? 'عدد عمليات التزود' : 'Refueling Count'}
              value={`${formatNumber(summaryMetrics.refuelCount, 0)} ${summaryMetrics.refuelCount === 1 && lang !== 'ar' ? 'Event' : t.common.events}`}
              subtitle={
                isAr
                  ? 'عمليات التزود التي رصدها حساس الوقود في الفترة المحددة'
                  : 'Refuels detected by the fuel sensor in the selected period'
              }
              icon={<Droplets className="h-6 w-6" />}
              color="navy"
              trend={liveOr('refuelCount', {
                value: 3.1,
                direction: 'up',
                label: isAr ? 'التزود' : 'refuels',
              })}
            />
            <MetricCard
              title={isAr ? 'إجمالي الوقود المُزوَّد' : 'Total Refueled'}
              value={`${formatNumber(summaryMetrics.totalRefueledLiters, 1)} ${t.common.ltr}`}
              subtitle={
                summaryMetrics.refuelCount > 0
                  ? isAr
                    ? `المتوسط ${formatNumber(summaryMetrics.totalRefueledLiters / summaryMetrics.refuelCount, 1)} ${t.common.ltr} لكل عملية تزود`
                    : `Avg ${formatNumber(summaryMetrics.totalRefueledLiters / summaryMetrics.refuelCount, 1)} ${t.common.ltr} per refuel`
                  : isAr
                    ? 'كمية الوقود المضافة في عمليات التزود التي رصدها الحساس'
                    : 'Fuel added in the refuels detected by the sensor'
              }
              icon={<Fuel className="h-6 w-6" />}
              color="success"
              trend={liveOr('refueled', {
                value: 2.9,
                direction: 'up',
                label: isAr ? 'الكمية' : 'volume',
              })}
            />
          </section>
        )}
      </div>

      {/* ================= Section 2: Standalone Trend Figures ================= */}
      <div data-export-section="figures" className="space-y-4">
        <ReportControlBar
          ariaLabel={isAr ? 'عناصر تحكم الرسوم البيانية للاتجاهات' : 'Trend figures controls'}
          sectionLabel={isAr ? 'عناصر تحكم الرسوم البيانية للاتجاهات' : 'Trend Figures Controls'}
          startDateTime={chartStartDateTime}
          endDateTime={chartEndDateTime}
          onPeriodChange={handleChartPeriodChange}
          selectedGroup={chartGroup}
          onGroupChange={handleChartGroupChange}
          groupOptions={groupOptions}
          selectedVehicle={chartVehicle}
          onVehicleChange={setChartVehicle}
          vehicleOptions={chartVehicleOptions}
          activeVehiclesLabel={chartMetricsTotals.activeVehiclesLabel}
          activeVehiclesText={t.common.activeVehicles}
          hasActiveScope={hasActiveChartScope}
          onReset={handleResetChartFilters}
          resetLabel={t.common.reset}
          onExport={handleExportChartsReport}
          exporting={exportingCharts}
          exportedFormat={exportedChartsFormat}
          exportDisabled={
            chartsLoading || !chartData || chartTrendSeries.operatingHours.length === 0
          }
          exportLabel={t.common.exportReport}
        />

        {chartsError ? (
          <ErrorState
            compact
            title={isAr ? 'تعذّر تحميل الرسوم البيانية للاتجاهات' : 'Unable to load trend figures'}
            message={chartsError}
            onRetry={refetchCharts}
          />
        ) : (
          <section
            aria-label={
              isAr
                ? 'الرسوم البيانية لساعات التشغيل والمسافة وإجمالي الوقود المستهلك ومعدل الوقود وعدد عمليات التزود وإجمالي الوقود المُزوَّد'
                : 'Operating hours, distance traveled, total fuel consumed, fuel rate, refueling count, and total refueled trend figures'
            }
            className="grid grid-cols-1 gap-6 lg:grid-cols-2"
          >
            <AreaChart
              title={t.fuelConsumption.operatingHours}
              subtitle={chartScopeSubtitle}
              data={chartTrendSeries.operatingHours}
              color="#2A7EBD"
              valueType="hours"
              showTimeframeToggle={false}
              loading={chartsLoading}
            />
            <AreaChart
              title={t.fuelConsumption.distanceTraveled}
              subtitle={chartScopeSubtitle}
              data={chartTrendSeries.distanceTraveled}
              color="#48B0B8"
              valueType="km"
              showTimeframeToggle={false}
              loading={chartsLoading}
            />
            <AreaChart
              title={isAr ? 'إجمالي الوقود المستهلك' : 'Total Fuel Consumed'}
              subtitle={chartScopeSubtitle}
              data={chartTrendSeries.totalFuelConsumed}
              color="#C2413A"
              valueType="liters"
              showTimeframeToggle={false}
              loading={chartsLoading}
              className="lg:col-span-2"
            />
            <AreaChart
              title={isAr ? 'معدل الوقود (كم/لتر)' : 'Fuel Rate (km/L)'}
              subtitle={chartScopeSubtitle}
              data={chartTrendSeries.fuelRateKmPerL}
              color="#329BCF"
              valueType="kmPerL"
              showTimeframeToggle={false}
              loading={chartsLoading}
            />
            <AreaChart
              title={isAr ? 'معدل الوقود (لتر/100كم)' : 'Fuel Rate (L/100km)'}
              subtitle={chartScopeSubtitle}
              data={chartTrendSeries.fuelRateLPer100km}
              color="#C98A1B"
              valueType="lPer100km"
              showTimeframeToggle={false}
              loading={chartsLoading}
            />
            <AreaChart
              title={isAr ? 'عدد عمليات التزود' : 'Refueling Count'}
              subtitle={chartScopeSubtitle}
              data={chartTrendSeries.refuelCount}
              color="#283A88"
              valueType="count"
              showTimeframeToggle={false}
              loading={chartsLoading}
            />
            <AreaChart
              title={isAr ? 'إجمالي الوقود المُزوَّد' : 'Total Refueled'}
              subtitle={chartScopeSubtitle}
              data={chartTrendSeries.totalRefueledLiters}
              color="#1E6A4C"
              valueType="liters"
              showTimeframeToggle={false}
              loading={chartsLoading}
            />
          </section>
        )}
      </div>

      {/* ================= Section 3: Standalone Vehicle Breakdown Table ================= */}
      <div data-export-section="table" className="space-y-4">
        <ReportControlBar
          ariaLabel={isAr ? 'عناصر تحكم جدول المركبات' : 'Vehicle table controls'}
          sectionLabel={isAr ? 'عناصر تحكم جدول المركبات' : 'Vehicle Table Controls'}
          startDateTime={tableStartDateTime}
          endDateTime={tableEndDateTime}
          onPeriodChange={handleTablePeriodChange}
          selectedGroup={tableGroup}
          onGroupChange={handleTableGroupChange}
          groupOptions={groupOptions}
          selectedVehicle={tableVehicle}
          onVehicleChange={setTableVehicle}
          vehicleOptions={tableVehicleOptions}
          activeVehiclesLabel={tableActiveVehiclesLabel}
          activeVehiclesText={t.common.activeVehicles}
          hasActiveScope={hasActiveTableScope}
          onReset={handleResetTableFilters}
          resetLabel={t.common.reset}
          onExport={handleExportTableReport}
          exporting={exportingTable}
          exportedFormat={exportedTableFormat}
          exportDisabled={tableLoading || tableRows.length === 0}
          exportLabel={t.common.exportReport}
        />

        {tableError ? (
          <ErrorState
            compact
            title={
              isAr ? 'تعذّر تحميل جدول تفصيل المركبات' : 'Unable to load vehicle breakdown table'
            }
            message={tableError}
            onRetry={refetchTable}
          />
        ) : (
          <Card noPadding>
            <Card.Header>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h3 className="text-base font-semibold leading-snug text-ink">
                    {t.fuelConsumption.tableTitle}
                  </h3>
                  <Badge variant="info" size="md" icon={<CalendarClock className="h-3.5 w-3.5" />}>
                    {tablePeriodDisplayLabel}
                  </Badge>
                  <Badge variant="neutral" size="sm">
                    {tableRangeDays.length}{' '}
                    {isAr
                      ? tableRangeDays.length === 1
                        ? 'يوم'
                        : 'أيام'
                      : tableRangeDays.length === 1
                        ? 'Day'
                        : 'Days'}
                  </Badge>
                </div>
                <p className="mt-0.5 text-xs text-ink-muted">
                  {tableVehicle !== 'all'
                    ? isAr
                      ? `عرض ${tableRows.length} سجل يومي للمركبة ${tableVehicle} (${tableRangeDays.length} ${tableRangeDays.length === 1 ? 'يوم' : 'أيام'}).`
                      : `Showing ${tableRows.length} daily ${tableRows.length === 1 ? 'row' : 'rows'} for ${tableVehicle} (${tableRangeDays.length} ${tableRangeDays.length === 1 ? 'day' : 'days'}).`
                    : tableGroup !== 'all'
                      ? isAr
                        ? `عرض ${tableRows.length} سجل يومي لعدد ${tableScopedVehicles.length} مركبة في ${translateFleetGroup(tableGroup, lang)}.`
                        : `Showing ${tableRows.length} daily rows across ${tableScopedVehicles.length} vehicles in ${translateFleetGroup(tableGroup, lang)}.`
                      : isAr
                        ? `تفصيل يوم بيوم لعدد ${tableScopedVehicles.length} مركبة خلال ${tableRangeDays.length} ${tableRangeDays.length === 1 ? 'يوم' : 'أيام'} (${tableRows.length} سجل).`
                        : `Day-by-day breakdown across ${tableScopedVehicles.length} vehicles over ${tableRangeDays.length} ${tableRangeDays.length === 1 ? 'day' : 'days'} (${tableRows.length} rows).`}
                </p>
              </div>
              <div className="flex shrink-0 flex-wrap items-center gap-3">
                <Badge variant="success" dot>
                  {t.fuelConsumption.top3Highlighted}
                </Badge>
                <Input
                  aria-label={t.fuelConsumption.searchPlaceholder}
                  placeholder={t.fuelConsumption.searchPlaceholder}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  vehicleSuggestions
                  leftIcon={<Search className="h-4 w-4" />}
                  wrapperClassName="w-full sm:w-52"
                />
              </div>
            </Card.Header>
            <Card.Body noPadding>
              {tableLoading ? (
                <Skeleton variant="table-row" count={6} />
              ) : (
                <>
                  <DataTable
                    columns={columns}
                    data={paginatedTableRows}
                    rowKey={(row) => row.rowId}
                    rowClassName={(row) =>
                      row.isTopPerformer ? 'bg-success-light/35 hover:bg-success-light/55' : ''
                    }
                    caption={`${t.fuelConsumption.tableTitle} — ${tablePeriodDisplayLabel}`}
                    emptyMessage={t.fuelConsumption.emptyMessage}
                  />
                  {totalTablePages > 1 ? (
                    <div className="border-t border-line/70 px-4 py-2">
                      <Pagination
                        currentPage={tablePage}
                        totalPages={totalTablePages}
                        onPageChange={setTablePage}
                        totalItems={tableRows.length}
                        pageSize={TABLE_PAGE_SIZE}
                      />
                    </div>
                  ) : null}
                </>
              )}
            </Card.Body>
          </Card>
        )}
      </div>
    </div>
  );
}
