'use client';

import React, { useId, useMemo, useState } from 'react';
import { format, isValid, parseISO } from 'date-fns';
import {
  Area,
  AreaChart as RechartsAreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useTranslation } from '@/components/providers/LanguageProvider';
import { localizeDateString, type Language } from '@/lib/i18n';
import type { TimeSeriesDataPoint } from '@/types';
import { formatCurrency, formatEgp, formatNumber } from '@/lib/utils';
import { ChartCard } from './ChartCard';

export type AreaChartValueType =
  | 'liters'
  | 'currency'
  | 'egp'
  | 'egpPerKm'
  | 'egpPerHr'
  | 'hours'
  | 'km'
  | 'kmPerL'
  | 'lPer100km'
  | 'count';

export interface AreaChartProps {
  title: string;
  subtitle?: string;
  data: TimeSeriesDataPoint[];
  color?: string;
  seriesLabel?: string;
  /** Optional second series (e.g., Minor Tank) plotted alongside the primary series */
  secondaryData?: TimeSeriesDataPoint[];
  secondaryColor?: string;
  secondaryLabel?: string;
  valueType?: AreaChartValueType;
  aggregation?: 'sum' | 'average';
  showTimeframeToggle?: boolean;
  loading?: boolean;
  className?: string;
}

interface ChartPoint {
  label: string;
  fullLabel: string;
  value: number;
  secondaryValue?: number;
}

interface UnitLabels {
  ltr: string;
  hrs: string;
  km: string;
  kmPerL: string;
  lPer100km: string;
  events: string;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{
    dataKey?: string;
    name?: string;
    value?: number;
    color?: string;
    payload?: ChartPoint;
  }>;
  valueType: AreaChartValueType;
  color: string;
  primaryLabel?: string;
  secondaryColor?: string;
  secondaryLabel?: string;
  hasSecondary: boolean;
  units: UnitLabels;
  lang: Language;
}

function isDateTimeString(raw: string): boolean {
  return raw.includes('T');
}

function formatDateLabel(isoDate: string, lang: Language): string {
  try {
    const parsed = parseISO(isoDate);
    if (!isValid(parsed)) return localizeDateString(isoDate, lang);
    if (isDateTimeString(isoDate)) {
      return format(parsed, 'HH:mm');
    }
    return localizeDateString(format(parsed, 'MMM d'), lang);
  } catch {
    return localizeDateString(isoDate, lang);
  }
}

function formatFullDateLabel(isoDate: string, lang: Language): string {
  try {
    const parsed = parseISO(isoDate);
    if (!isValid(parsed)) return localizeDateString(isoDate, lang);
    if (isDateTimeString(isoDate)) {
      return localizeDateString(format(parsed, 'dd MMM yyyy, hh:mm a'), lang);
    }
    return localizeDateString(format(parsed, 'dd MMM yyyy'), lang);
  } catch {
    return localizeDateString(isoDate, lang);
  }
}

function formatYAxisTick(value: number, valueType: AreaChartValueType, lang: Language): string {
  const isAr = lang === 'ar';
  const egp = isAr ? 'ج.م' : 'EGP';
  const kSuffix = isAr ? 'ألف' : 'k';
  const mSuffix = isAr ? 'م' : 'M';
  if (valueType === 'currency') {
    if (value >= 100000) return `₹${(value / 100000).toFixed(1)}L`;
    if (value >= 1000) return `₹${Math.round(value / 1000)}k`;
    return `₹${value}`;
  }
  if (valueType === 'egp') {
    if (value >= 1000000) return `${egp} ${(value / 1000000).toFixed(1)}${mSuffix}`;
    if (value >= 1000) return `${egp} ${(value / 1000).toFixed(1)}${kSuffix}`;
    return `${egp} ${smallTick(value)}`;
  }
  if (valueType === 'egpPerKm') {
    return `${egp} ${value.toFixed(2)}`;
  }
  if (valueType === 'egpPerHr') {
    return `${egp} ${Math.round(value)}`;
  }
  if (valueType === 'kmPerL' || valueType === 'lPer100km') {
    return Number.isInteger(value) ? String(value) : value.toFixed(1);
  }
  if (valueType === 'hours') {
    if (value >= 1000) return `${(value / 1000).toFixed(1)}${kSuffix}`;
    return isAr ? `${smallTick(value)} س` : `${smallTick(value)}h`;
  }
  if (value >= 1000) return `${(value / 1000).toFixed(1)}${kSuffix}`;
  return smallTick(value);
}

/** Small axis values keep their decimals (a 0-1 count axis showed "0, 0, 1, 1, 1" from rounding 0.25 steps). */
function smallTick(value: number): string {
  if (Number.isInteger(value) || Math.abs(value) >= 10) return String(Math.round(value));
  return String(Number(value.toFixed(2)));
}

function formatValueWithUnit(
  value: number,
  valueType: AreaChartValueType,
  units: UnitLabels,
  lang: Language
): string {
  const isAr = lang === 'ar';
  switch (valueType) {
    case 'currency':
      return formatCurrency(value);
    case 'egp':
      return formatEgp(value, 0, lang);
    case 'egpPerKm':
      return isAr ? `ج.م ${value.toFixed(2)}/كم` : `EGP ${value.toFixed(2)}/km`;
    case 'egpPerHr':
      return isAr ? `ج.م ${value.toFixed(2)}/ساعة` : `EGP ${value.toFixed(2)}/hr`;
    case 'liters':
      return `${formatNumber(value)} ${units.ltr}`;
    case 'hours':
      return `${formatNumber(value, 1)} ${units.hrs}`;
    case 'km':
      return `${formatNumber(value, 0)} ${units.km}`;
    case 'kmPerL':
      return `${value.toFixed(2)} ${units.kmPerL}`;
    case 'lPer100km':
      return `${value.toFixed(2)} ${units.lPer100km}`;
    case 'count':
      return `${formatNumber(value, 0)} ${units.events}`;
  }
}

function AreaTooltip({
  active,
  payload,
  valueType,
  color,
  primaryLabel,
  secondaryColor = '#D97706',
  secondaryLabel,
  hasSecondary,
  units,
  lang,
}: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;

  const firstPoint = payload[0];
  if (!hasSecondary) {
    const rawVal = Number(firstPoint.value ?? 0);
    const formatted = formatValueWithUnit(rawVal, valueType, units, lang);
    return (
      <div
        dir={lang === 'ar' ? 'rtl' : 'ltr'}
        className="rounded-xl border border-line bg-white px-3.5 py-2.5 shadow-panel"
      >
        <p className="text-xs font-medium text-ink-muted">{firstPoint.payload?.fullLabel}</p>
        <div className="mt-1 flex items-center gap-2">
          <span
            className="h-2.5 w-2.5 shrink-0 rounded-full"
            style={{ backgroundColor: color }}
            aria-hidden="true"
          />
          <span className="text-sm font-bold text-ink">{formatted}</span>
        </div>
      </div>
    );
  }

  const primaryEntry = payload.find((item) => item.dataKey === 'value');
  const secondaryEntry = payload.find((item) => item.dataKey === 'secondaryValue');
  const primaryVal = Number(primaryEntry?.value ?? firstPoint.payload?.value ?? 0);
  const secondaryVal = Number(secondaryEntry?.value ?? firstPoint.payload?.secondaryValue ?? 0);

  return (
    <div
      dir={lang === 'ar' ? 'rtl' : 'ltr'}
      className="min-w-[180px] rounded-xl border border-line bg-white px-3.5 py-2.5 shadow-panel"
    >
      <p className="border-b border-line/60 pb-1.5 text-xs font-semibold text-ink-muted">
        {firstPoint.payload?.fullLabel}
      </p>
      <div className="mt-2 space-y-1.5">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: color }}
              aria-hidden="true"
            />
            <span className="text-xs font-medium text-ink-muted">{primaryLabel}</span>
          </div>
          <span className="text-xs font-bold text-ink">
            {formatValueWithUnit(primaryVal, valueType, units, lang)}
          </span>
        </div>

        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: secondaryColor }}
              aria-hidden="true"
            />
            <span className="text-xs font-medium text-ink-muted">{secondaryLabel}</span>
          </div>
          <span className="text-xs font-bold text-ink">
            {formatValueWithUnit(secondaryVal, valueType, units, lang)}
          </span>
        </div>
      </div>
    </div>
  );
}

export function AreaChart({
  title,
  subtitle,
  data,
  color = '#2A7EBD',
  seriesLabel,
  secondaryData,
  secondaryColor = '#D97706',
  secondaryLabel,
  valueType = 'liters',
  aggregation,
  showTimeframeToggle = true,
  loading = false,
  className,
}: AreaChartProps) {
  const { lang, t } = useTranslation();
  const isAr = lang === 'ar';
  const [timeframe, setTimeframe] = useState<'daily' | 'weekly'>('daily');
  const rawId = useId();
  const cleanId = rawId.replace(/:/g, '');
  const gradientId = `area-grad-${cleanId}`;
  const secondaryGradientId = `area-grad-sec-${cleanId}`;
  const hasSecondary = Array.isArray(secondaryData) && secondaryData.length > 0;

  const units = useMemo<UnitLabels>(
    () => ({
      ltr: t.common.ltr,
      hrs: t.common.hrs,
      km: t.common.km,
      kmPerL: t.common.kmPerL,
      lPer100km: t.common.lPer100km,
      events: t.common.events,
    }),
    [t]
  );

  const timeframeTabs = useMemo(
    () => [
      { key: 'daily', label: t.dashboard.daily },
      { key: 'weekly', label: t.dashboard.weekly },
    ],
    [t]
  );

  const effectiveAggregation: 'sum' | 'average' =
    aggregation ??
    (valueType === 'kmPerL' ||
    valueType === 'lPer100km' ||
    valueType === 'egpPerKm' ||
    valueType === 'egpPerHr'
      ? 'average'
      : 'sum');

  const chartData = useMemo<ChartPoint[]>(() => {
    const secondaryMap = new Map<string, number>();
    if (hasSecondary && secondaryData) {
      secondaryData.forEach((pt) => {
        secondaryMap.set(pt.date, pt.value);
      });
    }

    const mergedRaw: Array<{ date: string; value: number; secondaryValue?: number }> = (() => {
      if (!hasSecondary || !secondaryData) {
        return data.map((point) => ({ date: point.date, value: point.value }));
      }
      const primaryMap = new Map(data.map((pt) => [pt.date, pt.value]));
      const dateSet = new Set<string>([
        ...data.map((pt) => pt.date),
        ...secondaryData.map((pt) => pt.date),
      ]);
      return Array.from(dateSet)
        .sort()
        .map((date) => ({
          date,
          value: primaryMap.get(date) ?? 0,
          secondaryValue: secondaryMap.get(date) ?? 0,
        }));
    })();

    if (!showTimeframeToggle || timeframe === 'daily') {
      return mergedRaw.map((point) => ({
        label: formatDateLabel(point.date, lang),
        fullLabel: formatFullDateLabel(point.date, lang),
        value: point.value,
        ...(hasSecondary ? { secondaryValue: point.secondaryValue ?? 0 } : {}),
      }));
    }

    if (mergedRaw.length === 0) return [];

    const isIntraday = isDateTimeString(mergedRaw[0].date);
    const bucketSize = isIntraday ? Math.max(2, Math.ceil(mergedRaw.length / 4)) : 7;
    const buckets: ChartPoint[] = [];

    const aggSlice = (vals: number[]) => {
      const sum = vals.reduce((acc, v) => acc + v, 0);
      if (effectiveAggregation === 'average') {
        return Number((sum / Math.max(1, vals.length)).toFixed(2));
      }
      return valueType === 'hours' ? Number(sum.toFixed(1)) : Math.round(sum);
    };

    for (let i = 0; i < mergedRaw.length; i += bucketSize) {
      const slice = mergedRaw.slice(i, i + bucketSize);
      const groupNum = Math.floor(i / bucketSize) + 1;
      const startLabel = formatDateLabel(slice[0].date, lang);
      const endLabel = formatDateLabel(slice[slice.length - 1].date, lang);
      const weekCode = isAr ? `أ${groupNum}` : `W${groupNum}`;

      buckets.push({
        label: isIntraday ? `${startLabel}–${endLabel}` : weekCode,
        fullLabel: isIntraday
          ? `${formatFullDateLabel(slice[0].date, lang)} – ${formatDateLabel(slice[slice.length - 1].date, lang)}`
          : `${weekCode} (${startLabel} – ${endLabel})`,
        value: aggSlice(slice.map((item) => item.value)),
        ...(hasSecondary
          ? { secondaryValue: aggSlice(slice.map((item) => item.secondaryValue ?? 0)) }
          : {}),
      });
    }
    return buckets;
  }, [
    data,
    secondaryData,
    hasSecondary,
    timeframe,
    showTimeframeToggle,
    effectiveAggregation,
    valueType,
    lang,
    isAr,
  ]);

  const activeTimeframeLabel = timeframe === 'weekly' ? t.dashboard.weekly : t.dashboard.daily;
  const resolvedPrimaryLabel = seriesLabel || (isAr ? 'الخزان الرئيسي' : 'Major Tank');
  const resolvedSecondaryLabel = secondaryLabel || (isAr ? 'الخزان الفرعي' : 'Minor Tank');

  return (
    <ChartCard
      title={title}
      subtitle={subtitle}
      tabs={showTimeframeToggle ? timeframeTabs : undefined}
      activeTab={showTimeframeToggle ? timeframe : undefined}
      onTabChange={
        showTimeframeToggle
          ? (key) => setTimeframe(key === 'weekly' ? 'weekly' : 'daily')
          : undefined
      }
      loading={loading}
      ariaLabel={showTimeframeToggle ? `${title} (${activeTimeframeLabel})` : title}
      className={className}
    >
      {hasSecondary ? (
        <div
          dir={isAr ? 'rtl' : 'ltr'}
          className="mb-3 flex flex-wrap items-center justify-center gap-4 text-xs font-semibold text-ink"
        >
          <span className="inline-flex items-center gap-2 rounded-full border border-line/80 bg-offwhite/80 px-2.5 py-1">
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: color }}
              aria-hidden="true"
            />
            <span>{resolvedPrimaryLabel}</span>
          </span>
          <span className="inline-flex items-center gap-2 rounded-full border border-line/80 bg-offwhite/80 px-2.5 py-1">
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: secondaryColor }}
              aria-hidden="true"
            />
            <span>{resolvedSecondaryLabel}</span>
          </span>
        </div>
      ) : null}

      <div dir="ltr" className="w-full">
        <ResponsiveContainer width="100%" height={290}>
          <RechartsAreaChart data={chartData} margin={{ top: 10, right: 12, left: 0, bottom: 4 }}>
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={color} stopOpacity={0.26} />
                <stop offset="95%" stopColor={color} stopOpacity={0.02} />
              </linearGradient>
              {hasSecondary ? (
                <linearGradient id={secondaryGradientId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={secondaryColor} stopOpacity={0.22} />
                  <stop offset="95%" stopColor={secondaryColor} stopOpacity={0.02} />
                </linearGradient>
              ) : null}
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#DDE3EA" vertical={false} />
            <XAxis
              dataKey="label"
              tick={{ fontSize: 11, fill: '#4A5872' }}
              tickLine={false}
              axisLine={{ stroke: '#DDE3EA' }}
              minTickGap={24}
            />
            <YAxis
              tick={{ fontSize: 11, fill: '#4A5872' }}
              tickLine={false}
              axisLine={false}
              width={
                valueType === 'egp' || valueType === 'egpPerKm' || valueType === 'egpPerHr'
                  ? 76
                  : 56
              }
              tickFormatter={(val: number) => formatYAxisTick(val, valueType, lang)}
            />
            <Tooltip
              content={
                <AreaTooltip
                  valueType={valueType}
                  color={color}
                  primaryLabel={resolvedPrimaryLabel}
                  secondaryColor={secondaryColor}
                  secondaryLabel={resolvedSecondaryLabel}
                  hasSecondary={hasSecondary}
                  units={units}
                  lang={lang}
                />
              }
            />
            <Area
              type="monotone"
              dataKey="value"
              name={resolvedPrimaryLabel}
              stroke={color}
              strokeWidth={2.5}
              fillOpacity={1}
              fill={`url(#${gradientId})`}
              activeDot={{
                r: 5,
                strokeWidth: 2,
                stroke: '#FFFFFF',
                fill: color,
              }}
            />
            {hasSecondary ? (
              <Area
                type="monotone"
                dataKey="secondaryValue"
                name={resolvedSecondaryLabel}
                stroke={secondaryColor}
                strokeWidth={2.25}
                strokeDasharray="6 3"
                fillOpacity={1}
                fill={`url(#${secondaryGradientId})`}
                activeDot={{
                  r: 5,
                  strokeWidth: 2,
                  stroke: '#FFFFFF',
                  fill: secondaryColor,
                }}
              />
            ) : null}
          </RechartsAreaChart>
        </ResponsiveContainer>
      </div>

      <table className="sr-only">
        <caption>{title}</caption>
        <thead>
          <tr>
            <th scope="col">{isAr ? 'الفترة' : 'Period'}</th>
            <th scope="col">
              {hasSecondary
                ? resolvedPrimaryLabel
                : valueType === 'currency' ||
                    valueType === 'egp' ||
                    valueType === 'egpPerKm' ||
                    valueType === 'egpPerHr'
                  ? isAr
                    ? 'التكلفة'
                    : 'Cost'
                  : isAr
                    ? 'القيمة'
                    : 'Value'}
            </th>
            {hasSecondary ? <th scope="col">{resolvedSecondaryLabel}</th> : null}
          </tr>
        </thead>
        <tbody>
          {chartData.map((point) => (
            <tr key={point.fullLabel}>
              <td>{point.fullLabel}</td>
              <td>{formatValueWithUnit(point.value, valueType, units, lang)}</td>
              {hasSecondary ? (
                <td>{formatValueWithUnit(point.secondaryValue ?? 0, valueType, units, lang)}</td>
              ) : null}
            </tr>
          ))}
        </tbody>
      </table>
    </ChartCard>
  );
}
