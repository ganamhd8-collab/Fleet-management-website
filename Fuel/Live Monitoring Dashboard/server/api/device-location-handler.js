'use strict';

function hasValidSingleVehicleLocationPayload(payload) {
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

function classifySingleVehicleLocationPayload(payload) {
  if (!payload || !Array.isArray(payload.result) || payload.result.length === 0) {
    return 'empty_upstream_result';
  }
  return hasValidSingleVehicleLocationPayload(payload) ? 'valid' : 'invalid_coords';
}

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
    const imei = typeof req.query.imei === 'string'
      ? req.query.imei.trim()
      : '';

    if (!/^\d{10,20}$/.test(imei)) {
      return res.status(400).json({ error: 'A valid IMEI is required' });
    }

    const now = nowFn();
    const cached = cache.get(imei);
    const hasValidCached = Boolean(cached && hasValidSingleVehicleLocationPayload(cached.result));

    if (hasValidCached && now - cached.time < cacheTtlMs) {
      return res.json({ ...cached.result, cached: true, stale: false });
    }

    const cooldownUntil = getCooldownUntil();
    if (now < cooldownUntil) {
      const retryAfterSeconds = Math.ceil((cooldownUntil - now) / 1000);
      if (hasValidCached) {
        return res.json({
          ...cached.result,
          cached: true,
          stale: true,
          staleReason: 'cooldown_1006',
          cachedAt: new Date(cached.time).toISOString(),
          retryAfterSeconds,
        });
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
          if (hasValidSingleVehicleLocationPayload(result)) {
            cache.set(imei, {
              result,
              time: nowFn(),
            });
          }
          return result;
        })
        .catch(err => {
          if (String(err?.message || '').includes('1006')) {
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
      const classification = classifySingleVehicleLocationPayload(result);
      if (classification !== 'valid' && hasValidCached) {
        return res.json({
          ...cached.result,
          cached: true,
          stale: true,
          staleReason: classification,
          cachedAt: new Date(cached.time).toISOString(),
        });
      }
      return res.json({ ...result, cached: false, stale: false });
    } catch (err) {
      console.error('TrackSolid single vehicle error:', err.message);
      const is1006 = String(err?.message || '').includes('1006');

      if (hasValidCached) {
        return res.json({
          ...cached.result,
          cached: true,
          stale: true,
          staleReason: is1006 ? 'rate_limit_1006' : 'upstream_error',
          cachedAt: new Date(cached.time).toISOString(),
          ...(is1006 ? { retryAfterSeconds: Math.ceil(cooldownMs / 1000) } : {}),
        });
      }

      if (is1006) {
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

module.exports = {
  createDeviceLocationHandler,
  hasValidSingleVehicleLocationPayload,
  classifySingleVehicleLocationPayload,
};
