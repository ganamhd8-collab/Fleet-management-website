import React from 'react';
import { TrendingDown, TrendingUp } from 'lucide-react';
import { cn, formatPercent } from '@/lib/utils';

export type MetricCardColor = 'primary' | 'success' | 'warning' | 'danger' | 'info' | 'navy';

export interface MetricCardTrend {
  value: number;
  direction: 'up' | 'down';
  label?: string;
}

export interface MetricCardTankBadge {
  label: string;
  dotColor: string;
  badgeClassName?: string;
}

export interface MetricCardSecondaryMetric {
  label: string;
  value: string;
  dotColor: string;
  badgeClassName?: string;
  note?: string;
}

export interface MetricCardProps {
  title: string;
  value: string;
  subtitle: string;
  icon: React.ReactNode;
  color?: MetricCardColor;
  trend?: MetricCardTrend;
  primaryBadge?: MetricCardTankBadge;
  secondaryMetric?: MetricCardSecondaryMetric;
  className?: string;
}

const iconColorClasses: Record<MetricCardColor, string> = {
  primary: 'bg-primary-50 text-ocean-strong ring-1 ring-ocean/15',
  success: 'bg-success-light text-success-dark ring-1 ring-success/25',
  warning: 'bg-warning-light text-warning-dark ring-1 ring-warning/25',
  danger: 'bg-danger-light text-danger-dark ring-1 ring-danger/25',
  info: 'bg-[#E6F4F5] text-turquoise-deep ring-1 ring-turquoise/30',
  navy: 'bg-navy/10 text-navy ring-1 ring-navy/15',
};

export function MetricCard({
  title,
  value,
  subtitle,
  icon,
  color = 'primary',
  trend,
  primaryBadge,
  secondaryMetric,
  className,
}: MetricCardProps) {
  return (
    <div
      className={cn(
        'group flex min-h-[164px] flex-col justify-between rounded-card border border-line/80 bg-white p-6 shadow-card transition-all duration-200 hover:shadow-card-hover',
        className
      )}
    >
      <div className="flex items-start justify-between gap-4">
        <div
          aria-hidden="true"
          className={cn(
            'flex h-12 w-12 shrink-0 items-center justify-center rounded-full transition-transform duration-200 group-hover:scale-105',
            iconColorClasses[color]
          )}
        >
          {icon}
        </div>

        {trend ? (
          <span
            className={cn(
              'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold',
              trend.direction === 'up'
                ? 'bg-success-light text-success-dark'
                : 'bg-danger-light text-danger-dark'
            )}
          >
            {trend.direction === 'up' ? (
              <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <TrendingDown className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{formatPercent(trend.value)}</span>
            {trend.label ? <span className="font-normal opacity-80">{trend.label}</span> : null}
          </span>
        ) : null}
      </div>

      <div className="mt-4">
        <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">{title}</p>

        {primaryBadge ? (
          <div className="mt-2 flex flex-wrap items-baseline justify-between gap-2">
            <span
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-semibold',
                primaryBadge.badgeClassName ?? 'border-ocean/25 bg-primary-50 text-ocean-strong'
              )}
            >
              <span
                aria-hidden="true"
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: primaryBadge.dotColor }}
              />
              <span>{primaryBadge.label}</span>
            </span>
            <p className="text-2xl font-bold tracking-tight text-ink">{value}</p>
          </div>
        ) : (
          <p className="mt-1.5 text-3xl font-bold tracking-tight text-ink">{value}</p>
        )}

        {secondaryMetric ? (
          <div className="mt-2.5 flex flex-wrap items-baseline justify-between gap-2 border-t border-line/70 pt-2.5">
            <span
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-semibold',
                secondaryMetric.badgeClassName ??
                  'border-amber-300/70 bg-amber-50 text-amber-800'
              )}
            >
              <span
                aria-hidden="true"
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: secondaryMetric.dotColor }}
              />
              <span>{secondaryMetric.label}</span>
            </span>
            <div className="text-end">
              <p className="text-lg font-bold tracking-tight text-ink">{secondaryMetric.value}</p>
              {secondaryMetric.note ? (
                <p className="text-[10px] font-medium text-ink-muted">{secondaryMetric.note}</p>
              ) : null}
            </div>
          </div>
        ) : null}

        <p className="mt-2 text-xs text-ink-muted">{subtitle}</p>
      </div>
    </div>
  );
}
