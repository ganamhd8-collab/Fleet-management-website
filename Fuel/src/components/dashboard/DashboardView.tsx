'use client';

import React, { useCallback, useRef, useState } from 'react';
import { AreaChart, BarChart } from '@/components/charts';
import { useTranslation } from '@/components/providers/LanguageProvider';
import { ErrorState, toast } from '@/components/ui';
import { useSimulatedFetch } from '@/hooks/useSimulatedFetch';
import { api } from '@/services/api';
import { useAppStore } from '@/store/useAppStore';
import type { AbnormalAlert, KPICard as KPICardData, VehicleSummary } from '@/types';
import { AbnormalAlertsTable } from './AbnormalAlertsTable';
import { FleetFilterBar } from './FleetFilterBar';
import { FuelSummaryDonut } from './FuelSummaryDonut';
import { KPIGrid } from './KPIGrid';
import { VehicleSummaryTable } from './VehicleSummaryTable';
import { TODAY } from '@/lib/liveDefaults';
import { translateFleetGroup, translateKpiSubtitle, translateKpiTitle, translateKpiValue } from '@/lib/i18n';
import { exportFormattedReport, type ExportFormat } from '@/lib/reportExporter';
import { formatEgp } from '@/lib/utils';

export function DashboardView() {
  const filters = useAppStore((s) => s.filters);
  const { lang, t } = useTranslation();
  const isAr = lang === 'ar';

  const [exporting, setExporting] = useState(false);
  const [exportedFormat, setExportedFormat] = useState<ExportFormat | null>(null);

  const latestKpisRef = useRef<KPICardData[]>([]);
  const latestVehiclesRef = useRef<VehicleSummary[]>([]);
  const latestAlertsRef = useRef<AbnormalAlert[]>([]);

  const {
    data: chartsData,
    loading: chartsLoading,
    error: chartsError,
    refetch: refetchCharts,
  } = useSimulatedFetch(
    () => api.getChartsData(filters),
    [filters.dateRange.start, filters.dateRange.end, filters.vehicleGroup, filters.customFilter]
  );

  const handleKpisLoaded = useCallback((rows: KPICardData[]) => {
    latestKpisRef.current = rows;
  }, []);

  const handleVehiclesLoaded = useCallback((rows: VehicleSummary[]) => {
    latestVehiclesRef.current = rows;
  }, []);

  const handleAlertsLoaded = useCallback((rows: AbnormalAlert[]) => {
    latestAlertsRef.current = rows;
  }, []);

  const handleExportReport = async (format: ExportFormat, anchorEl?: HTMLElement | null) => {
    setExporting(true);
    try {
      const cards = latestKpisRef.current.map((kpi) => ({
        label: translateKpiTitle(kpi.id, kpi.title, lang),
        value: translateKpiValue(kpi.id, kpi.formattedValue, lang),
        subtitle: `${kpi.changePercent > 0 ? '+' : ''}${kpi.changePercent}% · ${translateKpiSubtitle(kpi.comparedTo, lang)}`,
      }));

      const columns = isAr
        ? ['القسم', 'المركبة / البيان', 'المسافة / التاريخ', 'الوقود / المتوقع', 'المعدل / الفعلي', 'التكلفة / الانحراف']
        : ['Section', 'Vehicle / Item', 'Distance / Date', 'Fuel / Expected', 'Rate / Actual', 'Cost / Variance'];

      const rows: Array<Array<string | number>> = [];
      latestVehiclesRef.current.forEach((v) => {
        rows.push([
          isAr ? 'ملخص المركبة' : 'Vehicle Summary',
          v.vehicleNo,
          `${v.distance} ${t.common.km}`,
          `${v.fuel} ${t.common.ltr}`,
          `${v.avgMileage} ${t.common.kmPerL}`,
          formatEgp(v.fuelCost, 0, lang),
        ]);
      });

      latestAlertsRef.current.forEach((a) => {
        rows.push([
          isAr ? 'تنبيه استهلاك غير طبيعي' : 'Abnormal Alert',
          a.vehicleNo,
          a.date,
          `${isAr ? 'المتوقع' : 'Expected'} ${a.expected} ${t.common.kmPerL}`,
          `${isAr ? 'الفعلي' : 'Actual'} ${a.actual} ${t.common.kmPerL}`,
          `${a.variance}%`,
        ]);
      });

      await exportFormattedReport(format, {
        title: t.nav.dashboard,
        sectionKind: 'overview',
        filenameBase: `dashboard-report-${filters.dateRange.end || TODAY}`,
        lang,
        metadata: [
          {
            label: isAr ? 'الفترة الزمنية' : 'Date Range',
            value: `${filters.dateRange.start} → ${filters.dateRange.end}`,
          },
          {
            label: isAr ? 'مجموعة المركبات' : 'Vehicle Group',
            value:
              filters.vehicleGroup === 'all'
                ? t.common.allVehicles
                : translateFleetGroup(filters.vehicleGroup, lang),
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
            : t.dashboard.exportSuccessToast
      );
      setTimeout(() => setExportedFormat(null), 2500);
    } catch {
      toast.error(t.common.exportErrorToast);
    } finally {
      setExporting(false);
    }
  };

  return (
    <div data-export-section="overview" className="space-y-6">
      <FleetFilterBar
        onExport={handleExportReport}
        exporting={exporting}
        exportedFormat={exportedFormat}
        ariaLabel="Dashboard filters and actions"
      />

      <KPIGrid onDataLoaded={handleKpisLoaded} />

      {chartsError ? (
        <ErrorState
          compact
          title={t.dashboard.loadChartsError}
          message={chartsError}
          onRetry={refetchCharts}
        />
      ) : (
        <>
          <section
            aria-label="Fuel consumption and cost trends"
            className="grid grid-cols-1 gap-6 lg:grid-cols-2"
          >
            <AreaChart
              title={t.dashboard.consumptionTrendTitle}
              subtitle={t.dashboard.consumptionTrendSubtitle}
              data={chartsData?.consumptionTrend ?? []}
              color="#2A7EBD"
              valueType="liters"
              loading={chartsLoading}
            />

            <AreaChart
              title={t.dashboard.costTrendTitle}
              subtitle={t.dashboard.costTrendSubtitle}
              data={chartsData?.costTrend ?? []}
              color="#48B0B8"
              valueType="currency"
              loading={chartsLoading}
            />
          </section>

          <section
            aria-label="Monthly comparison and fuel type summary"
            className="grid grid-cols-1 gap-6 xl:grid-cols-3"
          >
            <BarChart
              title={t.dashboard.monthlyComparisonTitle}
              subtitle={t.dashboard.monthlyComparisonSubtitle}
              data={chartsData?.monthlyComparison ?? []}
              loading={chartsLoading}
              className="xl:col-span-2"
            />

            <FuelSummaryDonut
              data={chartsData?.fuelTypeBreakdown ?? []}
              loading={chartsLoading}
            />
          </section>
        </>
      )}

      <section
        aria-label="Fleet summary and anomaly tables"
        className="grid grid-cols-1 gap-6 xl:grid-cols-2"
      >
        <VehicleSummaryTable onDataLoaded={handleVehiclesLoaded} />
        <AbnormalAlertsTable onDataLoaded={handleAlertsLoaded} />
      </section>
    </div>
  );
}
