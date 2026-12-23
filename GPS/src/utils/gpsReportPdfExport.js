// Zero-dependency browser PDF generator for GPS Reports (downloads a clean multi-page A4 .pdf file).

function escPdf(str) {
  return String(str == null ? '' : str)
    .replace(/[^\x20-\x7E]/g, (ch) => {
      if (ch === '\u2014' || ch === '\u2013') return '-';
      if (ch === '\u2192') return '->';
      if (ch === '\u00B7') return '|';
      return ' ';
    })
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function trunc(str, max) {
  const s = escPdf(str).trim();
  return s.length > max ? s.slice(0, Math.max(1, max - 2)) + '..' : s;
}

export function downloadReportPdf({ title, subtitle, metaLine, kpis, columns, rows, filename }) {
  const pages = [];
  let cur = [];
  let y = 800;

  const startPage = (first) => {
    if (cur.length) pages.push(cur.join('\n'));
    cur = [];
    y = first ? 800 : 790;
  };
  const rect = (x, yy, w, h, r, g, b) => cur.push(`${r} ${g} ${b} rg ${x} ${yy} ${w} ${h} re f`);
  const line = (x1, y1, x2, y2, r, g, b) => cur.push(`${r} ${g} ${b} RG 0.5 w ${x1} ${y1} m ${x2} ${y2} l S`);
  const text = (str, x, yy, size = 9, bold = false, r = 0.12, g = 0.16, b = 0.22) =>
    cur.push(`BT /${bold ? 'F2' : 'F1'} ${size} Tf ${r} ${g} ${b} rg 1 0 0 1 ${x} ${yy} Tm (${escPdf(str)}) Tj ET`);

  startPage(true);

  // Header Banner
  rect(36, y - 56, 523, 60, 0.09, 0.24, 0.48);
  text(`AWA Fleet Guards - ${title}`, 48, y - 20, 14, true, 1, 1, 1);
  text(trunc(subtitle, 96), 48, y - 35, 8.5, false, 0.86, 0.91, 0.98);
  text(trunc(metaLine, 102), 48, y - 48, 8, false, 0.76, 0.84, 0.96);
  y -= 72;

  // KPI Summary Strip
  if (kpis?.length) {
    const perRow = Math.min(kpis.length, 6);
    const gap = 6;
    const w = (523 - gap * (perRow - 1)) / perRow;
    kpis.slice(0, 6).forEach((k, i) => {
      const x = 36 + i * (w + gap);
      rect(x, y - 40, w, 40, 0.96, 0.97, 0.99);
      rect(x, y - 2, w, 2, 0.14, 0.39, 0.92);
      text(trunc(k.label, Math.floor(w / 4.4)), x + 6, y - 14, 7.2, false, 0.38, 0.45, 0.54);
      text(trunc(String(k.value), Math.floor(w / 5.4)), x + 6, y - 29, 9.8, true, 0.06, 0.1, 0.18);
    });
    y -= 54;
  }

  // Table
  const maxCols = Math.min(columns.length, 9);
  const cols = columns.slice(0, maxCols);
  const colW = 523 / cols.length;
  const maxChars = Math.max(8, Math.floor(colW / 4.4));

  const drawHeader = () => {
    rect(36, y - 16, 523, 18, 0.09, 0.24, 0.48);
    cols.forEach((c, i) => text(trunc(c.label, maxChars), 40 + i * colW, y - 11, 7.8, true, 1, 1, 1));
    y -= 18;
  };

  drawHeader();
  const capped = rows.slice(0, 200);
  capped.forEach((row, rIdx) => {
    if (y - 16 < 48) {
      startPage(false);
      drawHeader();
    }
    if (rIdx % 2 === 1) rect(36, y - 14, 523, 15, 0.97, 0.98, 0.99);
    line(36, y - 14, 559, y - 14, 0.88, 0.9, 0.93);
    cols.forEach((c, i) => text(trunc(row[c.key], maxChars), 40 + i * colW, y - 10, 7.4, i === 0));
    y -= 15;
  });
  if (rows.length > capped.length) {
    y -= 6;
    text(`Showing first ${capped.length} of ${rows.length} filtered rows. Export CSV for full raw rows.`, 36, y, 8, false, 0.45, 0.5, 0.58);
  }

  if (cur.length) pages.push(cur.join('\n'));
  const total = pages.length;
  const finalPages = pages.map((p, i) =>
    `${p}\n0.45 0.5 0.55 rg BT /F1 7.5 Tf 1 0 0 1 36 24 Tm (AWA Fleet Guards | GPS Reports Export) Tj ET\nBT /F1 7.5 Tf 1 0 0 1 515 24 Tm (Page ${i + 1}/${total}) Tj ET`
  );

  const objs = [];
  const add = (b) => { objs.push(b); return objs.length; };
  const f1 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  const f2 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>');
  const pagesIdPlaceholder = objs.length + 1 + finalPages.length * 2;
  const pageIds = [];
  for (const s of finalPages) {
    const cid = add(`<< /Length ${s.length} >>\nstream\n${s}\nendstream`);
    pageIds.push(add(`<< /Type /Page /Parent ${pagesIdPlaceholder} 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 ${f1} 0 R /F2 ${f2} 0 R >> >> /Contents ${cid} 0 R >>`));
  }
  const pagesId = add(`<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`);
  const catalogId = add(`<< /Type /Catalog /Pages ${pagesId} 0 R >>`);

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  objs.forEach((o, i) => { offsets.push(pdf.length); pdf += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const xref = pdf.length;
  pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objs.length; i++) pdf += String(offsets[i]).padStart(10, '0') + ' 00000 n \n';
  pdf += `trailer\n<< /Size ${objs.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xref}\n%%EOF\n`;

  const blob = new Blob([pdf], { type: 'application/pdf' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
}
