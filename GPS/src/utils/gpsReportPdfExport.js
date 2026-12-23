import Chart from 'chart.js/auto';

// Multi-page A4 browser PDF generator supporting Arabic RTL, English LTR, Chart.js charts, and complete tables.
const PAGE_W = 1240; // A4 @ 150 DPI
const PAGE_H = 1754;
const MARGIN = 64;
const CONTENT_W = PAGE_W - MARGIN * 2;
const FOOTER_Y = PAGE_H - 44;
const MAX_Y = FOOTER_Y - 30;

function base64ToUint8Array(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function buildPdfBytes(jpegDataUrls) {
  const enc = new TextEncoder();
  const chunks = [];
  let byteLen = 0;
  const pushStr = (s) => {
    const b = enc.encode(s);
    chunks.push(b);
    byteLen += b.length;
  };
  const pushBytes = (b) => {
    chunks.push(b);
    byteLen += b.length;
  };

  pushStr('%PDF-1.4\n%\xFF\xFF\xFF\xFF\n');

  const offsets = [0];
  const objCount = 2 + jpegDataUrls.length * 3;
  const pagesObjId = 2;

  // Placeholder for catalog (1) and pages (2) — we'll build objects in order 1..N
  // Actually let's order: 1=Catalog, 2=Pages, then for each page i: imgObj, contentObj, pageObj
  const pageIds = [];
  for (let i = 0; i < jpegDataUrls.length; i++) {
    pageIds.push(3 + i * 3 + 2);
  }

  // Obj 1: Catalog
  offsets.push(byteLen);
  pushStr(`1 0 obj\n<< /Type /Catalog /Pages ${pagesObjId} 0 R >>\nendobj\n`);

  // Obj 2: Pages
  offsets.push(byteLen);
  pushStr(`2 0 obj\n<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>\nendobj\n`);

  for (let i = 0; i < jpegDataUrls.length; i++) {
    const imgId = 3 + i * 3;
    const contentId = imgId + 1;
    const pageId = imgId + 2;
    const b64 = jpegDataUrls[i].split(',')[1] || '';
    const imgBytes = base64ToUint8Array(b64);

    // Image XObject
    offsets.push(byteLen);
    pushStr(`${imgId} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${PAGE_W} /Height ${PAGE_H} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${imgBytes.length} >>\nstream\n`);
    pushBytes(imgBytes);
    pushStr('\nendstream\nendobj\n');

    // Content stream drawing image to full A4 page (595.28 x 841.89 pt)
    const streamStr = `q\n595.28 0 0 841.89 0 0 cm\n/Im${i} Do\nQ\n`;
    offsets.push(byteLen);
    pushStr(`${contentId} 0 obj\n<< /Length ${streamStr.length} >>\nstream\n${streamStr}endstream\nendobj\n`);

    // Page object
    offsets.push(byteLen);
    pushStr(`${pageId} 0 obj\n<< /Type /Page /Parent ${pagesObjId} 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Im${i} ${imgId} 0 R >> >> /Contents ${contentId} 0 R >>\nendobj\n`);
  }

  const xrefOffset = byteLen;
  pushStr(`xref\n0 ${objCount + 1}\n0000000000 65535 f \n`);
  for (let i = 1; i <= objCount; i++) {
    pushStr(String(offsets[i]).padStart(10, '0') + ' 00000 n \n');
  }
  pushStr(`trailer\n<< /Size ${objCount + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`);

  const merged = new Uint8Array(byteLen);
  let pos = 0;
  for (const c of chunks) {
    merged.set(c, pos);
    pos += c.length;
  }
  return merged;
}

function renderChartImage(spec, isRtl) {
  const w = 1100;
  const h = 420;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);

  const chart = new Chart(ctx, {
    type: spec.type || 'bar',
    data: {
      labels: spec.labels || [],
      datasets: (spec.datasets || []).map((ds) => ({ ...ds })),
    },
    options: {
      responsive: false,
      animation: false,
      devicePixelRatio: 1,
      plugins: {
        legend: {
          display: true,
          position: 'top',
          rtl: Boolean(isRtl),
          labels: { color: '#334155', boxWidth: 16, font: { size: 15, family: 'Segoe UI, Tahoma, Arial, sans-serif' } },
        },
        tooltip: { enabled: false },
      },
      scales: {
        x: {
          grid: { display: false },
          ticks: { color: '#475569', font: { size: 13, family: 'Segoe UI, Tahoma, Arial, sans-serif' }, maxRotation: 25 },
        },
        y: {
          beginAtZero: true,
          title: spec.yTitle ? { display: true, text: spec.yTitle, color: '#475569', font: { size: 14 } } : { display: false },
          grid: { color: '#E2E8F0' },
          ticks: { color: '#475569', font: { size: 13 } },
        },
      },
    },
  });
  const dataUrl = c.toDataURL('image/png');
  chart.destroy();
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = dataUrl;
  });
}

function drawRoundedRect(ctx, x, y, w, h, r, fill, stroke = null) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
}

function fitText(ctx, text, maxW) {
  const s = String(text ?? '');
  if (ctx.measureText(s).width <= maxW) return s;
  let lo = 0;
  let hi = s.length;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (ctx.measureText(s.slice(0, mid) + '…').width <= maxW) lo = mid;
    else hi = mid - 1;
  }
  return s.slice(0, lo) + '…';
}

export async function downloadStructuredReportPdf({
  title,
  subtitle,
  metaLine,
  isRtl = false,
  sections = [],
  filename,
}) {
  const pageCanvases = [];
  let canvas = null;
  let ctx = null;
  let y = MARGIN;

  const newPage = (isFirst = false) => {
    canvas = document.createElement('canvas');
    canvas.width = PAGE_W;
    canvas.height = PAGE_H;
    ctx = canvas.getContext('2d');
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, PAGE_W, PAGE_H);
    ctx.textBaseline = 'middle';
    pageCanvases.push(canvas);
    y = MARGIN;

    if (!isFirst) {
      ctx.font = '600 16px "Segoe UI", Tahoma, Arial, sans-serif';
      ctx.fillStyle = '#64748B';
      ctx.direction = isRtl ? 'rtl' : 'ltr';
      ctx.textAlign = isRtl ? 'right' : 'left';
      ctx.fillText(title, isRtl ? PAGE_W - MARGIN : MARGIN, y + 8);
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(MARGIN, y + 26);
      ctx.lineTo(PAGE_W - MARGIN, y + 26);
      ctx.stroke();
      y += 42;
    }
  };

  const ensureSpace = (neededH) => {
    if (y + neededH > MAX_Y) newPage(false);
  };

  const drawText = (str, x, yy, font, color, align = 'left', maxW = CONTENT_W) => {
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.direction = isRtl ? 'rtl' : 'ltr';
    ctx.textAlign = align;
    ctx.fillText(fitText(ctx, str, maxW), x, yy);
  };

  newPage(true);

  // Header Banner
  const grad = ctx.createLinearGradient(MARGIN, y, PAGE_W - MARGIN, y + 122);
  grad.addColorStop(0, '#0F2942');
  grad.addColorStop(1, '#1E4E79');
  drawRoundedRect(ctx, MARGIN, y, CONTENT_W, 122, 14, grad);
  const hX = isRtl ? PAGE_W - MARGIN - 24 : MARGIN + 24;
  const hAlign = isRtl ? 'right' : 'left';
  drawText(`AWA Fleet Guards — ${title}`, hX, y + 34, '700 26px "Segoe UI", Tahoma, Arial, sans-serif', '#FFFFFF', hAlign, CONTENT_W - 48);
  drawText(subtitle, hX, y + 66, '400 17px "Segoe UI", Tahoma, Arial, sans-serif', '#DBEAFE', hAlign, CONTENT_W - 48);
  drawText(metaLine, hX, y + 96, '600 15px "Segoe UI", Tahoma, Arial, sans-serif', '#BFDBFE', hAlign, CONTENT_W - 48);
  y += 144;

  // Pre-render all chart images cleanly
  for (const sec of sections) {
    if (Array.isArray(sec.chartSpecs) && sec.chartSpecs.length) {
      sec._chartImages = [];
      for (const cs of sec.chartSpecs) {
        if (!cs.unavailableMessage && (cs.datasets?.length || 0) > 0) {
          sec._chartImages.push({ spec: cs, img: await renderChartImage(cs, isRtl) });
        } else {
          sec._chartImages.push({ spec: cs, img: null });
        }
      }
    }
  }

  for (const sec of sections) {
    ensureSpace(95);

    // Section Title Bar
    drawText(sec.title, isRtl ? PAGE_W - MARGIN : MARGIN, y + 14, '700 21px "Segoe UI", Tahoma, Arial, sans-serif', '#0F2942', isRtl ? 'right' : 'left');
    if (sec.subtitle) {
      drawText(sec.subtitle, isRtl ? PAGE_W - MARGIN : MARGIN, y + 38, '400 15px "Segoe UI", Tahoma, Arial, sans-serif', '#64748B', isRtl ? 'right' : 'left');
      y += 50;
    } else {
      y += 30;
    }
    ctx.strokeStyle = '#236CA6';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(MARGIN, y);
    ctx.lineTo(PAGE_W - MARGIN, y);
    ctx.stroke();
    y += 18;

    // KPI Cards
    if (sec.kpis?.length) {
      const kpis = sec.kpis.slice(0, 6);
      const cols = Math.min(kpis.length, 3);
      const rowsNeeded = Math.ceil(kpis.length / cols);
      const cardH = 74;
      const gap = 12;
      ensureSpace(rowsNeeded * (cardH + gap) + 8);
      const cardW = (CONTENT_W - gap * (cols - 1)) / cols;
      kpis.forEach((k, idx) => {
        const r = Math.floor(idx / cols);
        const col = idx % cols;
        const cx = isRtl
          ? PAGE_W - MARGIN - (col + 1) * cardW - col * gap
          : MARGIN + col * (cardW + gap);
        const cy = y + r * (cardH + gap);
        drawRoundedRect(ctx, cx, cy, cardW, cardH, 10, '#F8FAFC', '#E2E8F0');
        const tx = isRtl ? cx + cardW - 14 : cx + 14;
        const ta = isRtl ? 'right' : 'left';
        drawText(k.label, tx, cy + 20, '600 13px "Segoe UI", Tahoma, Arial, sans-serif', '#64748B', ta, cardW - 28);
        drawText(String(k.val ?? k.value ?? ''), tx, cy + 44, '700 20px "Segoe UI", Tahoma, Arial, sans-serif', '#0F172A', ta, cardW - 28);
        if (k.sub) {
          drawText(k.sub, tx, cy + 62, '400 11.5px "Segoe UI", Tahoma, Arial, sans-serif', '#64748B', ta, cardW - 28);
        }
      });
      y += rowsNeeded * (cardH + gap) + 12;
    }

    // Charts (never split chart title from chart image)
    if (sec._chartImages?.length) {
      for (const item of sec._chartImages) {
        const cs = item.spec;
        const boxH = item.img ? 470 : 110;
        ensureSpace(boxH + 16);
        drawRoundedRect(ctx, MARGIN, y, CONTENT_W, boxH, 12, '#FFFFFF', '#CBD5E1');
        const tx = isRtl ? PAGE_W - MARGIN - 18 : MARGIN + 18;
        const ta = isRtl ? 'right' : 'left';
        drawText(cs.title, tx, y + 24, '700 17px "Segoe UI", Tahoma, Arial, sans-serif', '#0F172A', ta, CONTENT_W - 36);
        if (cs.sub) {
          drawText(cs.sub, tx, y + 46, '400 13px "Segoe UI", Tahoma, Arial, sans-serif', '#64748B', ta, CONTENT_W - 36);
        }
        if (item.img) {
          ctx.drawImage(item.img, MARGIN + 16, y + 60, CONTENT_W - 32, 396);
        } else {
          drawText(cs.unavailableMessage || (isRtl ? 'البيانات غير متوفرة' : 'Chart data unavailable'), tx, y + 80, '600 14px "Segoe UI", Tahoma, Arial, sans-serif', '#B45309', ta, CONTENT_W - 36);
        }
        y += boxH + 18;
      }
    }

    // Reconciliation Note (optional)
    if (sec.noteLine) {
      ensureSpace(48);
      drawRoundedRect(ctx, MARGIN, y, CONTENT_W, 40, 8, '#F1F5F9', '#CBD5E1');
      drawText(sec.noteLine, isRtl ? PAGE_W - MARGIN - 14 : MARGIN + 14, y + 20, '600 13px "Segoe UI", Tahoma, Arial, sans-serif', '#0F2942', isRtl ? 'right' : 'left', CONTENT_W - 28);
      y += 52;
    }

    // Tables (all rows, multi-page with repeated headers)
    if (sec.tables?.length) {
      for (const tbl of sec.tables) {
        const cols = tbl.columns || [];
        const rows = tbl.rows || [];
        if (!cols.length) continue;

        const rowH = 30;
        const headH = 34;
        ensureSpace(headH + rowH + 34);

        if (tbl.title) {
          drawText(`${tbl.title} (${rows.length})`, isRtl ? PAGE_W - MARGIN : MARGIN, y + 12, '700 16px "Segoe UI", Tahoma, Arial, sans-serif', '#1E293B', isRtl ? 'right' : 'left');
          y += 28;
        }

        const colW = CONTENT_W / cols.length;
        const drawTableHead = () => {
          drawRoundedRect(ctx, MARGIN, y, CONTENT_W, headH, 6, '#0F2942');
          cols.forEach((c, idx) => {
            const cx = isRtl ? PAGE_W - MARGIN - idx * colW - 10 : MARGIN + idx * colW + 10;
            drawText(c.label, cx, y + headH / 2, '700 13px "Segoe UI", Tahoma, Arial, sans-serif', '#FFFFFF', isRtl ? 'right' : 'left', colW - 18);
          });
          y += headH;
        };

        drawTableHead();

        if (!rows.length) {
          drawRoundedRect(ctx, MARGIN, y, CONTENT_W, rowH, 4, '#FAFBFD', '#E2E8F0');
          drawText(tbl.emptyMessage || (isRtl ? 'لا توجد سجلات' : 'No records for this period'), isRtl ? PAGE_W - MARGIN - 12 : MARGIN + 12, y + rowH / 2, '400 13px "Segoe UI", Tahoma, Arial, sans-serif', '#64748B', isRtl ? 'right' : 'left', CONTENT_W - 24);
          y += rowH + 14;
        } else {
          rows.forEach((r, rIdx) => {
            if (y + rowH > MAX_Y) {
              newPage(false);
              drawTableHead();
            }
            if (rIdx % 2 === 1) {
              ctx.fillStyle = '#F8FAFC';
              ctx.fillRect(MARGIN, y, CONTENT_W, rowH);
            }
            ctx.strokeStyle = '#E2E8F0';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(MARGIN, y + rowH);
            ctx.lineTo(PAGE_W - MARGIN, y + rowH);
            ctx.stroke();

            cols.forEach((c, idx) => {
              const cx = isRtl ? PAGE_W - MARGIN - idx * colW - 10 : MARGIN + idx * colW + 10;
              drawText(String(r[c.key] ?? ''), cx, y + rowH / 2, idx === 0 ? '600 12.5px "Segoe UI", Tahoma, Arial, sans-serif' : '400 12.5px "Segoe UI", Tahoma, Arial, sans-serif', '#0F172A', isRtl ? 'right' : 'left', colW - 18);
            });
            y += rowH;
          });
          y += 18;
        }
      }
    }
  }

  // Stamp page numbers & footers
  const totalPages = pageCanvases.length;
  const jpegPages = pageCanvases.map((pc, i) => {
    const pctx = pc.getContext('2d');
    pctx.strokeStyle = '#CBD5E1';
    pctx.lineWidth = 1;
    pctx.beginPath();
    pctx.moveTo(MARGIN, FOOTER_Y - 14);
    pctx.lineTo(PAGE_W - MARGIN, FOOTER_Y - 14);
    pctx.stroke();

    pctx.font = '500 13px "Segoe UI", Tahoma, Arial, sans-serif';
    pctx.fillStyle = '#64748B';
    pctx.direction = 'ltr';
    pctx.textAlign = 'left';
    pctx.fillText('AWA Fleet Guards · Verified GPS Telemetry Export', MARGIN, FOOTER_Y + 6);
    pctx.textAlign = 'right';
    pctx.fillText(`Page ${i + 1} of ${totalPages}`, PAGE_W - MARGIN, FOOTER_Y + 6);
    return pc.toDataURL('image/jpeg', 0.9);
  });

  const pdfBytes = buildPdfBytes(jpegPages);
  if (!pdfBytes || pdfBytes.length < 100) {
    throw new Error('Generated PDF payload is empty');
  }
  const blob = new Blob([pdfBytes], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 15000);
  return { pages: totalPages, bytes: pdfBytes.length, filename };
}

export function downloadReportPdf({ title, subtitle, metaLine, kpis, columns, rows, filename, isRtl = false }) {
  return downloadStructuredReportPdf({
    title,
    subtitle,
    metaLine,
    isRtl,
    filename,
    sections: [{ title, kpis, tables: [{ title, columns, rows }] }],
  });
}
