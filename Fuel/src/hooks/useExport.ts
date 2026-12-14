'use client';

import { useCallback, useState } from 'react';
import { toast } from '@/components/ui/Toast';
import { DICTIONARY } from '@/lib/i18n';
import {
  exportFormattedReport,
  inferReportTitleFromContext,
  inferSectionKindFromFilename,
  type ExportFormat,
  type ExportMetaItem,
  type ExportMetricCard,
  type ExportSectionKind,
} from '@/lib/reportExporter';
import { useAppStore } from '@/store/useAppStore';

export interface ExportColumn<T> {
  key: keyof T;
  header: string;
  format?: (value: T[keyof T], row: T) => string | number;
}

export interface UseExportOptions {
  reportTitle?: string;
  subtitle?: string;
  sectionKind?: ExportSectionKind;
  metadata?: ExportMetaItem[];
  cards?: ExportMetricCard[];
}

export interface UseExportResult {
  exportByFormat: (format: ExportFormat, anchorEl?: HTMLElement | null) => Promise<void>;
  exportPDF: (anchorEl?: HTMLElement | null) => Promise<void>;
  exportExcel: (anchorEl?: HTMLElement | null) => Promise<void>;
  exportCSV: (anchorEl?: HTMLElement | null) => Promise<void>;
  exportJSON: (anchorEl?: HTMLElement | null) => Promise<void>;
  exporting: boolean;
  exportedFormat: ExportFormat | null;
}

/**
 * Generates clean, bilingual (EN LTR / AR RTL), auto-fitted PDF, Excel, CSV, and JSON reports.
 */
export function useExport<T extends object>(
  data: T[],
  filename: string,
  columns: ExportColumn<T>[],
  options?: UseExportOptions
): UseExportResult {
  const [exporting, setExporting] = useState(false);
  const [exportedFormat, setExportedFormat] = useState<ExportFormat | null>(null);

  const exportByFormat = useCallback(
    async (format: ExportFormat, anchorEl?: HTMLElement | null) => {
      if (data.length === 0 && (!options?.cards || options.cards.length === 0)) return;
      setExporting(true);

      const currentLang = useAppStore.getState().language;
      const dict = DICTIONARY[currentLang].common;

      try {
        const headers = columns.map((col) => col.header);
        const rows = data.map((row) =>
          columns.map((col) => {
            const raw = row[col.key];
            const formatted = col.format ? col.format(raw, row) : raw;
            if (formatted === null || formatted === undefined) return '';
            if (Array.isArray(formatted)) return formatted.join(' | ');
            if (typeof formatted === 'number') return formatted;
            return String(formatted);
          })
        );

        const title =
          options?.reportTitle || inferReportTitleFromContext(filename, currentLang);
        const sectionKind =
          options?.sectionKind || inferSectionKindFromFilename(filename);

        await exportFormattedReport(format, {
          title,
          subtitle: options?.subtitle,
          sectionKind,
          filenameBase: filename,
          lang: currentLang,
          metadata: options?.metadata,
          cards: options?.cards,
          columns: headers,
          rows,
          rawRecords: data,
          anchorEl: anchorEl ?? null,
        });

        setExportedFormat(format);
        if (format === 'pdf') toast.success(dict.exportPdfToast);
        else if (format === 'excel') toast.success(dict.exportExcelToast);
        else if (format === 'json') toast.success(dict.exportJsonToast);
        else toast.success(dict.exportCsvToast);
        setTimeout(() => setExportedFormat(null), 2500);
      } catch {
        toast.error(dict.exportErrorToast);
      } finally {
        setExporting(false);
      }
    },
    [data, filename, columns, options]
  );

  const exportPDF = useCallback(
    (anchorEl?: HTMLElement | null) => exportByFormat('pdf', anchorEl),
    [exportByFormat]
  );

  const exportExcel = useCallback(
    (anchorEl?: HTMLElement | null) => exportByFormat('excel', anchorEl),
    [exportByFormat]
  );

  const exportCSV = useCallback(
    (anchorEl?: HTMLElement | null) => exportByFormat('csv', anchorEl),
    [exportByFormat]
  );

  const exportJSON = useCallback(
    (anchorEl?: HTMLElement | null) => exportByFormat('json', anchorEl),
    [exportByFormat]
  );

  return {
    exportByFormat,
    exportPDF,
    exportExcel,
    exportCSV,
    exportJSON,
    exporting,
    exportedFormat,
  };
}
