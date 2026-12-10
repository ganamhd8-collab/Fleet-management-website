import kpisRaw from '@/mockData/kpis.json';
import chartsDataRaw from '@/mockData/chartsData.json';
import vehiclesRaw from '@/mockData/vehicles.json';
import dailyReportRaw from '@/mockData/dailyReport.json';
import monthlyReportRaw from '@/mockData/monthlyReport.json';
import annualReportRaw from '@/mockData/annualReport.json';
import idleFuelRaw from '@/mockData/idleFuel.json';
import movingFuelRaw from '@/mockData/movingFuel.json';
import liveMonitoringRaw from '@/mockData/liveMonitoring.json';
import alertsRaw from '@/mockData/alerts.json';
import objectRegisterRaw from '@/mockData/objectRegister.json';
import costAnalysisRaw from '@/mockData/costAnalysis.json';
import refuelReportRaw from '@/mockData/refuelReport.json';
import leakReportRaw from '@/mockData/leakReport.json';
import mobileUsageReportRaw from '@/mockData/mobileUsageReport.json';
import driverRateReportRaw from '@/mockData/driverRateReport.json';
import {
  isDemoMode,
  mapDemoDriverName,
  mapDemoImei,
  mapDemoVehicleNo,
  rebaseDemoIsoDate,
  rebaseDemoMonthLabel,
  rebaseDemoTimestamp,
  rebaseDemoYear,
  sanitizeDemoText,
} from '@/lib/demoMode';
import { cairoTodayIso, LAST_FULL_DAY } from '@/lib/liveDefaults';
import type {
  AbnormalAlert,
  AlertItem,
  AlertsMockFile,
  AnnualReportRow,
  ChartsData,
  CostAnalysisData,
  DailyReportRow,
  DriverRateRow,
  FilterState,
  FuelTankConfig,
  IdleFuelData,
  KPICard,
  LeakIncidentRow,
  LiveMonitoringData,
  MobileUsageRow,
  MonthlyReportRow,
  MovingFuelData,
  ObjectRegisterMockFile,
  RefuelEventRow,
  VehicleProfile,
  VehicleSummary,
} from '@/types';

export const API_CONFIG = {
  /**
   * Defaults to mock mode (`true`).
   * Set `NEXT_PUBLIC_USE_MOCK=false` in `.env.local` (or flip below) when connecting to the live backend API.
   */
  USE_MOCK: process.env.NEXT_PUBLIC_USE_MOCK !== 'false',
  // Live: the website forwards /api/fuel/* to the Fuel Monitor server with its key (host middleware.ts)
  BASE_URL: process.env.NEXT_PUBLIC_API_URL || '/api/fuel',
  MOCK_DELAY_MS: 320,
} as const;

function shouldUseMock(): boolean {
  return API_CONFIG.USE_MOCK || isDemoMode();
}

function demoRecentTimestamp(index: number): string {
  const minutesAgo = 12 + index * 37;
  const d = new Date(Date.now() - minutesAgo * 60_000);
  return d.toISOString().replace(/\.\d{3}Z$/, 'Z');
}

const simulateDelay = (ms: number = API_CONFIG.MOCK_DELAY_MS): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));

function buildQueryString(filters?: Partial<FilterState>): string {
  if (!filters) return '';
  const params = new URLSearchParams();
  if (filters.dateRange?.start) params.set('startDate', filters.dateRange.start);
  if (filters.dateRange?.end) params.set('endDate', filters.dateRange.end);
  if (filters.vehicleGroup && filters.vehicleGroup !== 'all') {
    params.set('vehicleGroup', filters.vehicleGroup);
  }
  if (filters.customFilter && filters.customFilter !== 'none') {
    params.set('filter', filters.customFilter);
  }
  const query = params.toString();
  return query ? `?${query}` : '';
}

async function fetchFromApi<T>(endpoint: string): Promise<T> {
  const response = await fetch(`${API_CONFIG.BASE_URL}${endpoint}`, {
    headers: { Accept: 'application/json' },
    credentials: 'same-origin',
    cache: 'no-store',
  });
  if (!response.ok) {
    throw new Error(`API request failed (${response.status}): ${endpoint}`);
  }
  return response.json() as Promise<T>;
}

const alertsData = alertsRaw as AlertsMockFile;
const registerData = objectRegisterRaw as ObjectRegisterMockFile;

export const api = {
  // ---- Acknowledge (saved on the Fuel Monitor server, so it stays after reloads and shows in the app) ----
  async acknowledgeAlerts(ids: string[], acknowledged = true): Promise<void> {
    if (shouldUseMock() || ids.length === 0) return;
    const response = await fetch(`${API_CONFIG.BASE_URL}/alerts/acknowledge`, {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      cache: 'no-store',
      body: JSON.stringify({ ids, acknowledged }),
    });
    if (!response.ok) throw new Error(`Acknowledge failed (${response.status})`);
  },

  // ---- Dashboard ----
  async getKPIs(filters?: Partial<FilterState>): Promise<KPICard[]> {
    if (shouldUseMock()) {
      await simulateDelay();
      const demo = isDemoMode();
      return (kpisRaw as KPICard[]).map((item) => {
        if (!demo) return { ...item };
        if (item.id === 'total-fuel-cost') {
          return {
            ...item,
            value: 1870540,
            formattedValue: 'EGP 1,870,540',
            unit: 'EGP',
          };
        }
        if (item.id === 'total-vehicles') {
          return {
            ...item,
            value: 20,
            formattedValue: '20 Active Vehicles',
          };
        }
        return { ...item };
      });
    }
    return fetchFromApi<KPICard[]>(`/kpis${buildQueryString(filters)}`);
  },

  async getChartsData(filters?: Partial<FilterState>): Promise<ChartsData> {
    if (shouldUseMock()) {
      await simulateDelay();
      const demo = isDemoMode();
      const data = chartsDataRaw as ChartsData;
      let consumptionTrend = data.consumptionTrend.map((d) => ({
        ...d,
        date: demo ? rebaseDemoIsoDate(d.date) : d.date,
      }));
      let costTrend = data.costTrend.map((d) => ({
        ...d,
        date: demo ? rebaseDemoIsoDate(d.date) : d.date,
      }));

      if (filters?.dateRange?.start && filters?.dateRange?.end) {
        const { start, end } = filters.dateRange;
        const filteredConsumption = consumptionTrend.filter(
          (d) => d.date >= start && d.date <= end
        );
        const filteredCost = costTrend.filter((d) => d.date >= start && d.date <= end);
        if (filteredConsumption.length > 0) {
          consumptionTrend = filteredConsumption;
        }
        if (filteredCost.length > 0) {
          costTrend = filteredCost;
        }
      }

      return {
        consumptionTrend,
        costTrend,
        monthlyComparison: data.monthlyComparison.map((d) => ({ ...d })),
        fuelTypeBreakdown: data.fuelTypeBreakdown.map((d) => ({ ...d })),
      };
    }
    return fetchFromApi<ChartsData>(`/charts${buildQueryString(filters)}`);
  },

  async getVehicleSummary(filters?: Partial<FilterState>): Promise<VehicleSummary[]> {
    if (shouldUseMock()) {
      await simulateDelay();
      const demo = isDemoMode();
      let rows = (vehiclesRaw as VehicleSummary[]).map((v) =>
        demo ? { ...v, vehicleNo: mapDemoVehicleNo(v.vehicleNo) } : { ...v }
      );
      if (filters?.vehicleGroup && filters.vehicleGroup !== 'all') {
        rows = rows.filter((v) => v.fleetGroup === filters.vehicleGroup);
      }
      if (filters?.customFilter === 'high_consumption') {
        rows = rows.filter((v) => v.fuel >= 95);
      } else if (filters?.customFilter === 'low_mileage') {
        rows = rows.filter((v) => v.avgMileage < 6.3);
      }
      return rows;
    }
    return fetchFromApi<VehicleSummary[]>(`/vehicles/summary${buildQueryString(filters)}`);
  },

  async getAbnormalAlerts(filters?: Partial<FilterState>): Promise<AbnormalAlert[]> {
    if (shouldUseMock()) {
      await simulateDelay();
      const demo = isDemoMode();
      let rows = alertsData.abnormalAlerts.map((a) =>
        demo
          ? {
              ...a,
              vehicleNo: mapDemoVehicleNo(a.vehicleNo),
              date: rebaseDemoIsoDate(a.date),
            }
          : { ...a }
      );
      if (filters?.dateRange?.start && filters?.dateRange?.end) {
        const { start, end } = filters.dateRange;
        const filtered = rows.filter((a) => a.date >= start && a.date <= end);
        if (filtered.length > 0 || !demo) {
          rows = filtered;
        }
      }
      return rows;
    }
    return fetchFromApi<AbnormalAlert[]>(`/alerts/abnormal${buildQueryString(filters)}`);
  },

  // ---- Reports (Trip-Based: completed trips only) ----
  async getDailyReport(filters?: {
    day?: string;
    monthPrefix?: string;
    vehicleGroup?: string;
    vehicleNo?: string;
  }): Promise<DailyReportRow[]> {
    if (shouldUseMock()) {
      await simulateDelay();
      const demo = isDemoMode();
      // Trip-based rule: only log and include analytical data once a trip is completed
      let rows = (dailyReportRaw as DailyReportRow[])
        .filter((r) => r.tripStatus === 'completed')
        .map((r) => {
          if (!demo) return { ...r };
          const nextDate = rebaseDemoIsoDate(r.date, { anchorToYesterday: true });
          const nextVehicle = mapDemoVehicleNo(r.name);
          return {
            ...r,
            date: nextDate,
            name: nextVehicle,
            deviceId: mapDemoImei(r.deviceId),
            invoiceRef: r.invoiceRef.replace(/2025-05\d\d/, nextDate),
          };
        });
      if (demo) {
        // Ensure today's date also has completed trips if the user selects today in the date picker
        const todayIso = cairoTodayIso();
        if (todayIso !== LAST_FULL_DAY) {
          const latestRows = rows.filter((r) => r.date === LAST_FULL_DAY).slice(0, 8);
          const todayRows = latestRows.map((r, idx) => ({
            ...r,
            index: rows.length + idx + 1,
            tripId: `TRP-${todayIso.replace(/-/g, '')}-${String(idx + 1).padStart(3, '0')}`,
            date: todayIso,
            invoiceRef: `INV-${todayIso}-${String(idx + 1).padStart(2, '0')}`,
          }));
          rows = [...todayRows, ...rows];
        }
      }
      if (filters?.day) {
        rows = rows.filter((r) => r.date === filters.day);
      }
      if (filters?.monthPrefix) {
        rows = rows.filter((r) => r.date.startsWith(filters.monthPrefix!));
      }
      if (filters?.vehicleGroup && filters.vehicleGroup !== 'all') {
        rows = rows.filter((r) => r.fleetGroup === filters.vehicleGroup);
      }
      if (filters?.vehicleNo && filters.vehicleNo !== 'all') {
        rows = rows.filter((r) => r.name === filters.vehicleNo);
      }
      return rows;
    }
    const query = new URLSearchParams({ completedOnly: 'true' });
    if (filters?.day) query.set('day', filters.day);
    if (filters?.monthPrefix) query.set('month', filters.monthPrefix);
    if (filters?.vehicleGroup && filters.vehicleGroup !== 'all') {
      query.set('vehicleGroup', filters.vehicleGroup);
    }
    if (filters?.vehicleNo && filters.vehicleNo !== 'all') {
      query.set('vehicleNo', filters.vehicleNo);
    }
    return fetchFromApi<DailyReportRow[]>(`/reports/daily?${query.toString()}`);
  },

  async getMonthlyReport(filters?: {
    month?: string;
    vehicleGroup?: string;
    vehicleNo?: string;
  }): Promise<MonthlyReportRow[]> {
    if (shouldUseMock()) {
      await simulateDelay();
      const demo = isDemoMode();
      // Trip-based rule: only log and include analytical data once a trip is completed
      let rows = (monthlyReportRaw as MonthlyReportRow[])
        .filter((r) => r.tripStatus === 'completed' && r.completedTrips > 0)
        .map((r) =>
          demo
            ? {
                ...r,
                name: mapDemoVehicleNo(r.name),
                deviceId: mapDemoImei(r.deviceId),
                month: rebaseDemoMonthLabel(r.month),
                remarks: sanitizeDemoText(r.remarks),
              }
            : { ...r }
        );
      if (filters?.month) {
        rows = rows.filter((r) => r.month === filters.month);
      }
      if (filters?.vehicleGroup && filters.vehicleGroup !== 'all') {
        rows = rows.filter((r) => r.fleetGroup === filters.vehicleGroup);
      }
      if (filters?.vehicleNo && filters.vehicleNo !== 'all') {
        rows = rows.filter((r) => r.name === filters.vehicleNo);
      }
      return rows;
    }
    const query = new URLSearchParams({ completedOnly: 'true' });
    if (filters?.month) query.set('month', filters.month);
    if (filters?.vehicleGroup && filters.vehicleGroup !== 'all') {
      query.set('vehicleGroup', filters.vehicleGroup);
    }
    if (filters?.vehicleNo && filters.vehicleNo !== 'all') {
      query.set('vehicleNo', filters.vehicleNo);
    }
    return fetchFromApi<MonthlyReportRow[]>(`/reports/monthly?${query.toString()}`);
  },

  async getAnnualReport(filters?: {
    year?: string;
    vehicleGroup?: string;
    vehicleNo?: string;
  }): Promise<AnnualReportRow[]> {
    if (shouldUseMock()) {
      await simulateDelay();
      const demo = isDemoMode();
      // Trip-based rule: only log and include analytical data once a trip is completed
      let rows = (annualReportRaw as AnnualReportRow[])
        .filter((r) => r.tripStatus === 'completed' && r.completedTrips > 0)
        .map((r) => {
          const nextYear = demo ? rebaseDemoYear(r.year) : r.year;
          return {
            ...r,
            objectId: demo ? mapDemoVehicleNo(r.objectId) : r.objectId,
            year: nextYear,
            invoiceRef: demo ? r.invoiceRef.replace(String(r.year), String(nextYear)) : r.invoiceRef,
            monthlyTrend: [...r.monthlyTrend],
          };
        });
      if (filters?.year && filters.year !== 'all') {
        rows = rows.filter((r) => String(r.year) === filters.year);
      }
      if (filters?.vehicleGroup && filters.vehicleGroup !== 'all') {
        rows = rows.filter((r) => r.fleetGroup === filters.vehicleGroup);
      }
      if (filters?.vehicleNo && filters.vehicleNo !== 'all') {
        rows = rows.filter((r) => r.objectId === filters.vehicleNo);
      }
      return rows;
    }
    const query = new URLSearchParams({ completedOnly: 'true' });
    if (filters?.year && filters.year !== 'all') query.set('year', filters.year);
    if (filters?.vehicleGroup && filters.vehicleGroup !== 'all') {
      query.set('vehicleGroup', filters.vehicleGroup);
    }
    if (filters?.vehicleNo && filters.vehicleNo !== 'all') {
      query.set('vehicleNo', filters.vehicleNo);
    }
    return fetchFromApi<AnnualReportRow[]>(`/reports/annual?${query.toString()}`);
  },

  // ---- Operational ----
  async getIdleFuelData(filters?: Partial<FilterState>): Promise<IdleFuelData> {
    if (shouldUseMock()) {
      await simulateDelay();
      const demo = isDemoMode();
      const data = idleFuelRaw as IdleFuelData;
      return {
        ...data,
        vehicles: data.vehicles.map((v) =>
          demo ? { ...v, vehicleNo: mapDemoVehicleNo(v.vehicleNo) } : { ...v }
        ),
      };
    }
    return fetchFromApi<IdleFuelData>(`/operational/idle-fuel${buildQueryString(filters)}`);
  },

  async getMovingFuelData(filters?: Partial<FilterState>): Promise<MovingFuelData> {
    if (shouldUseMock()) {
      await simulateDelay();
      const demo = isDemoMode();
      const data = movingFuelRaw as MovingFuelData;
      return {
        ...data,
        vehicles: data.vehicles.map((v) =>
          demo ? { ...v, vehicleNo: mapDemoVehicleNo(v.vehicleNo) } : { ...v }
        ),
      };
    }
    return fetchFromApi<MovingFuelData>(`/operational/moving-fuel${buildQueryString(filters)}`);
  },

  async getLiveMonitoring(params?: {
    date?: string;
    time?: string;
    vehicleGroup?: string;
    vehicleNos?: string[];
    status?: 'online' | 'offline';
  }): Promise<LiveMonitoringData> {
    if (shouldUseMock()) {
      await simulateDelay(250);
      const demo = isDemoMode();
      const data = liveMonitoringRaw as LiveMonitoringData;
      const vehicles = data.vehicles.map((v, idx) =>
        demo
          ? {
              ...v,
              vehicleNo: mapDemoVehicleNo(v.vehicleNo),
              assignedDriver: mapDemoDriverName(v.assignedDriver),
              lastPing: v.isOnline ? demoRecentTimestamp(idx) : rebaseDemoTimestamp(v.lastPing),
            }
          : { ...v }
      );
      if (demo) {
        const onlineCount = vehicles.filter((v) => v.isOnline).length;
        return {
          totalActiveVehicles: vehicles.length,
          totalDrivers: vehicles.length,
          onlineCount,
          offlineCount: vehicles.length - onlineCount,
          vehicles,
        };
      }
      return {
        ...data,
        vehicles,
      };
    }
    const query = new URLSearchParams();
    if (params?.date) query.set('date', params.date);
    if (params?.time) query.set('time', params.time);
    if (params?.vehicleGroup && params.vehicleGroup !== 'all') {
      query.set('vehicleGroup', params.vehicleGroup);
    }
    if (params?.vehicleNos && params.vehicleNos.length > 0) {
      query.set('vehicles', params.vehicleNos.join(','));
    }
    if (params?.status) {
      query.set('status', params.status);
    }
    const qs = query.toString();
    return fetchFromApi<LiveMonitoringData>(
      `/operational/live-monitoring${qs ? `?${qs}` : ''}`
    );
  },

  // ---- Alerts & Object Register ----
  async getAlerts(filters?: Partial<FilterState>): Promise<AlertItem[]> {
    if (shouldUseMock()) {
      await simulateDelay();
      const demo = isDemoMode();
      return alertsData.alerts.map((a, idx) =>
        demo
          ? {
              ...a,
              vehicleNo: mapDemoVehicleNo(a.vehicleNo),
              timestamp: idx < 8 ? demoRecentTimestamp(idx) : rebaseDemoTimestamp(a.timestamp),
              message: sanitizeDemoText(a.message),
              planExpiryDate: a.planExpiryDate
                ? rebaseDemoIsoDate(a.planExpiryDate)
                : a.planExpiryDate,
            }
          : { ...a }
      );
    }
    return fetchFromApi<AlertItem[]>(`/alerts${buildQueryString(filters)}`);
  },

  async getVehicleProfiles(): Promise<VehicleProfile[]> {
    if (shouldUseMock()) {
      await simulateDelay();
      const demo = isDemoMode();
      return registerData.vehicleProfiles.map((p) =>
        demo
          ? {
              ...p,
              vehicleNo: mapDemoVehicleNo(p.vehicleNo),
              deviceIMEI: mapDemoImei(p.deviceIMEI),
              assignedDriver: mapDemoDriverName(p.assignedDriver),
            }
          : { ...p }
      );
    }
    return fetchFromApi<VehicleProfile[]>('/register/vehicles');
  },

  async getTankConfigs(): Promise<FuelTankConfig[]> {
    if (shouldUseMock()) {
      await simulateDelay();
      return registerData.tankConfigs.map((c) => ({
        ...c,
        sensors: c.sensors.map((s) => ({ ...s })),
      }));
    }
    return fetchFromApi<FuelTankConfig[]>('/register/tank-configs');
  },

  // ---- Cost Analysis ----
  async getCostAnalysis(filters?: {
    period?: string;
    start?: string;
    end?: string;
    vehicleGroup?: string;
    vehicleNo?: string;
  }): Promise<CostAnalysisData> {
    if (shouldUseMock()) {
      await simulateDelay();
      const demo = isDemoMode();
      const data = costAnalysisRaw as CostAnalysisData;
      return {
        ...data,
        monthlyTrends: data.monthlyTrends.map((m) => ({ ...m })),
        vehicles: data.vehicles.map((v) =>
          demo ? { ...v, vehicleNo: mapDemoVehicleNo(v.vehicleNo) } : { ...v }
        ),
      };
    }
    const query = new URLSearchParams();
    if (filters?.period && filters.period !== 'full_year') query.set('period', filters.period);
    if (filters?.start) query.set('start', filters.start);
    if (filters?.end) query.set('end', filters.end);
    if (filters?.vehicleGroup && filters.vehicleGroup !== 'all') {
      query.set('vehicleGroup', filters.vehicleGroup);
    }
    if (filters?.vehicleNo && filters.vehicleNo !== 'all') {
      query.set('vehicleNo', filters.vehicleNo);
    }
    const qs = query.toString();
    return fetchFromApi<CostAnalysisData>(`/cost-analysis${qs ? `?${qs}` : ''}`);
  },

  // ---- Refuel & Leak Reports ----
  async getRefuelReport(filters?: {
    startDate?: string;
    endDate?: string;
    vehicleGroup?: string;
    vehicleNo?: string;
  }): Promise<RefuelEventRow[]> {
    if (shouldUseMock()) {
      await simulateDelay();
      const demo = isDemoMode();
      let rows = (refuelReportRaw as RefuelEventRow[]).map((r) =>
        demo
          ? {
              ...r,
              date: rebaseDemoIsoDate(r.date),
              timestamp: rebaseDemoTimestamp(r.timestamp),
              vehicleNo: mapDemoVehicleNo(r.vehicleNo),
              driverName: mapDemoDriverName(r.driverName),
              location: sanitizeDemoText(r.location),
            }
          : { ...r }
      );
      if (filters?.startDate) {
        rows = rows.filter((r) => r.date >= filters.startDate!);
      }
      if (filters?.endDate) {
        rows = rows.filter((r) => r.date <= filters.endDate!);
      }
      if (filters?.vehicleGroup && filters.vehicleGroup !== 'all') {
        rows = rows.filter((r) => r.fleetGroup === filters.vehicleGroup);
      }
      if (filters?.vehicleNo && filters.vehicleNo !== 'all') {
        rows = rows.filter((r) => r.vehicleNo === filters.vehicleNo);
      }
      return rows;
    }
    const query = new URLSearchParams();
    if (filters?.startDate) query.set('startDate', filters.startDate);
    if (filters?.endDate) query.set('endDate', filters.endDate);
    if (filters?.vehicleGroup && filters.vehicleGroup !== 'all') {
      query.set('vehicleGroup', filters.vehicleGroup);
    }
    if (filters?.vehicleNo && filters.vehicleNo !== 'all') {
      query.set('vehicleNo', filters.vehicleNo);
    }
    const qs = query.toString();
    return fetchFromApi<RefuelEventRow[]>(`/reports/refuels${qs ? `?${qs}` : ''}`);
  },

  async getLeakReport(filters?: {
    startDate?: string;
    endDate?: string;
    severity?: string;
    vehicleGroup?: string;
    vehicleNo?: string;
  }): Promise<LeakIncidentRow[]> {
    if (shouldUseMock()) {
      await simulateDelay();
      const demo = isDemoMode();
      let rows = (leakReportRaw as LeakIncidentRow[]).map((r) =>
        demo
          ? {
              ...r,
              date: rebaseDemoIsoDate(r.date),
              timestamp: rebaseDemoTimestamp(r.timestamp),
              vehicleNo: mapDemoVehicleNo(r.vehicleNo),
              location: sanitizeDemoText(r.location),
              notes: sanitizeDemoText(r.notes),
            }
          : { ...r }
      );
      if (filters?.startDate) {
        rows = rows.filter((r) => r.date >= filters.startDate!);
      }
      if (filters?.endDate) {
        rows = rows.filter((r) => r.date <= filters.endDate!);
      }
      if (filters?.severity && filters.severity !== 'all') {
        rows = rows.filter((r) => r.severity === filters.severity);
      }
      if (filters?.vehicleGroup && filters.vehicleGroup !== 'all') {
        rows = rows.filter((r) => r.fleetGroup === filters.vehicleGroup);
      }
      if (filters?.vehicleNo && filters.vehicleNo !== 'all') {
        rows = rows.filter((r) => r.vehicleNo === filters.vehicleNo);
      }
      return rows;
    }
    const query = new URLSearchParams();
    if (filters?.startDate) query.set('startDate', filters.startDate);
    if (filters?.endDate) query.set('endDate', filters.endDate);
    if (filters?.severity && filters.severity !== 'all') query.set('severity', filters.severity);
    if (filters?.vehicleGroup && filters.vehicleGroup !== 'all') {
      query.set('vehicleGroup', filters.vehicleGroup);
    }
    if (filters?.vehicleNo && filters.vehicleNo !== 'all') {
      query.set('vehicleNo', filters.vehicleNo);
    }
    const qs = query.toString();
    return fetchFromApi<LeakIncidentRow[]>(`/reports/leaks${qs ? `?${qs}` : ''}`);
  },

  // ---- Mobile Usage Report ----
  async getMobileUsageReport(filters?: {
    vehicleGroup?: string;
    planStatus?: string;
    modemStatus?: string;
    deviceType?: string;
  }): Promise<MobileUsageRow[]> {
    if (shouldUseMock()) {
      await simulateDelay();
      const demo = isDemoMode();
      let rows = (mobileUsageReportRaw as MobileUsageRow[]).map((r, idx) =>
        demo
          ? {
              ...r,
              vehicleNo: mapDemoVehicleNo(r.vehicleNo),
              deviceImei: mapDemoImei(r.deviceImei),
              planExpiryDate: rebaseDemoIsoDate(r.planExpiryDate),
              lastSync: demoRecentTimestamp(idx),
            }
          : { ...r }
      );
      if (filters?.vehicleGroup && filters.vehicleGroup !== 'all') {
        rows = rows.filter((r) => r.fleetGroup === filters.vehicleGroup);
      }
      if (filters?.planStatus && filters.planStatus !== 'all') {
        rows = rows.filter((r) => r.planStatus === filters.planStatus);
      }
      if (filters?.modemStatus && filters.modemStatus !== 'all') {
        rows = rows.filter((r) => r.modemStatus === filters.modemStatus);
      }
      if (filters?.deviceType && filters.deviceType !== 'all') {
        rows = rows.filter((r) => r.deviceType === filters.deviceType);
      }
      return rows;
    }
    const query = new URLSearchParams();
    if (filters?.vehicleGroup && filters.vehicleGroup !== 'all') {
      query.set('vehicleGroup', filters.vehicleGroup);
    }
    if (filters?.planStatus && filters.planStatus !== 'all') {
      query.set('planStatus', filters.planStatus);
    }
    if (filters?.modemStatus && filters.modemStatus !== 'all') {
      query.set('modemStatus', filters.modemStatus);
    }
    if (filters?.deviceType && filters.deviceType !== 'all') {
      query.set('deviceType', filters.deviceType);
    }
    const qs = query.toString();
    return fetchFromApi<MobileUsageRow[]>(`/reports/mobile-usage${qs ? `?${qs}` : ''}`);
  },

  // ---- Driver Rate Report ----
  async getDriverRateReport(filters?: {
    vehicleGroup?: string;
    startDate?: string;
    endDate?: string;
  }): Promise<DriverRateRow[]> {
    if (shouldUseMock()) {
      await simulateDelay();
      const demo = isDemoMode();
      let rows = (driverRateReportRaw as DriverRateRow[]).map((r) =>
        demo
          ? {
              ...r,
              vehicleNo: mapDemoVehicleNo(r.vehicleNo),
              driverName: mapDemoDriverName(r.driverName),
            }
          : { ...r }
      );
      if (filters?.vehicleGroup && filters.vehicleGroup !== 'all') {
        rows = rows.filter((r) => r.fleetGroup === filters.vehicleGroup);
      }
      return rows;
    }
    const query = new URLSearchParams();
    if (filters?.vehicleGroup && filters.vehicleGroup !== 'all') {
      query.set('vehicleGroup', filters.vehicleGroup);
    }
    if (filters?.startDate) query.set('startDate', filters.startDate);
    if (filters?.endDate) query.set('endDate', filters.endDate);
    const qs = query.toString();
    return fetchFromApi<DriverRateRow[]>(`/reports/driver-rate${qs ? `?${qs}` : ''}`);
  },
};
