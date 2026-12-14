'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  Download,
  FileJson,
  FileSpreadsheet,
  FileText,
  Table2,
} from 'lucide-react';
import { useTranslation } from '@/components/providers/LanguageProvider';
import { Button, type ButtonSize } from '@/components/ui/Button';
import type { ExportFormat } from '@/lib/reportExporter';
import { cn } from '@/lib/utils';

export interface ExportReportButtonProps {
  onExport: (format: ExportFormat, anchorEl?: HTMLElement | null) => void;
  exporting?: boolean;
  exportedFormat?: ExportFormat | null;
  disabled?: boolean;
  showJson?: boolean;
  label?: string;
  size?: ButtonSize;
  className?: string;
}

export function ExportReportButton({
  onExport,
  exporting = false,
  exportedFormat = null,
  disabled = false,
  showJson = false,
  label,
  size = 'md',
  className,
}: ExportReportButtonProps) {
  const { t, isRTL } = useTranslation();
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [open]);

  const handleSelectFormat = (format: ExportFormat) => {
    setOpen(false);
    onExport(format, wrapperRef.current);
  };

  const buttonLabel = (() => {
    if (exportedFormat === 'pdf') return t.common.exportedPdf;
    if (exportedFormat === 'excel') return t.common.exportedExcel;
    if (exportedFormat === 'csv') return t.common.exportedCsv;
    if (exportedFormat === 'json') return t.common.jsonSaved;
    return label || t.common.exportReport;
  })();

  const options: Array<{
    format: ExportFormat;
    title: string;
    desc: string;
    icon: React.ReactNode;
    badgeClass: string;
  }> = [
    {
      format: 'pdf',
      title: t.common.exportAsPdf,
      desc: t.common.exportPdfDesc,
      icon: <FileText className="h-4 w-4" aria-hidden="true" />,
      badgeClass: 'bg-danger/10 text-danger',
    },
    {
      format: 'excel',
      title: t.common.exportAsExcel,
      desc: t.common.exportExcelDesc,
      icon: <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />,
      badgeClass: 'bg-success/15 text-success-dark',
    },
    {
      format: 'csv',
      title: t.common.exportAsCsv,
      desc: t.common.exportCsvDesc,
      icon: <Table2 className="h-4 w-4" aria-hidden="true" />,
      badgeClass: 'bg-ocean/10 text-ocean-strong',
    },
    ...(showJson
      ? [
          {
            format: 'json' as ExportFormat,
            title: t.common.exportAsJson,
            desc: t.common.exportJsonDesc,
            icon: <FileJson className="h-4 w-4" aria-hidden="true" />,
            badgeClass: 'bg-mist text-ink-muted',
          },
        ]
      : []),
  ];

  return (
    <div ref={wrapperRef} className={cn('relative inline-flex', className)}>
      <Button
        variant="primary"
        size={size}
        loading={exporting}
        disabled={disabled}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={t.common.exportMenuLabel}
        onClick={() => setOpen((prev) => !prev)}
        leftIcon={
          exportedFormat ? (
            <Check className="h-4 w-4" />
          ) : (
            <Download className="h-4 w-4" />
          )
        }
        rightIcon={
          <ChevronDown
            className={cn(
              'h-3.5 w-3.5 transition-transform duration-150',
              open && 'rotate-180'
            )}
          />
        }
      >
        {buttonLabel}
      </Button>

      {open ? (
        <div
          role="menu"
          aria-label={t.common.exportMenuLabel}
          className={cn(
            'absolute top-full z-30 mt-2 w-64 overflow-hidden rounded-xl border border-line bg-white p-1.5 shadow-lift',
            isRTL ? 'left-0' : 'right-0'
          )}
        >
          {options.map((opt) => (
            <button
              key={opt.format}
              type="button"
              role="menuitem"
              onClick={() => handleSelectFormat(opt.format)}
              className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-start transition-colors hover:bg-offwhite focus-visible:bg-offwhite focus-visible:outline-none"
            >
              <span
                className={cn(
                  'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg',
                  opt.badgeClass
                )}
              >
                {opt.icon}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-xs font-semibold text-ink">
                  {opt.title}
                </span>
                <span className="block truncate text-[11px] text-ink-muted">
                  {opt.desc}
                </span>
              </span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
