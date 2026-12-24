/**
 * Geofences API Adapter & Local Draft Persistence Layer
 *
 * Clean integration points for the upcoming Backend Geofencing APIs:
 *   GET    /api/geofences
 *   POST   /api/geofences
 *   PATCH  /api/geofences/:id
 *   DELETE /api/geofences/:id
 *   GET    /api/geofences/events?imei=...&geofenceId=...&beginTime=...&endTime=...
 *
 * When backend endpoints are unavailable (404/405/501/503), geofence definitions
 * are stored strictly as local browser drafts (never presented as server-saved),
 * and zero fake/mock ENTER/EXIT events are fabricated.
 */

const LOCAL_DRAFT_STORAGE_KEY = 'awa_gps_geofences_draft_v1';

function safeParseJson(raw, fallback) {
  try {
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

export function loadLocalGeofenceDrafts() {
  try {
    const raw = window.localStorage.getItem(LOCAL_DRAFT_STORAGE_KEY);
    const list = safeParseJson(raw, []);
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function saveLocalGeofenceDrafts(list) {
  try {
    window.localStorage.setItem(LOCAL_DRAFT_STORAGE_KEY, JSON.stringify(Array.isArray(list) ? list : []));
    return true;
  } catch {
    return false;
  }
}

/**
 * Attempt to load geofences from backend; falls back cleanly to local browser drafts
 * with `mode: 'local-draft'` so the UI clearly distinguishes local vs server state.
 */
export async function fetchGeofences() {
  try {
    const res = await fetch('/api/geofences', {
      method: 'GET',
      credentials: 'same-origin',
      cache: 'no-store',
    });
    if (res.ok) {
      const data = await res.json().catch(() => ({}));
      const items = Array.isArray(data?.result) ? data.result : Array.isArray(data?.geofences) ? data.geofences : [];
      return {
        mode: 'backend',
        geofences: items.map((g) => ({ ...g, syncState: 'synced' })),
        error: '',
      };
    }
    const drafts = loadLocalGeofenceDrafts().map((g) => ({ ...g, syncState: 'local-draft' }));
    return {
      mode: 'local-draft',
      geofences: drafts,
      error: `Backend /api/geofences returned HTTP ${res.status}`,
    };
  } catch (err) {
    const drafts = loadLocalGeofenceDrafts().map((g) => ({ ...g, syncState: 'local-draft' }));
    return {
      mode: 'local-draft',
      geofences: drafts,
      error: err?.message || 'Backend geofence service unreachable',
    };
  }
}

export async function createGeofenceRecord(payload) {
  try {
    const res = await fetch('/api/geofences', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      const data = await res.json().catch(() => ({}));
      const item = data?.result || data?.geofence || { ...payload, id: data?.id || `gf-${Date.now()}` };
      return { mode: 'backend', geofence: { ...item, syncState: 'synced' } };
    }
  } catch {
    // Fall through to local draft persistence
  }

  const nowIso = new Date().toISOString();
  const draft = {
    ...payload,
    id: payload.id || `draft-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    createdAt: nowIso,
    updatedAt: nowIso,
    syncState: 'local-draft',
  };
  const next = [draft, ...loadLocalGeofenceDrafts()];
  saveLocalGeofenceDrafts(next);
  return { mode: 'local-draft', geofence: draft };
}

export async function updateGeofenceRecord(id, patch) {
  try {
    const res = await fetch(`/api/geofences/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      const data = await res.json().catch(() => ({}));
      const item = data?.result || data?.geofence || { id, ...patch };
      return { mode: 'backend', geofence: { ...item, syncState: 'synced' } };
    }
  } catch {
    // Fall through to local draft persistence
  }

  const nowIso = new Date().toISOString();
  const list = loadLocalGeofenceDrafts();
  let updated = null;
  const next = list.map((g) => {
    if (g.id !== id) return g;
    updated = { ...g, ...patch, id, updatedAt: nowIso, syncState: 'local-draft' };
    return updated;
  });
  saveLocalGeofenceDrafts(next);
  return { mode: 'local-draft', geofence: updated };
}

export async function deleteGeofenceRecord(id) {
  try {
    const res = await fetch(`/api/geofences/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      credentials: 'same-origin',
    });
    if (res.ok) {
      return { mode: 'backend', deleted: true };
    }
  } catch {
    // Fall through to local draft deletion
  }

  const next = loadLocalGeofenceDrafts().filter((g) => g.id !== id);
  saveLocalGeofenceDrafts(next);
  return { mode: 'local-draft', deleted: true };
}

export async function fetchGeofenceEvents(params = {}) {
  const qs = new URLSearchParams();
  if (params.imei && params.imei !== 'all') qs.set('imei', params.imei);
  if (params.geofenceId && params.geofenceId !== 'all') qs.set('geofenceId', params.geofenceId);
  if (params.beginTime) qs.set('beginTime', params.beginTime);
  if (params.endTime) qs.set('endTime', params.endTime);

  try {
    const url = `/api/geofences/events${qs.toString() ? `?${qs.toString()}` : ''}`;
    const res = await fetch(url, {
      method: 'GET',
      credentials: 'same-origin',
      cache: 'no-store',
    });
    if (res.ok) {
      const data = await res.json().catch(() => ({}));
      const events = Array.isArray(data?.result) ? data.result : Array.isArray(data?.events) ? data.events : [];
      return { available: true, events, reason: '' };
    }
    return {
      available: false,
      events: [],
      reason: `Backend /api/geofences/events unavailable (HTTP ${res.status}).`,
    };
  } catch {
    return {
      available: false,
      events: [],
      reason: 'Backend /api/geofences/events endpoint is not reachable.',
    };
  }
}
