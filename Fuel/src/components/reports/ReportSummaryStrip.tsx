'use client';

import React from 'react';
import { AlertTriangle, Banknote, Droplets, Flame, Fuel, Gauge, Route, Timer } from 'lucide-react';
import { useTranslation } from '@/components/providers/LanguageProvider';
import { formatEgp, formatNumber } from '@/lib/utils';

const MAJOR_TANK_COLOR = '#2A7EBD';
const MINOR_TANK_COLOR = '#D97706';

export interface ReportMetricsSummary {
  operatingHours: number;
  totalDistance: number;
  totalFuelConsumedLiters: number;
  totalFuelConsumedCostEgp: number;
  fuelRateKmPerL: number;
  refuelCount: number;
  totalRefueledLiters: number;
  leakEvents: number;
  leakedLiters: number;
  totalRefuelCostEgp: number;
  totalLeakCostEgp: number;
}

export interface ReportSummaryStripProps {
  metrics: ReportMetricsSummary;
  /** Optional Minor Tank summary metrics displayed alongside Major Tank metrics */
  minorMetrics?: ReportMetricsSummary;
}

interface DualTankStatCardProps {
  title: string;
  icon: React.ReactNode;
  majorValue: React.ReactNode;
  majorValueClassName?: string;
  minorValue?: React.ReactNode;
  minorValueClassName?: string;
  showDualTank: boolean;
  majorTankLabel: string;
  minorTankLabel: string;
}

function DualTankStatCard({
  title,
  icon,
  majorValue,
  majorValueClassName = 'text-ink',
  minorValue,
  minorValueClassName = 'text-ink',
  showDualTank,
  majorTankLabel,
  minorTankLabel,
}: DualTankStatCardProps) {
  if (!showDualTank) {
    return (
      <div className="rounded-card border border-line/80 bg-white px-4 py-3 shadow-card">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-medium text-ink-muted">{title}</p>
          {icon}
        </div>
        <p className={`mt-1.5 text-lg font-bold ${majorValueClassName}`}>{majorValue}</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col justify-between rounded-card border border-line/80 bg-white px-4 py-3 shadow-card">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold text-ink-muted">{title}</p>
        {icon}
      </div>

      <div className="mt-2.5 space-y-2">
        <div className="flex flex-wrap items-baseline justify-between gap-1.5">
          <span className="inline-flex items-center gap-1 rounded-full border border-ocean/25 bg-primary-50 px-2 py-0.5 text-[10px] font-semibold text-ocean-strong">
            <span
              aria-hidden="true"
              className="h-1.5 w-1.5 rounded-full"
              style={{ backgroundColor: MAJOR_TANK_COLOR }}
            />
            <span>{majorTankLabel}</span>
          </span>
          <p className={`text-base font-bold leading-snug ${majorValueClassName}`}>{majorValue}</p>
        </div>

        <div className="flex flex-wrap items-baseline justify-between gap-1.5 border-t border-line/60 pt-2">
          <span className="inline-flex items-center gap-1 rounded-full border border-amber-300/70 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
            <span
              aria-hidden="true"
              className="h-1.5 w-1.5 rounded-full"
              style={{ backgroundColor: MINOR_TANK_COLOR }}
            />
            <span>{minorTankLabel}</span>
          </span>
          <p className={`text-sm font-bold leading-snug ${minorValueClassName}`}>{minorValue}</p>
        </div>
      </div>
    </div>
  );
}

export function ReportSummaryStrip({
  metrics,
  minorMetrics,
}: ReportSummaryStripProps) {
  const { lang, t } = useTranslation();
  const isAr = lang === 'ar';
  const showDualTank = Boolean(minorMetrics);
  const majorTankLabel = t.liveMonitoring.majorTank;
  const minorTankLabel = t.liveMonitoring.minorTank;

  const formatHoursVal = (val: number) =>
    `${formatNumber(val, Number.isInteger(val) ? 0 : 1)} ${t.common.hrs}`;
  const formatEventsVal = (count: number) =>
    `${formatNumber(count, 0)} ${count === 1 && !isAr ? 'Event' : t.common.events}`;
  const formatLeakVal = (liters: number, events: number) => (
    <>
      {formatNumber(liters, 1)} {t.common.ltr}
      <span className="ms-1 text-[11px] font-medium text-ink-muted">
        ({events}{' '}
        {isAr
          ? events === 1
            ? 'حالة'
            : 'حالات'
          : events === 1
            ? 'event'
            : 'events'}
        )
      </span>
    </>
  );

  return (
    <div className="space-y-3">
      {showDualTank ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line/70 bg-white/80 px-4 py-2 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5 font-semibold text-ocean-strong">
              <span
                aria-hidden="true"
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: MAJOR_TANK_COLOR }}
              />
              <span>{majorTankLabel}</span>
              <span className="font-normal text-ink-muted">
                — {t.liveMonitoring.majorTankSubtitle}
              </span>
            </span>
            <span className="hidden text-line sm:inline">|</span>
            <span className="inline-flex items-center gap-1.5 font-semibold text-amber-800">
              <span
                aria-hidden="true"
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: MINOR_TANK_COLOR }}
              />
              <span>{minorTankLabel}</span>
              <span className="font-normal text-ink-muted">
                — {t.liveMonitoring.minorTankSubtitle}
              </span>
            </span>
          </div>
        </div>
      ) : null}

      <section
        aria-label={isAr ? 'ملخص مؤشرات التقرير' : 'Report summary metrics'}
        className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5"
      >
        <DualTankStatCard
          title={isAr ? 'ساعات التشغيل' : 'Operating Hours'}
          icon={<Timer className="h-4 w-4 shrink-0 text-ocean-strong" aria-hidden="true" />}
          majorValue={formatHoursVal(metrics.operatingHours)}
          minorValue={minorMetrics ? formatHoursVal(minorMetrics.operatingHours) : undefined}
          showDualTank={showDualTank}
          majorTankLabel={majorTankLabel}
          minorTankLabel={minorTankLabel}
        />

        <DualTankStatCard
          title={isAr ? 'إجمالي المسافة' : 'Total Distance'}
          icon={<Route className="h-4 w-4 shrink-0 text-ocean" aria-hidden="true" />}
          majorValue={`${formatNumber(metrics.totalDistance, 0)} ${t.common.km}`}
          minorValue={
            minorMetrics ? `${formatNumber(minorMetrics.totalDistance, 0)} ${t.common.km}` : undefined
          }
          showDualTank={showDualTank}
          majorTankLabel={majorTankLabel}
          minorTankLabel={minorTankLabel}
        />

        <DualTankStatCard
          title={isAr ? 'إجمالي الوقود المستهلك' : 'Total Fuel Consumed'}
          icon={<Flame className="h-4 w-4 shrink-0 text-warning-dark" aria-hidden="true" />}
          majorValue={`${formatNumber(metrics.totalFuelConsumedLiters, 1)} ${t.common.ltr}`}
          minorValue={
            minorMetrics
              ? `${formatNumber(minorMetrics.totalFuelConsumedLiters, 1)} ${t.common.ltr}`
              : undefined
          }
          showDualTank={showDualTank}
          majorTankLabel={majorTankLabel}
          minorTankLabel={minorTankLabel}
        />

        <DualTankStatCard
          title={isAr ? 'إجمالي تكلفة الوقود المستهلك' : 'Total Fuel Consumed Cost'}
          icon={<Banknote className="h-4 w-4 shrink-0 text-ocean-strong" aria-hidden="true" />}
          majorValue={formatEgp(metrics.totalFuelConsumedCostEgp, 0, lang)}
          majorValueClassName="text-ocean-strong"
          minorValue={
            minorMetrics ? formatEgp(minorMetrics.totalFuelConsumedCostEgp, 0, lang) : undefined
          }
          minorValueClassName="text-amber-800"
          showDualTank={showDualTank}
          majorTankLabel={majorTankLabel}
          minorTankLabel={minorTankLabel}
        />

        <DualTankStatCard
          title={isAr ? 'معدل استهلاك الوقود (كم/لتر)' : 'Fuel Rate (km/L)'}
          icon={<Gauge className="h-4 w-4 shrink-0 text-success-dark" aria-hidden="true" />}
          majorValue={`${metrics.fuelRateKmPerL.toFixed(2)} ${t.common.kmPerL}`}
          majorValueClassName="text-success-dark"
          minorValue={
            minorMetrics ? `${minorMetrics.fuelRateKmPerL.toFixed(2)} ${t.common.kmPerL}` : undefined
          }
          minorValueClassName="text-success-dark"
          showDualTank={showDualTank}
          majorTankLabel={majorTankLabel}
          minorTankLabel={minorTankLabel}
        />

        <DualTankStatCard
          title={isAr ? 'عدد عمليات التزود' : 'Refueling Count'}
          icon={<Droplets className="h-4 w-4 shrink-0 text-royal" aria-hidden="true" />}
          majorValue={formatEventsVal(metrics.refuelCount)}
          minorValue={minorMetrics ? formatEventsVal(minorMetrics.refuelCount) : undefined}
          showDualTank={showDualTank}
          majorTankLabel={majorTankLabel}
          minorTankLabel={minorTankLabel}
        />

        <DualTankStatCard
          title={isAr ? 'إجمالي الوقود المُزوَّد' : 'Total Refueled'}
          icon={<Fuel className="h-4 w-4 shrink-0 text-ocean-strong" aria-hidden="true" />}
          majorValue={`${formatNumber(metrics.totalRefueledLiters, 1)} ${t.common.ltr}`}
          majorValueClassName="text-ocean-strong"
          minorValue={
            minorMetrics
              ? `${formatNumber(minorMetrics.totalRefueledLiters, 1)} ${t.common.ltr}`
              : undefined
          }
          minorValueClassName="text-amber-800"
          showDualTank={showDualTank}
          majorTankLabel={majorTankLabel}
          minorTankLabel={minorTankLabel}
        />

        <DualTankStatCard
          title={isAr ? 'تسريب الوقود' : 'Fuel Leak'}
          icon={
            <AlertTriangle
              className={
                metrics.leakEvents > 0 || (minorMetrics?.leakEvents ?? 0) > 0
                  ? 'h-4 w-4 shrink-0 text-danger'
                  : 'h-4 w-4 shrink-0 text-ink-muted'
              }
              aria-hidden="true"
            />
          }
          majorValue={formatLeakVal(metrics.leakedLiters, metrics.leakEvents)}
          majorValueClassName={metrics.leakEvents > 0 ? 'text-danger-dark' : 'text-ink'}
          minorValue={
            minorMetrics
              ? formatLeakVal(minorMetrics.leakedLiters, minorMetrics.leakEvents)
              : undefined
          }
          minorValueClassName={
            (minorMetrics?.leakEvents ?? 0) > 0 ? 'text-danger-dark' : 'text-ink'
          }
          showDualTank={showDualTank}
          majorTankLabel={majorTankLabel}
          minorTankLabel={minorTankLabel}
        />

        <DualTankStatCard
          title={isAr ? 'إجمالي تكلفة التزود' : 'Total Refuel Cost'}
          icon={<Banknote className="h-4 w-4 shrink-0 text-success-dark" aria-hidden="true" />}
          majorValue={formatEgp(metrics.totalRefuelCostEgp, 0, lang)}
          minorValue={
            minorMetrics ? formatEgp(minorMetrics.totalRefuelCostEgp, 0, lang) : undefined
          }
          showDualTank={showDualTank}
          majorTankLabel={majorTankLabel}
          minorTankLabel={minorTankLabel}
        />

        <DualTankStatCard
          title={isAr ? 'إجمالي تكلفة التسريب' : 'Total Leak Cost'}
          icon={
            <Banknote
              className={
                metrics.totalLeakCostEgp > 0 || (minorMetrics?.totalLeakCostEgp ?? 0) > 0
                  ? 'h-4 w-4 shrink-0 text-danger'
                  : 'h-4 w-4 shrink-0 text-ink-muted'
              }
              aria-hidden="true"
            />
          }
          majorValue={formatEgp(metrics.totalLeakCostEgp, 0, lang)}
          majorValueClassName={metrics.totalLeakCostEgp > 0 ? 'text-danger-dark' : 'text-ink'}
          minorValue={
            minorMetrics ? formatEgp(minorMetrics.totalLeakCostEgp, 0, lang) : undefined
          }
          minorValueClassName={
            (minorMetrics?.totalLeakCostEgp ?? 0) > 0 ? 'text-danger-dark' : 'text-ink'
          }
          showDualTank={showDualTank}
          majorTankLabel={majorTankLabel}
          minorTankLabel={minorTankLabel}
        />
      </section>
    </div>
  );
}
