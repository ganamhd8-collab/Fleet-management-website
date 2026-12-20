'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { format } from 'date-fns';
import {
  Banknote,
  CalendarClock,
  Droplets,
  ExternalLink,
  Fuel,
  Gauge,
  Maximize2,
  Minimize2,
  Minus,
  RefreshCw,
  Route,
  Timer,
  TrendingDown,
  TrendingUp,
  Truck,
} from 'lucide-react';
import { useTranslation } from '@/components/providers/LanguageProvider';
import { Badge, Button, ErrorState, ExportReportButton, Select, toast, type SelectOption } from '@/components/ui';
import { exportFormattedReport, type ExportFormat } from '@/lib/reportExporter';
import { useSimulatedFetch } from '@/hooks/useSimulatedFetch';
import { FUEL_PRICE_EGP_PER_LITER, LIVE_DATA, cairoTodayIso } from '@/lib/liveDefaults';
import { isDemoMode } from '@/lib/demoMode';
import { fetchTankCountByVehicle } from '@/components/reports/dualTankReportUtils';
import {
  translateKpiSubtitle,
  translateKpiTitle,
  translateKpiValue,
} from '@/lib/i18n';
import { cn, formatPercent } from '@/lib/utils';
import { api } from '@/services/api';
import { useAppStore } from '@/store/useAppStore';
import {
  LiveMonitoringDashboardEmbed,
  type LiveDashboardStatusInfo,
} from './LiveMonitoringDashboardEmbed';

interface GroupedMetricItem {
  id: string;
  titleEn: string;
  titleAr: string;
  value: number;
  formattedValue: string;
  changePercent: number;
  changeDirection: 'up' | 'down' | 'neutral';
  comparedTo: string;
  positiveIsGood: boolean;
  icon: React.ReactNode;
}

interface SummaryGroupCardConfig {
  id: string;
  titleEn: string;
  titleAr: string;
  badgeText?: string;
  badgeClassName?: string;
  headerIcon: React.ReactNode;
  accentTopBorder: string;
  headerBg: string;
  headerIconBg: string;
  metricIconBg: string;
  colSpanClass: string;
  metrics: GroupedMetricItem[];
}

interface TankSummaryRowConfig {
  id: 'major' | 'minor';
  labelEn: string;
  labelAr: string;
  subtitleEn: string;
  subtitleAr: string;
  pillClassName: string;
  dotClassName: string;
  groups: SummaryGroupCardConfig[];
}

interface TankMetricsInput {
  idPrefix: string;
  tankBadge: string;
  tankBadgeClassName: string;
  totalRefuelCostEgp: number;
  refuelCostChangePercent: number;
  refuelCostChangeDirection: 'up' | 'down' | 'neutral';
  refuelCostComparedTo: string;
  totalRefueledLiters: number;
  refuelsChangePercent: number;
  refuelsChangeDirection: 'up' | 'down' | 'neutral';
  refuelsComparedTo: string;
  fuelConsumptionCostEgp: number;
  consumptionCostChangePercent: number;
  consumptionCostChangeDirection: 'up' | 'down' | 'neutral';
  consumptionCostComparedTo: string;
  totalConsumptionLiters: number;
  consumptionChangePercent: number;
  consumptionChangeDirection: 'up' | 'down' | 'neutral';
  consumptionComparedTo: string;
  consumptionRateKmPerL: number;
  rateChangePercent: number;
  rateChangeDirection: 'up' | 'down' | 'neutral';
  rateComparedTo: string;
  totalDistance: number;
  distanceChangePercent: number;
  distanceChangeDirection: 'up' | 'down' | 'neutral';
  distanceComparedTo: string;
  totalOperatingHours: number;
  hoursChangePercent: number;
  hoursChangeDirection: 'up' | 'down' | 'neutral';
  hoursComparedTo: string;
}

function buildTankSummaryGroups(input: TankMetricsInput): SummaryGroupCardConfig[] {
  const { idPrefix, tankBadge, tankBadgeClassName } = input;
  return [
    {
      id: `${idPrefix}refueling-summary`,
      titleEn: 'Refueling Summary',
      titleAr: 'ملخص التزود بالوقود',
      badgeText: tankBadge,
      badgeClassName: tankBadgeClassName,
      headerIcon: <Droplets className="h-4 w-4" />,
      accentTopBorder: 'border-t-royal',
      headerBg: 'bg-[#ECEFFA]/75',
      headerIconBg: 'bg-royal text-white',
      metricIconBg: 'bg-[#ECEFFA] text-royal',
      colSpanClass: 'xl:col-span-2',
      metrics: [
        {
          id: `${idPrefix}total-refuel-cost`,
          titleEn: 'Total Refuel Cost',
          titleAr: 'إجمالي تكلفة التزود',
          value: input.totalRefuelCostEgp,
          formattedValue: formatEgp(input.totalRefuelCostEgp),
          changePercent: input.refuelCostChangePercent,
          changeDirection: input.refuelCostChangeDirection,
          comparedTo: input.refuelCostComparedTo,
          positiveIsGood: false,
          icon: <Banknote className="h-4 w-4" />,
        },
        {
          id: `${idPrefix}total-refuels`,
          titleEn: 'Total Refuels',
          titleAr: 'إجمالي كمية التزود',
          value: input.totalRefueledLiters,
          formattedValue: formatLiters(input.totalRefueledLiters),
          changePercent: input.refuelsChangePercent,
          changeDirection: input.refuelsChangeDirection,
          comparedTo: input.refuelsComparedTo,
          positiveIsGood: true,
          icon: <Droplets className="h-4 w-4" />,
        },
      ],
    },
    {
      id: `${idPrefix}fuel-consumption-summary`,
      titleEn: 'Fuel Consumption Summary',
      titleAr: 'ملخص استهلاك الوقود',
      badgeText: tankBadge,
      badgeClassName: tankBadgeClassName,
      headerIcon: <Fuel className="h-4 w-4" />,
      accentTopBorder: 'border-t-ocean-strong',
      headerBg: 'bg-primary-50/85',
      headerIconBg: 'bg-ocean-strong text-white',
      metricIconBg: 'bg-[#E6F4F5] text-turquoise-deep',
      colSpanClass: 'xl:col-span-3',
      metrics: [
        {
          id: `${idPrefix}fuel-consumption-cost`,
          titleEn: 'Fuel Consumption Cost',
          titleAr: 'تكلفة استهلاك الوقود',
          value: input.fuelConsumptionCostEgp,
          formattedValue: formatEgp(input.fuelConsumptionCostEgp),
          changePercent: input.consumptionCostChangePercent,
          changeDirection: input.consumptionCostChangeDirection,
          comparedTo: input.consumptionCostComparedTo,
          positiveIsGood: false,
          icon: <Banknote className="h-4 w-4" />,
        },
        {
          id: `${idPrefix}total-fuel-consumption`,
          titleEn: 'Total Fuel Consumption',
          titleAr: 'إجمالي استهلاك الوقود',
          value: input.totalConsumptionLiters,
          formattedValue: formatLiters(input.totalConsumptionLiters),
          changePercent: input.consumptionChangePercent,
          changeDirection: input.consumptionChangeDirection,
          comparedTo: input.consumptionComparedTo,
          positiveIsGood: false,
          icon: <Fuel className="h-4 w-4" />,
        },
        {
          id: `${idPrefix}fuel-consumption-rate`,
          titleEn: 'Fuel Consumption Rate (km/L)',
          titleAr: 'معدل استهلاك الوقود (كم/لتر)',
          value: input.consumptionRateKmPerL,
          formattedValue: `${input.consumptionRateKmPerL.toFixed(2)} km/L`,
          changePercent: input.rateChangePercent,
          changeDirection: input.rateChangeDirection,
          comparedTo: input.rateComparedTo,
          positiveIsGood: true,
          icon: <Gauge className="h-4 w-4" />,
        },
      ],
    },
    {
      id: `${idPrefix}distance-operating-hours`,
      titleEn: 'Distance & Operating Hours',
      titleAr: 'المسافة وساعات التشغيل',
      badgeText: tankBadge,
      badgeClassName: tankBadgeClassName,
      headerIcon: <Route className="h-4 w-4" />,
      accentTopBorder: 'border-t-success-dark',
      headerBg: 'bg-success-light/65',
      headerIconBg: 'bg-success-dark text-white',
      metricIconBg: 'bg-success-light text-success-dark',
      colSpanClass: 'xl:col-span-2',
      metrics: [
        {
          id: `${idPrefix}total-distance`,
          titleEn: 'Total Distance',
          titleAr: 'إجمالي المسافة',
          value: input.totalDistance,
          formattedValue: formatKm(input.totalDistance),
          changePercent: input.distanceChangePercent,
          changeDirection: input.distanceChangeDirection,
          comparedTo: input.distanceComparedTo,
          positiveIsGood: true,
          icon: <Route className="h-4 w-4" />,
        },
        {
          id: `${idPrefix}operating-hours`,
          titleEn: 'Operating Hours',
          titleAr: 'ساعات التشغيل',
          value: input.totalOperatingHours,
          formattedValue: formatHours(input.totalOperatingHours),
          changePercent: input.hoursChangePercent,
          changeDirection: input.hoursChangeDirection,
          comparedTo: input.hoursComparedTo,
          positiveIsGood: true,
          icon: <Timer className="h-4 w-4" />,
        },
      ],
    },
  ];
}

function getCurrentLocalDateTime(): string {
  return format(new Date(), "yyyy-MM-dd'T'HH:mm");
}

function formatEgp(value: number): string {
  return `EGP ${new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(value)}`;
}

function formatKm(value: number): string {
  return `${new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(value)} km`;
}

function formatHours(value: number): string {
  return `${new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(value)} hrs`;
}

function formatLiters(value: number): string {
  return `${new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(value)} Ltr`;
}

const VEHICLE_OPTION_PREFIX = 'vehicle:';

export function LiveMonitoringView() {
  const filters = useAppStore((s) => s.filters);
  const setVehicleGroup = useAppStore((s) => s.setVehicleGroup);
  const { lang, t } = useTranslation();

  const [selectedDateTime, setSelectedDateTime] = useState<string>('');
  const [selectedVehicleNo, setSelectedVehicleNo] = useState<string | null>(null);

  // Live data: the summary cards show TODAY only (Cairo, from 12:00 AM). At midnight a new day starts by
  // itself; the numbers are refreshed every 5 minutes.
  const [liveDay, setLiveDay] = useState<string>(() => cairoTodayIso());
  const [liveTick, setLiveTick] = useState(0);
  useEffect(() => {
    const currentDay = cairoTodayIso();
    setLiveDay((prev) => (prev === currentDay ? prev : currentDay));
    if (!LIVE_DATA || isDemoMode()) return;
    let minutes = 0;
    const timer = setInterval(() => {
      minutes += 1;
      const day = cairoTodayIso();
      setLiveDay((prev) => (prev === day ? prev : day));
      if (minutes % 5 === 0) setLiveTick((n) => n + 1);
    }, 60_000);
    return () => clearInterval(timer);
  }, []);
  const liveFilters = useMemo(
    () =>
      LIVE_DATA
        ? { ...filters, vehicleGroup: 'all', dateRange: { start: liveDay, end: liveDay } }
        : { ...filters, vehicleGroup: 'all' },
    [filters, liveDay]
  );
  const [exporting, setExporting] = useState(false);
  const [exportedFormat, setExportedFormat] = useState<ExportFormat | null>(null);

  // Unified live monitoring workspace controls (command bar + summary cards + GPS map)
  const [mapReloadSignal, setMapReloadSignal] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [mapStatus, setMapStatus] = useState<LiveDashboardStatusInfo>({
    sourceMode: 'checking',
    iframeLoaded: false,
    dashboardReady: false,
    externalOpenUrl: '',
  });

  useEffect(() => {
    setSelectedDateTime(getCurrentLocalDateTime());
  }, []);

  // Allow Escape to exit unified fullscreen and lock body scroll while fullscreen is active
  useEffect(() => {
    if (!isFullscreen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsFullscreen(false);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isFullscreen]);

  const handleMapStatusChange = useCallback((next: LiveDashboardStatusInfo) => {
    setMapStatus(next);
  }, []);

  // Fetch top summary KPI metrics, active live vehicles, and vehicle profiles
  const {
    data: kpiData,
    loading: kpiLoading,
    error: kpiError,
    refetch: refetchKpis,
  } = useSimulatedFetch(async () => {
    const [kpis, movingFuel, liveStatus, vehicleProfiles, tankCountByVehicle] = await Promise.all([
      api.getKPIs(liveFilters),
      api.getMovingFuelData(liveFilters),
      api.getLiveMonitoring(),
      api.getVehicleProfiles().catch(() => []),
      fetchTankCountByVehicle().catch(() => new Map<string, 'single' | 'multi'>()),
    ]);
    return {
      kpis,
      movingFuelVehicles: movingFuel.vehicles,
      liveVehicles: liveStatus.vehicles,
      vehicleProfiles,
      tankCountByVehicle,
      totalDistance: movingFuel.totalDistance,
      totalOperatingHours: movingFuel.totalOperatingHours,
      efficiencyRatio: movingFuel.efficiencyRatio,
      totalActiveVehicles: liveStatus.totalActiveVehicles,
    };
  }, [selectedDateTime, liveDay, liveTick]);

  // Build deduplicated list of individual vehicles present in live monitoring / register / moving fuel
  const availableVehicleNos = useMemo(() => {
    if (!kpiData) return [];
    const seen = new Set<string>();
    const ordered: string[] = [];
    const add = (plate?: string | null) => {
      const cleaned = plate?.trim();
      if (!cleaned || seen.has(cleaned)) return;
      seen.add(cleaned);
      ordered.push(cleaned);
    };
    kpiData.liveVehicles.forEach((v) => add(v.vehicleNo));
    kpiData.vehicleProfiles.forEach((p) => add(p.vehicleNo));
    kpiData.movingFuelVehicles.forEach((v) => add(v.vehicleNo));
    return ordered;
  }, [kpiData]);

  // Clear stale single-vehicle selection if vehicle list changes (e.g., live <-> demo switch)
  useEffect(() => {
    if (selectedVehicleNo && availableVehicleNos.length > 0 && !availableVehicleNos.includes(selectedVehicleNo)) {
      setSelectedVehicleNo(null);
    }
  }, [selectedVehicleNo, availableVehicleNos]);

  const vehicleScopeOptions = useMemo<SelectOption[]>(
    () => [
      { value: 'all', label: t.common.allVehicles },
      ...availableVehicleNos.map((vehicleNo) => ({
        value: `${VEHICLE_OPTION_PREFIX}${vehicleNo}`,
        label: vehicleNo,
      })),
    ],
    [availableVehicleNos, t]
  );

  const selectedScopeValue = selectedVehicleNo
    ? `${VEHICLE_OPTION_PREFIX}${selectedVehicleNo}`
    : 'all';

  const handleScopeChange = (nextValue: string) => {
    if (nextValue.startsWith(VEHICLE_OPTION_PREFIX)) {
      setSelectedVehicleNo(nextValue.slice(VEHICLE_OPTION_PREFIX.length));
    } else {
      setSelectedVehicleNo(null);
    }
    if (filters.vehicleGroup !== 'all') {
      setVehicleGroup('all');
    }
  };

  const activeVehiclesCount = useMemo(() => {
    if (selectedVehicleNo) return 1;
    if (kpiData?.totalActiveVehicles) return kpiData.totalActiveVehicles;
    const vehiclesKpi = kpiData?.kpis.find((k) => k.id === 'total-vehicles');
    return vehiclesKpi?.value ?? 120;
  }, [kpiData, selectedVehicleNo]);

  // Dual-Tank Summary Rows: Top Row (Major Tank) & Second Row (Minor Tank)
  const tankSummaryRows = useMemo<TankSummaryRowConfig[]>(() => {
    if (!kpiData) return [];

    const costKpi = kpiData.kpis.find((item) => item.id === 'total-fuel-cost');
    const consumptionKpi = kpiData.kpis.find((item) => item.id === 'total-fuel-consumption');
    const entriesKpi = kpiData.kpis.find((item) => item.id === 'total-fuel-entries');
    const mileageKpi = kpiData.kpis.find((item) => item.id === 'average-mileage');

    const refuelLitersKpi = kpiData.kpis.find((item) => item.id === 'total-refueled-liters');
    const refuelCostKpi = kpiData.kpis.find((item) => item.id === 'total-refuel-cost');
    const distanceKpi = kpiData.kpis.find((item) => item.id === 'total-distance');
    const hoursKpi = kpiData.kpis.find((item) => item.id === 'operating-hours');
    const isLiveApiResponse = Boolean(refuelCostKpi);

    const majorBadgeLabel = t.liveMonitoring.majorTank;
    const minorBadgeLabel = t.liveMonitoring.minorTank;

    // When a specific individual vehicle is selected from the dropdown, compute its exact metrics
    if (selectedVehicleNo) {
      const matched = kpiData.movingFuelVehicles.find((v) => v.vehicleNo === selectedVehicleNo);
      const totalConsumptionLiters = Math.round(matched?.fuel ?? 0);
      const totalRefueledLiters = Math.round(
        matched?.totalRefueledLiters ??
          (isLiveApiResponse ? 0 : Math.round((matched?.fuel ?? 0) * 1.039))
      );
      const totalRefuelCostEgp = Math.round(totalRefueledLiters * FUEL_PRICE_EGP_PER_LITER);
      const fuelConsumptionCostEgp = Math.round((matched?.fuel ?? 0) * FUEL_PRICE_EGP_PER_LITER);
      const totalDistance = Math.round(matched?.distance ?? 0);
      const totalOperatingHours = Math.round(matched?.operatingHours ?? 0);
      const consumptionRateKmPerL =
        matched && matched.fuel > 0 ? matched.distance / matched.fuel : 0;

      const majorGroups = buildTankSummaryGroups({
        idPrefix: '',
        tankBadge: majorBadgeLabel,
        tankBadgeClassName: 'border-ocean/25 bg-white/90 text-ocean-strong',
        totalRefuelCostEgp,
        refuelCostChangePercent: 0,
        refuelCostChangeDirection: 'neutral',
        refuelCostComparedTo: (refuelCostKpi ?? costKpi)?.comparedTo ?? 'vs yesterday',
        totalRefueledLiters,
        refuelsChangePercent: 0,
        refuelsChangeDirection: 'neutral',
        refuelsComparedTo: (refuelLitersKpi ?? entriesKpi)?.comparedTo ?? 'vs yesterday',
        fuelConsumptionCostEgp,
        consumptionCostChangePercent: 0,
        consumptionCostChangeDirection: 'neutral',
        consumptionCostComparedTo: consumptionKpi?.comparedTo ?? 'vs yesterday',
        totalConsumptionLiters,
        consumptionChangePercent: 0,
        consumptionChangeDirection: 'neutral',
        consumptionComparedTo: consumptionKpi?.comparedTo ?? 'vs yesterday',
        consumptionRateKmPerL,
        rateChangePercent: 0,
        rateChangeDirection: 'neutral',
        rateComparedTo: mileageKpi?.comparedTo ?? 'vs yesterday',
        totalDistance,
        distanceChangePercent: 0,
        distanceChangeDirection: 'neutral',
        distanceComparedTo: distanceKpi?.comparedTo ?? 'vs yesterday',
        totalOperatingHours,
        hoursChangePercent: 0,
        hoursChangeDirection: 'neutral',
        hoursComparedTo: hoursKpi?.comparedTo ?? 'vs yesterday',
      });

      const configuredTankCount = kpiData.tankCountByVehicle.get(selectedVehicleNo);
      const isTrailerDualTankDevice = selectedVehicleNo
        .toLowerCase()
        .includes('esp32-3c6755148964');
      const hasMinorTank =
        isTrailerDualTankDevice ||
        (typeof matched?.hasMinorTank === 'boolean'
          ? matched.hasMinorTank
          : Boolean(matched?.minorTank) || configuredTankCount === 'multi');
      const m = matched?.minorTank;

      const minorConsumptionLiters = m
        ? Math.round(m.fuel)
        : !isLiveApiResponse && hasMinorTank
          ? Math.round(totalConsumptionLiters * 0.32)
          : 0;
      const minorRefueledLiters = m
        ? Math.round(m.totalRefueledLiters ?? 0)
        : !isLiveApiResponse && hasMinorTank
          ? Math.round(totalRefueledLiters * 0.32)
          : 0;
      const minorRefuelCostEgp = Math.round(minorRefueledLiters * FUEL_PRICE_EGP_PER_LITER);
      const minorConsumptionCostEgp = Math.round(minorConsumptionLiters * FUEL_PRICE_EGP_PER_LITER);
      const minorTotalDistance = m
        ? Math.round(m.distance)
        : !isLiveApiResponse && hasMinorTank
          ? Math.round(totalDistance * 0.34)
          : 0;
      const minorTotalOperatingHours = m
        ? Math.round(m.operatingHours)
        : !isLiveApiResponse && hasMinorTank
          ? Math.round(totalOperatingHours * 0.34)
          : 0;
      const minorRateKmPerL =
        minorConsumptionLiters > 0 ? minorTotalDistance / minorConsumptionLiters : 0;

      const minorGroups = buildTankSummaryGroups({
        idPrefix: 'minor-',
        tankBadge: minorBadgeLabel,
        tankBadgeClassName: 'border-royal/25 bg-white/90 text-royal',
        totalRefuelCostEgp: minorRefuelCostEgp,
        refuelCostChangePercent: 0,
        refuelCostChangeDirection: 'neutral',
        refuelCostComparedTo: (refuelCostKpi ?? costKpi)?.comparedTo ?? 'vs yesterday',
        totalRefueledLiters: minorRefueledLiters,
        refuelsChangePercent: 0,
        refuelsChangeDirection: 'neutral',
        refuelsComparedTo: (refuelLitersKpi ?? entriesKpi)?.comparedTo ?? 'vs yesterday',
        fuelConsumptionCostEgp: minorConsumptionCostEgp,
        consumptionCostChangePercent: 0,
        consumptionCostChangeDirection: 'neutral',
        consumptionCostComparedTo: consumptionKpi?.comparedTo ?? 'vs yesterday',
        totalConsumptionLiters: minorConsumptionLiters,
        consumptionChangePercent: 0,
        consumptionChangeDirection: 'neutral',
        consumptionComparedTo: consumptionKpi?.comparedTo ?? 'vs yesterday',
        consumptionRateKmPerL: minorRateKmPerL,
        rateChangePercent: 0,
        rateChangeDirection: 'neutral',
        rateComparedTo: mileageKpi?.comparedTo ?? 'vs yesterday',
        totalDistance: minorTotalDistance,
        distanceChangePercent: 0,
        distanceChangeDirection: 'neutral',
        distanceComparedTo: distanceKpi?.comparedTo ?? 'vs yesterday',
        totalOperatingHours: minorTotalOperatingHours,
        hoursChangePercent: 0,
        hoursChangeDirection: 'neutral',
        hoursComparedTo: hoursKpi?.comparedTo ?? 'vs yesterday',
      });

      return [
        {
          id: 'major',
          labelEn: 'Major Tank',
          labelAr: 'الخزان الرئيسي',
          subtitleEn: 'Single-tank vehicles & primary tank on two-tank vehicles',
          subtitleAr: 'المركبات ذات الخزان الواحد والخزان الأساسي في المركبات ثنائية الخزان',
          pillClassName: 'border-ocean/25 bg-primary-50 text-ocean-strong',
          dotClassName: 'bg-ocean-strong',
          groups: majorGroups,
        },
        {
          id: 'minor',
          labelEn: 'Minor Tank',
          labelAr: 'الخزان الفرعي',
          subtitleEn: 'Secondary tank on two-tank vehicles',
          subtitleAr: 'الخزان الثانوي في المركبات ثنائية الخزان',
          pillClassName: 'border-royal/25 bg-[#ECEFFA] text-royal',
          dotClassName: 'bg-royal',
          groups: minorGroups,
        },
      ];
    }

    const totalConsumptionLiters = consumptionKpi?.value ?? 91246;
    // live: refuels and their cost as measured; samples: as the design estimated them
    const totalRefueledLiters = refuelLitersKpi?.value ?? Math.round(totalConsumptionLiters * 1.039);
    const totalRefuelCostEgp = refuelCostKpi?.value ?? costKpi?.value ?? 2865430;
    const fuelConsumptionCostEgp = refuelCostKpi
      ? (costKpi?.value ?? 0)
      : Math.round(totalRefuelCostEgp * (totalConsumptionLiters / Math.max(1, totalRefueledLiters)));
    const consumptionRateKmPerL = mileageKpi?.value ?? kpiData.efficiencyRatio;

    const majorGroups = buildTankSummaryGroups({
      idPrefix: '',
      tankBadge: majorBadgeLabel,
      tankBadgeClassName: 'border-ocean/25 bg-white/90 text-ocean-strong',
      totalRefuelCostEgp,
      refuelCostChangePercent: (refuelCostKpi ?? costKpi)?.changePercent ?? 3.2,
      refuelCostChangeDirection: (refuelCostKpi ?? costKpi)?.changeDirection ?? 'up',
      refuelCostComparedTo: (refuelCostKpi ?? costKpi)?.comparedTo ?? 'vs last month',
      totalRefueledLiters,
      refuelsChangePercent: (refuelLitersKpi ?? entriesKpi)?.changePercent ?? 5.6,
      refuelsChangeDirection: (refuelLitersKpi ?? entriesKpi)?.changeDirection ?? 'up',
      refuelsComparedTo: (refuelLitersKpi ?? entriesKpi)?.comparedTo ?? 'vs last month',
      fuelConsumptionCostEgp,
      consumptionCostChangePercent: consumptionKpi?.changePercent ?? -1.8,
      consumptionCostChangeDirection: consumptionKpi?.changeDirection ?? 'down',
      consumptionCostComparedTo: consumptionKpi?.comparedTo ?? 'vs last month',
      totalConsumptionLiters,
      consumptionChangePercent: consumptionKpi?.changePercent ?? -1.8,
      consumptionChangeDirection: consumptionKpi?.changeDirection ?? 'down',
      consumptionComparedTo: consumptionKpi?.comparedTo ?? 'vs last month',
      consumptionRateKmPerL,
      rateChangePercent: mileageKpi?.changePercent ?? 2.4,
      rateChangeDirection: mileageKpi?.changeDirection ?? 'up',
      rateComparedTo: mileageKpi?.comparedTo ?? 'vs last month',
      totalDistance: kpiData.totalDistance,
      distanceChangePercent: distanceKpi?.changePercent ?? 6.1,
      distanceChangeDirection: distanceKpi?.changeDirection ?? 'up',
      distanceComparedTo: distanceKpi?.comparedTo ?? 'vs last month',
      totalOperatingHours: kpiData.totalOperatingHours,
      hoursChangePercent: hoursKpi?.changePercent ?? 4.2,
      hoursChangeDirection: hoursKpi?.changeDirection ?? 'up',
      hoursComparedTo: hoursKpi?.comparedTo ?? 'vs last month',
    });

    // Minor Tank (secondary tank on two-tank vehicles):
    // Uses explicit backend minor-tank KPIs when available; in live mode defaults to 0 until
    // secondary-tank sensor feeds arrive; in demo/sample mode shows proportional sample metrics.
    const minorRefuelCostKpi = kpiData.kpis.find(
      (item) => item.id === 'minor-total-refuel-cost' || item.id === 'minor-refuel-cost'
    );
    const minorRefuelLitersKpi = kpiData.kpis.find(
      (item) => item.id === 'minor-total-refueled-liters' || item.id === 'minor-total-refuels'
    );
    const minorConsumptionCostKpi = kpiData.kpis.find(
      (item) => item.id === 'minor-fuel-consumption-cost' || item.id === 'minor-total-fuel-cost'
    );
    const minorConsumptionKpi = kpiData.kpis.find(
      (item) => item.id === 'minor-total-fuel-consumption'
    );
    const minorRateKpi = kpiData.kpis.find(
      (item) => item.id === 'minor-fuel-consumption-rate' || item.id === 'minor-average-mileage'
    );
    const minorDistanceKpi = kpiData.kpis.find((item) => item.id === 'minor-total-distance');
    const minorHoursKpi = kpiData.kpis.find((item) => item.id === 'minor-operating-hours');

    const minorConsumptionLiters =
      minorConsumptionKpi?.value ?? (isLiveApiResponse ? 0 : Math.round(totalConsumptionLiters * 0.32));
    const minorRefueledLiters =
      minorRefuelLitersKpi?.value ?? (isLiveApiResponse ? 0 : Math.round(totalRefueledLiters * 0.32));
    const minorRefuelCostEgp =
      minorRefuelCostKpi?.value ?? (isLiveApiResponse ? 0 : Math.round(totalRefuelCostEgp * 0.32));
    const minorConsumptionCostEgp =
      minorConsumptionCostKpi?.value ??
      (isLiveApiResponse
        ? 0
        : Math.round(minorRefuelCostEgp * (minorConsumptionLiters / Math.max(1, minorRefueledLiters))));
    const minorRateKmPerL =
      minorRateKpi?.value ??
      (isLiveApiResponse ? 0 : Number((consumptionRateKmPerL * 0.96).toFixed(2)));
    const minorTotalDistance =
      minorDistanceKpi?.value ?? (isLiveApiResponse ? 0 : Math.round(kpiData.totalDistance * 0.34));
    const minorTotalOperatingHours =
      minorHoursKpi?.value ?? (isLiveApiResponse ? 0 : Math.round(kpiData.totalOperatingHours * 0.34));

    const minorGroups = buildTankSummaryGroups({
      idPrefix: 'minor-',
      tankBadge: minorBadgeLabel,
      tankBadgeClassName: 'border-royal/25 bg-white/90 text-royal',
      totalRefuelCostEgp: minorRefuelCostEgp,
      refuelCostChangePercent: minorRefuelCostKpi?.changePercent ?? (isLiveApiResponse ? 0 : 2.1),
      refuelCostChangeDirection:
        minorRefuelCostKpi?.changeDirection ?? (isLiveApiResponse ? 'neutral' : 'up'),
      refuelCostComparedTo: minorRefuelCostKpi?.comparedTo ?? 'vs last month',
      totalRefueledLiters: minorRefueledLiters,
      refuelsChangePercent: minorRefuelLitersKpi?.changePercent ?? (isLiveApiResponse ? 0 : 3.8),
      refuelsChangeDirection:
        minorRefuelLitersKpi?.changeDirection ?? (isLiveApiResponse ? 'neutral' : 'up'),
      refuelsComparedTo: minorRefuelLitersKpi?.comparedTo ?? 'vs last month',
      fuelConsumptionCostEgp: minorConsumptionCostEgp,
      consumptionCostChangePercent:
        minorConsumptionCostKpi?.changePercent ?? (isLiveApiResponse ? 0 : -1.2),
      consumptionCostChangeDirection:
        minorConsumptionCostKpi?.changeDirection ?? (isLiveApiResponse ? 'neutral' : 'down'),
      consumptionCostComparedTo: minorConsumptionCostKpi?.comparedTo ?? 'vs last month',
      totalConsumptionLiters: minorConsumptionLiters,
      consumptionChangePercent:
        minorConsumptionKpi?.changePercent ?? (isLiveApiResponse ? 0 : -1.2),
      consumptionChangeDirection:
        minorConsumptionKpi?.changeDirection ?? (isLiveApiResponse ? 'neutral' : 'down'),
      consumptionComparedTo: minorConsumptionKpi?.comparedTo ?? 'vs last month',
      consumptionRateKmPerL: minorRateKmPerL,
      rateChangePercent: minorRateKpi?.changePercent ?? (isLiveApiResponse ? 0 : 1.7),
      rateChangeDirection:
        minorRateKpi?.changeDirection ?? (isLiveApiResponse ? 'neutral' : 'up'),
      rateComparedTo: minorRateKpi?.comparedTo ?? 'vs last month',
      totalDistance: minorTotalDistance,
      distanceChangePercent: minorDistanceKpi?.changePercent ?? (isLiveApiResponse ? 0 : 4.5),
      distanceChangeDirection:
        minorDistanceKpi?.changeDirection ?? (isLiveApiResponse ? 'neutral' : 'up'),
      distanceComparedTo: minorDistanceKpi?.comparedTo ?? 'vs last month',
      totalOperatingHours: minorTotalOperatingHours,
      hoursChangePercent: minorHoursKpi?.changePercent ?? (isLiveApiResponse ? 0 : 3.1),
      hoursChangeDirection:
        minorHoursKpi?.changeDirection ?? (isLiveApiResponse ? 'neutral' : 'up'),
      hoursComparedTo: minorHoursKpi?.comparedTo ?? 'vs last month',
    });

    return [
      {
        id: 'major',
        labelEn: 'Major Tank',
        labelAr: 'الخزان الرئيسي',
        subtitleEn: 'Single-tank vehicles & primary tank on two-tank vehicles',
        subtitleAr: 'المركبات ذات الخزان الواحد والخزان الأساسي في المركبات ثنائية الخزان',
        pillClassName: 'border-ocean/25 bg-primary-50 text-ocean-strong',
        dotClassName: 'bg-ocean-strong',
        groups: majorGroups,
      },
      {
        id: 'minor',
        labelEn: 'Minor Tank',
        labelAr: 'الخزان الفرعي',
        subtitleEn: 'Secondary tank on two-tank vehicles',
        subtitleAr: 'الخزان الثانوي في المركبات ثنائية الخزان',
        pillClassName: 'border-royal/25 bg-[#ECEFFA] text-royal',
        dotClassName: 'bg-royal',
        groups: minorGroups,
      },
    ];
  }, [kpiData, selectedVehicleNo, t]);

  const handleResetToNow = () => {
    setSelectedDateTime(getCurrentLocalDateTime());
    toast.info(t.common.dateTimeResetToast);
  };

  const handleExportReport = async (format: ExportFormat, anchorEl?: HTMLElement | null) => {
    if (tankSummaryRows.length === 0) return;
    setExporting(true);
    try {
      const isArNow = lang === 'ar';
      const dateStamp = selectedDateTime ? selectedDateTime.replace(':', '-') : 'current';
      const cards = tankSummaryRows.flatMap((tankRow) => {
        const tankLabel = isArNow ? tankRow.labelAr : tankRow.labelEn;
        return tankRow.groups.flatMap((group) => {
          const groupTitle = isArNow ? group.titleAr : group.titleEn;
          return group.metrics.map((metric) => {
            const metricTitle = isArNow ? metric.titleAr : metric.titleEn;
            const displayVal = isArNow
              ? translateKpiValue(metric.id, metric.formattedValue, lang).replace(' hrs', ' ساعة')
              : metric.formattedValue;
            return {
              label: `${tankLabel} · ${groupTitle} · ${translateKpiTitle(metric.id, metricTitle, lang)}`,
              value: displayVal,
              subtitle: `${metric.changePercent > 0 ? '+' : ''}${metric.changePercent}% · ${translateKpiSubtitle(metric.comparedTo, lang)}`,
            };
          });
        });
      });

      const columns = isArNow
        ? [t.liveMonitoring.tankColumn, 'الفئة', 'المؤشر', 'القيمة', 'نسبة التغيير (%)', 'المقارنة']
        : [t.liveMonitoring.tankColumn, 'Category', 'Metric', 'Value', 'Change (%)', 'Comparison'];

      const rows: Array<Array<string | number>> = [];
      tankSummaryRows.forEach((tankRow) => {
        const tankLabel = isArNow ? tankRow.labelAr : tankRow.labelEn;
        tankRow.groups.forEach((group) => {
          const groupTitle = isArNow ? group.titleAr : group.titleEn;
          group.metrics.forEach((metric) => {
            const metricTitle = isArNow ? metric.titleAr : metric.titleEn;
            const displayVal = isArNow
              ? translateKpiValue(metric.id, metric.formattedValue, lang).replace(' hrs', ' ساعة')
              : metric.formattedValue;
            rows.push([
              tankLabel,
              groupTitle,
              translateKpiTitle(metric.id, metricTitle, lang),
              displayVal,
              `${metric.changePercent > 0 ? '+' : ''}${metric.changePercent}%`,
              translateKpiSubtitle(metric.comparedTo, lang),
            ]);
          });
        });
      });

      await exportFormattedReport(format, {
        title: t.nav.liveMonitoring,
        sectionKind: 'cards',
        filenameBase: `live-monitoring-report-${dateStamp}`,
        lang,
        metadata: [
          {
            label: isArNow ? 'التاريخ والوقت' : 'Snapshot Date & Time',
            value: selectedDateTime ? selectedDateTime.replace('T', ' ') : isArNow ? 'الحالي' : 'Current',
          },
          {
            label: isArNow ? 'المركبة' : 'Vehicle',
            value: selectedVehicleNo ?? t.common.allVehicles,
          },
          {
            label: isArNow ? 'المركبات النشطة' : 'Active Vehicles',
            value: String(activeVehiclesCount),
          },
        ],
        cards,
        columns,
        rows,
        anchorEl,
      });

      setExportedFormat(format);
      toast.success(
        format === 'pdf'
          ? t.common.exportPdfToast
          : format === 'excel'
            ? t.common.exportExcelToast
            : t.liveMonitoring.exportSuccessToast
      );
      setTimeout(() => setExportedFormat(null), 2500);
    } catch {
      toast.error(t.common.exportErrorToast);
    } finally {
      setExporting(false);
    }
  };

  const isAr = lang === 'ar';
  const isMapActive =
    mapStatus.sourceMode === 'bundle' ||
    mapStatus.sourceMode === 'dev' ||
    mapStatus.sourceMode === 'custom';

  return (
    <div
      className={cn(
        'flex flex-col bg-white',
        isFullscreen
          ? 'fixed inset-0 z-50 h-screen w-screen overflow-y-auto rounded-none border-0 shadow-none xl:overflow-hidden'
          : 'overflow-hidden rounded-card border border-line/80 shadow-card'
      )}
    >
      {/* 1. Unified Command Bar (Date/Time, Fleet Scope, Active Vehicles, Map Actions & Export) */}
      <section
        aria-label={isAr ? 'عناصر تحكم المراقبة المباشرة وحالة الأسطول' : 'Live monitoring controls and fleet status'}
        className="flex shrink-0 flex-wrap items-center justify-between gap-2.5 border-b border-line/70 bg-offwhite/60 px-4 py-3"
      >
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex h-9 items-center gap-2 rounded-xl border border-line bg-white px-2.5 shadow-sm transition-colors hover:border-slate focus-within:border-ocean focus-within:ring-2 focus-within:ring-ocean/20">
            <CalendarClock className="h-4 w-4 shrink-0 text-ocean-strong" aria-hidden="true" />
            <label htmlFor="live-datetime" className="sr-only">
              {t.liveMonitoring.selectDateTime}
            </label>
            <input
              id="live-datetime"
              type="datetime-local"
              value={selectedDateTime}
              onChange={(e) => setSelectedDateTime(e.target.value)}
              className="bg-transparent text-xs font-medium text-ink focus:outline-none focus-visible:ring-0 sm:text-sm"
            />
            <button
              type="button"
              onClick={handleResetToNow}
              className="rounded-lg bg-primary-50 px-2 py-0.5 text-xs font-semibold text-ocean-strong transition-colors hover:bg-primary-100"
            >
              {t.common.now}
            </button>
          </div>

          <Select
            aria-label={isAr ? 'المركبة' : 'Vehicle'}
            value={selectedScopeValue}
            onChange={(e) => handleScopeChange(e.target.value)}
            options={vehicleScopeOptions}
            className="h-9 text-xs sm:text-sm"
            wrapperClassName="w-full sm:w-52"
          />

          <div
            aria-label={`${t.common.activeVehicles} ${activeVehiclesCount}`}
            className="inline-flex h-9 items-center gap-2 rounded-xl border border-ocean/20 bg-primary-50/80 px-3"
          >
            <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-success-dark" />
            </span>
            <Truck className="h-3.5 w-3.5 shrink-0 text-ocean-strong" aria-hidden="true" />
            <span className="text-xs font-medium text-ink-muted">{t.common.activeVehicles}</span>
            <span className="text-sm font-bold text-ink">{activeVehiclesCount}</span>
          </div>
        </div>

        {/* Right: Unified Map Sync Status, Map Utility Controls & Report Export */}
        <div className="flex flex-wrap items-center gap-2">
          {isMapActive ? (
            <Badge
              variant={mapStatus.dashboardReady || mapStatus.iframeLoaded ? 'success' : 'info'}
              size="sm"
              dot
              pulse={mapStatus.dashboardReady || mapStatus.iframeLoaded}
              className="border border-line/60 px-2.5 py-1"
            >
              {mapStatus.dashboardReady
                ? isAr
                  ? 'GPS مباشر'
                  : 'GPS Live'
                : mapStatus.iframeLoaded
                  ? isAr
                    ? 'الخريطة جاهزة'
                    : 'Map Ready'
                  : t.liveMonitoring.syncing}
            </Badge>
          ) : null}

          <div className="inline-flex items-center gap-1 border-e border-line/80 pe-2">
            {isMapActive ? (
              <>
                <button
                  type="button"
                  onClick={() => setMapReloadSignal((prev) => prev + 1)}
                  title={isAr ? 'إعادة تحميل خريطة GPS' : 'Reload GPS map'}
                  aria-label={isAr ? 'إعادة تحميل خريطة GPS' : 'Reload GPS map'}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-white text-ink-muted transition-colors hover:bg-mist hover:text-ink"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                </button>

                {mapStatus.externalOpenUrl ? (
                  <a
                    href={mapStatus.externalOpenUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={isAr ? 'فتح لوحة GPS في نافذة جديدة' : 'Open GPS dashboard in new tab'}
                    aria-label={isAr ? 'فتح لوحة GPS في نافذة جديدة' : 'Open GPS dashboard in new tab'}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-white text-ink-muted transition-colors hover:bg-mist hover:text-ink"
                  >
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                ) : null}
              </>
            ) : null}

            <button
              type="button"
              onClick={() => setIsFullscreen((prev) => !prev)}
              title={
                isFullscreen
                  ? isAr
                    ? 'الخروج من وضع ملء الشاشة (Esc)'
                    : 'Exit fullscreen (Esc)'
                  : isAr
                    ? 'توسيع البطاقات وخريطة GPS بملء الشاشة'
                    : 'Expand cards and GPS map fullscreen'
              }
              aria-label={
                isFullscreen
                  ? isAr
                    ? 'الخروج من وضع ملء الشاشة'
                    : 'Exit fullscreen'
                  : isAr
                    ? 'توسيع البطاقات وخريطة GPS بملء الشاشة'
                    : 'Expand cards and GPS map fullscreen'
              }
              aria-pressed={isFullscreen}
              className={cn(
                'inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border transition-colors',
                isFullscreen
                  ? 'border-ocean/40 bg-primary-50 px-2.5 text-xs font-semibold text-ocean-strong hover:bg-primary-100'
                  : 'w-8 border-line bg-white text-ink-muted hover:bg-mist hover:text-ink'
              )}
            >
              {isFullscreen ? (
                <>
                  <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{isAr ? 'إنهاء ملء الشاشة' : 'Exit Fullscreen'}</span>
                </>
              ) : (
                <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>
          </div>

          <ExportReportButton
            onExport={handleExportReport}
            exporting={exporting}
            exportedFormat={exportedFormat}
            size="sm"
          />
        </div>
      </section>

      {/* 2. Dual-Tank High-Contrast Grouped Summary Cards (Row 1: Major Tank, Row 2: Minor Tank) */}
      {kpiLoading ? (
        <section
          aria-label={isAr ? 'بطاقات ملخص المراقبة المباشرة' : 'Live Monitoring Summary Cards'}
          className={cn(
            'flex shrink-0 flex-col border-b border-line/80 bg-offwhite/50',
            isFullscreen ? 'gap-3 p-3' : 'gap-4 p-4'
          )}
        >
          {[0, 1].map((rowIdx) => (
            <div key={rowIdx} className="space-y-2.5">
              <div className="flex items-center gap-2">
                <div className="h-5 w-24 animate-pulse rounded-full bg-line/70" />
                <div className="h-3.5 w-60 animate-pulse rounded bg-mist" />
              </div>
              <div className="grid grid-cols-1 gap-4 xl:grid-cols-7">
                {[2, 3, 2].map((metricCount, idx) => (
                  <div
                    key={idx}
                    className={cn(
                      'overflow-hidden rounded-card border border-line/80 bg-white shadow-card',
                      metricCount === 3 ? 'xl:col-span-3' : 'xl:col-span-2'
                    )}
                  >
                    <div className="flex items-center gap-2.5 border-b border-line/70 bg-mist/60 px-4 py-3">
                      <div className="h-7 w-7 animate-pulse rounded-lg bg-line/70" />
                      <div className="h-4 w-40 animate-pulse rounded bg-line/70" />
                    </div>
                    <div
                      className={cn(
                        'grid divide-x divide-line/60 p-4 rtl:divide-x-reverse',
                        metricCount === 3 ? 'grid-cols-3' : 'grid-cols-2'
                      )}
                    >
                      {Array.from({ length: metricCount }).map((_, mIdx) => (
                        <div
                          key={mIdx}
                          className={cn(
                            'space-y-2',
                            mIdx > 0 && 'ps-3',
                            mIdx < metricCount - 1 && 'pe-3'
                          )}
                        >
                          <div className="h-3 w-24 animate-pulse rounded bg-mist" />
                          <div className="h-6 w-28 animate-pulse rounded bg-mist" />
                          <div className="h-4 w-20 animate-pulse rounded-full bg-mist" />
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </section>
      ) : kpiError || tankSummaryRows.length === 0 ? (
        <div className="border-b border-line/80 p-4">
          <ErrorState
            compact
            title={t.liveMonitoring.loadError}
            message={kpiError ?? t.common.errorMessage}
            onRetry={refetchKpis}
            className="border-0 shadow-none"
          />
        </div>
      ) : (
        <section
          aria-label={isAr ? 'بطاقات ملخص المراقبة المباشرة' : 'Live Monitoring Summary Cards'}
          className={cn(
            'flex shrink-0 flex-col border-b border-line/80 bg-offwhite/50',
            isFullscreen ? 'gap-3 p-3' : 'gap-4 p-4'
          )}
        >
          {tankSummaryRows.map((tankRow, rowIndex) => {
            const rowLabel = isAr ? tankRow.labelAr : tankRow.labelEn;
            const rowSubtitle = isAr ? tankRow.subtitleAr : tankRow.subtitleEn;

            return (
              <div
                key={tankRow.id}
                role="region"
                aria-label={rowLabel}
                className={cn(
                  'space-y-2.5',
                  rowIndex > 0 && 'border-t border-line/70 pt-3.5'
                )}
              >
                {/* Row Header Identifying Major Tank vs. Minor Tank */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span
                      className={cn(
                        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-bold tracking-wide shadow-sm',
                        tankRow.pillClassName
                      )}
                    >
                      <span
                        aria-hidden="true"
                        className={cn('h-2 w-2 rounded-full', tankRow.dotClassName)}
                      />
                      <span>{rowLabel}</span>
                    </span>
                    <span className="text-xs font-medium text-ink-muted">
                      {rowSubtitle}
                    </span>
                  </div>
                </div>

                {/* 3 Grouped Summary Cards for this Tank */}
                <div
                  className={cn(
                    'grid grid-cols-1 xl:grid-cols-7',
                    isFullscreen ? 'gap-3' : 'gap-4'
                  )}
                >
                  {tankRow.groups.map((group) => (
                    <article
                      key={group.id}
                      aria-label={`${rowLabel} — ${lang === 'ar' ? group.titleAr : group.titleEn}`}
                      className={cn(
                        'flex flex-col overflow-hidden rounded-card border border-line/80 border-t-4 bg-white shadow-card transition-shadow duration-200 hover:shadow-card-hover',
                        group.accentTopBorder,
                        group.colSpanClass
                      )}
                    >
                      {/* Colored Card Header */}
                      <div
                        className={cn(
                          'flex items-center justify-between gap-2 border-b border-line/70 px-4 py-2.5',
                          group.headerBg
                        )}
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span
                            aria-hidden="true"
                            className={cn(
                              'flex h-7 w-7 shrink-0 items-center justify-center rounded-lg shadow-sm',
                              group.headerIconBg
                            )}
                          >
                            {group.headerIcon}
                          </span>
                          <h2 className="truncate text-sm font-bold text-ink">
                            {lang === 'ar' ? group.titleAr : group.titleEn}
                          </h2>
                        </div>

                        {group.badgeText ? (
                          <span
                            className={cn(
                              'inline-flex shrink-0 items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold shadow-sm',
                              group.badgeClassName ?? 'border-ocean/20 bg-white/90 text-ocean-strong'
                            )}
                          >
                            {group.badgeText}
                          </span>
                        ) : null}
                      </div>

                      {/* Side-by-Side Metrics (2 or 3 equal columns) */}
                      <div
                        className={cn(
                          'grid flex-1 grid-cols-1 divide-y divide-line/70 sm:divide-x sm:divide-y-0 rtl:sm:divide-x-reverse',
                          group.metrics.length === 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2'
                        )}
                      >
                        {group.metrics.map((metric) => {
                          const isFavorable =
                            metric.changeDirection === 'neutral'
                              ? null
                              : metric.positiveIsGood
                                ? metric.changeDirection === 'up'
                                : metric.changeDirection === 'down';

                          const trendColorClass =
                            isFavorable === null
                              ? 'bg-mist text-ink-muted'
                              : isFavorable
                                ? 'bg-success-light text-success-dark'
                                : 'bg-danger-light text-danger-dark';

                          const displayValue =
                            lang === 'ar'
                              ? translateKpiValue(metric.id, metric.formattedValue, lang).replace(
                                  ' hrs',
                                  ' ساعة'
                                )
                              : metric.formattedValue;

                          return (
                            <div
                              key={metric.id}
                              className="group/metric flex min-w-0 flex-col justify-between p-4 transition-colors duration-150 hover:bg-offwhite/50"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
                                  {lang === 'ar' ? metric.titleAr : metric.titleEn}
                                </p>
                                <span
                                  aria-hidden="true"
                                  className={cn(
                                    'flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-transform duration-150 group-hover/metric:scale-105',
                                    group.metricIconBg
                                  )}
                                >
                                  {metric.icon}
                                </span>
                              </div>

                              <p className="mt-2.5 truncate text-lg font-bold tracking-tight text-ink 2xl:text-xl">
                                {displayValue}
                              </p>

                              <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                                <span
                                  className={cn(
                                    'inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[11px] font-semibold',
                                    trendColorClass
                                  )}
                                >
                                  {metric.changeDirection === 'up' ? (
                                    <TrendingUp className="h-3 w-3" aria-hidden="true" />
                                  ) : metric.changeDirection === 'down' ? (
                                    <TrendingDown className="h-3 w-3" aria-hidden="true" />
                                  ) : (
                                    <Minus className="h-3 w-3" aria-hidden="true" />
                                  )}
                                  <span>
                                    {metric.changeDirection === 'neutral'
                                      ? '0.0%'
                                      : formatPercent(metric.changePercent)}
                                  </span>
                                </span>
                                <span className="truncate text-[11px] text-ink-muted">
                                  {translateKpiSubtitle(metric.comparedTo, lang)}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            );
          })}
        </section>
      )}

      {/* 3. Seamless Integrated Live Monitoring GPS Dashboard */}
      <LiveMonitoringDashboardEmbed
        seamless
        fillParent={isFullscreen}
        reloadSignal={mapReloadSignal}
        onStatusChange={handleMapStatusChange}
      />
    </div>
  );
}
