# AWA FLEET GUARDS — Standalone GPS Dashboard

Standalone Vue 3 + Vite + Leaflet GPS Fleet Tracking Dashboard for **AWA FLEET GUARDS**.

This repository is completely independent of any host website or framework (React, Next.js, Angular, Vue, plain HTML, etc.). It can be run standalone or embedded inside any parent dashboard via `<iframe>`.

---

## Key Features Included

- **Single-Panel 3-Level Hierarchical Navigation:** `All Accounts` → `Subgroups` → `Vehicles / Devices` inside one vertical drill-down panel with compact breadcrumb and back navigation.
- **Independent Resizable Panel:** Draggable vertical resize handle (`220px` min to `72%` viewport max, preserving `200px` min map width), `sessionStorage` persistence, and double-click reset (`350px`).
- **Standardized Typography:** `Rubik` (`400/500/600/700`, Latin + Arabic) for UI/body text and `JetBrains Mono` (`400/500/600`) for technical readouts, matching the main AWA Fleet Guards website.
- **Full Bilingual English (LTR) & Arabic (RTL):** Standalone language switcher visible when opened directly, automatically hidden when embedded in a parent dashboard (`window.self !== window.top`) and controlled via strict-origin `postMessage`.
- **Live Map & Fleet Features:** Leaflet + OpenStreetMap/Esri Satellite layers, Egypt border & governorate GeoJSON overlays, clustered vehicle markers, miniature SVG fuel tank indicators, fuel alert bells, vehicle actions (favorite, locate, hide/show, details), historical track playback, and right-side map controls.

---

## Project Structure

```text
├── index.html                          # Entry HTML (Rubik + JetBrains Mono + iconfont)
├── package.json                        # Frontend dependencies & Vite scripts
├── vite.config.js                      # Vite build (`base: './'`) & local `/api` dev proxy
├── .env.example                        # Frontend environment template (`VITE_GPS_API_BASE_URL`)
├── src/
│   ├── main.js                         # Vue 3 entry point
│   ├── App.vue                         # Root shell
│   ├── i18n.js                         # Complete English (LTR) & Arabic (RTL) dictionary
│   ├── assets/
│   │   └── tracksolid-device-icons.json
│   └── views/
│       └── Overview.vue                # Main GPS Dashboard workspace
├── public/
│   ├── fox-logo.png                    # Header logo
│   ├── maps/                           # Egypt border & governorates GeoJSON overlays
│   ├── tracksolid-icons/               # Directional vehicle map marker icons
│   └── tracksolid-ui/                  # Iconfont CSS/WOFF2 & header assets
└── server/                             # Optional local read-only Node/Express API gateway
    ├── start-api.cjs
    ├── config.js
    ├── .env.example                    # Backend credentials template (placeholders only)
    └── api/
        ├── http-server.js
        └── tracksolid-client.js
```

---

## 1. Local Installation & Development

### Prerequisites
- Node.js `20+` and `npm`

### Run Frontend Only (UI, Map & Overlays)
```bash
npm ci
npm run dev
```
Open `http://127.0.0.1:5173/`.

> Without the backend running, the UI, map tiles, Egypt overlays, navigation, and bilingual RTL/LTR switching work normally; live vehicle data endpoints (`/api/tracksolid/*`, `/api/geocode/reverse`) will return 404/500 gracefully with no fake data.

### Run With Local Read-Only GPS API Gateway (Live TrackSolid Data)
1. Install backend dependencies:
   ```bash
   npm --prefix server ci
   ```
2. Copy `server/.env.example` to `server/.env` and fill in your real credentials (`LOCAL_API_KEY`, `TRACKSOLID_*`, `GEOAPIFY_API_KEY`). **Never commit `server/.env`.**
3. Start the API server (port `5024`):
   ```bash
   node server/start-api.cjs
   ```
4. In a second terminal, start Vite (port `5173`, automatically proxies `/api` to `http://127.0.0.1:5024` with `x-api-key` from `server/.env`):
   ```bash
   npm run dev
   ```

---

## 2. Production Build & Deployment

```bash
# Optional: point to your deployed HTTPS GPS backend (no trailing slash)
# VITE_GPS_API_BASE_URL=https://api.your-domain.com npm run build
npm run build
```

- Output is generated in `dist/`.
- `vite.config.js` uses `base: './'`, so `dist/` can be hosted at domain root (`/`) **or** under any subpath (e.g., `/gps-app/` or `/dashboard/gps/`) without breaking static asset paths.

---

## 3. Embedding Into Another Dashboard (`<iframe>`)

Serve `dist/` from your domain (or subpath such as `/gps-app/index.html`) and embed it in any framework:

```html
<iframe
  id="awa-gps-frame"
  src="/gps-app/index.html?lang=en"
  title="AWA Fleet Guards GPS Dashboard"
  style="width: 100%; height: 100%; border: 0;"
  sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
  referrerpolicy="strict-origin-when-cross-origin"
></iframe>
```

### Initial Language Query Parameter
- Pass `?lang=en` or `?lang=ar` in the iframe `src` to initialize the dashboard in English (LTR) or Arabic (RTL) immediately on first load.
- When embedded (`window.self !== window.top`), the GPS dashboard automatically hides its internal language switcher so your parent dashboard remains the single source of truth.

### Parent ↔ Iframe `postMessage` Contract (Strict Origin Validation)

1. **Allowlist Your Parent Origin:**
   In `src/views/Overview.vue`, add your production parent dashboard origin(s) to `TRUSTED_PARENT_ORIGINS` (exact origin strings only — never use wildcard `'*'`):
   ```js
   const TRUSTED_PARENT_ORIGINS = new Set([
     typeof window !== 'undefined' ? window.location.origin : '',
     'http://localhost:3000',
     'https://your-dashboard-domain.com',
   ].filter(Boolean));
   ```
2. **Iframe → Parent Ready Handshake:**
   On mount, the GPS iframe posts `{ type: 'awa-gps-ready' }` to its trusted parent origin. When you receive it, reply with the current language.
3. **Parent → Iframe Language Sync (No Reload):**
   Whenever the parent language changes (or on `awa-gps-ready` / iframe `load`), post:
   ```js
   const iframe = document.getElementById('awa-gps-frame');
   const expectedOrigin = new URL(iframe.src, window.location.origin).origin;
   iframe.contentWindow.postMessage(
     { type: 'awa-language-sync', lang: currentLang }, // 'en' | 'ar'
     expectedOrigin
   );
   ```
   The GPS dashboard updates translations, `<html lang>`, `<html dir="rtl|ltr">`, open popups, and Leaflet map dimensions immediately without reloading the iframe.

---

## 4. Backend Services & Security Requirements for Live Data

To serve live vehicle telemetry in production, deploy the `server/` API (or an equivalent HTTPS backend implementing these read-only `GET` endpoints):

- `GET /api/tracksolid/bus100-locations`
- `GET /api/tracksolid/other-account-locations`
- `GET /api/tracksolid/device-location?imei=...`
- `GET /api/tracksolid/other-account-device-location?account=...&imei=...`
- `GET /api/tracksolid/subaccounts`
- `GET /api/tracksolid/all-devices`
- `GET /api/tracksolid/device-track?imei=...&beginTime=...&endTime=...`
- `GET /api/geocode/reverse?lat=...&lon=...`

**Production Security Checklist:**
- **Never** embed `LOCAL_API_KEY`, `TRACKSOLID_*`, or `GEOAPIFY_API_KEY` in frontend `VITE_*` variables.
- Configure strict CORS on the HTTPS backend allowing only your exact frontend origin(s) (never `*`).
- Authenticate browser requests via user session/JWT or an edge reverse proxy that injects `x-api-key` server-side.
