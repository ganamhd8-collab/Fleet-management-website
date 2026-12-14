'use client';

import { DICTIONARY, getNavLabelByPath, type Language } from '@/lib/i18n';
import { TODAY } from '@/lib/liveDefaults';
import { useSettingsStore } from '@/store/useSettingsStore';

export type ExportFormat = 'pdf' | 'excel' | 'csv' | 'json';
export type ExportSectionKind = 'cards' | 'figures' | 'table' | 'overview';

export interface ExportMetaItem {
  label: string;
  value: string;
}

export interface ExportMetricCard {
  label: string;
  value: string;
  subtitle?: string;
  badge?: string;
}

export interface ExportCapturedChart {
  title: string;
  subtitle?: string;
  imageDataUrl: string;
  aspectRatio: number;
}

export interface ExportReportPayload {
  title: string;
  subtitle?: string;
  sectionKind: ExportSectionKind;
  filenameBase: string;
  lang: Language;
  metadata?: ExportMetaItem[];
  cards?: ExportMetricCard[];
  charts?: ExportCapturedChart[];
  columns?: string[];
  rows?: Array<Array<string | number>>;
  rawRecords?: unknown[];
  /** Optional DOM element inside the section (e.g., clicked Export button) for auto-capturing live cards/charts. */
  anchorEl?: HTMLElement | null;
}

const BASE_PATH = (process.env.NEXT_PUBLIC_BASE_PATH || '').replace(/\/+$/, '');
const FOX_LOGO_URL = `${BASE_PATH}/live-monitoring-dashboard/fox-logo.png`;

let cachedFoxLogoDataUrl: string | null | undefined;

async function getFoxLogoDataUrl(): Promise<string | null> {
  if (cachedFoxLogoDataUrl !== undefined) return cachedFoxLogoDataUrl;
  if (typeof window === 'undefined') return null;

  try {
    const res = await fetch(FOX_LOGO_URL, { cache: 'force-cache' });
    if (!res.ok) {
      cachedFoxLogoDataUrl = null;
      return null;
    }
    const blob = await res.blob();
    const dataUrl = await new Promise<string | null>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
    cachedFoxLogoDataUrl = dataUrl;
    return dataUrl;
  } catch {
    cachedFoxLogoDataUrl = null;
    return null;
  }
}

function escapeXml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function escapeCsvValue(value: unknown): string {
  if (value === null || value === undefined) return '';
  const str = Array.isArray(value) ? value.join(' | ') : String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function buildDatedFilename(base: string, ext: string): string {
  const { includeDateInFilename } = useSettingsStore.getState();
  const clean = base
    .replace(/\.(csv|json|xls|xlsx|pdf)$/i, '')
    .replace(/[^a-zA-Z0-9_\-\u0600-\u06FF]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'fuel-report';
  const dated =
    includeDateInFilename && !clean.includes(TODAY) ? `${clean}-${TODAY}` : clean;
  return `${dated}.${ext}`;
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function formatGeneratedTimestamp(lang: Language): string {
  const now = new Date();
  try {
    return new Intl.DateTimeFormat(lang === 'ar' ? 'ar-EG' : 'en-US', {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(now);
  } catch {
    return now.toISOString().slice(0, 16).replace('T', ' ');
  }
}

export function getSectionLabel(kind: ExportSectionKind, lang: Language): string {
  const dict = DICTIONARY[lang].common;
  switch (kind) {
    case 'cards':
      return dict.exportSectionCards;
    case 'figures':
      return dict.exportSectionFigures;
    case 'table':
      return dict.exportSectionTable;
    case 'overview':
    default:
      return dict.exportSectionOverview;
  }
}

export function inferSectionKindFromFilename(filename: string): ExportSectionKind {
  const lower = filename.toLowerCase();
  if (lower.includes('card')) return 'cards';
  if (lower.includes('figure') || lower.includes('chart')) return 'figures';
  if (lower.includes('table') || lower.includes('trip') || lower.includes('detail')) return 'table';
  return 'table';
}

export function inferReportTitleFromContext(filename: string, lang: Language): string {
  if (typeof window !== 'undefined') {
    const basePath = BASE_PATH;
    let pathname = window.location.pathname || '/';
    if (basePath && pathname.startsWith(basePath)) {
      pathname = pathname.slice(basePath.length) || '/';
    }
    const cleanPath = pathname.replace(/\/+$/, '') || '/';
    const navTitle = getNavLabelByPath(cleanPath, lang);
    if (navTitle) return navTitle;
  }

  const lower = filename.toLowerCase();
  const nav = DICTIONARY[lang].nav;
  if (lower.includes('daily')) return nav.dailyReport;
  if (lower.includes('monthly')) return nav.monthlyReport;
  if (lower.includes('annual')) return nav.annualReport;
  if (lower.includes('alert')) return nav.alerts;
  if (lower.includes('cost')) return nav.costAnalysis;
  if (lower.includes('refuel')) return nav.refuelReport;
  if (lower.includes('leak')) return nav.leakReport;
  if (lower.includes('mobile')) return nav.mobileUsageReport;
  if (lower.includes('driver')) return nav.driverRateReport;
  if (lower.includes('live')) return nav.liveMonitoring;
  if (lower.includes('consumption') || lower.includes('moving')) return nav.fuelConsumptionReport;
  return DICTIONARY[lang].brand.name;
}

/**
 * Measures visual display length of a string (weighting Arabic glyphs slightly wider
 * so auto-fitted columns never clip connected Arabic words or leave awkward gaps).
 */
function measureVisualLength(text: string): number {
  const lines = String(text ?? '').split(/\r?\n/);
  let maxLen = 0;
  for (const line of lines) {
    let score = 0;
    for (const ch of line) {
      if (/[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/.test(ch)) {
        score += 1.18;
      } else if (/[A-ZMW@#%&]/.test(ch)) {
        score += 1.06;
      } else if (/[ilI1.,:;|!' ]/.test(ch)) {
        score += 0.58;
      } else {
        score += 0.94;
      }
    }
    if (score > maxLen) maxLen = score;
  }
  return maxLen;
}

interface AutoFitMetrics {
  excelPointWidths: number[];
  pdfPercentWidths: number[];
  rawVisualMax: number[];
}

function computeAutoFitMetrics(
  columns: string[],
  rows: Array<Array<string | number>>
): AutoFitMetrics {
  const count = columns.length;
  if (count === 0) {
    return { excelPointWidths: [], pdfPercentWidths: [], rawVisualMax: [] };
  }

  const rawVisualMax = columns.map((header, colIdx) => {
    let maxScore = Math.max(measureVisualLength(header), 4);
    const sampleLimit = Math.min(rows.length, 300);
    for (let r = 0; r < sampleLimit; r++) {
      const cellStr = String(rows[r]?.[colIdx] ?? '');
      const len = measureVisualLength(cellStr);
      if (len > maxScore) maxScore = len;
    }
    // Cap extremely long free-text columns so numeric columns retain crisp legibility
    return Math.min(Math.max(maxScore, 5), 38);
  });

  // Excel SpreadsheetML column width in points (strictly fitted to text + subtle breathing room)
  const excelPointWidths = rawVisualMax.map((score) =>
    Math.round(Math.min(260, Math.max(66, score * 6.9 + 24)))
  );

  // PDF proportional column percentages strictly tailored to text width
  const weights = rawVisualMax.map((score) => Math.max(5.5, score + 2.4));
  const totalWeight = weights.reduce((sum, w) => sum + w, 0) || 1;
  const pdfPercentWidths = weights.map((w) => Number(((w / totalWeight) * 100).toFixed(2)));

  // Normalize sum to 100%
  const sumPct = pdfPercentWidths.reduce((s, p) => s + p, 0);
  if (pdfPercentWidths.length > 0 && Math.abs(100 - sumPct) > 0.01) {
    pdfPercentWidths[pdfPercentWidths.length - 1] = Number(
      (pdfPercentWidths[pdfPercentWidths.length - 1] + (100 - sumPct)).toFixed(2)
    );
  }

  return { excelPointWidths, pdfPercentWidths, rawVisualMax };
}

/**
 * Locates the enclosing section wrapper for a clicked Export button so we can capture
 * only that section's live KPI cards or Recharts figures (not unrelated sections).
 */
function findEnclosingSectionContainer(
  anchorEl: HTMLElement | null | undefined,
  kind: ExportSectionKind
): HTMLElement | null {
  if (!anchorEl) return null;

  const tagged = anchorEl.closest<HTMLElement>('[data-export-section]');
  if (tagged) return tagged;

  // Walk upward looking for the nearest container that holds either KPI cards or Recharts SVGs
  let node: HTMLElement | null = anchorEl.parentElement;
  for (let depth = 0; depth < 7 && node; depth++) {
    if (kind === 'figures') {
      if (node.querySelector('svg.recharts-surface')) {
        return node;
      }
    } else if (kind === 'cards') {
      const candidateGrid = node.querySelector(
        'section[aria-label], .grid'
      );
      if (candidateGrid && candidateGrid !== anchorEl.closest('section')) {
        return node;
      }
    }
    if (node.tagName === 'MAIN') break;
    node = node.parentElement;
  }

  return anchorEl.closest('main') || document.querySelector('main');
}

/**
 * Extracts active filter summary items from the control bar containing the clicked Export button.
 */
function extractFilterMetadataFromControlBar(
  anchorEl: HTMLElement | null | undefined,
  lang: Language
): ExportMetaItem[] {
  if (!anchorEl) return [];
  const bar = anchorEl.closest<HTMLElement>('section, [role="region"]');
  if (!bar) return [];

  const items: ExportMetaItem[] = [];
  const seen = new Set<string>();
  const isAr = lang === 'ar';

  // Selected <select> values
  bar.querySelectorAll<HTMLSelectElement>('select').forEach((sel) => {
    const selectedOpt = sel.options[sel.selectedIndex];
    const text = selectedOpt?.text?.trim();
    if (!text) return;
    const rawLabel = sel.getAttribute('aria-label')?.trim() || '';
    const label = rawLabel
      ? rawLabel
          .replace(/^(Filter by|تصفية حسب)\s*/i, '')
          .replace(/^\w/, (c) => c.toUpperCase())
      : isAr
        ? 'نطاق التصفية'
        : 'Scope';
    const key = `${label}:${text}`;
    if (!seen.has(key)) {
      seen.add(key);
      items.push({ label, value: text });
    }
  });

  // Active date/month/datetime inputs
  bar.querySelectorAll<HTMLInputElement>('input[type="date"], input[type="month"], input[type="datetime-local"]').forEach((inp) => {
    const val = inp.value?.trim();
    if (!val) return;
    const label =
      inp.getAttribute('aria-label')?.trim().replace(/^(Filter by|تصفية حسب)\s*/i, '') ||
      (isAr ? 'الفترة' : 'Period');
    const key = `${label}:${val}`;
    if (!seen.has(key)) {
      seen.add(key);
      items.push({ label, value: val.replace('T', ' ') });
    }
  });

  // Active DateTimePeriodPicker button text (if present)
  bar.querySelectorAll<HTMLButtonElement>('button[aria-haspopup="dialog"]').forEach((btn) => {
    const text = btn.textContent?.replace(/\s+/g, ' ').trim();
    if (!text) return;
    const label = isAr ? 'الفترة الزمنية' : 'Period';
    const key = `${label}:${text}`;
    if (!seen.has(key)) {
      seen.add(key);
      items.push({ label, value: text });
    }
  });

  return items.slice(0, 5);
}

/**
 * Automatically extracts rendered KPI summary cards from the DOM section container.
 */
export function extractCardsFromContainer(container: HTMLElement | null): ExportMetricCard[] {
  if (!container) return [];
  const controlBar = container.querySelector<HTMLElement>(
    'section[aria-label*="filter" i], section[aria-label*="control" i], section[aria-label*="تصفية"], section[aria-label*="فلاتر"]'
  );

  // Locate grid containers inside this section (excluding charts & tables)
  const grids = Array.from(container.querySelectorAll<HTMLElement>('.grid'));
  const cards: ExportMetricCard[] = [];
  const seen = new Set<string>();

  for (const grid of grids) {
    if (controlBar && (controlBar === grid || controlBar.contains(grid))) continue;
    if (grid.querySelector('svg.recharts-surface') || grid.querySelector('table')) continue;

    const children = Array.from(grid.children) as HTMLElement[];
    for (const card of children) {
      if (card.querySelector('svg.recharts-surface') || card.querySelector('table')) continue;
      if (card.querySelector('select') || card.querySelector('input')) continue;

      const textNodes = Array.from(
        card.querySelectorAll<HTMLElement>('p, h3, h4, span')
      )
        .map((el) => {
          // Ignore elements that wrap other block elements
          if (el.querySelector('p, div, h3, h4')) return null;
          const text = el.textContent?.replace(/\s+/g, ' ').trim() || '';
          if (!text) return null;
          const cls = el.className || '';
          const fontSize = parseFloat(window.getComputedStyle(el).fontSize || '12');
          const fontWeight = parseInt(window.getComputedStyle(el).fontWeight || '400', 10);
          return { text, cls, fontSize, fontWeight };
        })
        .filter((x): x is NonNullable<typeof x> => Boolean(x));

      if (textNodes.length < 2) continue;

      // Primary value usually has the largest font size & bold weight
      let valueIdx = 0;
      let bestScore = -1;
      textNodes.forEach((n, idx) => {
        const score = n.fontSize * 2 + (n.fontWeight >= 600 ? 10 : 0);
        if (score > bestScore) {
          bestScore = score;
          valueIdx = idx;
        }
      });

      const valueItem = textNodes[valueIdx];
      const others = textNodes.filter((_, idx) => idx !== valueIdx);
      const labelItem = others[0];
      if (!labelItem || !valueItem) continue;

      const subtitleItems = others
        .slice(1)
        .map((x) => x.text)
        .filter((t) => t !== labelItem.text && t !== valueItem.text);

      const dedupKey = `${labelItem.text}::${valueItem.text}`;
      if (seen.has(dedupKey)) continue;
      seen.add(dedupKey);

      cards.push({
        label: labelItem.text,
        value: valueItem.text,
        subtitle: subtitleItems.slice(0, 2).join(' · ') || undefined,
      });
    }

    if (cards.length > 0) break;
  }

  return cards;
}

/**
 * Clones a Recharts <svg> with inlined computed styles and rasterizes it onto a 2x HiDPI PNG
 * so it embeds cleanly into PDF pages with zero cross-browser SVG clipping quirks.
 */
async function rasterizeSvgToPng(svgEl: SVGSVGElement): Promise<{ dataUrl: string; aspectRatio: number } | null> {
  const rect = svgEl.getBoundingClientRect();
  const width = Math.round(rect.width || Number(svgEl.getAttribute('width')) || 520);
  const height = Math.round(rect.height || Number(svgEl.getAttribute('height')) || 260);
  if (width < 40 || height < 40) return null;

  const clone = svgEl.cloneNode(true) as SVGSVGElement;
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttribute('xmlns:xlink', 'http://www.w3.org/1999/xlink');
  clone.setAttribute('width', String(width));
  clone.setAttribute('height', String(height));
  if (!clone.getAttribute('viewBox')) {
    clone.setAttribute('viewBox', `0 0 ${width} ${height}`);
  }

  // Inline key computed styles from source nodes onto cloned nodes
  const srcNodes = svgEl.querySelectorAll('*');
  const dstNodes = clone.querySelectorAll('*');
  const styleProps = [
    'fill',
    'fill-opacity',
    'stroke',
    'stroke-width',
    'stroke-dasharray',
    'stroke-opacity',
    'opacity',
    'font-size',
    'font-weight',
    'text-anchor',
    'dominant-baseline',
  ] as const;

  for (let i = 0; i < srcNodes.length && i < dstNodes.length; i++) {
    const cs = window.getComputedStyle(srcNodes[i]);
    const dst = dstNodes[i] as SVGElement;
    for (const prop of styleProps) {
      const val = cs.getPropertyValue(prop);
      if (val && val !== 'none' && val !== 'normal') {
        dst.style.setProperty(prop, val);
      } else if (prop === 'fill' && val === 'none') {
        dst.style.setProperty('fill', 'none');
      }
    }
    if (dst.tagName.toLowerCase() === 'text' || dst.tagName.toLowerCase() === 'tspan') {
      dst.style.setProperty(
        'font-family',
        'Segoe UI, Tahoma, Arial, sans-serif'
      );
    }
  }

  const serializer = new XMLSerializer();
  const svgString = serializer.serializeToString(clone);
  const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
  const blobUrl = URL.createObjectURL(svgBlob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = (err) => reject(err);
      image.src = blobUrl;
    });

    const scale = 2;
    const canvas = document.createElement('canvas');
    canvas.width = width * scale;
    canvas.height = height * scale;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.scale(scale, scale);
    ctx.drawImage(img, 0, 0, width, height);

    return {
      dataUrl: canvas.toDataURL('image/png'),
      aspectRatio: width / height,
    };
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(blobUrl);
  }
}

/**
 * Captures all rendered Recharts figures inside a section container with their titles & subtitles.
 */
export async function captureChartsFromContainer(
  container: HTMLElement | null
): Promise<ExportCapturedChart[]> {
  if (!container) return [];
  const svgNodes = Array.from(
    container.querySelectorAll<SVGSVGElement>('svg.recharts-surface')
  ).filter((svg) => {
    const r = svg.getBoundingClientRect();
    return r.width >= 120 && r.height >= 70;
  });

  const captured: ExportCapturedChart[] = [];

  for (let i = 0; i < svgNodes.length; i++) {
    const svg = svgNodes[i];
    const cardRoot =
      svg.closest<HTMLElement>('[class*="rounded-card"], article, .shadow-card') ||
      svg.parentElement?.parentElement;

    const headingEl = cardRoot?.querySelector<HTMLElement>('h2, h3, h4');
    const title = headingEl?.textContent?.replace(/\s+/g, ' ').trim() || `Figure ${i + 1}`;
    const subtitleEl = headingEl?.nextElementSibling as HTMLElement | null;
    const subtitle =
      subtitleEl && subtitleEl.tagName.toLowerCase() === 'p'
        ? subtitleEl.textContent?.replace(/\s+/g, ' ').trim() || undefined
        : undefined;

    const png = await rasterizeSvgToPng(svg);
    if (png) {
      captured.push({
        title,
        subtitle,
        imageDataUrl: png.dataUrl,
        aspectRatio: png.aspectRatio,
      });
    }
  }

  return captured;
}

// =============================================================================
// 1. EXCEL SPREADSHEETML (.xls) EXPORTER — AUTO-FIT, CENTERED, RTL/LTR
// =============================================================================

function exportStyledExcel(payload: ExportReportPayload): void {
  const {
    title,
    subtitle,
    sectionKind,
    filenameBase,
    lang,
    metadata = [],
    cards = [],
    columns = [],
    rows = [],
  } = payload;

  const isAr = lang === 'ar';
  const brandName = DICTIONARY[lang].brand.name;
  const brandSub = DICTIONARY[lang].brand.subtitle;
  const sectionLabel = getSectionLabel(sectionKind, lang);
  const generatedAt = formatGeneratedTimestamp(lang);

  const hasTable = columns.length > 0 && rows.length > 0;
  const effectiveCols = hasTable
    ? columns
    : cards.length > 0
      ? isAr
        ? ['المؤشر', 'القيمة', 'التفاصيل']
        : ['Metric', 'Value', 'Details']
      : [isAr ? 'البيان' : 'Item', isAr ? 'القيمة' : 'Value'];

  const effectiveRows: Array<Array<string | number>> = hasTable
    ? rows
    : cards.map((c) => [c.label, c.value, c.subtitle || c.badge || '—']);

  const colCount = Math.max(effectiveCols.length, 3);
  const mergeAcross = colCount - 1;
  const metrics = computeAutoFitMetrics(effectiveCols, effectiveRows);

  // Pad widths if effectiveCols < colCount
  const colWidths = [...metrics.excelPointWidths];
  while (colWidths.length < colCount) {
    colWidths.push(110);
  }

  // If cards exist AND a full table also exists, ensure first 3 columns comfortably fit KPI cards
  if (hasTable && cards.length > 0) {
    cards.forEach((c) => {
      colWidths[0] = Math.max(colWidths[0], Math.min(240, Math.round(measureVisualLength(c.label) * 7 + 28)));
      colWidths[1] = Math.max(colWidths[1], Math.min(200, Math.round(measureVisualLength(c.value) * 7 + 28)));
      if (colWidths[2] !== undefined && c.subtitle) {
        colWidths[2] = Math.max(
          colWidths[2],
          Math.min(260, Math.round(measureVisualLength(c.subtitle) * 7 + 28))
        );
      }
    });
  }

  const sheetName = (title || 'Report')
    .replace(/[\\/?*[\]:]/g, ' ')
    .trim()
    .slice(0, 31) || 'Report';

  const xmlRows: string[] = [];

  // Row 1: Brand Title Banner
  xmlRows.push(`
    <Row ss:Height="34">
      <Cell ss:MergeAcross="${mergeAcross}" ss:StyleID="BrandBanner">
        <Data ss:Type="String">${escapeXml(`${brandName} — ${brandSub}`)}</Data>
      </Cell>
    </Row>`);

  // Row 2: Report Title & Section
  xmlRows.push(`
    <Row ss:Height="28">
      <Cell ss:MergeAcross="${mergeAcross}" ss:StyleID="ReportTitle">
        <Data ss:Type="String">${escapeXml(`${title}  ·  ${sectionLabel}`)}</Data>
      </Cell>
    </Row>`);

  // Optional Subtitle Row
  if (subtitle) {
    xmlRows.push(`
      <Row ss:Height="22">
        <Cell ss:MergeAcross="${mergeAcross}" ss:StyleID="SubtitleRow">
          <Data ss:Type="String">${escapeXml(subtitle)}</Data>
        </Cell>
      </Row>`);
  }

  // Metadata + Timestamp Bar
  const metaPairs: ExportMetaItem[] = [
    ...metadata,
    {
      label: isAr ? 'عدد السجلات' : 'Records',
      value: String(hasTable ? rows.length : cards.length),
    },
    {
      label: isAr ? 'تاريخ التصدير' : 'Generated',
      value: generatedAt,
    },
  ];
  const metaSummary = metaPairs.map((m) => `${m.label}: ${m.value}`).join('   |   ');
  xmlRows.push(`
    <Row ss:Height="24">
      <Cell ss:MergeAcross="${mergeAcross}" ss:StyleID="MetaBar">
        <Data ss:Type="String">${escapeXml(metaSummary)}</Data>
      </Cell>
    </Row>`);

  // Spacer row
  xmlRows.push('<Row ss:Height="10"></Row>');

  // If exporting both Cards + Table, add a clean centered KPI Summary Block first
  if (hasTable && cards.length > 0) {
    xmlRows.push(`
      <Row ss:Height="24">
        <Cell ss:MergeAcross="${mergeAcross}" ss:StyleID="SectionHeader">
          <Data ss:Type="String">${escapeXml(isAr ? 'ملخص المؤشرات الرئيسية' : 'Key Summary Metrics')}</Data>
        </Cell>
      </Row>`);

    const kpiHeaders = isAr
      ? ['المؤشر', 'القيمة', 'التفاصيل']
      : ['Metric', 'Value', 'Details'];
    const lastSpan = Math.max(0, colCount - 3);
    xmlRows.push(`
      <Row ss:Height="24">
        <Cell ss:StyleID="TableHeader"><Data ss:Type="String">${escapeXml(kpiHeaders[0])}</Data></Cell>
        <Cell ss:StyleID="TableHeader"><Data ss:Type="String">${escapeXml(kpiHeaders[1])}</Data></Cell>
        <Cell${lastSpan > 0 ? ` ss:MergeAcross="${lastSpan}"` : ''} ss:StyleID="TableHeader"><Data ss:Type="String">${escapeXml(kpiHeaders[2])}</Data></Cell>
      </Row>`);

    cards.forEach((card, idx) => {
      const styleId = idx % 2 === 0 ? 'CellEven' : 'CellOdd';
      const valStyleId = idx % 2 === 0 ? 'CellBoldEven' : 'CellBoldOdd';
      xmlRows.push(`
        <Row ss:Height="22">
          <Cell ss:StyleID="${styleId}"><Data ss:Type="String">${escapeXml(card.label)}</Data></Cell>
          <Cell ss:StyleID="${valStyleId}"><Data ss:Type="String">${escapeXml(card.value)}</Data></Cell>
          <Cell${lastSpan > 0 ? ` ss:MergeAcross="${lastSpan}"` : ''} ss:StyleID="${styleId}"><Data ss:Type="String">${escapeXml(card.subtitle || card.badge || '—')}</Data></Cell>
        </Row>`);
    });

    xmlRows.push('<Row ss:Height="12"></Row>');
  }

  // Main Table Header
  if (hasTable) {
    xmlRows.push(`
      <Row ss:Height="24">
        <Cell ss:MergeAcross="${mergeAcross}" ss:StyleID="SectionHeader">
          <Data ss:Type="String">${escapeXml(sectionLabel)}</Data>
        </Cell>
      </Row>`);
  }

  const headerCells = effectiveCols
    .map(
      (h) =>
        `<Cell ss:StyleID="TableHeader"><Data ss:Type="String">${escapeXml(h)}</Data></Cell>`
    )
    .join('');
  xmlRows.push(`<Row ss:Height="28">${headerCells}</Row>`);

  // Main Table Data Rows
  effectiveRows.forEach((row, rowIdx) => {
    const styleId = rowIdx % 2 === 0 ? 'CellEven' : 'CellOdd';
    let maxLines = 1;
    const cellsXml = effectiveCols
      .map((_, colIdx) => {
        const raw = row[colIdx];
        const str = raw === null || raw === undefined || raw === '' ? '—' : String(raw);
        const colChars = Math.max(8, Math.floor((colWidths[colIdx] - 18) / 6.5));
        const estLines = Math.max(
          str.split(/\r?\n/).length,
          Math.ceil(measureVisualLength(str) / colChars)
        );
        if (estLines > maxLines) maxLines = estLines;
        const isPureNumber =
          typeof raw === 'number' && Number.isFinite(raw);
        if (isPureNumber) {
          return `<Cell ss:StyleID="${styleId}"><Data ss:Type="Number">${raw}</Data></Cell>`;
        }
        return `<Cell ss:StyleID="${styleId}"><Data ss:Type="String">${escapeXml(str)}</Data></Cell>`;
      })
      .join('');
    const rowHeight = Math.min(72, Math.max(22, maxLines * 16 + 6));
    xmlRows.push(`<Row ss:Height="${rowHeight}">${cellsXml}</Row>`);
  });

  const colDefs = colWidths
    .map((w) => `<Column ss:AutoFitWidth="0" ss:Width="${w}"/>`)
    .join('\n      ');

  const fontName = isAr ? 'Arial' : 'Calibri';

  const workbookXml = `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
  xmlns:o="urn:schemas-microsoft-com:office:office"
  xmlns:x="urn:schemas-microsoft-com:office:excel"
  xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"
  xmlns:html="http://www.w3.org/TR/REC-html40">
  <DocumentProperties xmlns="urn:schemas-microsoft-com:office:office">
    <Title>${escapeXml(title)}</Title>
    <Author>${escapeXml(brandName)}</Author>
    <Company>${escapeXml(brandName)}</Company>
  </DocumentProperties>
  <Styles>
    <Style ss:ID="Default" ss:Name="Normal">
      <Alignment ss:Horizontal="Center" ss:Vertical="Center" ss:WrapText="1"/>
      <Font ss:FontName="${fontName}" ss:Size="10" ss:Color="#14213D"/>
    </Style>
    <Style ss:ID="BrandBanner">
      <Alignment ss:Horizontal="Center" ss:Vertical="Center" ss:WrapText="1"/>
      <Font ss:FontName="${fontName}" ss:Size="14" ss:Bold="1" ss:Color="#FFFFFF"/>
      <Interior ss:Color="#14213D" ss:Pattern="Solid"/>
    </Style>
    <Style ss:ID="ReportTitle">
      <Alignment ss:Horizontal="Center" ss:Vertical="Center" ss:WrapText="1"/>
      <Font ss:FontName="${fontName}" ss:Size="12" ss:Bold="1" ss:Color="#FFFFFF"/>
      <Interior ss:Color="#2A7EBD" ss:Pattern="Solid"/>
    </Style>
    <Style ss:ID="SubtitleRow">
      <Alignment ss:Horizontal="Center" ss:Vertical="Center" ss:WrapText="1"/>
      <Font ss:FontName="${fontName}" ss:Size="10" ss:Color="#334155"/>
      <Interior ss:Color="#EFF6FF" ss:Pattern="Solid"/>
    </Style>
    <Style ss:ID="MetaBar">
      <Alignment ss:Horizontal="Center" ss:Vertical="Center" ss:WrapText="1"/>
      <Font ss:FontName="${fontName}" ss:Size="9.5" ss:Bold="1" ss:Color="#1E3A5F"/>
      <Interior ss:Color="#F1F5F9" ss:Pattern="Solid"/>
      <Borders>
        <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/>
      </Borders>
    </Style>
    <Style ss:ID="SectionHeader">
      <Alignment ss:Horizontal="Center" ss:Vertical="Center" ss:WrapText="1"/>
      <Font ss:FontName="${fontName}" ss:Size="10.5" ss:Bold="1" ss:Color="#14213D"/>
      <Interior ss:Color="#E2ECF7" ss:Pattern="Solid"/>
      <Borders>
        <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#94A3B8"/>
      </Borders>
    </Style>
    <Style ss:ID="TableHeader">
      <Alignment ss:Horizontal="Center" ss:Vertical="Center" ss:WrapText="1"/>
      <Font ss:FontName="${fontName}" ss:Size="10" ss:Bold="1" ss:Color="#FFFFFF"/>
      <Interior ss:Color="#1B365D" ss:Pattern="Solid"/>
      <Borders>
        <Border ss:Position="Top" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#14213D"/>
        <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#14213D"/>
        <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#3B5B8A"/>
        <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#3B5B8A"/>
      </Borders>
    </Style>
    <Style ss:ID="CellEven">
      <Alignment ss:Horizontal="Center" ss:Vertical="Center" ss:WrapText="1"/>
      <Font ss:FontName="${fontName}" ss:Size="10" ss:Color="#14213D"/>
      <Interior ss:Color="#FFFFFF" ss:Pattern="Solid"/>
      <Borders>
        <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#DCE4EE"/>
        <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
        <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
      </Borders>
    </Style>
    <Style ss:ID="CellOdd">
      <Alignment ss:Horizontal="Center" ss:Vertical="Center" ss:WrapText="1"/>
      <Font ss:FontName="${fontName}" ss:Size="10" ss:Color="#14213D"/>
      <Interior ss:Color="#F8FAFC" ss:Pattern="Solid"/>
      <Borders>
        <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#DCE4EE"/>
        <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
        <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
      </Borders>
    </Style>
    <Style ss:ID="CellBoldEven">
      <Alignment ss:Horizontal="Center" ss:Vertical="Center" ss:WrapText="1"/>
      <Font ss:FontName="${fontName}" ss:Size="10" ss:Bold="1" ss:Color="#1E5D94"/>
      <Interior ss:Color="#FFFFFF" ss:Pattern="Solid"/>
      <Borders>
        <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#DCE4EE"/>
        <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
        <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
      </Borders>
    </Style>
    <Style ss:ID="CellBoldOdd">
      <Alignment ss:Horizontal="Center" ss:Vertical="Center" ss:WrapText="1"/>
      <Font ss:FontName="${fontName}" ss:Size="10" ss:Bold="1" ss:Color="#1E5D94"/>
      <Interior ss:Color="#F8FAFC" ss:Pattern="Solid"/>
      <Borders>
        <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#DCE4EE"/>
        <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
        <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
      </Borders>
    </Style>
  </Styles>
  <Worksheet ss:Name="${escapeXml(sheetName)}">
    <Table>
      ${colDefs}
      ${xmlRows.join('\n')}
    </Table>
    <WorksheetOptions xmlns="urn:schemas-microsoft-com:office:excel">
      ${isAr ? '<DisplayRightToLeft/>' : ''}
      <PageSetup>
        <Layout x:Orientation="${colCount >= 6 ? 'Landscape' : 'Portrait'}" x:CenterHorizontal="1"/>
      </PageSetup>
      <FitToPage/>
      <Print>
        <FitWidth>1</FitWidth>
        <FitHeight>0</FitHeight>
      </Print>
    </WorksheetOptions>
  </Worksheet>
</Workbook>`;

  const blob = new Blob([`\uFEFF${workbookXml}`], {
    type: 'application/vnd.ms-excel;charset=utf-8;',
  });
  triggerBlobDownload(blob, buildDatedFilename(filenameBase, 'xls'));
}

// =============================================================================
// 2. CLEAN UTF-8 CSV & JSON EXPORTERS
// =============================================================================

function exportCleanCsv(payload: ExportReportPayload): void {
  const {
    title,
    sectionKind,
    filenameBase,
    lang,
    metadata = [],
    cards = [],
    columns = [],
    rows = [],
  } = payload;
  const isAr = lang === 'ar';
  const { csvIncludeBom } = useSettingsStore.getState();

  const lines: string[] = [];
  lines.push(
    `${escapeCsvValue(DICTIONARY[lang].brand.name)},${escapeCsvValue(`${title} — ${getSectionLabel(sectionKind, lang)}`)}`
  );
  lines.push(
    `${escapeCsvValue(isAr ? 'تاريخ التصدير' : 'Generated At')},${escapeCsvValue(formatGeneratedTimestamp(lang))}`
  );
  metadata.forEach((m) => {
    lines.push(`${escapeCsvValue(m.label)},${escapeCsvValue(m.value)}`);
  });
  lines.push('');

  if (cards.length > 0 && (sectionKind === 'cards' || columns.length === 0)) {
    lines.push(
      isAr ? 'المؤشر,القيمة,التفاصيل' : 'Metric,Value,Details'
    );
    cards.forEach((c) => {
      lines.push(
        [
          escapeCsvValue(c.label),
          escapeCsvValue(c.value),
          escapeCsvValue(c.subtitle || c.badge || ''),
        ].join(',')
      );
    });
    if (columns.length > 0 && rows.length > 0) {
      lines.push('');
    }
  }

  if (columns.length > 0 && rows.length > 0) {
    lines.push(columns.map(escapeCsvValue).join(','));
    rows.forEach((r) => {
      lines.push(columns.map((_, idx) => escapeCsvValue(r[idx] ?? '')).join(','));
    });
  }

  const body = lines.join('\n');
  // Always prepend UTF-8 BOM for Arabic so Excel never garbles Arabic characters
  const content = isAr || csvIncludeBom ? `\uFEFF${body}` : body;
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  triggerBlobDownload(blob, buildDatedFilename(filenameBase, 'csv'));
}

function exportCleanJson(payload: ExportReportPayload): void {
  const {
    title,
    subtitle,
    sectionKind,
    filenameBase,
    lang,
    metadata = [],
    cards = [],
    columns = [],
    rows = [],
    rawRecords,
  } = payload;

  const structuredRows =
    rawRecords && rawRecords.length > 0
      ? rawRecords
      : rows.map((r) => {
          const obj: Record<string, string | number> = {};
          columns.forEach((col, i) => {
            obj[col] = r[i] ?? '';
          });
          return obj;
        });

  const doc = {
    brand: DICTIONARY[lang].brand.name,
    reportTitle: title,
    subtitle: subtitle || undefined,
    section: getSectionLabel(sectionKind, lang),
    language: lang,
    generatedAt: formatGeneratedTimestamp(lang),
    metadata,
    ...(cards.length > 0 ? { summaryCards: cards } : {}),
    recordCount: structuredRows.length,
    records: structuredRows,
  };

  const blob = new Blob([JSON.stringify(doc, null, 2)], {
    type: 'application/json;charset=utf-8;',
  });
  triggerBlobDownload(blob, buildDatedFilename(filenameBase, 'json'));
}

// =============================================================================
// 3. NATIVE-SHAPED BILINGUAL PDF 1.4 GENERATOR (ZERO EXTERNAL DEPS)
// =============================================================================

interface PdfPageImage {
  jpegBytes: Uint8Array;
  pixelWidth: number;
  pixelHeight: number;
  ptWidth: number;
  ptHeight: number;
}

function dataUrlToBytes(dataUrl: string): Uint8Array {
  const base64 = dataUrl.split(',')[1] || '';
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Packs an array of high-DPI JPEG page images into a spec-compliant multi-page PDF 1.4 binary.
 */
function buildPdfFromJpegPages(pages: PdfPageImage[]): Blob {
  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  let offset = 0;
  const xrefOffsets: number[] = [0]; // object 0 is free

  const writeStr = (s: string) => {
    const bytes = encoder.encode(s);
    chunks.push(bytes);
    offset += bytes.length;
  };
  const writeBytes = (b: Uint8Array) => {
    chunks.push(b);
    offset += b.length;
  };

  writeStr('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');

  // Object numbering:
  // 1 = Catalog, 2 = Pages
  // For page i (0-based):
  //   imgObj = 3 + i * 3
  //   contentObj = 4 + i * 3
  //   pageObj = 5 + i * 3
  const pageObjIds = pages.map((_, i) => 5 + i * 3);

  // Obj 1: Catalog
  xrefOffsets.push(offset);
  writeStr('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  // Obj 2: Pages
  xrefOffsets.push(offset);
  writeStr(
    `2 0 obj\n<< /Type /Pages /Kids [${pageObjIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pages.length} >>\nendobj\n`
  );

  pages.forEach((pg, i) => {
    const imgObj = 3 + i * 3;
    const contentObj = 4 + i * 3;
    const pageObj = 5 + i * 3;
    const imgName = `/Im${i}`;

    // Image XObject
    xrefOffsets.push(offset);
    writeStr(
      `${imgObj} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${pg.pixelWidth} /Height ${pg.pixelHeight} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${pg.jpegBytes.length} >>\nstream\n`
    );
    writeBytes(pg.jpegBytes);
    writeStr('\nendstream\nendobj\n');

    // Content stream drawing full-bleed A4 page image
    const streamStr = `q\n${pg.ptWidth.toFixed(2)} 0 0 ${pg.ptHeight.toFixed(2)} 0 0 cm\n${imgName} Do\nQ\n`;
    const streamBytes = encoder.encode(streamStr);
    xrefOffsets.push(offset);
    writeStr(`${contentObj} 0 obj\n<< /Length ${streamBytes.length} >>\nstream\n`);
    writeBytes(streamBytes);
    writeStr('endstream\nendobj\n');

    // Page object
    xrefOffsets.push(offset);
    writeStr(
      `${pageObj} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pg.ptWidth.toFixed(2)} ${pg.ptHeight.toFixed(2)}] /Resources << /XObject << ${imgName} ${imgObj} 0 R >> >> /Contents ${contentObj} 0 R >>\nendobj\n`
    );
  });

  const xrefStart = offset;
  const totalObjects = xrefOffsets.length;
  writeStr(`xref\n0 ${totalObjects}\n`);
  writeStr('0000000000 65535 f \n');
  for (let id = 1; id < totalObjects; id++) {
    writeStr(`${String(xrefOffsets[id]).padStart(10, '0')} 00000 n \n`);
  }

  writeStr(
    `trailer\n<< /Size ${totalObjects} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`
  );

  return new Blob(chunks as BlobPart[], { type: 'application/pdf' });
}

/**
 * Renders a self-contained XHTML page via <svg><foreignObject> onto a 2x HiDPI <canvas>.
 * Uses the browser's native text shaping engine (HarfBuzz) so Arabic RTL ligatures,
 * mixed numbers, centered grids, and Fox branding render with 100% fidelity.
 */
async function renderXhtmlPageToJpeg(
  pageXhtml: string,
  pageWidthPx: number,
  pageHeightPx: number,
  ptWidth: number,
  ptHeight: number
): Promise<PdfPageImage> {
  const svgDoc = `<svg xmlns="http://www.w3.org/2000/svg" width="${pageWidthPx}" height="${pageHeightPx}" viewBox="0 0 ${pageWidthPx} ${pageHeightPx}"><foreignObject x="0" y="0" width="100%" height="100%"><div xmlns="http://www.w3.org/1999/xhtml" style="width:${pageWidthPx}px;height:${pageHeightPx}px;margin:0;padding:0;box-sizing:border-box;background:#FFFFFF;overflow:hidden;">${pageXhtml}</div></foreignObject></svg>`;

  const dataUri = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgDoc)}`;

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = (err) => reject(err);
    image.src = dataUri;
  });

  const scale = 2;
  const canvas = document.createElement('canvas');
  canvas.width = pageWidthPx * scale;
  canvas.height = pageHeightPx * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Unable to acquire 2D canvas context');
  }

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.scale(scale, scale);
  ctx.drawImage(img, 0, 0, pageWidthPx, pageHeightPx);

  const jpegDataUrl = canvas.toDataURL('image/jpeg', 0.93);
  return {
    jpegBytes: dataUrlToBytes(jpegDataUrl),
    pixelWidth: canvas.width,
    pixelHeight: canvas.height,
    ptWidth,
    ptHeight,
  };
}

function buildBrandHeaderXhtml(opts: {
  logoDataUrl: string | null;
  brandName: string;
  brandSub: string;
  title: string;
  sectionLabel: string;
  subtitle?: string;
  metadata: ExportMetaItem[];
  generatedAt: string;
  isAr: boolean;
  compact: boolean;
}): string {
  const {
    logoDataUrl,
    brandName,
    brandSub,
    title,
    sectionLabel,
    subtitle,
    metadata,
    generatedAt,
    isAr,
    compact,
  } = opts;
  const dir = isAr ? 'rtl' : 'ltr';

  const logoBlock = logoDataUrl
    ? `<div style="width:${compact ? 56 : 74}px;height:${compact ? 38 : 50}px;border-radius:10px;border:1px solid #DCE4EE;background:#FFFFFF;display:flex;align-items:center;justify-content:center;padding:4px;box-sizing:border-box;flex-shrink:0;"><img src="${logoDataUrl}" alt="${escapeXml(brandName)}" style="max-width:100%;max-height:100%;object-fit:contain;display:block;" /></div>`
    : `<div style="width:${compact ? 48 : 64}px;height:${compact ? 36 : 46}px;border-radius:10px;background:#14213D;color:#FFFFFF;font-weight:700;font-size:14px;display:flex;align-items:center;justify-content:center;flex-shrink:0;">FOX</div>`;

  if (compact) {
    return `
      <div dir="${dir}" style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding-bottom:10px;border-bottom:2px solid #2A7EBD;margin-bottom:14px;">
        ${logoBlock}
        <div style="flex:1;text-align:center;">
          <div style="font-size:14px;font-weight:700;color:#14213D;line-height:1.3;">${escapeXml(title)}</div>
          <div style="font-size:10.5px;color:#4A5872;margin-top:2px;">${escapeXml(`${brandName} · ${sectionLabel}`)}</div>
        </div>
        <div style="width:56px;text-align:center;font-size:9.5px;color:#64748B;">${escapeXml(TODAY)}</div>
      </div>`;
  }

  const metaPills = metadata
    .map(
      (m) =>
        `<span style="display:inline-flex;align-items:center;gap:4px;background:#F1F5F9;border:1px solid #DCE4EE;border-radius:999px;padding:3px 10px;font-size:10px;color:#1E3A5F;line-height:1.3;"><strong style="font-weight:700;color:#14213D;">${escapeXml(m.label)}:</strong> <span>${escapeXml(m.value)}</span></span>`
    )
    .join('');

  return `
    <div dir="${dir}" style="margin-bottom:16px;">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:16px;padding:12px 16px;background:#F8FAFC;border:1px solid #DCE4EE;border-radius:14px;">
        ${logoBlock}
        <div style="flex:1;text-align:center;">
          <div style="font-size:11px;font-weight:700;color:#2A7EBD;letter-spacing:0;">${escapeXml(`${brandName} · ${brandSub}`)}</div>
          <div style="font-size:19px;font-weight:800;color:#14213D;margin-top:3px;line-height:1.25;">${escapeXml(title)}</div>
          <div style="display:inline-block;margin-top:5px;padding:2px 12px;border-radius:999px;background:#E6F2FA;color:#1E5D94;font-size:10.5px;font-weight:700;">${escapeXml(sectionLabel)}</div>
          ${subtitle ? `<div style="font-size:10px;color:#4A5872;margin-top:5px;line-height:1.4;">${escapeXml(subtitle)}</div>` : ''}
        </div>
        <div style="min-width:96px;text-align:center;font-size:9.5px;color:#4A5872;line-height:1.45;">
          <div style="font-weight:700;color:#14213D;">${escapeXml(isAr ? 'تاريخ التقرير' : 'Generated')}</div>
          <div style="margin-top:2px;">${escapeXml(generatedAt)}</div>
        </div>
      </div>
      <div style="height:3px;border-radius:999px;background:linear-gradient(90deg,#14213D 0%,#2A7EBD 55%,#48B0B8 100%);margin-top:8px;"></div>
      ${
        metaPills
          ? `<div style="display:flex;flex-wrap:wrap;justify-content:center;gap:6px;margin-top:10px;">${metaPills}</div>`
          : ''
      }
    </div>`;
}

function buildFooterXhtml(opts: {
  brandName: string;
  pageNumber: number;
  totalPages: number;
  generatedAt: string;
  isAr: boolean;
}): string {
  const { brandName, pageNumber, totalPages, generatedAt, isAr } = opts;
  const pageLabel = isAr
    ? `صفحة ${pageNumber} من ${totalPages}`
    : `Page ${pageNumber} of ${totalPages}`;
  const serviceLabel = isAr
    ? `${brandName} · مراقبة الوقود الذكية`
    : `${brandName} · Intelligent Fuel Monitoring`;

  return `
    <div dir="${isAr ? 'rtl' : 'ltr'}" style="margin-top:auto;padding-top:8px;border-top:1px solid #DCE4EE;display:flex;align-items:center;justify-content:space-between;font-size:9.5px;color:#64748B;">
      <span>${escapeXml(serviceLabel)}</span>
      <span style="font-weight:700;color:#14213D;">${escapeXml(pageLabel)}</span>
      <span>${escapeXml(generatedAt)}</span>
    </div>`;
}

function buildCardsGridXhtml(cards: ExportMetricCard[], isAr: boolean, colsPerRow: number): string {
  const cardsHtml = cards
    .map(
      (c) => `
      <div style="background:#FFFFFF;border:1px solid #DCE4EE;border-top:3px solid #2A7EBD;border-radius:11px;padding:11px 10px;text-align:center;box-sizing:border-box;display:flex;flex-direction:column;justify-content:center;align-items:center;">
        <div style="font-size:10px;font-weight:700;color:#4A5872;line-height:1.35;">${escapeXml(c.label)}</div>
        <div style="font-size:16px;font-weight:800;color:#14213D;margin-top:5px;line-height:1.25;">${escapeXml(c.value)}</div>
        ${
          c.subtitle || c.badge
            ? `<div style="font-size:9px;color:#64748B;margin-top:4px;line-height:1.35;">${escapeXml(c.subtitle || c.badge || '')}</div>`
            : ''
        }
      </div>`
    )
    .join('');

  return `
    <div dir="${isAr ? 'rtl' : 'ltr'}" style="margin-bottom:14px;">
      <div style="text-align:center;font-size:11.5px;font-weight:700;color:#14213D;background:#EDF4FB;border:1px solid #D3E3F5;border-radius:8px;padding:5px 10px;margin-bottom:10px;">
        ${escapeXml(isAr ? 'بطاقات الملخص والمؤشرات الرئيسية' : 'Summary KPI Cards')}
      </div>
      <div style="display:grid;grid-template-columns:repeat(${colsPerRow},minmax(0,1fr));gap:9px;">
        ${cardsHtml}
      </div>
    </div>`;
}

function buildChartsGridXhtml(
  charts: ExportCapturedChart[],
  isAr: boolean,
  colsPerRow: number,
  maxImgHeightPx: number
): string {
  const html = charts
    .map(
      (ch) => `
      <div style="background:#FFFFFF;border:1px solid #DCE4EE;border-radius:12px;padding:10px 12px;text-align:center;box-sizing:border-box;display:flex;flex-direction:column;align-items:center;">
        <div style="font-size:11.5px;font-weight:700;color:#14213D;line-height:1.3;">${escapeXml(ch.title)}</div>
        ${
          ch.subtitle
            ? `<div style="font-size:9.5px;color:#64748B;margin-top:2px;line-height:1.3;">${escapeXml(ch.subtitle)}</div>`
            : ''
        }
        <div style="width:100%;margin-top:8px;display:flex;align-items:center;justify-content:center;">
          <img src="${ch.imageDataUrl}" alt="${escapeXml(ch.title)}" style="max-width:100%;max-height:${maxImgHeightPx}px;width:auto;height:auto;object-fit:contain;display:block;border-radius:6px;" />
        </div>
      </div>`
    )
    .join('');

  return `
    <div dir="${isAr ? 'rtl' : 'ltr'}" style="display:grid;grid-template-columns:repeat(${colsPerRow},minmax(0,1fr));gap:12px;margin-bottom:12px;">
      ${html}
    </div>`;
}

function buildTableXhtml(
  columns: string[],
  rows: Array<Array<string | number>>,
  percentWidths: number[],
  isAr: boolean,
  fontSizePx: number
): string {
  const colGroup = percentWidths
    .map((pct) => `<col style="width:${pct}%;" />`)
    .join('');

  const ths = columns
    .map(
      (h) =>
        `<th style="background:#14213D;color:#FFFFFF;font-weight:700;font-size:${fontSizePx}px;padding:7px 5px;text-align:center;vertical-align:middle;border:1px solid #24365B;line-height:1.35;word-break:break-word;">${escapeXml(h)}</th>`
    )
    .join('');

  const trs = rows
    .map((row, idx) => {
      const bg = idx % 2 === 0 ? '#FFFFFF' : '#F8FAFC';
      const tds = columns
        .map((_, cIdx) => {
          const val = row[cIdx];
          const text = val === null || val === undefined || val === '' ? '—' : String(val);
          return `<td style="background:${bg};color:#14213D;font-size:${fontSizePx}px;padding:6px 5px;text-align:center;vertical-align:middle;border:1px solid #DCE4EE;line-height:1.35;word-break:break-word;">${escapeXml(text)}</td>`;
        })
        .join('');
      return `<tr>${tds}</tr>`;
    })
    .join('');

  return `
    <table dir="${isAr ? 'rtl' : 'ltr'}" style="width:100%;border-collapse:collapse;table-layout:fixed;margin-top:4px;">
      <colgroup>${colGroup}</colgroup>
      <thead><tr>${ths}</tr></thead>
      <tbody>${trs}</tbody>
    </table>`;
}

function estimateRowHeightPx(
  row: Array<string | number>,
  colWidthsPx: number[],
  fontSizePx: number
): number {
  let maxLines = 1;
  for (let i = 0; i < colWidthsPx.length; i++) {
    const str = String(row[i] ?? '—');
    const charsPerLine = Math.max(5, Math.floor((colWidthsPx[i] - 10) / (fontSizePx * 0.62)));
    const lines = Math.max(
      str.split(/\r?\n/).length,
      Math.ceil(measureVisualLength(str) / charsPerLine)
    );
    if (lines > maxLines) maxLines = lines;
  }
  return Math.max(24, maxLines * (fontSizePx * 1.38) + 12);
}

function openPrintFallbackWindow(pagesHtml: string[], title: string, isAr: boolean, isLandscape: boolean): void {
  const win = window.open('', '_blank', 'width=1100,height=800');
  if (!win) return;
  const pageRule = isLandscape ? 'A4 landscape' : 'A4 portrait';
  win.document.write(`<!DOCTYPE html>
<html lang="${isAr ? 'ar' : 'en'}" dir="${isAr ? 'rtl' : 'ltr'}">
<head>
  <meta charset="utf-8" />
  <title>${escapeXml(title)}</title>
  <style>
    @page { size: ${pageRule}; margin: 0; }
    body { margin: 0; padding: 0; background: #FFFFFF; font-family: "Cairo", "Rubik", "Segoe UI", Tahoma, Arial, sans-serif; }
    .pdf-page { page-break-after: always; break-after: page; }
    .pdf-page:last-child { page-break-after: auto; break-after: auto; }
  </style>
</head>
<body>
  ${pagesHtml.map((p) => `<div class="pdf-page">${p}</div>`).join('\n')}
  <script>window.onload = function () { setTimeout(function () { window.print(); }, 250); };</script>
</body>
</html>`);
  win.document.close();
}

async function exportStyledPdf(payload: ExportReportPayload): Promise<void> {
  const {
    title,
    subtitle,
    sectionKind,
    filenameBase,
    lang,
    metadata = [],
    cards = [],
    charts = [],
    columns = [],
    rows = [],
  } = payload;

  const isAr = lang === 'ar';
  const brandName = DICTIONARY[lang].brand.name;
  const brandSub = DICTIONARY[lang].brand.subtitle;
  const sectionLabel = getSectionLabel(sectionKind, lang);
  const generatedAt = formatGeneratedTimestamp(lang);
  const logoDataUrl = await getFoxLogoDataUrl();

  const hasTable = columns.length > 0 && rows.length > 0;
  const isLandscape = columns.length >= 6 || charts.length > 0;

  // Exact A4 dimensions at 96 DPI (CSS px) and 72 DPI (PDF pt)
  const pageWidthPx = isLandscape ? 1123 : 794;
  const pageHeightPx = isLandscape ? 794 : 1123;
  const ptWidth = isLandscape ? 841.89 : 595.28;
  const ptHeight = isLandscape ? 595.28 : 841.89;
  const paddingX = 32;
  const paddingY = 26;
  const contentWidthPx = pageWidthPx - paddingX * 2;
  const footerHeightPx = 30;
  const fullHeaderEstPx = 152 + (metadata.length > 0 ? 28 : 0) + (subtitle ? 18 : 0);
  const compactHeaderEstPx = 68;

  const fontFamily = isAr
    ? "'Cairo', 'Segoe UI', 'Tahoma', 'Arial', sans-serif"
    : "'Rubik', 'Segoe UI', 'Arial', sans-serif";

  const pageBodies: string[] = [];

  // Helper to wrap a body block into a full A4 page shell (footer added once totalPages is known)
  const rawPages: Array<{ compactHeader: boolean; body: string }> = [];

  // 1. Cards Section (when exporting Cards or Overview)
  let remainingFirstPageHeight = pageHeightPx - paddingY * 2 - fullHeaderEstPx - footerHeightPx;
  let firstPageBody = '';

  if (cards.length > 0) {
    const colsPerRow = isLandscape ? Math.min(4, Math.max(2, cards.length)) : Math.min(3, Math.max(2, cards.length));
    const cardRows = Math.ceil(cards.length / colsPerRow);
    const cardsBlockHeight = 42 + cardRows * 92;

    if (cardsBlockHeight <= remainingFirstPageHeight) {
      firstPageBody += buildCardsGridXhtml(cards, isAr, colsPerRow);
      remainingFirstPageHeight -= cardsBlockHeight + 10;
    } else {
      // Paginate cards cleanly across pages
      const cardsPerPage = colsPerRow * (isLandscape ? 4 : 6);
      for (let i = 0; i < cards.length; i += cardsPerPage) {
        const slice = cards.slice(i, i + cardsPerPage);
        rawPages.push({
          compactHeader: rawPages.length > 0,
          body: buildCardsGridXhtml(slice, isAr, colsPerRow),
        });
      }
      remainingFirstPageHeight = 0;
    }
  }

  // 2. Charts / Figures Section (paginated cleanly — never splits a chart!)
  if (charts.length > 0) {
    const colsPerRow = charts.length === 1 ? 1 : 2;
    const chartsPerPage = colsPerRow === 1 ? 2 : 4;
    const maxImgHeightPx = colsPerRow === 1 ? 260 : 210;

    if (firstPageBody) {
      rawPages.push({ compactHeader: false, body: firstPageBody });
      firstPageBody = '';
      remainingFirstPageHeight = 0;
    }

    for (let i = 0; i < charts.length; i += chartsPerPage) {
      const slice = charts.slice(i, i + chartsPerPage);
      const isFirst = rawPages.length === 0;
      const chartMaxH = isFirst && slice.length > 2 ? 185 : maxImgHeightPx;
      rawPages.push({
        compactHeader: !isFirst,
        body: buildChartsGridXhtml(slice, isAr, colsPerRow, chartMaxH),
      });
    }
  }

  // 3. Data Table Section (auto-fitted, centered, paginated with repeated headers!)
  if (hasTable) {
    const autoFit = computeAutoFitMetrics(columns, rows);
    const colWidthsPx = autoFit.pdfPercentWidths.map((pct) => (pct / 100) * contentWidthPx);
    const fontSizePx =
      columns.length >= 11 ? 8.5 : columns.length >= 9 ? 9.2 : columns.length >= 7 ? 9.8 : 10.5;
    const theadHeightPx = 38;

    let cursor = 0;

    // Can we start the table on the remaining space of page 1?
    if (firstPageBody && remainingFirstPageHeight >= 150) {
      let used = theadHeightPx + 14;
      const pageRows: Array<Array<string | number>> = [];
      while (cursor < rows.length) {
        const rh = estimateRowHeightPx(rows[cursor], colWidthsPx, fontSizePx);
        if (pageRows.length > 0 && used + rh > remainingFirstPageHeight) break;
        pageRows.push(rows[cursor]);
        used += rh;
        cursor++;
      }
      firstPageBody += buildTableXhtml(columns, pageRows, autoFit.pdfPercentWidths, isAr, fontSizePx);
      rawPages.push({ compactHeader: false, body: firstPageBody });
      firstPageBody = '';
    } else if (firstPageBody) {
      rawPages.push({ compactHeader: false, body: firstPageBody });
      firstPageBody = '';
    }

    // Remaining table rows paginated onto fresh pages
    while (cursor < rows.length) {
      const isFirst = rawPages.length === 0;
      const availHeight =
        pageHeightPx -
        paddingY * 2 -
        (isFirst ? fullHeaderEstPx : compactHeaderEstPx) -
        footerHeightPx -
        theadHeightPx -
        12;

      let used = 0;
      const pageRows: Array<Array<string | number>> = [];
      while (cursor < rows.length) {
        const rh = estimateRowHeightPx(rows[cursor], colWidthsPx, fontSizePx);
        if (pageRows.length > 0 && used + rh > availHeight) break;
        pageRows.push(rows[cursor]);
        used += rh;
        cursor++;
      }
      rawPages.push({
        compactHeader: !isFirst,
        body: buildTableXhtml(columns, pageRows, autoFit.pdfPercentWidths, isAr, fontSizePx),
      });
    }
  } else if (firstPageBody) {
    rawPages.push({ compactHeader: false, body: firstPageBody });
  }

  // Fallback empty state page if somehow no content
  if (rawPages.length === 0) {
    rawPages.push({
      compactHeader: false,
      body: `<div style="text-align:center;padding:48px 16px;color:#64748B;font-size:13px;">${escapeXml(DICTIONARY[lang].common.noRecords)}</div>`,
    });
  }

  const totalPages = rawPages.length;
  const fullMetadata: ExportMetaItem[] = [
    ...metadata,
    ...(hasTable
      ? [
          {
            label: isAr ? 'عدد السجلات' : 'Records',
            value: String(rows.length),
          },
        ]
      : []),
  ];

  rawPages.forEach((pg, idx) => {
    const headerHtml = buildBrandHeaderXhtml({
      logoDataUrl,
      brandName,
      brandSub,
      title,
      sectionLabel,
      subtitle,
      metadata: fullMetadata,
      generatedAt,
      isAr,
      compact: pg.compactHeader,
    });
    const footerHtml = buildFooterXhtml({
      brandName,
      pageNumber: idx + 1,
      totalPages,
      generatedAt,
      isAr,
    });

    pageBodies.push(`
      <div dir="${isAr ? 'rtl' : 'ltr'}" style="width:${pageWidthPx}px;height:${pageHeightPx}px;padding:${paddingY}px ${paddingX}px;box-sizing:border-box;display:flex;flex-direction:column;font-family:${fontFamily};letter-spacing:0;color:#14213D;background:#FFFFFF;">
        ${headerHtml}
        <div style="flex:1;min-height:0;overflow:hidden;">
          ${pg.body}
        </div>
        ${footerHtml}
      </div>`);
  });

  try {
    const renderedPages: PdfPageImage[] = [];
    for (const xhtml of pageBodies) {
      const pgImg = await renderXhtmlPageToJpeg(
        xhtml,
        pageWidthPx,
        pageHeightPx,
        ptWidth,
        ptHeight
      );
      renderedPages.push(pgImg);
    }
    const pdfBlob = buildPdfFromJpegPages(renderedPages);
    triggerBlobDownload(pdfBlob, buildDatedFilename(filenameBase, 'pdf'));
  } catch {
    // Graceful fallback if browser restricts foreignObject canvas rasterization
    openPrintFallbackWindow(pageBodies, title, isAr, isLandscape);
  }
}

// =============================================================================
// 4. PUBLIC ENTRY POINT — UNIFIED EXPORT ORCHESTRATOR
// =============================================================================

export async function exportFormattedReport(
  format: ExportFormat,
  rawPayload: ExportReportPayload
): Promise<void> {
  const payload: ExportReportPayload = { ...rawPayload };

  // Enrich metadata from filter controls if caller did not explicitly pass metadata
  if ((!payload.metadata || payload.metadata.length === 0) && payload.anchorEl) {
    payload.metadata = extractFilterMetadataFromControlBar(payload.anchorEl, payload.lang);
  }

  // Enrich live KPI cards from DOM when exporting Cards section without explicit cards array
  if (
    (!payload.cards || payload.cards.length === 0) &&
    (payload.sectionKind === 'cards' || payload.sectionKind === 'overview') &&
    payload.anchorEl
  ) {
    const container = findEnclosingSectionContainer(payload.anchorEl, 'cards');
    const domCards = extractCardsFromContainer(container);
    if (domCards.length > 0) {
      payload.cards = domCards;
    }
  }

  // Capture live Recharts figures from DOM when exporting PDF for Figures or Overview
  if (
    format === 'pdf' &&
    (!payload.charts || payload.charts.length === 0) &&
    (payload.sectionKind === 'figures' || payload.sectionKind === 'overview') &&
    payload.anchorEl
  ) {
    const container = findEnclosingSectionContainer(payload.anchorEl, 'figures');
    const domCharts = await captureChartsFromContainer(container);
    if (domCharts.length > 0) {
      payload.charts = domCharts;
    }
  }

  if (format === 'pdf') {
    await exportStyledPdf(payload);
    return;
  }

  if (format === 'excel') {
    exportStyledExcel(payload);
    return;
  }

  if (format === 'json') {
    exportCleanJson(payload);
    return;
  }

  exportCleanCsv(payload);
}
