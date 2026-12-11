import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const tracksolidClient = require('../server/api/tracksolid-client.js');
const {
  createDeviceLocationHandler,
  createBus100LocationsHandler,
  createOtherAccountDeviceLocationHandler,
  createDeviceTrackHandler,
  createAllDevicesHandler,
  createOtherAccountLocationsHandler,
  createSubaccountsHandler,
  createDevicesByTargetHandler,
} = require('../server/api/tracksolid-route-handlers.js');

const JUMBO_IMEI = '863379051098618';
const SAMPLE_VEHICLE = {
  imei: JUMBO_IMEI,
  deviceName: 'Jumbo',
  lat: 30.0444,
  lng: 31.2357,
  speed: 40,
  gpsTime: '2026-12-11 10:00:00',
};

function invokeHandler(handler, query = {}) {
  let statusCode = 200;
  let body = null;
  const req = { query };
  const res = {
    status(code) {
      statusCode = code;
      return this;
    },
    json(payload) {
      body = payload;
      return this;
    },
  };
  return Promise.resolve(handler(req, res)).then(() => ({ statusCode, body }));
}

// ---------------------------------------------------------------------------
// H1 — In-flight token request deduplication (tracksolid-client.js)
// ---------------------------------------------------------------------------
test('H1: concurrent getToken() calls deduplicate into 1 upstream jimi.oauth.token.get call and recover after error', async () => {
  const originalFetch = global.fetch;
  const prevEnv = {
    TRACKSOLID_APP_KEY: process.env.TRACKSOLID_APP_KEY,
    TRACKSOLID_APP_SECRET: process.env.TRACKSOLID_APP_SECRET,
    TRACKSOLID_USER_ID: process.env.TRACKSOLID_USER_ID,
    TRACKSOLID_USER_PWD_MD5: process.env.TRACKSOLID_USER_PWD_MD5,
  };

  process.env.TRACKSOLID_APP_KEY = 'test-app-key';
  process.env.TRACKSOLID_APP_SECRET = 'test-app-secret';
  process.env.TRACKSOLID_USER_ID = 'test-user';
  process.env.TRACKSOLID_USER_PWD_MD5 = 'test-pwd-md5';

  try {
    tracksolidClient._resetTokenCacheForTests();

    // 1. Concurrent cold start: 3 callers -> 1 upstream call (before: 3)
    let tokenCalls = 0;
    global.fetch = async () => {
      tokenCalls++;
      await new Promise(r => setTimeout(r, 15));
      return {
        ok: true,
        json: async () => ({ code: 0, result: { accessToken: 'tok-dedup-1' } }),
      };
    };

    const results = await Promise.all([
      tracksolidClient.getToken(),
      tracksolidClient.getToken(),
      tracksolidClient.getToken(),
    ]);
    assert.equal(tokenCalls, 1);
    assert.equal(results[0].result.accessToken, 'tok-dedup-1');
    assert.equal(results[1].result.accessToken, 'tok-dedup-1');
    assert.equal(results[2].result.accessToken, 'tok-dedup-1');

    // 2. Recovery after rejected token fetch
    tracksolidClient._resetTokenCacheForTests();
    let failNext = true;
    let recoveryCalls = 0;
    global.fetch = async () => {
      recoveryCalls++;
      if (failNext) {
        failNext = false;
        throw new Error('temporary network failure');
      }
      return {
        ok: true,
        json: async () => ({ code: 0, result: { accessToken: 'tok-recovered-2' } }),
      };
    };

    await assert.rejects(() => tracksolidClient.getToken(), /temporary network failure/);
    const recovered = await tracksolidClient.getToken();
    assert.equal(recoveryCalls, 2);
    assert.equal(recovered.result.accessToken, 'tok-recovered-2');
  } finally {
    tracksolidClient._resetTokenCacheForTests();
    global.fetch = originalFetch;
    for (const [k, v] of Object.entries(prevEnv)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
});

// ---------------------------------------------------------------------------
// C1 — Isolated device-location cooldown & cache-first handling
// ---------------------------------------------------------------------------
test('C1: bus100-locations 1006 cooldown does NOT block device-location (isolated cooldowns)', async () => {
  let now = 1_700_000_000_000;
  let bus100CooldownUntil = 0;
  let singleVehicleCooldownUntil = 0;
  let bus100Calls = 0;
  let deviceLocCalls = 0;

  const bus100Handler = createBus100LocationsHandler({
    account: 'HK-Bus100',
    listDeviceLocations: async () => {
      bus100Calls++;
      throw new Error('TrackSolid API error 1006: frequency limit');
    },
    cacheTtlMs: 5 * 60 * 1000,
    cooldownMs: 15 * 60 * 1000,
    getCooldownUntil: () => bus100CooldownUntil,
    setCooldownUntil: ts => {
      bus100CooldownUntil = ts;
    },
    nowFn: () => now,
  });

  const deviceLocHandler = createDeviceLocationHandler({
    getDeviceLocation: async () => {
      deviceLocCalls++;
      return { code: 0, result: [SAMPLE_VEHICLE] };
    },
    cache: new Map(),
    requests: new Map(),
    cacheTtlMs: 25 * 1000,
    cooldownMs: 15 * 60 * 1000,
    getCooldownUntil: () => singleVehicleCooldownUntil,
    setCooldownUntil: ts => {
      singleVehicleCooldownUntil = ts;
    },
    nowFn: () => now,
  });

  // Trigger 1006 on bus100-locations -> returns 429 and starts bus100 cooldown
  const busRes = await invokeHandler(bus100Handler);
  assert.equal(busRes.statusCode, 429);
  assert.ok(bus100CooldownUntil > now);
  assert.equal(bus100Calls, 1);

  // Immediately call device-location for Uncle Nabil -> MUST succeed (200 live), NOT 429!
  const devRes = await invokeHandler(deviceLocHandler, { imei: JUMBO_IMEI });
  assert.equal(devRes.statusCode, 200);
  assert.equal(devRes.body.stale, false);
  assert.equal(devRes.body.result[0].imei, JUMBO_IMEI);
  assert.equal(deviceLocCalls, 1);
});

test('C1: cache-first serves fresh <TTL cache even when cooldown is active, and serves stale fallback after TTL', async () => {
  let now = 1_700_000_000_000;
  let cooldownUntil = 0;
  let calls = 0;
  let mode = 'live';

  const bus100Handler = createBus100LocationsHandler({
    account: 'HK-Bus100',
    listDeviceLocations: async () => {
      calls++;
      if (mode === '1006') throw new Error('TrackSolid API error 1006');
      return { code: 0, result: [SAMPLE_VEHICLE] };
    },
    cacheTtlMs: 5 * 60 * 1000,
    cooldownMs: 15 * 60 * 1000,
    getCooldownUntil: () => cooldownUntil,
    setCooldownUntil: ts => {
      cooldownUntil = ts;
    },
    nowFn: () => now,
  });

  // Warm cache
  const first = await invokeHandler(bus100Handler);
  assert.equal(first.statusCode, 200);
  assert.equal(first.body.cached, false);
  assert.equal(calls, 1);

  // Simulate cooldown becoming active while cache is still fresh (< 5 min)
  cooldownUntil = now + 15 * 60 * 1000;
  now += 60_000; // 1 min < 5 min TTL
  const freshHit = await invokeHandler(bus100Handler);
  assert.equal(freshHit.statusCode, 200);
  assert.equal(freshHit.body.cached, true);
  assert.equal(freshHit.body.stale, false);
  assert.equal(calls, 1);

  // Advance past 5 min TTL while cooldown is still active -> returns stale:true without calling upstream
  now += 5 * 60 * 1000;
  const staleCooldown = await invokeHandler(bus100Handler);
  assert.equal(staleCooldown.statusCode, 200);
  assert.equal(staleCooldown.body.cached, true);
  assert.equal(staleCooldown.body.stale, true);
  assert.equal(staleCooldown.body.staleReason, 'cooldown_1006');
  assert.ok(staleCooldown.body.retryAfterSeconds > 0);
  assert.ok(staleCooldown.body.cachedAt);
  assert.equal(calls, 1);
});

test('C1: other-account-device-location and device-track enforce cache-first and stale fallback', async () => {
  let now = 1_700_000_000_000;
  let otherCooldown = 0;
  let trackCooldown = 0;
  let otherCalls = 0;
  let trackCalls = 0;

  const otherHandler = createOtherAccountDeviceLocationHandler({
    allowedAccounts: [{ target: 'cam.fox', name: 'تسويق' }],
    getDeviceLocation: async () => {
      otherCalls++;
      if (otherCalls > 1) throw new Error('TrackSolid API error 1006');
      return { code: 0, result: [SAMPLE_VEHICLE] };
    },
    cache: new Map(),
    requests: new Map(),
    cacheTtlMs: 25 * 1000,
    cooldownMs: 15 * 60 * 1000,
    getCooldownUntil: () => otherCooldown,
    setCooldownUntil: ts => {
      otherCooldown = ts;
    },
    nowFn: () => now,
  });

  const trackHandler = createDeviceTrackHandler({
    getDeviceTrack: async () => {
      trackCalls++;
      if (trackCalls > 1) throw new Error('TrackSolid API error 1006');
      return { code: 0, result: [{ lat: 30.0444, lng: 31.2357, gpsTime: '2026-12-11 08:00:00' }] };
    },
    cache: new Map(),
    requests: new Map(),
    cacheTtlMs: 5 * 60 * 1000,
    cooldownMs: 15 * 60 * 1000,
    maxDays: 7,
    getCooldownUntil: () => trackCooldown,
    setCooldownUntil: ts => {
      trackCooldown = ts;
    },
    nowFn: () => now,
  });

  // Warm both caches
  assert.equal((await invokeHandler(otherHandler, { account: 'cam.fox', imei: JUMBO_IMEI })).statusCode, 200);
  const trackQuery = { imei: JUMBO_IMEI, beginTime: '2026-12-11 00:00:00', endTime: '2026-12-11 10:00:00' };
  assert.equal((await invokeHandler(trackHandler, trackQuery)).statusCode, 200);

  // Expire TTL and hit 1006 -> both return 200 stale fallback
  now += 6 * 60 * 1000;
  const otherStale = await invokeHandler(otherHandler, { account: 'cam.fox', imei: JUMBO_IMEI });
  assert.equal(otherStale.statusCode, 200);
  assert.equal(otherStale.body.stale, true);
  assert.equal(otherStale.body.staleReason, 'rate_limit_1006');

  const trackStale = await invokeHandler(trackHandler, trackQuery);
  assert.equal(trackStale.statusCode, 200);
  assert.equal(trackStale.body.stale, true);
  assert.equal(trackStale.body.staleReason, 'rate_limit_1006');
});

// ---------------------------------------------------------------------------
// H2 — Stop all-devices & other-account-locations immediately on 1006 & preserve cache
// ---------------------------------------------------------------------------
test('H2: all-devices stops looping immediately on 1006 (saves 8 wasted calls) and preserves valid cache', async () => {
  let now = 1_700_000_000_000;
  const accounts = Array.from({ length: 10 }, (_, i) => ({
    account: `acc-${i + 1}`,
    name: `Account ${i + 1}`,
  }));

  let subaccountCalls = 0;
  let deviceListCalls = 0;
  let failOnSecondAccount = false;

  const allDevicesHandler = createAllDevicesHandler({
    listSubAccounts: async () => {
      subaccountCalls++;
      return { code: 0, result: accounts };
    },
    listDevices: async account => {
      deviceListCalls++;
      if (failOnSecondAccount && account === 'acc-2') {
        throw new Error('TrackSolid API error 1006: rate limit');
      }
      return { code: 0, result: [{ imei: `8633790510986${deviceListCalls}`, deviceName: account }] };
    },
    cacheTtlMs: 5 * 60 * 1000,
    cooldownMs: 15 * 60 * 1000,
    requestDelayMs: 0,
    delayFn: async () => {},
    nowFn: () => now,
  });

  // 1. Warm valid inventory cache (1 subaccount + 10 listDevices = 11 calls)
  const warm = await invokeHandler(allDevicesHandler);
  assert.equal(warm.statusCode, 200);
  assert.equal(warm.body.result.deviceCount, 10);
  assert.equal(deviceListCalls, 10);

  // 2. Expire 5m TTL, trigger 1006 on acc-2 -> MUST break immediately after acc-2 (only 2 calls, NOT 10!)
  //    and return previous valid 10-device cache marked stale:true!
  now += 6 * 60 * 1000;
  failOnSecondAccount = true;
  deviceListCalls = 0;
  const on1006 = await invokeHandler(allDevicesHandler);
  assert.equal(deviceListCalls, 2); // Saved 8 wasted TrackSolid calls!
  assert.equal(on1006.statusCode, 200);
  assert.equal(on1006.body.cached, true);
  assert.equal(on1006.body.stale, true);
  assert.equal(on1006.body.staleReason, 'rate_limit_1006');
  assert.equal(on1006.body.result.deviceCount, 10);

  // 3. Subsequent call during 15m cooldown -> 0 upstream calls, returns stale cache
  now += 60_000;
  deviceListCalls = 0;
  const duringCooldown = await invokeHandler(allDevicesHandler);
  assert.equal(deviceListCalls, 0);
  assert.equal(duringCooldown.statusCode, 200);
  assert.equal(duringCooldown.body.stale, true);
  assert.equal(duringCooldown.body.staleReason, 'cooldown_1006');
  assert.equal(duringCooldown.body.result.deviceCount, 10);
});

test('H2: other-account-locations sets cooldown on 1006 and preserves previous valid cache', async () => {
  let now = 1_700_000_000_000;
  const accounts = [
    { target: 'private200', name: 'خوارج' },
    { target: 'M3000', name: 'البطاطس' },
    { target: 'Egy200', name: 'ايجيبت تريد' },
  ];

  let calls = 0;
  let failOn1006 = false;
  const handler = createOtherAccountLocationsHandler({
    accounts,
    listDeviceLocations: async target => {
      calls++;
      if (failOn1006) throw new Error('TrackSolid API error 1006');
      return { code: 0, result: [{ ...SAMPLE_VEHICLE, imei: `${JUMBO_IMEI.slice(0, -1)}${calls}`, target }] };
    },
    cacheTtlMs: 5 * 60 * 1000,
    cooldownMs: 15 * 60 * 1000,
    requestDelayMs: 0,
    delayFn: async () => {},
    nowFn: () => now,
  });

  // Warm cache (3 calls)
  const warm = await invokeHandler(handler);
  assert.equal(warm.statusCode, 200);
  assert.equal(warm.body.result.length, 3);
  assert.equal(calls, 3);

  // Expire 5m TTL, hit 1006 on 1st account -> breaks after 1 call, preserves 3-vehicle cache as stale
  now += 6 * 60 * 1000;
  failOn1006 = true;
  calls = 0;
  const on1006 = await invokeHandler(handler);
  assert.equal(calls, 1);
  assert.equal(on1006.statusCode, 200);
  assert.equal(on1006.body.stale, true);
  assert.equal(on1006.body.staleReason, 'rate_limit_1006');
  assert.equal(on1006.body.result.length, 3);

  // During 15m cooldown -> 0 calls! (Before: retried all 9 accounts on every request!)
  now += 60_000;
  calls = 0;
  const duringCooldown = await invokeHandler(handler);
  assert.equal(calls, 0);
  assert.equal(duringCooldown.statusCode, 200);
  assert.equal(duringCooldown.body.stale, true);
  assert.equal(duringCooldown.body.staleReason, 'cooldown_1006');
});

// ---------------------------------------------------------------------------
// H3 — Caching & in-flight deduplication for /subaccounts and /devices
// ---------------------------------------------------------------------------
test('H3: /subaccounts deduplicates 10 concurrent callers into 1 upstream call and reuses 5m cache', async () => {
  let now = 1_700_000_000_000;
  let calls = 0;
  const handler = createSubaccountsHandler({
    listSubAccounts: async () => {
      calls++;
      await new Promise(r => setTimeout(r, 10));
      return { code: 0, result: [{ account: 'HK-Bus100', name: 'HK-Bus100' }] };
    },
    cacheTtlMs: 5 * 60 * 1000,
    cooldownMs: 15 * 60 * 1000,
    nowFn: () => now,
  });

  // 10 concurrent users -> 1 upstream call (before: 10)
  const batch = await Promise.all(Array.from({ length: 10 }, () => invokeHandler(handler)));
  assert.equal(calls, 1);
  assert.ok(batch.every(r => r.statusCode === 200 && r.body.result.length === 1));

  // Subsequent call within 5m -> 0 upstream calls (cached: true)
  now += 2 * 60 * 1000;
  const cachedRes = await invokeHandler(handler);
  assert.equal(calls, 1);
  assert.equal(cachedRes.statusCode, 200);
  assert.equal(cachedRes.body.cached, true);
  assert.equal(cachedRes.body.stale, false);
});

test('H3: /devices?target= deduplicates concurrent callers per target and reuses 5m cache', async () => {
  let now = 1_700_000_000_000;
  let calls = 0;
  const handler = createDevicesByTargetHandler({
    listDevices: async target => {
      calls++;
      await new Promise(r => setTimeout(r, 10));
      return { code: 0, result: [{ imei: JUMBO_IMEI, target }] };
    },
    cacheTtlMs: 5 * 60 * 1000,
    cooldownMs: 15 * 60 * 1000,
    nowFn: () => now,
  });

  // Invalid target -> 400
  const bad = await invokeHandler(handler, { target: '' });
  assert.equal(bad.statusCode, 400);

  // 5 concurrent callers for same target -> 1 upstream call (before: 5)
  const batch = await Promise.all(
    Array.from({ length: 5 }, () => invokeHandler(handler, { target: 'HK-Bus100' }))
  );
  assert.equal(calls, 1);
  assert.ok(batch.every(r => r.statusCode === 200 && r.body.result[0].imei === JUMBO_IMEI));

  // Cached hit within 5m -> 0 additional calls
  now += 60_000;
  const hit = await invokeHandler(handler, { target: 'HK-Bus100' });
  assert.equal(calls, 1);
  assert.equal(hit.body.cached, true);
  assert.equal(hit.body.stale, false);
});
