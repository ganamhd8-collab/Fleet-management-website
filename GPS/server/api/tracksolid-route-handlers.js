'use strict';

function is1006Error(err) {
  return String(err?.message || '').includes('1006');
}

function hasValidLocationPayload(payload) {
  if (!payload || !Array.isArray(payload.result) || payload.result.length === 0) {
    return false;
  }
  return payload.result.some(v => {
    const lat = Number(v?.lat);
    const lng = Number(v?.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
    if (Math.abs(lat) < 1e-6 && Math.abs(lng) < 1e-6) return false;
    if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return false;
    return true;
  });
}

function classifyLocationPayload(payload) {
  if (!payload || !Array.isArray(payload.result) || payload.result.length === 0) {
    return 'empty_upstream_result';
  }
  return hasValidLocationPayload(payload) ? 'valid' : 'invalid_coords';
}

function buildStaleResponse(cachedEntry, staleReason, retryAfterSeconds) {
  return {
    ...cachedEntry.result,
    cached: true,
    stale: true,
    staleReason,
    cachedAt: new Date(cachedEntry.time).toISOString(),
    ...(Number.isFinite(retryAfterSeconds) && retryAfterSeconds > 0
      ? { retryAfterSeconds }
      : {}),
  };
}

// ---------------------------------------------------------------------------
// C1: GET /api/tracksolid/device-location (isolated cooldown + cache-first)
// ---------------------------------------------------------------------------
function createDeviceLocationHandler({
  getDeviceLocation,
  cache,
  requests,
  cacheTtlMs,
  cooldownMs,
  getCooldownUntil,
  setCooldownUntil,
  nowFn = () => Date.now(),
}) {
  return async (req, res) => {
    const imei = typeof req.query.imei === 'string' ? req.query.imei.trim() : '';
    if (!/^\d{10,20}$/.test(imei)) {
      return res.status(400).json({ error: 'A valid IMEI is required' });
    }

    const now = nowFn();
    const cached = cache.get(imei);
    const hasValidCached = Boolean(cached && hasValidLocationPayload(cached.result));

    if (hasValidCached && now - cached.time < cacheTtlMs) {
      return res.json({ ...cached.result, cached: true, stale: false });
    }

    const cooldownUntil = getCooldownUntil();
    if (now < cooldownUntil) {
      const retryAfterSeconds = Math.ceil((cooldownUntil - now) / 1000);
      if (hasValidCached) {
        return res.json(buildStaleResponse(cached, 'cooldown_1006', retryAfterSeconds));
      }
      return res.status(429).json({
        error: 'TrackSolid is temporarily cooling down',
        retryAfterSeconds,
      });
    }

    let request = requests.get(imei);
    if (!request) {
      request = Promise.resolve()
        .then(() => getDeviceLocation(imei))
        .then(result => {
          if (hasValidLocationPayload(result)) {
            cache.set(imei, { result, time: nowFn() });
          }
          return result;
        })
        .catch(err => {
          if (is1006Error(err)) {
            setCooldownUntil(nowFn() + cooldownMs);
          }
          throw err;
        })
        .finally(() => {
          requests.delete(imei);
        });
      requests.set(imei, request);
    }

    try {
      const result = await request;
      const classification = classifyLocationPayload(result);
      if (classification !== 'valid' && hasValidCached) {
        return res.json(buildStaleResponse(cached, classification));
      }
      return res.json({ ...result, cached: false, stale: false });
    } catch (err) {
      console.error('TrackSolid single vehicle error:', err.message);
      const hit1006 = is1006Error(err);

      if (hasValidCached) {
        return res.json(
          buildStaleResponse(
            cached,
            hit1006 ? 'rate_limit_1006' : 'upstream_error',
            hit1006 ? Math.ceil(cooldownMs / 1000) : undefined
          )
        );
      }

      if (hit1006) {
        return res.status(429).json({
          error: 'TrackSolid rate limit reached',
          cooldownMinutes: Math.round(cooldownMs / 60000),
          retryAfterSeconds: Math.ceil(cooldownMs / 1000),
        });
      }

      return res.status(502).json({
        error: 'Could not retrieve vehicle location',
        details: err.message,
      });
    }
  };
}

// ---------------------------------------------------------------------------
// C1: GET /api/tracksolid/bus100-locations (isolated cooldown + cache-first)
// ---------------------------------------------------------------------------
function createBus100LocationsHandler({
  account,
  listDeviceLocations,
  cacheTtlMs,
  cooldownMs,
  getCooldownUntil,
  setCooldownUntil,
  nowFn = () => Date.now(),
}) {
  let cacheEntry = null;
  let requestInProgress = null;

  return async (req, res) => {
    const now = nowFn();
    const hasValidCached = Boolean(cacheEntry && Array.isArray(cacheEntry.result?.result));

    if (hasValidCached && now - cacheEntry.time < cacheTtlMs) {
      return res.json({ ...cacheEntry.result, cached: true, stale: false });
    }

    const cooldownUntil = getCooldownUntil();
    if (now < cooldownUntil) {
      const retryAfterSeconds = Math.ceil((cooldownUntil - now) / 1000);
      if (hasValidCached) {
        return res.json(buildStaleResponse(cacheEntry, 'cooldown_1006', retryAfterSeconds));
      }
      return res.status(429).json({
        error: 'TrackSolid rate-limit cooldown is active',
        retryAfterSeconds,
      });
    }

    if (!requestInProgress) {
      requestInProgress = Promise.resolve()
        .then(() => listDeviceLocations(account))
        .then(result => {
          if (result && Array.isArray(result.result) && result.result.length > 0) {
            cacheEntry = { result, time: nowFn() };
          }
          return result;
        })
        .catch(err => {
          if (is1006Error(err)) {
            setCooldownUntil(nowFn() + cooldownMs);
          }
          throw err;
        })
        .finally(() => {
          requestInProgress = null;
        });
    }

    try {
      const result = await requestInProgress;
      if ((!result || !Array.isArray(result.result) || result.result.length === 0) && hasValidCached) {
        return res.json(buildStaleResponse(cacheEntry, 'empty_upstream_result'));
      }
      return res.json({ ...result, cached: false, stale: false });
    } catch (err) {
      console.error('TrackSolid Bus100 locations error:', err.message);
      const hit1006 = is1006Error(err);

      if (hasValidCached) {
        return res.json(
          buildStaleResponse(
            cacheEntry,
            hit1006 ? 'rate_limit_1006' : 'upstream_error',
            hit1006 ? Math.ceil(cooldownMs / 1000) : undefined
          )
        );
      }

      if (hit1006) {
        return res.status(429).json({
          error: 'TrackSolid rate limit reached. Please wait before retrying.',
          cooldownMinutes: Math.round(cooldownMs / 60000),
          retryAfterSeconds: Math.ceil(cooldownMs / 1000),
        });
      }

      return res.status(502).json({
        error: 'Could not retrieve Bus100 GPS locations',
      });
    }
  };
}

// ---------------------------------------------------------------------------
// C1: GET /api/tracksolid/other-account-device-location (cache-first + stale)
// ---------------------------------------------------------------------------
function createOtherAccountDeviceLocationHandler({
  allowedAccounts,
  getDeviceLocation,
  cache,
  requests,
  cacheTtlMs,
  cooldownMs,
  getCooldownUntil,
  setCooldownUntil,
  nowFn = () => Date.now(),
}) {
  return async (req, res) => {
    const account = typeof req.query.account === 'string' ? req.query.account.trim() : '';
    const imei = typeof req.query.imei === 'string' ? req.query.imei.trim() : '';

    if (!allowedAccounts.some(item => item.target === account)) {
      return res.status(400).json({ error: 'An allowed account is required' });
    }
    if (!/^\d{10,20}$/.test(imei)) {
      return res.status(400).json({ error: 'A valid IMEI is required' });
    }

    const now = nowFn();
    const key = account + ':' + imei;
    const cached = cache.get(key);
    const hasValidCached = Boolean(cached && hasValidLocationPayload(cached.result));

    if (hasValidCached && now - cached.time < cacheTtlMs) {
      return res.json({ ...cached.result, cached: true, stale: false });
    }

    const cooldownUntil = getCooldownUntil();
    if (now < cooldownUntil) {
      const retryAfterSeconds = Math.ceil((cooldownUntil - now) / 1000);
      if (hasValidCached) {
        return res.json(buildStaleResponse(cached, 'cooldown_1006', retryAfterSeconds));
      }
      return res.status(429).json({
        error: 'TrackSolid request cooldown is active',
        retryAfterSeconds,
      });
    }

    let request = requests.get(key);
    if (!request) {
      request = Promise.resolve()
        .then(() => getDeviceLocation(imei))
        .then(result => {
          if (hasValidLocationPayload(result)) {
            cache.set(key, { result, time: nowFn() });
          }
          return result;
        })
        .catch(err => {
          if (is1006Error(err)) {
            setCooldownUntil(nowFn() + cooldownMs);
          }
          throw err;
        })
        .finally(() => {
          requests.delete(key);
        });
      requests.set(key, request);
    }

    try {
      const result = await request;
      const classification = classifyLocationPayload(result);
      if (classification !== 'valid' && hasValidCached) {
        return res.json(buildStaleResponse(cached, classification));
      }
      return res.json({ ...result, cached: false, stale: false });
    } catch (err) {
      console.error('Other account single vehicle location error:', account, imei, err.message);
      const hit1006 = is1006Error(err);

      if (hasValidCached) {
        return res.json(
          buildStaleResponse(
            cached,
            hit1006 ? 'rate_limit_1006' : 'upstream_error',
            hit1006 ? Math.ceil(cooldownMs / 1000) : undefined
          )
        );
      }

      if (hit1006) {
        return res.status(429).json({
          error: 'TrackSolid request frequency limit reached',
          retryAfterSeconds: Math.ceil(cooldownMs / 1000),
        });
      }

      return res.status(502).json({
        error: 'Could not retrieve vehicle GPS location',
        details: err.message,
      });
    }
  };
}

// ---------------------------------------------------------------------------
// C1: GET /api/tracksolid/device-track (cache-first + stale fallback)
// ---------------------------------------------------------------------------
function createDeviceTrackHandler({
  getDeviceTrack,
  cache,
  requests,
  cacheTtlMs,
  cooldownMs,
  maxDays = 7,
  maxEntries = 50,
  getCooldownUntil,
  setCooldownUntil,
  nowFn = () => Date.now(),
}) {
  const dtPattern = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/;

  return async (req, res) => {
    const imei = typeof req.query.imei === 'string' ? req.query.imei.trim() : '';
    const beginTime = typeof req.query.beginTime === 'string' ? req.query.beginTime.trim() : '';
    const endTime = typeof req.query.endTime === 'string' ? req.query.endTime.trim() : '';

    if (!/^\d{10,20}$/.test(imei)) {
      return res.status(400).json({ error: 'A valid IMEI is required' });
    }
    if (!dtPattern.test(beginTime) || !dtPattern.test(endTime)) {
      return res.status(400).json({ error: 'beginTime and endTime must use YYYY-MM-DD HH:mm:ss (UTC)' });
    }

    const startMs = Date.parse(beginTime.replace(' ', 'T') + 'Z');
    const endMs = Date.parse(endTime.replace(' ', 'T') + 'Z');
    if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs <= startMs) {
      return res.status(400).json({ error: 'endTime must be after beginTime' });
    }
    if (endMs - startMs > maxDays * 24 * 60 * 60 * 1000 + 60 * 1000) {
      return res.status(400).json({ error: `Maximum track query range is ${maxDays} days` });
    }

    const now = nowFn();
    const cacheKey = `${imei}|${beginTime}|${endTime}`;
    const cached = cache.get(cacheKey);

    if (cached && now - cached.time < cacheTtlMs) {
      return res.json({ ...cached.result, cached: true, stale: false });
    }

    const cooldownUntil = getCooldownUntil();
    if (now < cooldownUntil) {
      const retryAfterSeconds = Math.ceil((cooldownUntil - now) / 1000);
      if (cached) {
        return res.json(buildStaleResponse(cached, 'cooldown_1006', retryAfterSeconds));
      }
      return res.status(429).json({
        error: 'TrackSolid historical track cooldown is active',
        retryAfterSeconds,
      });
    }

    let request = requests.get(cacheKey);
    if (!request) {
      request = Promise.resolve()
        .then(() => getDeviceTrack(imei, beginTime, endTime))
        .then(result => {
          if (cache.size >= maxEntries) {
            const oldestKey = cache.keys().next().value;
            if (oldestKey) cache.delete(oldestKey);
          }
          cache.set(cacheKey, { result, time: nowFn() });
          return result;
        })
        .catch(err => {
          if (is1006Error(err)) {
            setCooldownUntil(nowFn() + cooldownMs);
          }
          throw err;
        })
        .finally(() => {
          requests.delete(cacheKey);
        });
      requests.set(cacheKey, request);
    }

    try {
      const result = await request;
      return res.json({ ...result, cached: false, stale: false });
    } catch (err) {
      console.error('TrackSolid historical track error:', imei, err.message);
      const hit1006 = is1006Error(err);

      if (cached) {
        return res.json(
          buildStaleResponse(
            cached,
            hit1006 ? 'rate_limit_1006' : 'upstream_error',
            hit1006 ? Math.ceil(cooldownMs / 1000) : undefined
          )
        );
      }

      if (hit1006) {
        return res.status(429).json({
          error: 'TrackSolid rate limit reached for historical track query',
          retryAfterSeconds: Math.ceil(cooldownMs / 1000),
        });
      }

      return res.status(502).json({
        error: 'Could not retrieve historical GPS track',
        details: err.message,
      });
    }
  };
}

// ---------------------------------------------------------------------------
// H2: GET /api/tracksolid/all-devices (break immediately on 1006 + preserve cache)
// ---------------------------------------------------------------------------
function createAllDevicesHandler({
  listSubAccounts,
  listDevices,
  cacheTtlMs,
  cooldownMs,
  requestDelayMs = 2000,
  delayFn = ms => new Promise(resolve => setTimeout(resolve, ms)),
  nowFn = () => Date.now(),
}) {
  let cacheEntry = null;
  let requestInProgress = null;
  let cooldownUntil = 0;

  async function collectAllDevices() {
    const accountsResponse = await listSubAccounts();

    if (
      !accountsResponse ||
      accountsResponse.code !== 0 ||
      !Array.isArray(accountsResponse.result)
    ) {
      throw new Error('Could not retrieve a valid TrackSolid account list');
    }

    const accounts = accountsResponse.result;
    const devicesByImei = new Map();
    const devicesWithoutImei = [];
    const failedAccounts = [];
    let duplicateCount = 0;
    let successfulAccounts = 0;
    let hitRateLimit1006 = false;

    for (let i = 0; i < accounts.length; i++) {
      const accountInfo = accounts[i];
      const account = accountInfo.account;

      if (typeof account !== 'string' || !account.trim()) {
        failedAccounts.push({
          accountName: accountInfo.name || 'Unknown',
          reason: 'Invalid account identifier',
        });
        continue;
      }

      try {
        const response = await listDevices(account.trim());

        if (!response || response.code !== 0 || !Array.isArray(response.result)) {
          throw new Error('Invalid devices response');
        }

        successfulAccounts++;

        for (const device of response.result) {
          const enrichedDevice = {
            ...device,
            account: account.trim(),
            accountName: accountInfo.name || account.trim(),
          };

          const imei = device.imei ? String(device.imei).trim() : '';

          if (!imei) {
            devicesWithoutImei.push(enrichedDevice);
          } else if (devicesByImei.has(imei)) {
            duplicateCount++;
          } else {
            devicesByImei.set(imei, enrichedDevice);
          }
        }
      } catch (err) {
        console.error(
          `TrackSolid device retrieval failed for account ${account.trim()}:`,
          err.message
        );

        failedAccounts.push({
          accountName: accountInfo.name || account.trim(),
          reason: is1006Error(err) ? 'TrackSolid rate limit (1006)' : 'Could not retrieve devices',
        });

        if (is1006Error(err)) {
          hitRateLimit1006 = true;
          cooldownUntil = nowFn() + cooldownMs;
          break;
        }
      }

      if (i < accounts.length - 1 && requestDelayMs > 0) {
        await delayFn(requestDelayMs);
      }
    }

    const devices = [...devicesByImei.values(), ...devicesWithoutImei];

    return {
      hitRateLimit1006,
      payload: {
        code: 0,
        message: 'success',
        result: {
          accountsCount: accounts.length,
          successfulAccounts,
          deviceCount: devices.length,
          duplicateCount,
          failedAccounts,
          devices,
        },
        data: null,
      },
    };
  }

  return async (req, res) => {
    const now = nowFn();
    const hasValidCached = Boolean(
      cacheEntry && Array.isArray(cacheEntry.result?.result?.devices) && cacheEntry.result.result.devices.length > 0
    );

    if (hasValidCached && now - cacheEntry.time < cacheTtlMs) {
      return res.json({ ...cacheEntry.result, cached: true, stale: false });
    }

    if (now < cooldownUntil) {
      const retryAfterSeconds = Math.ceil((cooldownUntil - now) / 1000);
      if (hasValidCached) {
        return res.json(buildStaleResponse(cacheEntry, 'cooldown_1006', retryAfterSeconds));
      }
      return res.status(429).json({
        error: 'TrackSolid inventory cooldown is active',
        retryAfterSeconds,
      });
    }

    if (!requestInProgress) {
      requestInProgress = collectAllDevices()
        .then(outcome => {
          if (!outcome.hitRateLimit1006 && outcome.payload.result.deviceCount > 0) {
            cacheEntry = { result: outcome.payload, time: nowFn() };
          }
          return outcome;
        })
        .catch(err => {
          if (is1006Error(err)) {
            cooldownUntil = nowFn() + cooldownMs;
          }
          throw err;
        })
        .finally(() => {
          requestInProgress = null;
        });
    }

    try {
      const outcome = await requestInProgress;
      if (outcome.hitRateLimit1006) {
        const retryAfterSeconds = Math.ceil(cooldownMs / 1000);
        if (hasValidCached) {
          return res.json(buildStaleResponse(cacheEntry, 'rate_limit_1006', retryAfterSeconds));
        }
        return res.status(429).json({
          error: 'TrackSolid rate limit reached while loading devices',
          retryAfterSeconds,
        });
      }
      return res.json({ ...outcome.payload, cached: false, stale: false });
    } catch (err) {
      console.error('TrackSolid all-devices error:', err.message);
      const hit1006 = is1006Error(err);

      if (hasValidCached) {
        return res.json(
          buildStaleResponse(
            cacheEntry,
            hit1006 ? 'rate_limit_1006' : 'upstream_error',
            hit1006 ? Math.ceil(cooldownMs / 1000) : undefined
          )
        );
      }

      if (hit1006) {
        return res.status(429).json({
          error: 'TrackSolid rate limit reached while loading devices',
          retryAfterSeconds: Math.ceil(cooldownMs / 1000),
        });
      }

      return res.status(502).json({
        error: 'Could not retrieve all TrackSolid devices',
      });
    }
  };
}

// ---------------------------------------------------------------------------
// H2: GET /api/tracksolid/other-account-locations (1006 cooldown + cache preservation)
// ---------------------------------------------------------------------------
function createOtherAccountLocationsHandler({
  accounts,
  listDeviceLocations,
  cacheTtlMs,
  cooldownMs,
  requestDelayMs = 500,
  delayFn = ms => new Promise(resolve => setTimeout(resolve, ms)),
  nowFn = () => Date.now(),
}) {
  let cacheEntry = null;
  let requestInProgress = null;
  let cooldownUntil = 0;

  return async (req, res) => {
    const now = nowFn();
    const hasValidCached = Boolean(
      cacheEntry && Array.isArray(cacheEntry.result?.result) && cacheEntry.result.result.length > 0
    );

    if (hasValidCached && now - cacheEntry.time < cacheTtlMs) {
      return res.json({ ...cacheEntry.result, cached: true, stale: false });
    }

    if (now < cooldownUntil) {
      const retryAfterSeconds = Math.ceil((cooldownUntil - now) / 1000);
      if (hasValidCached) {
        return res.json(buildStaleResponse(cacheEntry, 'cooldown_1006', retryAfterSeconds));
      }
      return res.status(429).json({
        error: 'TrackSolid rate-limit cooldown is active',
        retryAfterSeconds,
      });
    }

    if (!requestInProgress) {
      requestInProgress = (async () => {
        const allLocations = [];
        const failedAccounts = [];
        let hitRateLimit1006 = false;

        for (let i = 0; i < accounts.length; i++) {
          const account = accounts[i];
          try {
            if (i > 0 && requestDelayMs > 0) {
              await delayFn(requestDelayMs);
            }

            const response = await listDeviceLocations(account.target);
            const locations = response && Array.isArray(response.result) ? response.result : [];
            locations.forEach(vehicle => {
              allLocations.push({
                ...vehicle,
                account: account.target,
                accountName: account.name,
              });
            });
          } catch (err) {
            console.error('TrackSolid account locations error:', account.target, err.message);
            failedAccounts.push({
              account: account.target,
              error: String(err.message || 'Request failed'),
            });

            if (is1006Error(err)) {
              hitRateLimit1006 = true;
              cooldownUntil = nowFn() + cooldownMs;
              break;
            }
          }
        }

        const payload = {
          code: 0,
          result: allLocations,
          failedAccounts,
        };

        if (!hitRateLimit1006 && allLocations.length > 0) {
          cacheEntry = { result: payload, time: nowFn() };
        }

        return { hitRateLimit1006, payload };
      })().finally(() => {
        requestInProgress = null;
      });
    }

    try {
      const outcome = await requestInProgress;
      if (outcome.hitRateLimit1006) {
        const retryAfterSeconds = Math.ceil(cooldownMs / 1000);
        if (hasValidCached) {
          return res.json(buildStaleResponse(cacheEntry, 'rate_limit_1006', retryAfterSeconds));
        }
        if (outcome.payload.result.length > 0) {
          return res.json({ ...outcome.payload, cached: false, stale: true, staleReason: 'rate_limit_1006', retryAfterSeconds });
        }
        return res.status(429).json({
          error: 'TrackSolid rate limit reached',
          retryAfterSeconds,
        });
      }

      if (outcome.payload.result.length === 0 && hasValidCached) {
        return res.json(buildStaleResponse(cacheEntry, 'empty_upstream_result'));
      }

      return res.json({ ...outcome.payload, cached: false, stale: false });
    } catch (err) {
      console.error('Other TrackSolid accounts error:', err.message);
      if (hasValidCached) {
        return res.json(buildStaleResponse(cacheEntry, 'upstream_error'));
      }
      return res.status(502).json({
        error: 'Could not retrieve other account GPS locations',
      });
    }
  };
}

// ---------------------------------------------------------------------------
// H3: GET /api/tracksolid/subaccounts (5m cache + in-flight dedup + stale fallback)
// ---------------------------------------------------------------------------
function createSubaccountsHandler({
  listSubAccounts,
  cacheTtlMs,
  cooldownMs,
  nowFn = () => Date.now(),
}) {
  let cacheEntry = null;
  let requestInProgress = null;
  let cooldownUntil = 0;

  return async (req, res) => {
    const now = nowFn();
    const hasValidCached = Boolean(cacheEntry && Array.isArray(cacheEntry.result?.result));

    if (hasValidCached && now - cacheEntry.time < cacheTtlMs) {
      return res.json({ ...cacheEntry.result, cached: true, stale: false });
    }

    if (now < cooldownUntil) {
      const retryAfterSeconds = Math.ceil((cooldownUntil - now) / 1000);
      if (hasValidCached) {
        return res.json(buildStaleResponse(cacheEntry, 'cooldown_1006', retryAfterSeconds));
      }
      return res.status(429).json({
        error: 'TrackSolid subaccounts cooldown is active',
        retryAfterSeconds,
      });
    }

    if (!requestInProgress) {
      requestInProgress = Promise.resolve()
        .then(() => listSubAccounts())
        .then(result => {
          if (result && Array.isArray(result.result)) {
            cacheEntry = { result, time: nowFn() };
          }
          return result;
        })
        .catch(err => {
          if (is1006Error(err)) {
            cooldownUntil = nowFn() + cooldownMs;
          }
          throw err;
        })
        .finally(() => {
          requestInProgress = null;
        });
    }

    try {
      const result = await requestInProgress;
      return res.json({ ...result, cached: false, stale: false });
    } catch (err) {
      console.error('TrackSolid subaccounts error:', err.message);
      const hit1006 = is1006Error(err);

      if (hasValidCached) {
        return res.json(
          buildStaleResponse(
            cacheEntry,
            hit1006 ? 'rate_limit_1006' : 'upstream_error',
            hit1006 ? Math.ceil(cooldownMs / 1000) : undefined
          )
        );
      }

      if (hit1006) {
        return res.status(429).json({
          error: 'TrackSolid rate limit reached for subaccounts',
          retryAfterSeconds: Math.ceil(cooldownMs / 1000),
        });
      }

      return res.status(502).json({
        error: 'Could not retrieve TrackSolid subaccounts',
        details: err.message,
      });
    }
  };
}

// ---------------------------------------------------------------------------
// H3: GET /api/tracksolid/devices?target= (per-target 5m cache + dedup + stale fallback)
// ---------------------------------------------------------------------------
function createDevicesByTargetHandler({
  listDevices,
  cacheTtlMs,
  cooldownMs,
  nowFn = () => Date.now(),
}) {
  const cache = new Map();
  const requests = new Map();
  let cooldownUntil = 0;

  return async (req, res) => {
    const target = typeof req.query.target === 'string' ? req.query.target.trim() : '';
    if (!target) {
      return res.status(400).json({ error: 'A valid target account is required' });
    }

    const now = nowFn();
    const cached = cache.get(target);
    const hasValidCached = Boolean(cached && Array.isArray(cached.result?.result));

    if (hasValidCached && now - cached.time < cacheTtlMs) {
      return res.json({ ...cached.result, cached: true, stale: false });
    }

    if (now < cooldownUntil) {
      const retryAfterSeconds = Math.ceil((cooldownUntil - now) / 1000);
      if (hasValidCached) {
        return res.json(buildStaleResponse(cached, 'cooldown_1006', retryAfterSeconds));
      }
      return res.status(429).json({
        error: 'TrackSolid devices cooldown is active',
        retryAfterSeconds,
      });
    }

    let request = requests.get(target);
    if (!request) {
      request = Promise.resolve()
        .then(() => listDevices(target))
        .then(result => {
          if (result && Array.isArray(result.result)) {
            cache.set(target, { result, time: nowFn() });
          }
          return result;
        })
        .catch(err => {
          if (is1006Error(err)) {
            cooldownUntil = nowFn() + cooldownMs;
          }
          throw err;
        })
        .finally(() => {
          requests.delete(target);
        });
      requests.set(target, request);
    }

    try {
      const result = await request;
      return res.json({ ...result, cached: false, stale: false });
    } catch (err) {
      console.error('TrackSolid devices error:', err.message);
      const hit1006 = is1006Error(err);

      if (hasValidCached) {
        return res.json(
          buildStaleResponse(
            cached,
            hit1006 ? 'rate_limit_1006' : 'upstream_error',
            hit1006 ? Math.ceil(cooldownMs / 1000) : undefined
          )
        );
      }

      if (hit1006) {
        return res.status(429).json({
          error: 'TrackSolid rate limit reached for devices',
          retryAfterSeconds: Math.ceil(cooldownMs / 1000),
        });
      }

      return res.status(502).json({
        error: 'Could not retrieve TrackSolid devices',
        details: err.message,
      });
    }
  };
}

module.exports = {
  hasValidLocationPayload,
  classifyLocationPayload,
  createDeviceLocationHandler,
  createBus100LocationsHandler,
  createOtherAccountDeviceLocationHandler,
  createDeviceTrackHandler,
  createAllDevicesHandler,
  createOtherAccountLocationsHandler,
  createSubaccountsHandler,
  createDevicesByTargetHandler,
};
