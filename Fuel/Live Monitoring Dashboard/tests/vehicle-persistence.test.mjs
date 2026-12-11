import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  LAST_VALID_JUMBO_STORAGE_KEY,
  hasValidVehicleCoordinates,
  loadLastValidVehicleSnapshot,
  saveLastValidVehicleSnapshot,
  resolveDeviceLocationUpdate,
  formatLiveSyncBanner,
} from '../src/utils/liveVehiclePersistence.js';

const JUMBO_IMEI = '863379051098618';
const INACTIVE_IMEI = '353701092524020';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem(k) {
      return map.has(k) ? map.get(k) : null;
    },
    setItem(k, v) {
      map.set(k, String(v));
    },
    removeItem(k) {
      map.delete(k);
    },
  };
}

const SAMPLE_LIVE_VEHICLE = {
  imei: JUMBO_IMEI,
  deviceName: 'Jumbo Raw',
  plateNumber: 'أ ب ج 1234',
  lat: 30.0444,
  lng: 31.2357,
  speed: 42,
  gpsTime: '2026-12-11 08:15:00',
  status: '1',
  accStatus: '1',
};

const SAMPLE_UPDATED_VEHICLE = {
  ...SAMPLE_LIVE_VEHICLE,
  lat: 30.0561,
  lng: 31.2492,
  speed: 55,
  gpsTime: '2026-12-11 08:20:00',
};

// ---------------------------------------------------------------------------
// 1. Initial Loading (Cold Start)
// ---------------------------------------------------------------------------
test('Cold start: valid 200 live response populates vehicle as live and persists snapshot', () => {
  const storage = createMemoryStorage();
  const res = resolveDeviceLocationUpdate({
    responseOk: true,
    responseStatus: 200,
    payload: { result: [SAMPLE_LIVE_VEHICLE], cached: false, stale: false },
    expectedImei: JUMBO_IMEI,
    inactiveImei: INACTIVE_IMEI,
    existingVehicle: null,
  });

  assert.equal(res.syncState.freshness, 'live');
  assert.equal(res.syncState.source, 'api-live');
  assert.equal(res.syncState.reason, null);
  assert.equal(res.vehicle._isStale, false);
  assert.equal(res.vehicle.lat, 30.0444);
  assert.equal(res.vehicle.lng, 31.2357);
  assert.equal(res.vehicle.gpsTime, '2026-12-11 08:15:00');
  assert.equal(res.shouldPersist, true);
  assert.equal(formatLiveSyncBanner(res.syncState, false), null);

  const saved = saveLastValidVehicleSnapshot(res.vehicle, JUMBO_IMEI, storage);
  assert.equal(saved, true);
  assert.ok(storage.getItem(LAST_VALID_JUMBO_STORAGE_KEY));
});

test('Cold start: HTTP 429, 502, and 401 never fabricate a vehicle when no snapshot exists', () => {
  for (const [status, expectedReason] of [
    [429, 'rate_limit_429'],
    [502, 'upstream_502'],
    [401, 'auth_401'],
  ]) {
    const res = resolveDeviceLocationUpdate({
      responseOk: false,
      responseStatus: status,
      payload: status === 429 ? { error: 'Cooldown', retryAfterSeconds: 600 } : { error: 'Failed' },
      expectedImei: JUMBO_IMEI,
      inactiveImei: INACTIVE_IMEI,
      existingVehicle: null,
    });

    assert.equal(res.vehicle, null);
    assert.equal(res.syncState.freshness, 'error');
    assert.equal(res.syncState.reason, expectedReason);
    assert.equal(res.shouldPersist, false);

    const bannerEn = formatLiveSyncBanner(res.syncState, false);
    const bannerAr = formatLiveSyncBanner(res.syncState, true);
    assert.ok(bannerEn && bannerAr);
    if (status === 401) {
      assert.match(bannerEn.reasonText, /Authentication required \(401\)/i);
      assert.match(bannerAr.reasonText, /401/);
      assert.equal(bannerEn.severity, 'error');
    }
    if (status === 429) {
      assert.equal(res.syncState.retryAfterSeconds, 600);
      assert.match(bannerEn.reasonText, /600s/);
    }
  }
});

// ---------------------------------------------------------------------------
// 2. Polling Resilience
// ---------------------------------------------------------------------------
test('Polling: empty 200 result preserves last valid vehicle and marks state stale', () => {
  const initial = resolveDeviceLocationUpdate({
    responseOk: true,
    responseStatus: 200,
    payload: { result: [SAMPLE_LIVE_VEHICLE] },
    expectedImei: JUMBO_IMEI,
    inactiveImei: INACTIVE_IMEI,
    existingVehicle: null,
  });

  const emptyPoll = resolveDeviceLocationUpdate({
    responseOk: true,
    responseStatus: 200,
    payload: { result: [] },
    expectedImei: JUMBO_IMEI,
    inactiveImei: INACTIVE_IMEI,
    existingVehicle: initial.vehicle,
  });

  assert.ok(emptyPoll.vehicle);
  assert.equal(emptyPoll.vehicle.lat, 30.0444);
  assert.equal(emptyPoll.vehicle.lng, 31.2357);
  assert.equal(emptyPoll.vehicle.gpsTime, '2026-12-11 08:15:00');
  assert.equal(emptyPoll.vehicle._isStale, true);
  assert.equal(emptyPoll.syncState.freshness, 'stale');
  assert.equal(emptyPoll.syncState.reason, 'empty_response');
  assert.equal(emptyPoll.shouldPersist, false);
});

test('Polling: invalid (0,0) or NaN coordinates preserve last valid coordinates and mark stale', () => {
  const initial = resolveDeviceLocationUpdate({
    responseOk: true,
    responseStatus: 200,
    payload: { result: [SAMPLE_LIVE_VEHICLE] },
    expectedImei: JUMBO_IMEI,
    inactiveImei: INACTIVE_IMEI,
    existingVehicle: null,
  });

  for (const badCoords of [
    { lat: 0, lng: 0 },
    { lat: 'NaN', lng: null },
    { lat: 95, lng: 31.2 },
  ]) {
    const res = resolveDeviceLocationUpdate({
      responseOk: true,
      responseStatus: 200,
      payload: { result: [{ ...SAMPLE_LIVE_VEHICLE, ...badCoords }] },
      expectedImei: JUMBO_IMEI,
      inactiveImei: INACTIVE_IMEI,
      existingVehicle: initial.vehicle,
    });

    assert.ok(res.vehicle);
    assert.equal(res.vehicle.lat, 30.0444);
    assert.equal(res.vehicle.lng, 31.2357);
    assert.equal(res.vehicle._isStale, true);
    assert.equal(res.syncState.freshness, 'stale');
    assert.equal(res.syncState.reason, 'invalid_coords');
    assert.equal(res.shouldPersist, false);
  }
});

test('Polling: HTTP 429, 502, 401, and network failure preserve existing vehicle as stale', () => {
  const initial = resolveDeviceLocationUpdate({
    responseOk: true,
    responseStatus: 200,
    payload: { result: [SAMPLE_LIVE_VEHICLE] },
    expectedImei: JUMBO_IMEI,
    inactiveImei: INACTIVE_IMEI,
    existingVehicle: null,
  });

  const cases = [
    { responseOk: false, responseStatus: 429, payload: { retryAfterSeconds: 420 }, networkError: false, reason: 'rate_limit_429' },
    { responseOk: false, responseStatus: 502, payload: { error: 'Bad Gateway' }, networkError: false, reason: 'upstream_502' },
    { responseOk: false, responseStatus: 401, payload: { error: 'Unauthorized' }, networkError: false, reason: 'auth_401' },
    { responseOk: false, responseStatus: 0, payload: null, networkError: true, reason: 'network_error' },
  ];

  for (const c of cases) {
    const res = resolveDeviceLocationUpdate({
      ...c,
      expectedImei: JUMBO_IMEI,
      inactiveImei: INACTIVE_IMEI,
      existingVehicle: initial.vehicle,
    });
    assert.ok(res.vehicle);
    assert.equal(res.vehicle.lat, 30.0444);
    assert.equal(res.vehicle._isStale, true);
    assert.equal(res.syncState.freshness, 'stale');
    assert.equal(res.syncState.reason, c.reason);
    const banner = formatLiveSyncBanner(res.syncState, false);
    assert.match(banner.badge, /Last Known.*Not Live/);
    assert.equal(banner.gpsTimeDisplay, '2026-12-11 08:15:00');
  }
});

// ---------------------------------------------------------------------------
// 3. Navigating Away & Returning (Iframe Unmount / Remount Simulation)
// ---------------------------------------------------------------------------
test('Iframe remount: hydrates last known snapshot from localStorage and survives 429 outage', () => {
  const storage = createMemoryStorage();
  const initial = resolveDeviceLocationUpdate({
    responseOk: true,
    responseStatus: 200,
    payload: { result: [SAMPLE_LIVE_VEHICLE] },
    expectedImei: JUMBO_IMEI,
    inactiveImei: INACTIVE_IMEI,
    existingVehicle: null,
  });
  saveLastValidVehicleSnapshot(initial.vehicle, JUMBO_IMEI, storage);

  // Simulate iframe unmount -> remount (in-memory state cleared)
  const hydrated = loadLastValidVehicleSnapshot(JUMBO_IMEI, storage);
  assert.ok(hydrated);
  assert.equal(hydrated.vehicle.imei, JUMBO_IMEI);
  assert.equal(hydrated.vehicle.lat, 30.0444);
  assert.equal(hydrated.vehicle.lng, 31.2357);
  assert.equal(hydrated.vehicle.gpsTime, '2026-12-11 08:15:00');
  assert.equal(hydrated.vehicle._isStale, true);

  // Remount live fetch hits 429 cooldown
  const remountPoll = resolveDeviceLocationUpdate({
    responseOk: false,
    responseStatus: 429,
    payload: { retryAfterSeconds: 300 },
    expectedImei: JUMBO_IMEI,
    inactiveImei: INACTIVE_IMEI,
    existingVehicle: hydrated.vehicle,
  });

  assert.ok(remountPoll.vehicle);
  assert.equal(remountPoll.vehicle.lat, 30.0444);
  assert.equal(remountPoll.vehicle._isStale, true);
  assert.equal(remountPoll.syncState.freshness, 'stale');
  assert.equal(remountPoll.syncState.reason, 'rate_limit_429');
});

test('localStorage safety: corrupted JSON, wrong IMEI, or (0,0) coords are rejected cleanly', () => {
  const storage = createMemoryStorage();
  storage.setItem(LAST_VALID_JUMBO_STORAGE_KEY, '{not-valid-json');
  assert.equal(loadLastValidVehicleSnapshot(JUMBO_IMEI, storage), null);

  storage.setItem(
    LAST_VALID_JUMBO_STORAGE_KEY,
    JSON.stringify({ vehicle: { ...SAMPLE_LIVE_VEHICLE, imei: '999999999999999' } })
  );
  assert.equal(loadLastValidVehicleSnapshot(JUMBO_IMEI, storage), null);

  storage.setItem(
    LAST_VALID_JUMBO_STORAGE_KEY,
    JSON.stringify({ vehicle: { ...SAMPLE_LIVE_VEHICLE, lat: 0, lng: 0 } })
  );
  assert.equal(loadLastValidVehicleSnapshot(JUMBO_IMEI, storage), null);
  assert.equal(hasValidVehicleCoordinates(0, 0), false);
});

// ---------------------------------------------------------------------------
// 4. Recovery After API Outage (and Backend Stale-Cache Payload Handling)
// ---------------------------------------------------------------------------
test('Recovery: backend stale:true payload displays as stale, then live 200 clears stale state', () => {
  const storage = createMemoryStorage();
  const staleRes = resolveDeviceLocationUpdate({
    responseOk: true,
    responseStatus: 200,
    payload: {
      result: [SAMPLE_LIVE_VEHICLE],
      cached: true,
      stale: true,
      staleReason: 'cooldown_1006',
      cachedAt: '2026-12-11T08:15:10.000Z',
      retryAfterSeconds: 240,
    },
    expectedImei: JUMBO_IMEI,
    inactiveImei: INACTIVE_IMEI,
    existingVehicle: null,
  });

  assert.ok(staleRes.vehicle);
  assert.equal(staleRes.vehicle._isStale, true);
  assert.equal(staleRes.syncState.freshness, 'stale');
  assert.equal(staleRes.syncState.source, 'api-stale-cache');
  assert.equal(staleRes.syncState.reason, 'cooldown_1006');
  assert.ok(formatLiveSyncBanner(staleRes.syncState, false));

  // Subsequent live poll recovers
  const liveRes = resolveDeviceLocationUpdate({
    responseOk: true,
    responseStatus: 200,
    payload: { result: [SAMPLE_UPDATED_VEHICLE], cached: false, stale: false },
    expectedImei: JUMBO_IMEI,
    inactiveImei: INACTIVE_IMEI,
    existingVehicle: staleRes.vehicle,
  });

  assert.equal(liveRes.syncState.freshness, 'live');
  assert.equal(liveRes.syncState.source, 'api-live');
  assert.equal(liveRes.syncState.reason, null);
  assert.equal(liveRes.vehicle._isStale, false);
  assert.equal(liveRes.vehicle.lat, 30.0561);
  assert.equal(liveRes.vehicle.lng, 31.2492);
  assert.equal(formatLiveSyncBanner(liveRes.syncState, false), null);

  saveLastValidVehicleSnapshot(liveRes.vehicle, JUMBO_IMEI, storage);
  const reloaded = loadLastValidVehicleSnapshot(JUMBO_IMEI, storage);
  assert.equal(reloaded.vehicle.lat, 30.0561);
  assert.equal(reloaded.vehicle.gpsTime, '2026-12-11 08:20:00');
});

// ---------------------------------------------------------------------------
// 5. Part B Backend Handler Verification (http-server.js)
// ---------------------------------------------------------------------------
test('Part B http-server.js contains stale-cache fallback and non-poisoning cache guards', () => {
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const serverSource = fs.readFileSync(
    path.resolve(__dirname, '../server/api/http-server.js'),
    'utf8'
  );

  assert.match(serverSource, /function hasValidSingleVehicleLocationPayload/);
  assert.match(serverSource, /staleReason:\s*'cooldown_1006'/);
  assert.match(serverSource, /staleReason:\s*'empty_upstream_result'/);
  assert.match(serverSource, /staleReason:\s*is1006 \? 'rate_limit_1006' : 'upstream_error'/);

  // Verify fresh-cache check executes BEFORE cooldown check so warm cache is never blocked by 429
  const freshCacheIdx = serverSource.indexOf('if (hasValidCached && now - cached.time < SINGLE_VEHICLE_CACHE_TTL)');
  const cooldownIdx = serverSource.indexOf('if (now < bus100LocationsCooldownUntil)', freshCacheIdx);
  assert.ok(freshCacheIdx > 0 && cooldownIdx > freshCacheIdx);
});
