# AWA Fleet Guards — Geofencing Backend Integration Handover

**Status:** Frontend Ready (`Local Browser Draft` fallback active)  
**Authorized Vehicles:**  
- **Nabil (`865116081389155`)** — ProTrack / Fuel Unit (`FUEL_API_URL`)  
- **Vehicle 3272 (`863379051116451`)** — TrackSolid Pro (`GPS_API_URL` / `jimi.device.*`)

---

## 1. Required REST API Contracts (under `GPS_API_URL`)

All endpoints must authenticate via `x-api-key: GPS_API_KEY` (injected server-side by Next.js middleware) and enforce the two-vehicle allowlist (`865116081389155`, `863379051116451`).

### `GET /api/geofences`
Returns all persisted geofence definitions with their assigned vehicle IMEIs.
- **Response (`200 OK`):**
```json
{
  "result": [
    {
      "id": "gf-101",
      "name": "6th of October Depot",
      "shapeType": "circle",
      "centerLat": 29.93466,
      "centerLng": 30.86391,
      "radiusM": 500,
      "polygonCoords": [],
      "triggerOn": "both",
      "color": "#236CA6",
      "isActive": true,
      "assignedImeis": ["865116081389155", "863379051116451"],
      "notes": "Main depot yard",
      "createdAt": "2026-12-24T12:00:00.000Z",
      "updatedAt": "2026-12-24T12:00:00.000Z"
    }
  ]
}
```

### `POST /api/geofences`
Creates a new circular or polygon geofence and its vehicle assignments.
- **Request Body:**
```json
{
  "name": "Alexandria Port Zone",
  "shapeType": "polygon",
  "centerLat": null,
  "centerLng": null,
  "radiusM": null,
  "polygonCoords": [[31.185, 29.875], [31.195, 29.890], [31.175, 29.895]],
  "triggerOn": "both",
  "color": "#16A34A",
  "isActive": true,
  "assignedImeis": ["863379051116451"],
  "notes": "Port unloading zone"
}
```
- **Response (`200` / `201`):** `{ "result": { "id": "gf-102", ...payload, "createdAt": "...", "updatedAt": "..." } }`

### `PATCH /api/geofences/:id`
Updates any subset of fields (e.g., `{ "isActive": false }` or full edit payload). If geometry (`shapeType`, `centerLat`, `centerLng`, `radiusM`, `polygonCoords`) changes, reset `geofence_vehicle_state` for that `geofence_id`.
- **Response (`200 OK`):** `{ "result": { "id": "gf-102", ...updatedFields, "updatedAt": "..." } }`

### `DELETE /api/geofences/:id`
Deletes the geofence and its assignments/state.
- **Response (`200 OK`):** `{ "deleted": true }`

### `GET /api/geofences/events?imei=...&geofenceId=...&beginTime=...&endTime=...`
Queries recorded `ENTER` / `EXIT` events, strictly filtered by authorized IMEI(s) and optional UTC time range.
- **Response (`200 OK`):**
```json
{
  "result": [
    {
      "id": "evt-5001",
      "geofenceId": "gf-101",
      "geofenceName": "6th of October Depot",
      "imei": "863379051116451",
      "eventType": "ENTER",
      "lat": 29.93466,
      "lng": 30.86391,
      "speed": 18,
      "occurredAt": "2026-12-24T10:15:00.000Z"
    }
  ]
}
```

---

## 2. Database Schema Requirements (`GPS/server/`)

Use SQLite (`better-sqlite3`) or PostgreSQL on the VPS:

```sql
CREATE TABLE geofences (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  shape_type TEXT NOT NULL CHECK (shape_type IN ('circle', 'polygon')),
  center_lat REAL,
  center_lng REAL,
  radius_m INTEGER,
  polygon_coords TEXT, -- JSON array of [lat, lng]
  trigger_on TEXT NOT NULL DEFAULT 'both' CHECK (trigger_on IN ('both', 'enter', 'exit')),
  color TEXT DEFAULT '#236CA6',
  is_active INTEGER NOT NULL DEFAULT 1,
  notes TEXT DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE geofence_assignments (
  geofence_id TEXT NOT NULL REFERENCES geofences(id) ON DELETE CASCADE,
  imei TEXT NOT NULL CHECK (imei IN ('865116081389155', '863379051116451')),
  PRIMARY KEY (geofence_id, imei)
);

CREATE TABLE geofence_vehicle_state (
  geofence_id TEXT NOT NULL REFERENCES geofences(id) ON DELETE CASCADE,
  imei TEXT NOT NULL CHECK (imei IN ('865116081389155', '863379051116451')),
  inside INTEGER NOT NULL, -- 0 or 1
  last_lat REAL,
  last_lng REAL,
  last_gps_time TEXT,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (geofence_id, imei)
);

CREATE TABLE geofence_events (
  id TEXT PRIMARY KEY,
  geofence_id TEXT NOT NULL,
  geofence_name TEXT NOT NULL,
  imei TEXT NOT NULL CHECK (imei IN ('865116081389155', '863379051116451')),
  event_type TEXT NOT NULL CHECK (event_type IN ('ENTER', 'EXIT')),
  lat REAL NOT NULL,
  lng REAL NOT NULL,
  speed REAL,
  occurred_at TEXT NOT NULL,
  notified INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
```

---

## 3. ProTrack & TrackSolid Pro Integration Requirements

- **Vehicle 3272 (`863379051116451`):** Call `tracksolid.getDeviceLocation('863379051116451')` via `GPS/server`'s existing `singleVehicleLocationsCache` (25s TTL) and `1006` cooldown guard so background polling never triggers rate limits.
- **Nabil (`865116081389155`):** Poll `${FUEL_API_URL}/api/web/gps/device-location?imei=865116081389155` with `x-api-key: ${FUEL_API_KEY}`. Requires `FUEL_API_URL` and `FUEL_API_KEY` in `GPS/server/.env` on the VPS.
- **Strict Separation:** Every lookup, state row, and event row is keyed by `imei`. Never batch or infer vehicle identity from array index.

---

## 4. Automatic `ENTER` / `EXIT` Detection Logic (30–60s Worker)

1. Every 45 seconds, load active geofences (`is_active = 1`) and assigned IMEIs.
2. Fetch latest valid coordinates for each assigned IMEI; skip invalid `(0, 0)` or unchanged `gpsTime`.
3. Evaluate containment:
   - `circle`: `haversineMeters(lat, lng, centerLat, centerLng) <= radiusM`
   - `polygon`: ray-casting point-in-polygon against `polygonCoords`
4. Compare `isInsideNow` with `geofence_vehicle_state.inside`:
   - If no prior state exists: insert baseline `inside` without emitting an event.
   - If `0 -> 1`: emit `ENTER` (if `trigger_on` is `'both'` or `'enter'`).
   - If `1 -> 0`: emit `EXIT` (if `trigger_on` is `'both'` or `'exit'`).
   - Update `geofence_vehicle_state` and insert into `geofence_events`.

---

## 5. Notification Requirements

- Dispatch notifications (email via SMTP/Resend, or push/webhook) when an `ENTER` or `EXIT` row is inserted with `notified = 0`, then set `notified = 1`.
- Frontend (`GpsGeofencesView.vue` / `Overview.vue`) will poll `GET /api/geofences/events` and show toast alerts when `settings.toastAlerts` is enabled.

---

## 6. Required Next.js Middleware Changes (`src/middleware.ts`)

Update `forwardGpsApi` in `src/middleware.ts` when backend endpoints are deployed:
- Add `/api/geofences` to forwarded prefixes (`GPS_API_URL` + `x-api-key`).
- Permit `GET`, `POST`, `PATCH`, `DELETE` on `/api/geofences*` with same-origin `Origin`/`Host` CSRF validation on mutations (matching `forwardFuelApi`).
- Keep `/api/tracksolid/*` and `/api/geocode/*` strictly `GET`-only.
