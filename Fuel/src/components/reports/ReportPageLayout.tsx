'use client';

import React from 'react';
import { Cpu } from 'lucide-react';
import { useTranslation } from '@/components/providers/LanguageProvider';
import { Badge, Card, ExportReportButton, Tooltip } from '@/components/ui';
import type { ExportFormat } from '@/lib/reportExporter';

export interface ReportPageLayoutProps {
  title: string;
  subtitle: string;
  onExport: (format: ExportFormat, anchorEl?: HTMLElement | null) => void;
  showJsonExport?: boolean;
  exporting?: boolean;
  exportedFormat?: ExportFormat | null;
  exportDisabled?: boolean;
  mlBadge?: boolean;
  mlBadgeTooltip?: string;
  filterControls?: React.ReactNode;
  summaryStats?: React.ReactNode;
  figures?: React.ReactNode;
  pagination?: React.ReactNode;
  children: React.ReactNode;
}

export function ReportPageLayout({
  title,
  subtitle,
  onExport,
  showJsonExport = true,
  exporting = false,
  exportedFormat = null,
  exportDisabled = false,
  mlBadge = true,
  mlBadgeTooltip,
  filterControls,
  summaryStats,
  figures,
  pagination,
  children,
}: ReportPageLayoutProps) {
  const { isRTL, t } = useTranslation();

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-ink">{title}</h2>
          <p className="mt-1 text-sm text-ink-muted">{subtitle}</p>
        </div>

        {mlBadge ? (
          <Tooltip
            content={mlBadgeTooltip ?? t.reports.daily.mlTooltip}
            position={isRTL ? 'right' : 'left'}
          >
            <Badge
              variant="info"
              icon={<Cpu className="h-3.5 w-3.5" />}
              className="cursor-help border border-ocean/20 px-3 py-1.5 text-xs font-semibold"
            >
              {t.common.mlModelInput}
            </Badge>
          </Tooltip>
        ) : null}
      </div>

      {summaryStats ? <div data-export-section="cards">{summaryStats}</div> : null}

      {figures ? <div data-export-section="figures">{figures}</div> : null}

      <section
        aria-label="Report filters and export actions"
        className="flex flex-wrap items-end justify-between gap-3 rounded-card border border-line/80 bg-white p-4 shadow-card"
      >
        <div className="flex flex-wrap items-end gap-3">{filterControls}</div>

        <div className="flex flex-wrap items-center gap-2">
          <ExportReportButton
            onExport={onExport}
            exporting={exporting}
            exportedFormat={exportedFormat}
            disabled={exportDisabled}
            showJson={showJsonExport}
          />
        </div>
      </section>

      <Card noPadding>
        {children}
        {pagination ? <Card.Footer className="bg-offwhite/60">{pagination}</Card.Footer> : null}
      </Card>
    </div>
  );
}
