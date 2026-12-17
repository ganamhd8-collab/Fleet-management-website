import { api } from '@/services/api';
import { FUEL_PRICE_EGP_PER_LITER } from '@/lib/liveDefaults';
import type { DailyReportRow, TankKind } from '@/types';
import type { ReportMetricsSummary } from './ReportSummaryStrip';

export const MAJOR_TANK_COLOR = '#2A7EBD';
export const MINOR_TANK_COLOR = '#D97706';

export interface DualTankDailyRow extends DailyReportRow {
  rowId: string;
  tankType: TankKind;
  hasMinorTank: boolean;
  totalFuelConsumedCostEgp: number;
}

export function hashSeed(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i += 1) {
    hash = (hash * 31 + input.charCodeAt(i)) % 997;
  }
  return hash;
}

export async function fetchTankCountByVehicle(): Promise<Map<string, 'single' | 'multi'>> {
  const [vehicleProfiles, tankConfigs] = await Promise.all([
    api.getVehicleProfiles().catch(() => []),
    api.getTankConfigs().catch(() => []),
  ]);

  const vehicleNoById = new Map(vehicleProfiles.map((p) => [p.id, p.vehicleNo]));
  const tankCountByVehicle = new Map<string, 'single' | 'multi'>();
  tankConfigs.forEach((cfg) => {
    const plate = vehicleNoById.get(cfg.vehicleId);
    if (plate) tankCountByVehicle.set(plate, cfg.tankCount);
  });

  return tankCountByVehicle;
}

export async function fetchDailyRowsWithTankConfigs(): Promise<{
  dailyRows: DailyReportRow[];
  tankCountByVehicle: Map<string, 'single' | 'multi'>;
}> {
  const [dailyRows, tankCountByVehicle] = await Promise.all([
    api.getDailyReport(),
    fetchTankCountByVehicle(),
  ]);

  return { dailyRows, tankCountByVehicle };
}

export function expandDailyRowsWithTanks(
  rawRows: DailyReportRow[],
  tankCountByVehicle: Map<string, 'single' | 'multi'>,
  isLive: boolean
): DualTankDailyRow[] {
  const expanded: DualTankDailyRow[] = [];
  const vehiclesWithExplicitMinor = new Set(
    rawRows.filter((r) => r.tankType === 'minor').map((r) => r.name)
  );

  for (const row of rawRows) {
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

    // Major Tank row (covers single-tank vehicles & primary tank on two-tank vehicles)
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
        const minorRefuelCount =
          row.refuelCount > 0 ? Math.max(1, Math.round(row.refuelCount * seedFactor)) : 0;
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

export function aggregateDailySummary(rows: DualTankDailyRow[]): ReportMetricsSummary {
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

export function matchesTankSearch(queryLower: string, tankType: TankKind): boolean {
  const tankLabelEn = tankType === 'major' ? 'major tank' : 'minor tank';
  const tankLabelAr = tankType === 'major' ? 'الخزان الرئيسي' : 'الخزان الفرعي';
  return tankLabelEn.includes(queryLower) || tankLabelAr.includes(queryLower);
}
