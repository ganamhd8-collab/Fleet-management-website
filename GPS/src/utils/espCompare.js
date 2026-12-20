// ESP GPS check for vehicle 3272 (2 tanks): the GPS tracker in this truck is wired to the fuel unit (ESP32), which
// sends its position to the Fuel Monitor server every 30 s. This draws that position and route OVER the
// tracker's own TrackSolid position and route, and measures how far apart they are - to prove the two agree.
// Nothing here changes the TrackSolid marker, route or data: it only adds an extra layer and a small panel.
//
//   live : /api/fuel/gps/device-location?imei=esp32-...  every 30 s
//   route: /api/fuel/gps/device-track?imei=esp32-...&beginTime&endTime  (UTC, same as TrackSolid)
import L from 'leaflet';

export const ESP_TRAILER_ID = 'esp32-3C6755148964';
const POLL_MS = 30000;
const ESP_COLOR = '#f97316';
const MATCH_WINDOW_MS = 60000;      // a route point is compared with the tracker point nearest in time, within 1 min

export function distanceM(a, b) {
  const R = 6371000, rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad, dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

function utcMs(s) {
  if (!s) return NaN;
  const t = String(s).trim();
  return Date.parse(/[zZ]|[+-]\d\d:?\d\d$/.test(t) ? t : t.replace(' ', 'T') + 'Z');
}

function pathLengthM(pts) {
  let d = 0;
  for (let i = 1; i < pts.length; i++) d += distanceM(pts[i - 1], pts[i]);
  return d;
}

function quantile(sorted, q) {
  if (!sorted.length) return null;
  const i = Math.min(sorted.length - 1, Math.max(0, Math.round(q * (sorted.length - 1))));
  return sorted[i];
}

/** Compare the ESP route with the tracker route: each ESP point against the tracker point nearest in time. */
export function compareTracks(espPts, trackerPts) {
  const tr = trackerPts.filter(p => Number.isFinite(p.utcMs) && p.utcMs > 0).sort((a, b) => a.utcMs - b.utcMs);
  const gaps = [];
  let j = 0;
  for (const p of espPts) {
    if (!tr.length) break;
    while (j + 1 < tr.length && Math.abs(tr[j + 1].utcMs - p.utcMs) <= Math.abs(tr[j].utcMs - p.utcMs)) j++;
    if (Math.abs(tr[j].utcMs - p.utcMs) <= MATCH_WINDOW_MS) gaps.push(distanceM(p, tr[j]));
  }
  gaps.sort((a, b) => a - b);
  return {
    espPoints: espPts.length,
    trackerPoints: tr.length,
    matched: gaps.length,
    medianM: quantile(gaps, 0.5),
    p95M: quantile(gaps, 0.95),
    maxM: gaps.length ? gaps[gaps.length - 1] : null,
    espKm: pathLengthM(espPts) / 1000,
    trackerKm: pathLengthM(tr) / 1000,
  };
}

const fmtM = m => (m === null || m === undefined ? '-' : m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(2)} km`);
const verdictColor = m => (m === null ? '#64748b' : m <= 30 ? '#16a34a' : m <= 100 ? '#d97706' : '#dc2626');

function egyptTime(ms) {
  if (!Number.isFinite(ms)) return '-';
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Africa/Cairo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true,
  }).format(ms).replace(',', '');
}

/**
 * map: the Leaflet map. getTracker(): {lat, lng, gpsTime} of the TrackSolid marker for 3272, or null.
 * rtl(): true for Arabic.
 */
export function createEspCompare({ map, getTracker, rtl = () => false }) {
  const tx = (en, ar) => (rtl() ? ar : en);
  let timer = null, tick = null, live = null, liveMarker = null, liveLink = null, route = null, routeStats = null, open = true;
  // its own map layer above the vehicle icons, so the ESP dot is never hidden under the truck
  const PANE = 'espComparePane';
  if (!map.getPane(PANE)) { map.createPane(PANE); map.getPane(PANE).style.zIndex = 660; }
  const liveLayer = L.layerGroup();
  const routeLayer = L.layerGroup();

  const Panel = L.Control.extend({
    options: { position: 'topleft' },
    onAdd() {
      const el = L.DomUtil.create('div', 'esp-compare-panel');
      el.setAttribute('data-testid', 'esp-compare-panel');
      el.style.cssText = 'background:#fff;border:1px solid #e2e8f0;border-left:4px solid ' + ESP_COLOR
        + ';border-radius:12px;box-shadow:0 6px 20px rgba(15,23,42,.14);padding:10px 12px;font:12px/1.45 -apple-system,Segoe UI,Roboto,sans-serif;'
        + 'color:#0f172a;max-width:330px;min-width:250px;margin-top:58px';   // below the map's search box
      L.DomEvent.disableClickPropagation(el);
      L.DomEvent.disableScrollPropagation(el);
      el.addEventListener('click', e => {
        if (e.target && e.target.closest('[data-esp-toggle]')) { open = !open; render(); }
        if (e.target && e.target.closest('[data-esp-zoom]') && live) map.setView([live.lat, live.lng], Math.max(map.getZoom(), 16));
      });
      this._el = el;
      return el;
    },
  });
  const panel = new Panel();

  function row(k, v) {
    return `<div style="display:flex;justify-content:space-between;gap:10px"><span style="color:#64748b">${k}</span><b dir="auto">${v}</b></div>`;
  }

  function render() {
    const el = panel._el;
    if (!el) return;
    const head = `<div style="display:flex;align-items:center;gap:8px;margin-bottom:${open ? 6 : 0}px">
        <span style="width:10px;height:10px;border-radius:50%;background:${ESP_COLOR};display:inline-block"></span>
        <b style="flex:1">${tx('3272 · ESP GPS check', '3272 · مقارنة GPS الوحدة')}</b>
        <button data-esp-toggle style="border:1px solid #e2e8f0;background:#fff;border-radius:6px;cursor:pointer;font-size:11px;padding:1px 7px">${open ? '–' : '+'}</button></div>`;
    if (!open) { el.innerHTML = head; return; }
    const tr = getTracker();
    let body = '';
    if (!live) {
      body += `<div style="color:#64748b">${tx('Waiting for the fuel unit\u2019s position…', 'في انتظار موقع وحدة الوقود…')}</div>`;
    } else {
      const espMs = utcMs(live.gpsTime);
      body += row(tx('Fuel unit (ESP)', 'وحدة الوقود (ESP)'), `${live.lat.toFixed(5)}, ${live.lng.toFixed(5)}`);
      body += row(tx('ESP time', 'وقت ESP'), `${egyptTime(espMs)}${live.online ? '' : ' · ' + tx('not live', 'غير مباشر')}`);
      if (tr) {
        const trMs = utcMs(tr.gpsTime);
        const d = distanceM(live, tr);
        body += row(tx('Tracker (TrackSolid)', 'التراكر (TrackSolid)'), `${tr.lat.toFixed(5)}, ${tr.lng.toFixed(5)}`);
        body += row(tx('Tracker time', 'وقت التراكر'), egyptTime(trMs));
        body += `<div style="margin-top:6px;padding:6px 8px;border-radius:8px;background:#f8fafc;display:flex;justify-content:space-between;align-items:center">
            <span>${tx('Apart now', 'المسافة بينهما')}</span><b style="font-size:15px;color:${verdictColor(d)}">${fmtM(d)}</b></div>`;
        if (Number.isFinite(espMs) && Number.isFinite(trMs)) {
          body += row(tx('Time difference', 'فرق الوقت'), `${Math.round(Math.abs(espMs - trMs) / 1000)} s`);
        }
      } else {
        body += `<div style="color:#64748b;margin-top:4px">${tx('Tracker position not on the map yet.', 'موقع التراكر غير ظاهر بعد.')}</div>`;
      }
    }
    if (routeStats) {
      const s = routeStats;
      body += `<div style="border-top:1px solid #e2e8f0;margin-top:8px;padding-top:6px"><b>${tx('Route check (this playback)', 'مقارنة المسار (هذه الفترة)')}</b></div>`;
      body += row(tx('Points ESP / tracker', 'نقاط ESP / التراكر'), `${s.espPoints} / ${s.trackerPoints}`);
      if (s.matched) {
        body += row(tx('Compared (same minute)', 'نقاط مقارنة'), `${s.matched}`);
        body += row(tx('Typical gap', 'الفرق المعتاد'), `<span style="color:${verdictColor(s.medianM)}">${fmtM(s.medianM)}</span>`);
        body += row(tx('95% of points within', '٩٥٪ من النقاط في حدود'), `<span style="color:${verdictColor(s.p95M)}">${fmtM(s.p95M)}</span>`);
        body += row(tx('Largest gap', 'أكبر فرق'), fmtM(s.maxM));
      } else if (s.espPoints && s.trackerPoints) {
        body += `<div style="color:#b45309">${tx('No points at the same times to compare.', 'لا توجد نقاط في نفس الأوقات للمقارنة.')}</div>`;
      }
      body += row(tx('Distance ESP / tracker', 'المسافة ESP / التراكر'), `${s.espKm.toFixed(1)} / ${s.trackerKm.toFixed(1)} km`);
    }
    body += `<div style="margin-top:8px;display:flex;gap:10px;align-items:center;color:#64748b;font-size:11px">
        <span><span style="display:inline-block;width:18px;border-top:3px dashed ${ESP_COLOR};vertical-align:middle"></span> ${tx('ESP route', 'مسار ESP')}</span>
        ${live ? `<a href="#" data-esp-zoom style="margin-left:auto;color:#2563eb">${tx('Zoom to ESP', 'تكبير على ESP')}</a>` : ''}</div>`;
    el.innerHTML = head + body;
  }

  function drawLive() {
    if (!live) return;
    const ll = [live.lat, live.lng];
    if (!liveMarker) {
      liveMarker = L.circleMarker(ll, { radius: 8, color: '#fff', weight: 3, fillColor: ESP_COLOR, fillOpacity: 1, pane: PANE })
        .bindTooltip('ESP', { permanent: true, direction: 'right', offset: [8, 0], className: 'esp-compare-tip' });
      liveLayer.addLayer(liveMarker);
    } else {
      liveMarker.setLatLng(ll);
    }
    const tr = getTracker();
    if (tr) {
      const pts = [ll, [tr.lat, tr.lng]];
      if (!liveLink) {
        liveLink = L.polyline(pts, { color: ESP_COLOR, weight: 2, dashArray: '4 4', opacity: 0.9, pane: PANE });
        liveLayer.addLayer(liveLink);
      } else {
        liveLink.setLatLngs(pts);
      }
    }
  }

  async function poll() {
    try {
      const res = await fetch(`/api/fuel/gps/device-location?imei=${encodeURIComponent(ESP_TRAILER_ID)}`, { cache: 'no-store' });
      if (res.ok) {
        const json = await res.json().catch(() => null);
        const p = Array.isArray(json?.result) ? json.result[0] : null;
        const lat = Number(p?.lat), lng = Number(p?.lng);
        if (p && Number.isFinite(lat) && Number.isFinite(lng) && !(lat === 0 && lng === 0)) {
          live = { lat, lng, gpsTime: p.gpsTime, online: String(p.status) === '1' };
          drawLive();
        }
      }
    } catch { /* keep the last position */ }
    render();
  }

  return {
    start() {
      if (timer) return;
      liveLayer.addTo(map);
      routeLayer.addTo(map);
      panel.addTo(map);
      poll();
      timer = setInterval(poll, POLL_MS);
      // the tracker's marker moves on its own refresh: follow it between polls
      tick = setInterval(() => { drawLive(); render(); }, 5000);
    },
    stop() {
      if (timer) clearInterval(timer);
      if (tick) clearInterval(tick);
      timer = tick = null;
      [liveLayer, routeLayer].forEach(l => { if (map.hasLayer(l)) map.removeLayer(l); });
      try { panel.remove(); } catch { /* already gone */ }
    },
    /** The ESP route for the same period as the TrackSolid playback, drawn over it and compared. */
    async showTrack(beginUtc, endUtc, trackerPts) {
      routeLayer.clearLayers();
      route = null; routeStats = null;
      try {
        const url = `/api/fuel/gps/device-track?imei=${encodeURIComponent(ESP_TRAILER_ID)}`
          + `&beginTime=${encodeURIComponent(beginUtc)}&endTime=${encodeURIComponent(endUtc)}`;
        const res = await fetch(url, { cache: 'no-store' });
        const json = res.ok ? await res.json().catch(() => null) : null;
        const pts = (Array.isArray(json?.result) ? json.result : [])
          .map(p => ({ lat: Number(p.lat), lng: Number(p.lng), utcMs: utcMs(p.gpsTime) }))
          .filter(p => Number.isFinite(p.lat) && Number.isFinite(p.lng) && !(p.lat === 0 && p.lng === 0));
        route = pts;
        if (pts.length > 1) {
          routeLayer.addLayer(L.polyline(pts.map(p => [p.lat, p.lng]), {
            color: ESP_COLOR, weight: 4, opacity: 0.85, dashArray: '8 7', lineCap: 'round', pane: PANE,
          }).bindTooltip(tx('Fuel unit (ESP) route', 'مسار وحدة الوقود (ESP)'), { sticky: true }));
        }
        routeStats = compareTracks(pts, trackerPts || []);
      } catch { routeStats = null; }
      render();
    },
    clearTrack() {
      routeLayer.clearLayers();
      route = null; routeStats = null;
      render();
    },
  };
}
