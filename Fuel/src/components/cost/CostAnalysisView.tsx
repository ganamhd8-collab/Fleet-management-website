'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { addMinutes, differenceInMinutes, format, isValid, parseISO } from 'date-fns';
import {
  AlertTriangle,
  CalendarClock,
  Droplets,
  Fuel,
  Gauge,
  PiggyBank,
  RotateCcw,
  Search,
  Timer,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { AreaChart } from '@/components/charts';
import {
  Badge,
  Button,
  Card,
  DataTable,
  DateTimePeriodPicker,
  ErrorState,
  ExportReportButton,
  Input,
  Pagination,
  Select,
  Skeleton,
  Tooltip,
  formatDateTimePeriod,
  getDefaultTodayPeriod,
  type DataTableColumn,
  type SelectOption,
} from '@/components/ui';
import { useTranslation } from '@/components/providers/LanguageProvider';
import { useExport, type ExportColumn } from '@/hooks/useExport';
import type { ExportFormat } from '@/lib/reportExporter';
import { useSimulatedFetch } from '@/hooks/useSimulatedFetch';
import {
  translateFleetGroup,
  translateGroupOption,
  type Language,
} from '@/lib/i18n';
import { cn, formatEgp, formatNumber } from '@/lib/utils';
import { api } from '@/services/api';
import type { CostDayFigure, TankKind, TimeSeriesDataPoint, VehicleCostEfficiencyRow } from '@/types';
import { LIVE_DATA } from '@/lib/liveDefaults';
import { isDemoMode } from '@/lib/demoMode';
import { matchesSearch } from '@/lib/search';
import {
  MAJOR_TANK_COLOR,
  MINOR_TANK_COLOR,
  fetchTankCountByVehicle,
  hashSeed,
  matchesTankSearch,
} from '@/components/reports/dualTankReportUtils';

const PAGE_SIZE = 10;

const VEHICLE_GROUP_VALUES = [
  'all',
  'Heavy Vehicles',
  'Light Vehicles',
  'Group A',
  'Group B',
] as const;

interface CostVehicleRow extends VehicleCostEfficiencyRow {
  rowId: string;
  tankType: TankKind;
  hasMinorTank: boolean;
  totalRefuelingCostEgp: number;
  totalFuelConsumedCostEgp: number;
  refueledLiters: number;
  daily?: CostDayFigure[];
}

interface CostKpiSummary {
  totalFuelCostEgp: number;
  totalRefuelingCostEgp: number;
  totalRefueledLiters: number;
  totalFuelConsumedCostEgp: number;
  consumedSharePercent: number;
  totalDistanceKm: number;
  totalOperatingHours: number;
  totalLiters: number;
  costPerKmEgp: number;
  costPerOperatingHourEgp: number;
  totalLeakLossEgp: number;
  totalLeakedLiters: number;
  vehiclesWithLeaks: number;
}

function aggregateCostKpis(rows: CostVehicleRow[], unitPriceEgp: number): CostKpiSummary {
  const totalFuelCostEgp = rows.reduce((sum, v) => sum + v.totalFuelCostEgp, 0);
  const totalDistanceKm = rows.reduce((sum, v) => sum + v.distanceKm, 0);
  const totalOperatingHours = rows.reduce((sum, v) => sum + v.operatingHours, 0);
  const totalLiters = rows.reduce((sum, v) => sum + v.fuelConsumedLiters, 0);
  const totalLeakLossEgp = rows.reduce((sum, v) => sum + v.leakLossCostEgp, 0);
  const totalLeakedLiters = rows.reduce((sum, v) => sum + v.leakedLiters, 0);
  const vehiclesWithLeaks = rows.filter((v) => v.leakLossCostEgp > 0).length;

  const totalFuelConsumedCostEgp = Math.round(totalLiters * unitPriceEgp);
  const totalRefueledLiters = Number(
    rows.reduce((sum, v) => sum + v.refueledLiters, 0).toFixed(1)
  );
  const totalRefuelingCostEgp = Math.round(totalRefueledLiters * unitPriceEgp);
  const consumedSharePercent =
    totalRefuelingCostEgp > 0
      ? Math.round((totalFuelConsumedCostEgp / totalRefuelingCostEgp) * 100)
      : 0;

  const costPerKmEgp = totalDistanceKm > 0 ? totalFuelCostEgp / totalDistanceKm : 0;
  const costPerOperatingHourEgp =
    totalOperatingHours > 0 ? totalFuelCostEgp / totalOperatingHours : 0;

  return {
    totalFuelCostEgp,
    totalRefuelingCostEgp,
    totalRefueledLiters,
    totalFuelConsumedCostEgp,
    consumedSharePercent,
    totalDistanceKm,
    totalOperatingHours,
    totalLiters,
    costPerKmEgp,
    costPerOperatingHourEgp,
    totalLeakLossEgp,
    totalLeakedLiters,
    vehiclesWithLeaks,
  };
}

/** Expand vehicles into Major Tank rows (all vehicles) + Minor Tank rows (two-tank vehicles only). */
function expandCostRowsWithTanks(
  vehicles: VehicleCostEfficiencyRow[],
  scale: number,
  unitPriceEgp: number,
  tankCountByVehicle: Map<string, 'single' | 'multi'>,
  isLive: boolean
): CostVehicleRow[] {
  const expanded: CostVehicleRow[] = [];
  const vehiclesWithExplicitMinor = new Set(
    vehicles.filter((v) => v.tankType === 'minor').map((v) => v.vehicleNo)
  );

  for (const v of vehicles) {
    const buildMajorValues = () => {
      if (isLive) {
        return {
          ...v,
          refueledLiters: v.refueledLiters ?? 0,
          totalRefuelingCostEgp: v.totalRefuelingCostEgp ?? 0,
          totalFuelConsumedCostEgp: v.totalFuelConsumedCostEgp ?? v.totalFuelCostEgp,
        };
      }
      const distanceKm = Math.max(1, Math.round(v.distanceKm * scale));
      const operatingHours = Math.max(1, Number((v.operatingHours * scale).toFixed(1)));
      const fuelConsumedLiters = Number(Math.max(0.5, v.fuelConsumedLiters * scale).toFixed(1));
      const leakedLiters = Number((v.leakedLiters * scale).toFixed(1));
      const totalFuelCostEgp = Math.max(10, Math.round(v.totalFuelCostEgp * scale));
      const totalFuelConsumedCostEgp = Math.round(fuelConsumedLiters * unitPriceEgp);
      const totalRefueledLiters = Number((fuelConsumedLiters * 1.045 + leakedLiters).toFixed(1));
      const totalRefuelingCostEgp = Math.round(totalRefueledLiters * unitPriceEgp);
      return {
        ...v,
        distanceKm,
        operatingHours,
        fuelConsumedLiters,
        totalFuelCostEgp,
        totalRefuelingCostEgp,
        totalFuelConsumedCostEgp,
        refueledLiters: totalRefueledLiters,
        plannedBudgetEgp: Math.round(v.plannedBudgetEgp * scale),
        costPerKmEgp: distanceKm > 0 ? Number((totalFuelCostEgp / distanceKm).toFixed(2)) : 0,
        costPerOperatingHourEgp:
          operatingHours > 0 ? Number((totalFuelCostEgp / operatingHours).toFixed(2)) : 0,
        idleHours: Number((v.idleHours * scale).toFixed(1)),
        idleFuelLiters: Number((v.idleFuelLiters * scale).toFixed(1)),
        idleWasteCostEgp: Math.round(v.idleWasteCostEgp * scale),
        leakedLiters,
        leakLossCostEgp: Math.round(v.leakLossCostEgp * scale),
        potentialSavingsEgp: Math.round(v.potentialSavingsEgp * scale),
      };
    };

    const configured = tankCountByVehicle.get(v.vehicleNo);
    const hasMinorTank =
      typeof v.hasMinorTank === 'boolean'
        ? v.hasMinorTank
        : Boolean(v.minorTank) ||
          vehiclesWithExplicitMinor.has(v.vehicleNo) ||
          (configured !== undefined ? configured === 'multi' : v.fleetGroup === 'Heavy Vehicles');

    if (v.tankType === 'major' || v.tankType === 'minor') {
      const vals = buildMajorValues();
      expanded.push({
        ...vals,
        rowId: `${v.vehicleNo}::${v.tankType}`,
        tankType: v.tankType,
        hasMinorTank: v.tankType === 'minor' ? true : hasMinorTank,
      });
      continue;
    }

    const majorRow: CostVehicleRow = {
      ...buildMajorValues(),
      rowId: `${v.vehicleNo}::major`,
      tankType: 'major',
      hasMinorTank,
    };
    expanded.push(majorRow);

    if (hasMinorTank) {
      if (v.minorTank) {
        const m = v.minorTank;
        const mult = isLive ? 1 : scale;
        const distanceKm = Math.round((m.distanceKm ?? 0) * mult);
        const operatingHours = Number(((m.operatingHours ?? 0) * mult).toFixed(1));
        const fuelConsumedLiters = Number(((m.fuelConsumedLiters ?? 0) * mult).toFixed(1));
        const leakedLiters = Number(((m.leakedLiters ?? 0) * mult).toFixed(1));
        const totalFuelConsumedCostEgp = Math.round(
          (m.totalFuelConsumedCostEgp ?? fuelConsumedLiters * unitPriceEgp) * (isLive ? 1 : scale)
        );
        const totalFuelCostEgp = Math.round(
          (m.totalFuelCostEgp ?? totalFuelConsumedCostEgp) * (isLive ? 1 : scale)
        );
        const refueledLiters = Number(((m.refueledLiters ?? 0) * mult).toFixed(1));
        const totalRefuelingCostEgp = Math.round(
          (m.totalRefuelingCostEgp ?? refueledLiters * unitPriceEgp) * (isLive ? 1 : scale)
        );
        const minorDaily: CostDayFigure[] | undefined =
          m.daily ??
          v.daily?.map((d) => ({
            date: d.date,
            km: d.minorKm ?? 0,
            usedL: d.minorUsedL ?? 0,
            refuelL: d.minorRefuelL ?? 0,
            lossL: d.minorLossL ?? 0,
            engineH: d.minorEngineH ?? 0,
          }));
        expanded.push({
          ...majorRow,
          rowId: `${v.vehicleNo}::minor`,
          tankType: 'minor',
          hasMinorTank: true,
          distanceKm,
          operatingHours,
          fuelConsumedLiters,
          totalFuelCostEgp,
          totalFuelConsumedCostEgp,
          refueledLiters,
          totalRefuelingCostEgp,
          plannedBudgetEgp: Math.round((m.plannedBudgetEgp ?? 0) * mult),
          costPerKmEgp:
            m.costPerKmEgp ?? (distanceKm > 0 ? Number((totalFuelCostEgp / distanceKm).toFixed(2)) : 0),
          costPerOperatingHourEgp:
            m.costPerOperatingHourEgp ??
            (operatingHours > 0 ? Number((totalFuelCostEgp / operatingHours).toFixed(2)) : 0),
          idleHours: Number(((m.idleHours ?? 0) * mult).toFixed(1)),
          idleFuelLiters: Number(((m.idleFuelLiters ?? 0) * mult).toFixed(1)),
          idleWasteCostEgp: Math.round((m.idleWasteCostEgp ?? 0) * mult),
          leakedLiters,
          leakLossCostEgp: Math.round((m.leakLossCostEgp ?? leakedLiters * unitPriceEgp) * mult),
          potentialSavingsEgp: Math.round((m.potentialSavingsEgp ?? 0) * mult),
          daily: minorDaily,
        });
      } else if (isLive) {
        const minorDaily: CostDayFigure[] | undefined = v.daily?.map((d) => ({
          date: d.date,
          km: d.minorKm ?? 0,
          usedL: d.minorUsedL ?? 0,
          refuelL: d.minorRefuelL ?? 0,
          lossL: d.minorLossL ?? 0,
          engineH: d.minorEngineH ?? 0,
        }));
        const sumKm = minorDaily ? minorDaily.reduce((s, d) => s + d.km, 0) : 0;
        const sumUsedL = minorDaily ? minorDaily.reduce((s, d) => s + d.usedL, 0) : 0;
        const sumRefuelL = minorDaily ? minorDaily.reduce((s, d) => s + d.refuelL, 0) : 0;
        const sumLossL = minorDaily ? minorDaily.reduce((s, d) => s + d.lossL, 0) : 0;
        const sumHrs = minorDaily ? minorDaily.reduce((s, d) => s + d.engineH, 0) : 0;
        const consumedCost = Math.round(sumUsedL * unitPriceEgp);
        const refuelCost = Math.round(sumRefuelL * unitPriceEgp);
        const leakCost = Math.round(sumLossL * unitPriceEgp);
        expanded.push({
          ...majorRow,
          rowId: `${v.vehicleNo}::minor`,
          tankType: 'minor',
          hasMinorTank: true,
          distanceKm: Math.round(sumKm),
          operatingHours: Number(sumHrs.toFixed(1)),
          fuelConsumedLiters: Number(sumUsedL.toFixed(1)),
          totalFuelCostEgp: consumedCost,
          totalFuelConsumedCostEgp: consumedCost,
          refueledLiters: Number(sumRefuelL.toFixed(1)),
          totalRefuelingCostEgp: refuelCost,
          plannedBudgetEgp: 0,
          costPerKmEgp: sumKm >= 1 ? Number((consumedCost / sumKm).toFixed(2)) : 0,
          costPerOperatingHourEgp: sumHrs >= 0.1 ? Number((consumedCost / sumHrs).toFixed(2)) : 0,
          idleHours: 0,
          idleFuelLiters: 0,
          idleWasteCostEgp: 0,
          leakedLiters: Number(sumLossL.toFixed(1)),
          leakLossCostEgp: leakCost,
          potentialSavingsEgp: leakCost,
          daily: minorDaily,
        });
      } else {
        // Demo / Sample mode: proportional secondary tank values for two-tank vehicles
        const factor = 0.34 + (hashSeed(v.vehicleNo) % 13) * 0.01;
        const distanceKm = Math.max(1, Math.round(majorRow.distanceKm * (factor * 0.95)));
        const operatingHours = Math.max(
          0.5,
          Number((majorRow.operatingHours * factor).toFixed(1))
        );
        const fuelConsumedLiters = Number(
          Math.max(0.3, majorRow.fuelConsumedLiters * factor).toFixed(1)
        );
        const leakedLiters = Number((majorRow.leakedLiters * (factor * 0.85)).toFixed(1));
        const totalFuelConsumedCostEgp = Math.round(fuelConsumedLiters * unitPriceEgp);
        const totalFuelCostEgp = totalFuelConsumedCostEgp;
        const refueledLiters = Number((fuelConsumedLiters * 1.04 + leakedLiters).toFixed(1));
        const totalRefuelingCostEgp = Math.round(refueledLiters * unitPriceEgp);
        const idleHours = Number((majorRow.idleHours * factor).toFixed(1));
        const idleFuelLiters = Number((majorRow.idleFuelLiters * factor).toFixed(1));
        const idleWasteCostEgp = Math.round(majorRow.idleWasteCostEgp * factor);
        const leakLossCostEgp = Math.round(leakedLiters * unitPriceEgp);
        const potentialSavingsEgp = Math.round(majorRow.potentialSavingsEgp * factor);

        expanded.push({
          ...majorRow,
          rowId: `${v.vehicleNo}::minor`,
          tankType: 'minor',
          hasMinorTank: true,
          distanceKm,
          operatingHours,
          fuelConsumedLiters,
          totalFuelCostEgp,
          totalFuelConsumedCostEgp,
          refueledLiters,
          totalRefuelingCostEgp,
          plannedBudgetEgp: Math.round(majorRow.plannedBudgetEgp * factor),
          costPerKmEgp: distanceKm > 0 ? Number((totalFuelCostEgp / distanceKm).toFixed(2)) : 0,
          costPerOperatingHourEgp:
            operatingHours > 0 ? Number((totalFuelCostEgp / operatingHours).toFixed(2)) : 0,
          idleHours,
          idleFuelLiters,
          idleWasteCostEgp,
          leakedLiters,
          leakLossCostEgp,
          potentialSavingsEgp,
        });
      }
    }
  }

  return expanded;
}

/** The real day-by-day figures of the chosen vehicles, one point per day (per month past 62 days). */
function buildLiveTrendSeries(
  scopedVehicles: CostVehicleRow[],
  unitPriceEgp: number,
  sharedKeys?: string[]
) {
  const buckets = new Map<string, { km: number; used: number; refuel: number; loss: number; hrs: number }>();
  const days = new Set<string>();
  scopedVehicles.forEach((v) => (v.daily ?? []).forEach((d) => days.add(d.date)));
  const monthly = (sharedKeys ? sharedKeys.length : days.size) > 62;
  scopedVehicles.forEach((v) =>
    (v.daily ?? []).forEach((d) => {
      const key = monthly ? d.date.slice(0, 7) + '-01' : d.date;
      const b = buckets.get(key) ?? { km: 0, used: 0, refuel: 0, loss: 0, hrs: 0 };
      b.km += d.km || 0;
      b.used += d.usedL || 0;
      b.refuel += d.refuelL || 0;
      b.loss += d.lossL || 0;
      b.hrs += d.engineH || 0;
      buckets.set(key, b);
    })
  );
  const keys = sharedKeys ?? Array.from(buckets.keys()).sort();
  const emptyBucket = { km: 0, used: 0, refuel: 0, loss: 0, hrs: 0 };
  const egp = (l: number) => Math.round(l * unitPriceEgp);
  const pick = (f: (b: { km: number; used: number; refuel: number; loss: number; hrs: number }) => number) =>
    keys.map((k) => ({ date: k, value: f(buckets.get(k) ?? emptyBucket) }));
  return {
    totalRefuelingCost: pick((b) => egp(b.refuel)),
    totalFuelConsumedCost: pick((b) => egp(b.used)),
    // (a day with under 1 km or 0.1 engine hours has no meaningful rate: shown as 0)
    costPerKm: pick((b) => (b.km >= 1 ? Number((egp(b.used) / b.km).toFixed(2)) : 0)),
    leakLoss: pick((b) => egp(b.loss)),
    costPerOperatingHour: pick((b) => (b.hrs >= 0.1 ? Number((egp(b.used) / b.hrs).toFixed(2)) : 0)),
  };
}

function getPeriodScale(start: string, end: string): number {
  if (!start || !end) return 1 / 365;
  const s = parseISO(start);
  const e = parseISO(end);
  if (!isValid(s) || !isValid(e) || e <= s) return 1 / 365;
  const days = Math.max(0.25, differenceInMinutes(e, s) / (60 * 24));
  return Math.max(1 / 365, Math.min(1, days / 365));
}

function buildCostVehicleOptions(
  vehicles: CostVehicleRow[],
  selectedGroup: string,
  allVehiclesLabel: string,
  allInGroupLabel: string,
  lang: Language
): SelectOption[] {
  const pool =
    selectedGroup === 'all'
      ? vehicles
      : vehicles.filter((v) => v.fleetGroup === selectedGroup);
  const uniquePlates = Array.from(new Set(pool.map((v) => v.vehicleNo))).sort();
  return [
    {
      value: 'all',
      label:
        selectedGroup === 'all'
          ? allVehiclesLabel
          : `${allInGroupLabel} ${translateFleetGroup(selectedGroup, lang)}`,
    },
    ...uniquePlates.map((vehicleNo) => ({ value: vehicleNo, label: vehicleNo })),
  ];
}

function filterScopedVehicles(
  vehicles: CostVehicleRow[],
  selectedGroup: string,
  selectedVehicle: string
): CostVehicleRow[] {
  return vehicles.filter((v) => {
    if (selectedGroup !== 'all' && v.fleetGroup !== selectedGroup) return false;
    if (selectedVehicle !== 'all' && v.vehicleNo !== selectedVehicle) return false;
    return true;
  });
}

function buildCostTrendSeries(
  startDateTime: string,
  endDateTime: string,
  scopedVehicles: CostVehicleRow[],
  seedKey: string
): {
  totalRefuelingCost: TimeSeriesDataPoint[];
  totalFuelConsumedCost: TimeSeriesDataPoint[];
  costPerKm: TimeSeriesDataPoint[];
  leakLoss: TimeSeriesDataPoint[];
  costPerOperatingHour: TimeSeriesDataPoint[];
} {
  const totalCost = scopedVehicles.reduce((sum, v) => sum + v.totalFuelCostEgp, 0);
  const totalRefueling = scopedVehicles.reduce((sum, v) => sum + v.totalRefuelingCostEgp, 0);
  const totalConsumed = scopedVehicles.reduce((sum, v) => sum + v.totalFuelConsumedCostEgp, 0);
  const totalDistance = scopedVehicles.reduce((sum, v) => sum + v.distanceKm, 0);
  const totalHours = scopedVehicles.reduce((sum, v) => sum + v.operatingHours, 0);
  const totalLeak = scopedVehicles.reduce((sum, v) => sum + v.leakLossCostEgp, 0);

  const avgCostPerKm = totalDistance > 0 ? totalCost / totalDistance : 0;
  const avgCostPerHr = totalHours > 0 ? totalCost / totalHours : 0;

  const startParsed = startDateTime ? parseISO(startDateTime) : new Date();
  const endParsed = endDateTime ? parseISO(endDateTime) : new Date();
  const validRange = isValid(startParsed) && isValid(endParsed) && endParsed > startParsed;

  const totalMinutes = validRange ? Math.max(60, differenceInMinutes(endParsed, startParsed)) : 720;
  const totalDays = totalMinutes / (60 * 24);
  const isIntraday = totalDays <= 2;

  const bucketCount = isIntraday
    ? Math.max(6, Math.min(12, Math.ceil(totalMinutes / 120)))
    : Math.max(7, Math.min(14, Math.ceil(totalDays)));

  let seed = 0;
  for (let i = 0; i < seedKey.length; i += 1) {
    seed = (seed * 31 + seedKey.charCodeAt(i)) % 997;
  }

  const rawWeights: number[] = [];
  for (let i = 0; i < bucketCount; i += 1) {
    const wave = 1 + 0.18 * Math.sin((i + 1) * 0.85 + seed * 0.03) + 0.08 * Math.cos(i * 1.4);
    rawWeights.push(Math.max(0.55, wave));
  }
  const weightSum = rawWeights.reduce((acc, w) => acc + w, 0) || bucketCount;

  const totalRefuelingCost: TimeSeriesDataPoint[] = [];
  const totalFuelConsumedCost: TimeSeriesDataPoint[] = [];
  const costPerKm: TimeSeriesDataPoint[] = [];
  const leakLoss: TimeSeriesDataPoint[] = [];
  const costPerOperatingHour: TimeSeriesDataPoint[] = [];

  for (let i = 0; i < bucketCount; i += 1) {
    const ratio = bucketCount === 1 ? 0 : i / (bucketCount - 1);
    const pointTime = validRange
      ? addMinutes(startParsed, Math.round(totalMinutes * ratio))
      : new Date();
    const dateKey = isIntraday
      ? format(pointTime, "yyyy-MM-dd'T'HH:mm")
      : format(pointTime, 'yyyy-MM-dd');

    const w = rawWeights[i] / weightSum;
    const refuelWeight = rawWeights[(i + 1) % bucketCount] / weightSum;
    const rateJitter = 1 + 0.06 * Math.sin(i * 1.1 + seed * 0.05);
    const leakWeight = rawWeights[(i + 2) % bucketCount] / weightSum;

    totalRefuelingCost.push({
      date: dateKey,
      value: Math.round(totalRefueling * refuelWeight),
    });
    totalFuelConsumedCost.push({
      date: dateKey,
      value: Math.round(totalConsumed * w),
    });
    costPerKm.push({
      date: dateKey,
      value: Number((avgCostPerKm * rateJitter).toFixed(2)),
    });
    leakLoss.push({
      date: dateKey,
      value: Math.round(totalLeak * leakWeight),
    });
    costPerOperatingHour.push({
      date: dateKey,
      value: Number((avgCostPerHr * (2 - rateJitter)).toFixed(2)),
    });
  }

  return {
    totalRefuelingCost,
    totalFuelConsumedCost,
    costPerKm,
    leakLoss,
    costPerOperatingHour,
  };
}

interface CostFilterExportBarProps {
  sectionLabel: string;
  ariaLabel: string;
  startDateTime: string;
  endDateTime: string;
  onPeriodChange: (start: string, end: string) => void;
  selectedGroup?: string;
  onGroupChange?: (group: string) => void;
  groupOptions?: SelectOption[];
  selectedVehicle: string;
  onVehicleChange: (vehicle: string) => void;
  vehicleOptions: SelectOption[];
  hasActiveFilters: boolean;
  onReset: () => void;
  onExport: (format: ExportFormat, anchorEl?: HTMLElement | null) => void;
  exporting: boolean;
  exportedFormat: ExportFormat | null;
  exportDisabled: boolean;
  isAr: boolean;
  resetLabel: string;
}

function CostFilterExportBar({
  sectionLabel,
  ariaLabel,
  startDateTime,
  endDateTime,
  onPeriodChange,
  selectedVehicle,
  onVehicleChange,
  vehicleOptions,
  hasActiveFilters,
  onReset,
  onExport,
  exporting,
  exportedFormat,
  exportDisabled,
  isAr,
  resetLabel,
}: CostFilterExportBarProps) {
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
            aria-label={isAr ? 'تصفية حسب مركبة محددة' : 'Filter by specific vehicle'}
            value={selectedVehicle}
            onChange={(e) => onVehicleChange(e.target.value)}
            options={vehicleOptions}
            wrapperClassName="w-full sm:w-48"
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

export function CostAnalysisView() {
  const { lang, isRTL, t } = useTranslation();
  const isAr = lang === 'ar';

  // ---- Independent state: Summary Cards ----
  const [cardStartDateTime, setCardStartDateTime] = useState<string>('');
  const [cardEndDateTime, setCardEndDateTime] = useState<string>('');
  const [cardGroup, setCardGroup] = useState('all');
  const [cardVehicle, setCardVehicle] = useState('all');

  // ---- Independent state: Figures ----
  const [figureStartDateTime, setFigureStartDateTime] = useState<string>('');
  const [figureEndDateTime, setFigureEndDateTime] = useState<string>('');
  const [figureGroup, setFigureGroup] = useState('all');
  const [figureVehicle, setFigureVehicle] = useState('all');

  // ---- Independent state: Table ----
  const [tableStartDateTime, setTableStartDateTime] = useState<string>('');
  const [tableEndDateTime, setTableEndDateTime] = useState<string>('');
  const [tableGroup, setTableGroup] = useState('all');
  const [tableVehicle, setTableVehicle] = useState('all');
  const [tableTankFilter, setTableTankFilter] = useState<'all' | TankKind>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);

  const isLive = LIVE_DATA && !isDemoMode();

  const tankFilterOptions = useMemo<SelectOption[]>(
    () => [
      { value: 'all', label: isAr ? 'جميع الخزانات' : 'All Tanks' },
      { value: 'major', label: t.liveMonitoring.majorTank },
      { value: 'minor', label: t.liveMonitoring.minorTank },
    ],
    [isAr, t]
  );

  useEffect(() => {
    const { start, end } = getDefaultTodayPeriod();
    setCardStartDateTime(start);
    setCardEndDateTime(end);
    if (isLive) {
      const d = new Date();
      d.setDate(d.getDate() - 6);
      setFigureStartDateTime(`${format(d, 'yyyy-MM-dd')}T00:00`);
    } else {
      setFigureStartDateTime(start);
    }
    setFigureEndDateTime(end);
    setTableStartDateTime(start);
    setTableEndDateTime(end);
  }, [isLive]);

  // each section asks the server for its own days (live data); the sample data is fetched once and scaled
  const tankConfigFetch = useSimulatedFetch(fetchTankCountByVehicle, []);
  const tankCountByVehicle = useMemo(
    () => tankConfigFetch.data ?? new Map<string, 'single' | 'multi'>(),
    [tankConfigFetch.data]
  );

  const cardFetch = useSimulatedFetch(
    () => api.getCostAnalysis({ start: cardStartDateTime, end: cardEndDateTime }),
    [cardStartDateTime, cardEndDateTime]
  );
  const figureFetch = useSimulatedFetch(
    () => api.getCostAnalysis({ start: figureStartDateTime, end: figureEndDateTime }),
    [figureStartDateTime, figureEndDateTime]
  );
  const tableFetch = useSimulatedFetch(
    () => api.getCostAnalysis({ start: tableStartDateTime, end: tableEndDateTime }),
    [tableStartDateTime, tableEndDateTime]
  );
  const data = cardFetch.data;
  const loading = cardFetch.loading;
  const error = cardFetch.error ?? figureFetch.error ?? tableFetch.error;
  const refetch = () => {
    tankConfigFetch.refetch();
    cardFetch.refetch();
    figureFetch.refetch();
    tableFetch.refetch();
  };

  const vehicleGroupOptions = useMemo(
    () =>
      VEHICLE_GROUP_VALUES.map((value) => ({
        value,
        label: translateGroupOption(value, lang),
      })),
    [lang]
  );

  const exportColumns = useMemo<ExportColumn<CostVehicleRow>[]>(
    () => [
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
      { key: 'distanceKm', header: isAr ? 'المسافة (كم)' : 'Distance (km)' },
      { key: 'operatingHours', header: isAr ? 'ساعات التشغيل' : 'Operating Hours (hrs)' },
      {
        key: 'totalRefuelingCostEgp',
        header: isAr ? 'إجمالي تكلفة التزود بالوقود (ج.م)' : 'Total Refueling Cost (EGP)',
      },
      {
        key: 'totalFuelConsumedCostEgp',
        header: isAr ? 'إجمالي تكلفة الوقود المستهلك (ج.م)' : 'Total Fuel Consumed Cost (EGP)',
      },
      {
        key: 'costPerKmEgp',
        header: isAr ? 'التكلفة لكل كم (ج.م/كم)' : 'Cost per km (EGP/km)',
        format: (val) => Number(val).toFixed(2),
      },
      {
        key: 'costPerOperatingHourEgp',
        header: isAr ? 'التكلفة لكل ساعة تشغيل (ج.م/ساعة)' : 'Cost per Operating Hour (EGP/hr)',
        format: (val) => Number(val).toFixed(2),
      },
      { key: 'idleHours', header: isAr ? 'ساعات التوقف' : 'Idle Hours' },
      {
        key: 'idleWasteCostEgp',
        header: isAr ? 'تكلفة هدر التوقف (ج.م)' : 'Idle Fuel Waste Cost (EGP)',
      },
      { key: 'leakLossCostEgp', header: isAr ? 'خسارة تسريب الوقود (ج.م)' : 'Fuel Leak Loss (EGP)' },
      {
        key: 'potentialSavingsEgp',
        header: isAr ? 'الوفورات المحتملة (ج.م)' : 'Potential Savings (EGP)',
      },
    ],
    [isAr, lang, t]
  );

  const unitPriceEgp = data?.fuelUnitPriceEgp ?? 15.5;
  const rowsFor = (d: typeof data, scale: number): CostVehicleRow[] =>
    expandCostRowsWithTanks(d?.vehicles ?? [], scale, unitPriceEgp, tankCountByVehicle, isLive);

  // ---- Summary Cards Derived Data ----
  const cardScale = useMemo(
    () => getPeriodScale(cardStartDateTime, cardEndDateTime),
    [cardStartDateTime, cardEndDateTime]
  );
  const cardScaledVehicles = useMemo(
    () => rowsFor(data, cardScale),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data, cardScale, unitPriceEgp, tankCountByVehicle, isLive]
  );
  const cardVehicleOptions = useMemo(
    () =>
      buildCostVehicleOptions(
        cardScaledVehicles,
        cardGroup,
        t.common.allVehicles,
        t.common.allInGroup,
        lang
      ),
    [cardScaledVehicles, cardGroup, lang, t]
  );
  const cardScopedVehicles = useMemo(
    () => filterScopedVehicles(cardScaledVehicles, cardGroup, cardVehicle),
    [cardScaledVehicles, cardGroup, cardVehicle]
  );

  const majorKpis = useMemo(
    () =>
      aggregateCostKpis(
        cardScopedVehicles.filter((v) => v.tankType === 'major'),
        unitPriceEgp
      ),
    [cardScopedVehicles, unitPriceEgp]
  );

  const minorKpis = useMemo(
    () =>
      aggregateCostKpis(
        cardScopedVehicles.filter((v) => v.tankType === 'minor'),
        unitPriceEgp
      ),
    [cardScopedVehicles, unitPriceEgp]
  );

  // ---- Figures Derived Data ----
  const figureScale = useMemo(
    () => getPeriodScale(figureStartDateTime, figureEndDateTime),
    [figureStartDateTime, figureEndDateTime]
  );
  const figureScaledVehicles = useMemo(
    () => rowsFor(figureFetch.data, figureScale),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [figureFetch.data, figureScale, unitPriceEgp, tankCountByVehicle, isLive]
  );
  const figureVehicleOptions = useMemo(
    () =>
      buildCostVehicleOptions(
        figureScaledVehicles,
        figureGroup,
        t.common.allVehicles,
        t.common.allInGroup,
        lang
      ),
    [figureScaledVehicles, figureGroup, lang, t]
  );
  const figureScopedVehicles = useMemo(
    () => filterScopedVehicles(figureScaledVehicles, figureGroup, figureVehicle),
    [figureScaledVehicles, figureGroup, figureVehicle]
  );
  const figurePeriodLabel = useMemo(
    () => formatDateTimePeriod(figureStartDateTime, figureEndDateTime, lang),
    [figureStartDateTime, figureEndDateTime, lang]
  );
  const figureScopeSubtitle = useMemo(() => {
    if (figureVehicle !== 'all') return `${figureVehicle} · ${figurePeriodLabel}`;
    if (figureGroup !== 'all') {
      return `${translateFleetGroup(figureGroup, lang)} · ${figurePeriodLabel}`;
    }
    return `${t.common.allVehicles} · ${figurePeriodLabel}`;
  }, [figureGroup, figureVehicle, figurePeriodLabel, lang, t]);

  const costTrendSeries = useMemo(() => {
    const majorScoped = figureScopedVehicles.filter((v) => v.tankType === 'major');
    const minorScoped = figureScopedVehicles.filter((v) => v.tankType === 'minor');
    if (isLive) {
      const allDays = new Set<string>();
      figureScopedVehicles.forEach((v) => (v.daily ?? []).forEach((d) => allDays.add(d.date)));
      const monthly = allDays.size > 62;
      const sharedKeys = Array.from(
        new Set(Array.from(allDays).map((d) => (monthly ? d.slice(0, 7) + '-01' : d)))
      ).sort();
      return {
        major: buildLiveTrendSeries(majorScoped, unitPriceEgp, sharedKeys),
        minor: buildLiveTrendSeries(minorScoped, unitPriceEgp, sharedKeys),
      };
    }
    return {
      major: buildCostTrendSeries(
        figureStartDateTime,
        figureEndDateTime,
        majorScoped,
        `${figureGroup}:${figureVehicle}:major`
      ),
      minor: buildCostTrendSeries(
        figureStartDateTime,
        figureEndDateTime,
        minorScoped,
        `${figureGroup}:${figureVehicle}:minor`
      ),
    };
  }, [
    figureStartDateTime,
    figureEndDateTime,
    figureScopedVehicles,
    figureGroup,
    figureVehicle,
    unitPriceEgp,
    isLive,
  ]);

  // ---- Table Derived Data ----
  const tableScale = useMemo(
    () => getPeriodScale(tableStartDateTime, tableEndDateTime),
    [tableStartDateTime, tableEndDateTime]
  );
  const tableScaledVehicles = useMemo(
    () => rowsFor(tableFetch.data, tableScale),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tableFetch.data, tableScale, unitPriceEgp, tankCountByVehicle, isLive]
  );
  const tableVehicleOptions = useMemo(
    () =>
      buildCostVehicleOptions(
        tableScaledVehicles,
        tableGroup,
        t.common.allVehicles,
        t.common.allInGroup,
        lang
      ),
    [tableScaledVehicles, tableGroup, lang, t]
  );
  const tableScopedVehicles = useMemo(
    () => filterScopedVehicles(tableScaledVehicles, tableGroup, tableVehicle),
    [tableScaledVehicles, tableGroup, tableVehicle]
  );
  const tablePeriodLabel = useMemo(
    () => formatDateTimePeriod(tableStartDateTime, tableEndDateTime, lang),
    [tableStartDateTime, tableEndDateTime, lang]
  );

  const tableRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tableScopedVehicles.filter((v) => {
      if (tableTankFilter !== 'all' && v.tankType !== tableTankFilter) return false;
      if (!q) return true;
      return (
        matchesSearch(q, v.vehicleNo) ||
        matchesSearch(q, v.fleetGroup) ||
        matchesSearch(q, translateFleetGroup(v.fleetGroup, lang)) ||
        matchesTankSearch(q, v.tankType)
      );
    });
  }, [tableScopedVehicles, tableTankFilter, searchQuery, lang]);

  const tableTotals = useMemo(() => {
    const totalIdleWasteEgp = tableRows.reduce((sum, v) => sum + v.idleWasteCostEgp, 0);
    const totalPotentialSavingsEgp = tableRows.reduce((sum, v) => sum + v.potentialSavingsEgp, 0);
    return { totalIdleWasteEgp, totalPotentialSavingsEgp };
  }, [tableRows]);

  useEffect(() => {
    setCurrentPage(1);
  }, [tableStartDateTime, tableEndDateTime, tableGroup, tableVehicle, tableTankFilter, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(tableRows.length / PAGE_SIZE));
  const paginatedRows = useMemo(() => {
    const startIdx = (currentPage - 1) * PAGE_SIZE;
    return tableRows.slice(startIdx, startIdx + PAGE_SIZE);
  }, [tableRows, currentPage]);

  // ---- Independent Exports ----
  const cardStamp = cardStartDateTime ? cardStartDateTime.replace(':', '-') : 'period';
  const cardsExport = useExport(
    cardScopedVehicles,
    `fuel-cost-cards-${cardStamp}`,
    exportColumns,
    { reportTitle: t.nav.costAnalysis, sectionKind: 'cards' }
  );

  const figureStamp = figureStartDateTime ? figureStartDateTime.replace(':', '-') : 'period';
  const figuresExport = useExport(
    figureScopedVehicles,
    `fuel-cost-figures-${figureStamp}`,
    exportColumns,
    { reportTitle: t.nav.costAnalysis, sectionKind: 'figures' }
  );

  const tableStamp = tableStartDateTime ? tableStartDateTime.replace(':', '-') : 'period';
  const tableExport = useExport(
    tableRows,
    `fuel-cost-analysis-${tableStamp}`,
    exportColumns,
    { reportTitle: t.nav.costAnalysis, sectionKind: 'table' }
  );

  // ---- Handlers ----
  const handleCardGroupChange = (group: string) => {
    setCardGroup(group);
    setCardVehicle('all');
  };
  const handleResetCardFilters = () => {
    setCardGroup('all');
    setCardVehicle('all');
  };

  const handleFigureGroupChange = (group: string) => {
    setFigureGroup(group);
    setFigureVehicle('all');
  };
  const handleResetFigureFilters = () => {
    setFigureGroup('all');
    setFigureVehicle('all');
  };

  const handleTableGroupChange = (group: string) => {
    setTableGroup(group);
    setTableVehicle('all');
  };
  const handleResetTableFilters = () => {
    setTableGroup('all');
    setTableVehicle('all');
    setTableTankFilter('all');
    setSearchQuery('');
  };

  const hasActiveCardFilters = cardGroup !== 'all' || cardVehicle !== 'all';
  const hasActiveFigureFilters = figureGroup !== 'all' || figureVehicle !== 'all';
  const hasActiveTableFilters =
    tableGroup !== 'all' ||
    tableVehicle !== 'all' ||
    tableTankFilter !== 'all' ||
    searchQuery.trim() !== '';

  const targetCostPerKm = data?.targetCostPerKmEgp ?? 0;
  const targetCostPerHour = data?.targetCostPerHourEgp ?? 0;
  const currencyUnit = isAr ? 'ج.م' : 'EGP';
  const perKmUnit = isAr ? '/كم' : '/km';
  const perHrUnit = isAr ? '/ساعة' : '/hr';

  const columns = useMemo<DataTableColumn<CostVehicleRow>[]>(
    () => [
      {
        key: 'vehicleNo',
        header: isAr ? 'المركبة' : 'Vehicle',
        sortable: true,
        render: (val, row) => {
          const status =
            row.costPerKmEgp <= targetCostPerKm
              ? { label: isAr ? 'مثالي' : 'Optimal', variant: 'success' as const }
              : row.costPerKmEgp <= targetCostPerKm + 0.2
                ? { label: isAr ? 'تحت المراقبة' : 'Watch', variant: 'warning' as const }
                : { label: isAr ? 'تكلفة مرتفعة' : 'High Cost', variant: 'danger' as const };
          return (
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-semibold text-ink">{String(val)}</span>
              <Badge variant={status.variant} size="sm">
                {status.label}
              </Badge>
            </div>
          );
        },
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
        key: 'distanceKm',
        header: isAr ? 'المسافة (كم)' : 'Distance (km)',
        align: 'right',
        sortable: true,
        render: (val) => `${formatNumber(Number(val), 0)} ${t.common.km}`,
      },
      {
        key: 'totalRefuelingCostEgp',
        header: isAr ? 'إجمالي تكلفة التزود بالوقود (ج.م)' : 'Total Refueling Cost (EGP)',
        align: 'right',
        sortable: true,
        render: (val) => (
          <span className="font-semibold text-royal">{formatEgp(Number(val), 0, lang)}</span>
        ),
      },
      {
        key: 'totalFuelConsumedCostEgp',
        header: isAr ? 'إجمالي تكلفة الوقود المستهلك (ج.م)' : 'Total Fuel Consumed Cost (EGP)',
        align: 'right',
        sortable: true,
        render: (val) => (
          <span className="font-semibold text-success-dark">
            {formatEgp(Number(val), 0, lang)}
          </span>
        ),
      },
      {
        key: 'costPerKmEgp',
        header: isAr ? 'التكلفة لكل كم' : 'Cost per km',
        align: 'right',
        sortable: true,
        render: (val) => {
          const rate = Number(val);
          const colorClass =
            rate <= targetCostPerKm
              ? 'text-success-dark'
              : rate <= targetCostPerKm + 0.2
                ? 'text-warning-dark'
                : 'text-danger-dark';
          return (
            <span className={cn('font-semibold', colorClass)}>
              {currencyUnit} {rate.toFixed(2)}
              {perKmUnit}
            </span>
          );
        },
      },
      {
        key: 'costPerOperatingHourEgp',
        header: isAr ? 'التكلفة / ساعة تشغيل' : 'Cost / Operating Hr',
        align: 'right',
        sortable: true,
        render: (val, row) => {
          const rate = Number(val);
          const colorClass =
            rate <= targetCostPerHour
              ? 'text-success-dark'
              : rate <= targetCostPerHour + 4
                ? 'text-warning-dark'
                : 'text-danger-dark';
          return (
            <div className="text-end">
              <span className={cn('font-semibold', colorClass)}>
                {currencyUnit} {rate.toFixed(2)}
                {perHrUnit}
              </span>
              <p className="text-[11px] text-ink-muted">
                {formatNumber(row.operatingHours, 1)} {t.common.hrs}
              </p>
            </div>
          );
        },
      },
      {
        key: 'idleWasteCostEgp',
        header: isAr ? 'تكلفة هدر التوقف' : 'Idle Fuel Waste Cost',
        align: 'right',
        sortable: true,
        render: (val, row) => (
          <div className="text-end">
            <span className="font-semibold text-warning-dark">
              {formatEgp(Number(val), 0, lang)}
            </span>
            <p className="text-[11px] text-ink-muted">
              {formatNumber(row.idleHours, 1)} {t.common.hrs} · {formatNumber(row.idleFuelLiters, 1)}{' '}
              {t.common.ltr}
            </p>
          </div>
        ),
      },
      {
        key: 'leakLossCostEgp',
        header: isAr ? 'خسارة تسريب الوقود' : 'Fuel Leak Loss',
        align: 'right',
        sortable: true,
        render: (val, row) => {
          const loss = Number(val);
          if (loss > 0) {
            return (
              <Badge variant="danger" size="sm" icon={<AlertTriangle className="h-3 w-3" />}>
                {formatEgp(loss, 0, lang)} ({formatNumber(row.leakedLiters, 1)} {t.common.ltr})
              </Badge>
            );
          }
          return <span className="text-ink-muted">{formatEgp(0, 0, lang)}</span>;
        },
      },
      {
        key: 'potentialSavingsEgp',
        header: isAr ? 'الوفورات المحتملة' : 'Potential Savings',
        align: 'right',
        sortable: true,
        render: (val, row) => (
          <Tooltip
            content={
              isAr
                ? `وفورات مقدّرة من تقليل هدر التوقف (${formatEgp(row.idleWasteCostEgp, 0, lang)}) ومنع التسريبات (${formatEgp(row.leakLossCostEgp, 0, lang)}) وتحسين كفاءة المسارات.`
                : `Estimated savings from curbing idle waste (${formatEgp(row.idleWasteCostEgp, 0, lang)}), preventing leaks (${formatEgp(row.leakLossCostEgp, 0, lang)}), and optimizing route efficiency.`
            }
            position={isRTL ? 'right' : 'left'}
          >
            <div className="inline-flex cursor-help">
              <Badge variant="success" size="sm" icon={<PiggyBank className="h-3 w-3" />}>
                {formatEgp(Number(val), 0, lang)}
              </Badge>
            </div>
          </Tooltip>
        ),
      },
    ],
    [targetCostPerKm, targetCostPerHour, isAr, isRTL, lang, t, currencyUnit, perKmUnit, perHrUnit]
  );

  const isAboveTargetCostPerKm = majorKpis.costPerKmEgp > targetCostPerKm;
  const isAboveTargetCostPerHour = majorKpis.costPerOperatingHourEgp > targetCostPerHour;

  if (error || (!loading && !data)) {
    return (
      <ErrorState
        compact
        title={isAr ? 'تعذّر تحميل بيانات تحليل تكاليف الوقود' : 'Unable to load fuel cost analysis data'}
        message={error ?? t.common.errorMessage}
        onRetry={refetch}
      />
    );
  }

  return (
    <div className="space-y-8">
      {/* ================= Section 1: Summary Financial KPI Cards + Independent Controls ================= */}
      <div className="space-y-4" data-export-section="cards">
        <CostFilterExportBar
          sectionLabel={isAr ? 'عناصر تحكم بطاقات الملخص' : 'Summary Cards Controls'}
          ariaLabel={
            isAr
              ? 'فلاتر وتصدير بطاقات ملخص تكاليف الوقود'
              : 'Fuel cost analysis summary cards filters and export'
          }
          startDateTime={cardStartDateTime}
          endDateTime={cardEndDateTime}
          onPeriodChange={(start, end) => {
            setCardStartDateTime(start);
            setCardEndDateTime(end);
          }}
          selectedGroup={cardGroup}
          onGroupChange={handleCardGroupChange}
          groupOptions={vehicleGroupOptions}
          selectedVehicle={cardVehicle}
          onVehicleChange={setCardVehicle}
          vehicleOptions={cardVehicleOptions}
          hasActiveFilters={hasActiveCardFilters}
          onReset={handleResetCardFilters}
          onExport={cardsExport.exportByFormat}
          exporting={cardsExport.exporting}
          exportedFormat={cardsExport.exportedFormat}
          exportDisabled={loading || cardScopedVehicles.length === 0}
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

        {loading ? (
          <section
            aria-label={isAr ? 'ملخص مؤشرات التكلفة المالية' : 'Financial KPI summary'}
            className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5"
          >
            {Array.from({ length: 5 }).map((_, idx) => (
              <Skeleton key={idx} variant="card" />
            ))}
          </section>
        ) : (
          <section
            aria-label={isAr ? 'ملخص مؤشرات التكلفة المالية' : 'Financial KPI summary'}
            className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5"
          >
            {/* Card 1: Total Refueling Cost */}
            <div className="flex flex-col justify-between rounded-card border border-line/80 bg-white p-5 shadow-card transition-shadow duration-200 hover:shadow-card-hover">
              <div className="flex items-start justify-between gap-3">
                <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">
                  {isAr ? 'إجمالي تكلفة التزود بالوقود' : 'Total Refueling Cost'}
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
                  <p className="mt-1 text-xl font-bold tracking-tight text-royal">
                    {formatEgp(majorKpis.totalRefuelingCostEgp, 0, lang)}
                  </p>
                  <p className="text-[11px] text-ink-muted">
                    {formatNumber(majorKpis.totalRefueledLiters, 1)} {t.common.ltr}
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
                    {formatEgp(minorKpis.totalRefuelingCostEgp, 0, lang)}
                  </p>
                  <p className="text-[11px] text-ink-muted">
                    {formatNumber(minorKpis.totalRefueledLiters, 1)} {t.common.ltr}
                  </p>
                </div>
              </div>
            </div>

            {/* Card 2: Total Fuel Consumed Cost */}
            <div className="flex flex-col justify-between rounded-card border border-line/80 bg-white p-5 shadow-card transition-shadow duration-200 hover:shadow-card-hover">
              <div className="flex items-start justify-between gap-3">
                <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">
                  {isAr ? 'إجمالي تكلفة الوقود المستهلك' : 'Total Fuel Consumed Cost'}
                </p>
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-success-light text-success-dark">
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
                  <p className="mt-1 text-xl font-bold tracking-tight text-success-dark">
                    {formatEgp(majorKpis.totalFuelConsumedCostEgp, 0, lang)}
                  </p>
                  <p className="text-[11px] text-ink-muted">
                    {formatNumber(majorKpis.totalLiters, 1)} {t.common.ltr} ·{' '}
                    {majorKpis.consumedSharePercent}% {isAr ? 'من التزود' : 'of refueled'}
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
                    {formatEgp(minorKpis.totalFuelConsumedCostEgp, 0, lang)}
                  </p>
                  <p className="text-[11px] text-ink-muted">
                    {formatNumber(minorKpis.totalLiters, 1)} {t.common.ltr} ·{' '}
                    {minorKpis.consumedSharePercent}% {isAr ? 'من التزود' : 'of refueled'}
                  </p>
                </div>
              </div>
            </div>

            {/* Card 3: Cost per Kilometer (EGP/km) */}
            <div className="flex flex-col justify-between rounded-card border border-line/80 bg-white p-5 shadow-card transition-shadow duration-200 hover:shadow-card-hover">
              <div className="flex items-start justify-between gap-3">
                <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">
                  {isAr ? 'التكلفة لكل كيلومتر' : 'Cost per Kilometer'}
                </p>
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E6F4F5] text-turquoise-deep">
                  <Gauge className="h-5 w-5" aria-hidden="true" />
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
                    {currencyUnit} {majorKpis.costPerKmEgp.toFixed(2)}
                    <span className="ms-1 text-xs font-semibold text-ink-muted">{perKmUnit}</span>
                  </p>
                  <span
                    className={cn(
                      'mt-1 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold',
                      isAboveTargetCostPerKm
                        ? 'bg-warning-light text-warning-dark'
                        : 'bg-success-light text-success-dark'
                    )}
                  >
                    {isAboveTargetCostPerKm ? (
                      <TrendingUp className="h-3 w-3" aria-hidden="true" />
                    ) : (
                      <TrendingDown className="h-3 w-3" aria-hidden="true" />
                    )}
                    {isAboveTargetCostPerKm
                      ? isAr
                        ? 'أعلى من متوسط العام'
                        : 'Above year average'
                      : isAr
                        ? 'ضمن متوسط العام'
                        : 'Within year average'}
                  </span>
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
                    {currencyUnit} {minorKpis.costPerKmEgp.toFixed(2)}
                    <span className="ms-1 text-xs font-semibold text-ink-muted">{perKmUnit}</span>
                  </p>
                  <p className="text-[11px] text-ink-muted">
                    {isAr ? 'متوسط العام:' : 'Year avg:'} {currencyUnit} {targetCostPerKm.toFixed(2)}
                    {perKmUnit}
                  </p>
                </div>
              </div>
            </div>

            {/* Card 4: Estimated Fuel Leak Loss (EGP) */}
            <div className="flex flex-col justify-between rounded-card border border-line/80 bg-white p-5 shadow-card transition-shadow duration-200 hover:shadow-card-hover">
              <div className="flex items-start justify-between gap-3">
                <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">
                  {isAr ? 'الخسارة المقدّرة لتسريب الوقود' : 'Estimated Fuel Leak Loss'}
                </p>
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-danger-light text-danger-dark">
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
                  <p className="mt-1 text-xl font-bold tracking-tight text-danger-dark">
                    {formatEgp(majorKpis.totalLeakLossEgp, 0, lang)}
                  </p>
                  <p className="text-[11px] text-ink-muted">
                    {formatNumber(majorKpis.totalLeakedLiters, 1)} {t.common.ltr}{' '}
                    {isAr ? 'مفقود' : 'lost'} · {majorKpis.vehiclesWithLeaks}{' '}
                    {isAr ? 'مركبات' : 'vehicles'}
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
                    {formatEgp(minorKpis.totalLeakLossEgp, 0, lang)}
                  </p>
                  <p className="text-[11px] text-ink-muted">
                    {formatNumber(minorKpis.totalLeakedLiters, 1)} {t.common.ltr}{' '}
                    {isAr ? 'مفقود' : 'lost'} · {minorKpis.vehiclesWithLeaks}{' '}
                    {isAr ? 'مركبات' : 'vehicles'}
                  </p>
                </div>
              </div>
            </div>

            {/* Card 5: Cost per Operating Hour (EGP/hr) */}
            <div className="flex flex-col justify-between rounded-card border border-line/80 bg-white p-5 shadow-card transition-shadow duration-200 hover:shadow-card-hover">
              <div className="flex items-start justify-between gap-3">
                <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">
                  {isAr ? 'التكلفة لكل ساعة تشغيل' : 'Cost per Operating Hour'}
                </p>
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#ECEFFA] text-royal">
                  <Timer className="h-5 w-5" aria-hidden="true" />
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
                    {currencyUnit} {majorKpis.costPerOperatingHourEgp.toFixed(2)}
                    <span className="ms-1 text-xs font-semibold text-ink-muted">{perHrUnit}</span>
                  </p>
                  <span
                    className={cn(
                      'mt-1 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold',
                      isAboveTargetCostPerHour
                        ? 'bg-warning-light text-warning-dark'
                        : 'bg-success-light text-success-dark'
                    )}
                  >
                    {isAboveTargetCostPerHour ? (
                      <TrendingUp className="h-3 w-3" aria-hidden="true" />
                    ) : (
                      <TrendingDown className="h-3 w-3" aria-hidden="true" />
                    )}
                    {isAboveTargetCostPerHour
                      ? isAr
                        ? 'أعلى من متوسط العام'
                        : 'Above year average'
                      : isAr
                        ? 'ضمن متوسط العام'
                        : 'Within year average'}
                  </span>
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
                    {currencyUnit} {minorKpis.costPerOperatingHourEgp.toFixed(2)}
                    <span className="ms-1 text-xs font-semibold text-ink-muted">{perHrUnit}</span>
                  </p>
                  <p className="text-[11px] text-ink-muted">
                    {formatNumber(minorKpis.totalOperatingHours, 1)} {t.common.hrs}{' '}
                    {isAr ? 'إجمالي' : 'total'}
                  </p>
                </div>
              </div>
            </div>
          </section>
        )}
      </div>

      {/* ================= Section 2: Cost Analysis Trend Figures + Independent Controls ================= */}
      <div className="space-y-4" data-export-section="figures">
        <CostFilterExportBar
          sectionLabel={isAr ? 'عناصر تحكم الرسوم البيانية' : 'Figures Controls'}
          ariaLabel={
            isAr
              ? 'فلاتر وتصدير الرسوم البيانية لتحليل تكاليف الوقود'
              : 'Fuel cost analysis figures filters and export'
          }
          startDateTime={figureStartDateTime}
          endDateTime={figureEndDateTime}
          onPeriodChange={(start, end) => {
            setFigureStartDateTime(start);
            setFigureEndDateTime(end);
          }}
          selectedGroup={figureGroup}
          onGroupChange={handleFigureGroupChange}
          groupOptions={vehicleGroupOptions}
          selectedVehicle={figureVehicle}
          onVehicleChange={setFigureVehicle}
          vehicleOptions={figureVehicleOptions}
          hasActiveFilters={hasActiveFigureFilters}
          onReset={handleResetFigureFilters}
          onExport={figuresExport.exportByFormat}
          exporting={figuresExport.exporting}
          exportedFormat={figuresExport.exportedFormat}
          exportDisabled={figureFetch.loading || figureScopedVehicles.length === 0}
          isAr={isAr}
          resetLabel={t.common.reset}
        />

        <section
          aria-label={
            isAr
              ? 'الرسوم البيانية لتكلفة التزود وتكلفة الوقود المستهلك والتكلفة لكل كم والتكلفة لكل ساعة تشغيل وخسارة التسريب'
              : 'Total refueling cost, total fuel consumed cost, cost per kilometer, cost per operating hour, and estimated fuel leak loss figures'
          }
          className="grid grid-cols-1 gap-6 lg:grid-cols-2"
        >
          <AreaChart
            title={isAr ? 'إجمالي تكلفة التزود بالوقود' : 'Total Refueling Cost'}
            subtitle={figureScopeSubtitle}
            data={costTrendSeries.major.totalRefuelingCost}
            color={MAJOR_TANK_COLOR}
            seriesLabel={t.liveMonitoring.majorTank}
            secondaryData={costTrendSeries.minor.totalRefuelingCost}
            secondaryColor={MINOR_TANK_COLOR}
            secondaryLabel={t.liveMonitoring.minorTank}
            valueType="egp"
            showTimeframeToggle={false}
            loading={figureFetch.loading}
          />
          <AreaChart
            title={isAr ? 'إجمالي تكلفة الوقود المستهلك' : 'Total Fuel Consumed Cost'}
            subtitle={figureScopeSubtitle}
            data={costTrendSeries.major.totalFuelConsumedCost}
            color={MAJOR_TANK_COLOR}
            seriesLabel={t.liveMonitoring.majorTank}
            secondaryData={costTrendSeries.minor.totalFuelConsumedCost}
            secondaryColor={MINOR_TANK_COLOR}
            secondaryLabel={t.liveMonitoring.minorTank}
            valueType="egp"
            showTimeframeToggle={false}
            loading={figureFetch.loading}
          />
          <AreaChart
            title={isAr ? 'التكلفة لكل كيلومتر' : 'Cost per Kilometer'}
            subtitle={figureScopeSubtitle}
            data={costTrendSeries.major.costPerKm}
            color={MAJOR_TANK_COLOR}
            seriesLabel={t.liveMonitoring.majorTank}
            secondaryData={costTrendSeries.minor.costPerKm}
            secondaryColor={MINOR_TANK_COLOR}
            secondaryLabel={t.liveMonitoring.minorTank}
            valueType="egpPerKm"
            showTimeframeToggle={false}
            loading={figureFetch.loading}
          />
          <AreaChart
            title={isAr ? 'التكلفة لكل ساعة تشغيل' : 'Cost per Operating Hour'}
            subtitle={figureScopeSubtitle}
            data={costTrendSeries.major.costPerOperatingHour}
            color={MAJOR_TANK_COLOR}
            seriesLabel={t.liveMonitoring.majorTank}
            secondaryData={costTrendSeries.minor.costPerOperatingHour}
            secondaryColor={MINOR_TANK_COLOR}
            secondaryLabel={t.liveMonitoring.minorTank}
            valueType="egpPerHr"
            showTimeframeToggle={false}
            loading={figureFetch.loading}
          />
          <AreaChart
            title={isAr ? 'الخسارة المقدّرة لتسريب الوقود' : 'Estimated Fuel Leak Loss'}
            subtitle={figureScopeSubtitle}
            data={costTrendSeries.major.leakLoss}
            color={MAJOR_TANK_COLOR}
            seriesLabel={t.liveMonitoring.majorTank}
            secondaryData={costTrendSeries.minor.leakLoss}
            secondaryColor={MINOR_TANK_COLOR}
            secondaryLabel={t.liveMonitoring.minorTank}
            valueType="egp"
            showTimeframeToggle={false}
            loading={figureFetch.loading}
            className="lg:col-span-2"
          />
        </section>
      </div>

      {/* ================= Section 3: Cost Efficiency Table + Independent Controls ================= */}
      <div className="space-y-4" data-export-section="table">
        <CostFilterExportBar
          sectionLabel={isAr ? 'عناصر تحكم جدول كفاءة التكلفة' : 'Table Controls'}
          ariaLabel={
            isAr
              ? 'فلاتر وتصدير جدول تحليل تكاليف الوقود'
              : 'Fuel cost analysis table filters and export'
          }
          startDateTime={tableStartDateTime}
          endDateTime={tableEndDateTime}
          onPeriodChange={(start, end) => {
            setTableStartDateTime(start);
            setTableEndDateTime(end);
          }}
          selectedGroup={tableGroup}
          onGroupChange={handleTableGroupChange}
          groupOptions={vehicleGroupOptions}
          selectedVehicle={tableVehicle}
          onVehicleChange={setTableVehicle}
          vehicleOptions={tableVehicleOptions}
          hasActiveFilters={hasActiveTableFilters}
          onReset={handleResetTableFilters}
          onExport={tableExport.exportByFormat}
          exporting={tableExport.exporting}
          exportedFormat={tableExport.exportedFormat}
          exportDisabled={tableFetch.loading || tableRows.length === 0}
          isAr={isAr}
          resetLabel={t.common.reset}
        />

        <Card noPadding>
          <Card.Header>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <h3 className="text-base font-semibold leading-snug text-ink">
                  {isAr
                    ? 'تفصيل كفاءة تكاليف الوقود حسب المركبة'
                    : 'Vehicle Cost Efficiency Breakdown'}
                </h3>
                <Badge variant="info" size="md" icon={<CalendarClock className="h-3.5 w-3.5" />}>
                  {tablePeriodLabel}
                </Badge>
                <Badge variant="success" size="md" icon={<PiggyBank className="h-3.5 w-3.5" />}>
                  {isAr ? 'الوفورات المحتملة:' : 'Potential Savings:'}{' '}
                  {formatEgp(tableTotals.totalPotentialSavingsEgp, 0, lang)}
                </Badge>
              </div>
              <p className="mt-0.5 text-xs text-ink-muted">
                {isAr
                  ? `إجمالي تكلفة التزود، تكلفة الوقود المستهلك، التكلفة لكل كم (متوسط العام ${currencyUnit} ${targetCostPerKm.toFixed(2)}${perKmUnit})، التكلفة لكل ساعة تشغيل (متوسط العام ${currencyUnit} ${targetCostPerHour.toFixed(2)}${perHrUnit})، وهدر التوقف (${formatEgp(tableTotals.totalIdleWasteEgp, 0, lang)} إجمالي) والوفورات الممكنة لكل مركبة.`
                  : `Total refueling cost, total fuel consumed cost, cost per kilometer (year average ${currencyUnit} ${targetCostPerKm.toFixed(2)}${perKmUnit}), cost per operating hour (year average ${currencyUnit} ${targetCostPerHour.toFixed(2)}${perHrUnit}), idle fuel waste (${formatEgp(tableTotals.totalIdleWasteEgp, 0, lang)} total), and recoverable savings per vehicle.`}
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-3">
              <Select
                aria-label={isAr ? 'تصفية حسب نوع الخزان' : 'Filter by tank type'}
                value={tableTankFilter}
                onChange={(e) => setTableTankFilter(e.target.value as 'all' | TankKind)}
                options={tankFilterOptions}
                wrapperClassName="w-full sm:w-44"
              />
              <Input
                aria-label={
                  isAr ? 'بحث في جدول كفاءة التكلفة' : 'Search vehicles in cost efficiency table'
                }
                placeholder={t.fuelConsumption.searchPlaceholder}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                vehicleSuggestions
                leftIcon={<Search className="h-4 w-4" />}
                wrapperClassName="w-full sm:w-56"
              />
            </div>
          </Card.Header>
          <Card.Body noPadding>
            {tableFetch.loading ? (
              <Skeleton variant="table-row" count={8} />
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
                    ? 'تفصيل كفاءة تكاليف الوقود للمركبات بالجنيه المصري'
                    : 'Vehicle fuel cost efficiency breakdown in EGP'
                }
                emptyMessage={
                  isAr
                    ? 'لا توجد مركبات تطابق فلاتر تحليل تكاليف الوقود الحالية.'
                    : 'No vehicles match your current fuel cost analysis filters.'
                }
              />
            )}
          </Card.Body>
          {!tableFetch.loading && tableRows.length > 0 ? (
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
    </div>
  );
}
