'use client';

import React from 'react';
import { AreaChart } from '@/components/charts';
import { useTranslation } from '@/components/providers/LanguageProvider';
import type { TimeSeriesDataPoint } from '@/types';

const MAJOR_TANK_COLOR = '#2A7EBD';
const MINOR_TANK_COLOR = '#D97706';

export interface ReportFiguresSeries {
  operatingHours: TimeSeriesDataPoint[];
  totalDistance: TimeSeriesDataPoint[];
  totalFuelConsumedLiters: TimeSeriesDataPoint[];
  totalFuelConsumedCostEgp: TimeSeriesDataPoint[];
  fuelRateKmPerL: TimeSeriesDataPoint[];
  refuelCount: TimeSeriesDataPoint[];
  totalRefueledLiters: TimeSeriesDataPoint[];
  leakedLiters: TimeSeriesDataPoint[];
  totalRefuelCostEgp: TimeSeriesDataPoint[];
  totalLeakCostEgp: TimeSeriesDataPoint[];
}

export interface ReportFiguresGridProps {
  series: ReportFiguresSeries;
  /** Optional Minor Tank series plotted alongside Major Tank with consistent colors & legend */
  minorSeries?: ReportFiguresSeries;
  subtitle: string;
  loading?: boolean;
}

export function ReportFiguresGrid({
  series,
  minorSeries,
  subtitle,
  loading = false,
}: ReportFiguresGridProps) {
  const { lang, t } = useTranslation();
  const isAr = lang === 'ar';
  const hasDual = Boolean(minorSeries);
  const majorLabel = t.liveMonitoring.majorTank;
  const minorLabel = t.liveMonitoring.minorTank;

  return (
    <section
      aria-label={
        isAr
          ? 'الرسوم البيانية لساعات التشغيل والمسافة والوقود المستهلك وتكلفته ومعدل الوقود والتزود والتسريب والتكاليف'
          : 'Report figures for operating hours, distance, fuel consumed and cost, fuel rate, refueling, leaks, and costs'
      }
      className="grid grid-cols-1 gap-6 lg:grid-cols-2"
    >
      <AreaChart
        title={isAr ? 'ساعات التشغيل' : 'Operating Hours'}
        subtitle={subtitle}
        data={series.operatingHours}
        color={hasDual ? MAJOR_TANK_COLOR : '#2A7EBD'}
        seriesLabel={hasDual ? majorLabel : undefined}
        secondaryData={minorSeries?.operatingHours}
        secondaryColor={MINOR_TANK_COLOR}
        secondaryLabel={hasDual ? minorLabel : undefined}
        valueType="hours"
        showTimeframeToggle={false}
        loading={loading}
      />
      <AreaChart
        title={isAr ? 'إجمالي المسافة' : 'Total Distance'}
        subtitle={subtitle}
        data={series.totalDistance}
        color={hasDual ? MAJOR_TANK_COLOR : '#48B0B8'}
        seriesLabel={hasDual ? majorLabel : undefined}
        secondaryData={minorSeries?.totalDistance}
        secondaryColor={MINOR_TANK_COLOR}
        secondaryLabel={hasDual ? minorLabel : undefined}
        valueType="km"
        showTimeframeToggle={false}
        loading={loading}
      />
      <AreaChart
        title={isAr ? 'إجمالي الوقود المستهلك' : 'Total Fuel Consumed'}
        subtitle={subtitle}
        data={series.totalFuelConsumedLiters}
        color={hasDual ? MAJOR_TANK_COLOR : '#0E7490'}
        seriesLabel={hasDual ? majorLabel : undefined}
        secondaryData={minorSeries?.totalFuelConsumedLiters}
        secondaryColor={MINOR_TANK_COLOR}
        secondaryLabel={hasDual ? minorLabel : undefined}
        valueType="liters"
        showTimeframeToggle={false}
        loading={loading}
      />
      <AreaChart
        title={isAr ? 'إجمالي تكلفة الوقود المستهلك' : 'Total Fuel Consumed Cost'}
        subtitle={subtitle}
        data={series.totalFuelConsumedCostEgp}
        color={hasDual ? MAJOR_TANK_COLOR : '#15803D'}
        seriesLabel={hasDual ? majorLabel : undefined}
        secondaryData={minorSeries?.totalFuelConsumedCostEgp}
        secondaryColor={MINOR_TANK_COLOR}
        secondaryLabel={hasDual ? minorLabel : undefined}
        valueType="egp"
        showTimeframeToggle={false}
        loading={loading}
      />
      <AreaChart
        title={isAr ? 'معدل استهلاك الوقود (كم/لتر)' : 'Fuel Rate (km/L)'}
        subtitle={subtitle}
        data={series.fuelRateKmPerL}
        color={hasDual ? MAJOR_TANK_COLOR : '#1E6A4C'}
        seriesLabel={hasDual ? majorLabel : undefined}
        secondaryData={minorSeries?.fuelRateKmPerL}
        secondaryColor={MINOR_TANK_COLOR}
        secondaryLabel={hasDual ? minorLabel : undefined}
        valueType="kmPerL"
        showTimeframeToggle={false}
        loading={loading}
      />
      <AreaChart
        title={isAr ? 'عدد عمليات التزود' : 'Refueling Count'}
        subtitle={subtitle}
        data={series.refuelCount}
        color={hasDual ? MAJOR_TANK_COLOR : '#283A88'}
        seriesLabel={hasDual ? majorLabel : undefined}
        secondaryData={minorSeries?.refuelCount}
        secondaryColor={MINOR_TANK_COLOR}
        secondaryLabel={hasDual ? minorLabel : undefined}
        valueType="count"
        showTimeframeToggle={false}
        loading={loading}
      />
      <AreaChart
        title={isAr ? 'إجمالي الوقود المُزوَّد' : 'Total Refueled'}
        subtitle={subtitle}
        data={series.totalRefueledLiters}
        color={hasDual ? MAJOR_TANK_COLOR : '#329BCF'}
        seriesLabel={hasDual ? majorLabel : undefined}
        secondaryData={minorSeries?.totalRefueledLiters}
        secondaryColor={MINOR_TANK_COLOR}
        secondaryLabel={hasDual ? minorLabel : undefined}
        valueType="liters"
        showTimeframeToggle={false}
        loading={loading}
      />
      <AreaChart
        title={isAr ? 'تسريب الوقود' : 'Fuel Leak'}
        subtitle={subtitle}
        data={series.leakedLiters}
        color={hasDual ? MAJOR_TANK_COLOR : '#C2413A'}
        seriesLabel={hasDual ? majorLabel : undefined}
        secondaryData={minorSeries?.leakedLiters}
        secondaryColor={MINOR_TANK_COLOR}
        secondaryLabel={hasDual ? minorLabel : undefined}
        valueType="liters"
        showTimeframeToggle={false}
        loading={loading}
      />
      <AreaChart
        title={isAr ? 'إجمالي تكلفة التزود' : 'Total Refuel Cost'}
        subtitle={subtitle}
        data={series.totalRefuelCostEgp}
        color={hasDual ? MAJOR_TANK_COLOR : '#C98A1B'}
        seriesLabel={hasDual ? majorLabel : undefined}
        secondaryData={minorSeries?.totalRefuelCostEgp}
        secondaryColor={MINOR_TANK_COLOR}
        secondaryLabel={hasDual ? minorLabel : undefined}
        valueType="egp"
        showTimeframeToggle={false}
        loading={loading}
      />
      <AreaChart
        title={isAr ? 'إجمالي تكلفة التسريب' : 'Total Leak Cost'}
        subtitle={subtitle}
        data={series.totalLeakCostEgp}
        color={hasDual ? MAJOR_TANK_COLOR : '#991B1B'}
        seriesLabel={hasDual ? majorLabel : undefined}
        secondaryData={minorSeries?.totalLeakCostEgp}
        secondaryColor={MINOR_TANK_COLOR}
        secondaryLabel={hasDual ? minorLabel : undefined}
        valueType="egp"
        showTimeframeToggle={false}
        loading={loading}
      />
    </section>
  );
}
