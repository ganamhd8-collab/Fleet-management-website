
'use strict';

const express = require('express');
const crypto = require('crypto');
const config = require('../config');
const tracksolid = require('./tracksolid-client');

const app = express();

const CACHE_TTL = 5 * 60 * 1000;
const REQUEST_DELAY = 2000;

let devicesCache = null;
let devicesCacheTime = 0;
let devicesRequestInProgress = null;

function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function authenticate(req, res, next) {
  const expectedKey = process.env.LOCAL_API_KEY;
  const suppliedKey = req.get('x-api-key') || '';

  if (!expectedKey) {
    return res.status(503).json({
      error: 'API authentication is not configured',
    });
  }

  const expected = Buffer.from(expectedKey);
  const supplied = Buffer.from(suppliedKey);

  if (
    expected.length !== supplied.length ||
    !crypto.timingSafeEqual(expected, supplied)
  ) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  next();
}
// Geoapify reverse geocoding - requested only when a vehicle popup opens
const geoapifyCache = new Map();
const GEOAPIFY_CACHE_TTL = 24 * 60 * 60 * 1000;

function normalizeArabicForCompare(str) {
  return String(str || '')
    .replace(/[`'’‘"]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/^محافظه\s+/i, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function cleanAddressPart(part) {
  return String(part || '')
    .replace(/[`]/g, '')
    .replace(/^0\s+(?=\S)/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function formatGeoapifyAddress(props) {
  if (!props || typeof props !== 'object') return '';
  const rawFormatted = String(props.formatted || '').trim();
  const baseParts = rawFormatted
    ? rawFormatted.split(/[,،]/).map(cleanAddressPart).filter(Boolean)
    : [];

  if (baseParts.length === 0) {
    [props.street, props.suburb, props.village, props.town, props.city, props.county, props.state, props.postcode, props.country]
      .map(cleanAddressPart)
      .filter(Boolean)
      .forEach(p => baseParts.push(p));
  }

  // Deduplicate base parts while preserving order
  const parts = [];
  const seen = new Set();
  for (const p of baseParts) {
    const key = normalizeArabicForCompare(p);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    parts.push(p);
  }

  // Determine insertion index just before trailing postcode / country
  const normCountry = normalizeArabicForCompare(props.country);
  const normPostcode = normalizeArabicForCompare(props.postcode);
  let insertAt = parts.length;
  for (let i = parts.length - 1; i >= 0; i--) {
    const nk = normalizeArabicForCompare(parts[i]);
    if (
      (normCountry && nk === normCountry) ||
      (normPostcode && nk === normPostcode) ||
      /^\d{4,7}$/.test(parts[i])
    ) {
      insertAt = i;
    } else {
      break;
    }
  }

  const alreadyContains = candidate => {
    const nc = normalizeArabicForCompare(candidate);
    if (!nc) return true;
    return parts.some(existing => {
      const ne = normalizeArabicForCompare(existing);
      return ne === nc || ne.includes(nc) || nc.includes(ne);
    });
  };

  // Append real county and state (governorate) from Geoapify if missing
  const additions = [];
  const cleanCounty = cleanAddressPart(props.county);
  if (cleanCounty && !alreadyContains(cleanCounty)) {
    additions.push(cleanCounty);
  }
  const cleanState = cleanAddressPart(props.state);
  if (
    cleanState &&
    !alreadyContains(cleanState) &&
    normalizeArabicForCompare(cleanState) !== normalizeArabicForCompare(cleanCounty)
  ) {
    additions.push(cleanState);
  }

  if (additions.length > 0) {
    parts.splice(insertAt, 0, ...additions);
  }

  return parts.join(', ');
}

app.get('/api/geocode/reverse', authenticate, async (req, res) => {
  const lat = Number(req.query.lat);
  const lon = Number(req.query.lon);

  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lon) ||
    lat < -90 || lat > 90 ||
    lon < -180 || lon > 180
  ) {
    return res.status(400).json({ error: 'Valid latitude and longitude are required' });
  }

const cacheKey = `${lat.toFixed(5)},${lon.toFixed(5)}`;
const cached = geoapifyCache.get(cacheKey);

  if (cached && Date.now() - cached.time < GEOAPIFY_CACHE_TTL) {
    return res.json({ address: cached.address, cached: true });
  }

  const apiKey = process.env.GEOAPIFY_API_KEY;

  if (!apiKey) {
    return res.status(503).json({ error: 'Geoapify API key is not configured' });
  }

  try {
    const params = new URLSearchParams({
      lat: String(lat),
      lon: String(lon),
      lang: 'ar',
      apiKey,
    });

    const response = await fetch(
      `https://api.geoapify.com/v1/geocode/reverse?${params}`
    );

    const data = await response.json();

    if (!response.ok) {
      console.error('Geoapify error:', data.message || response.status);
      return res.status(502).json({ error: 'Address lookup failed' });
    }

    const address = formatGeoapifyAddress(data.features?.[0]?.properties);

    if (!address) {
      return res.json({ address: 'العنوان غير متاح لهذا الموقع', cached: false });
    }

    geoapifyCache.set(cacheKey, {
      address,
      time: Date.now(),
    });

    res.json({ address, cached: false });
  } catch (err) {
    console.error('Geoapify request error:', err.message);
    res.status(502).json({ error: 'Could not retrieve address' });
  }
});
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

// Get the latest location of one selected vehicle
app.get('/api/tracksolid/device-location', authenticate, async (req, res) => {
  const imei = typeof req.query.imei === 'string'
    ? req.query.imei.trim()
    : '';

  if (!/^\d{10,20}$/.test(imei)) {
    return res.status(400).json({ error: 'A valid IMEI is required' });
  }

  const now = Date.now();
  const cached = singleVehicleLocationsCache.get(imei);
  const hasValidCached = Boolean(cached && hasValidSingleVehicleLocationPayload(cached.result));

  if (hasValidCached && now - cached.time < SINGLE_VEHICLE_CACHE_TTL) {
    return res.json({ ...cached.result, cached: true, stale: false });
  }

  if (now < bus100LocationsCooldownUntil) {
    const retryAfterSeconds = Math.ceil(
      (bus100LocationsCooldownUntil - now) / 1000
    );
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

  let request = singleVehicleRequests.get(imei);

  if (!request) {
    request = tracksolid.getDeviceLocation(imei)
      .then(result => {
        if (hasValidSingleVehicleLocationPayload(result)) {
          singleVehicleLocationsCache.set(imei, {
            result,
            time: Date.now(),
          });
        }
        return result;
      })
      .catch(err => {
        if (String(err.message).includes('1006')) {
          bus100LocationsCooldownUntil = Date.now() + BUS100_COOLDOWN;
        }
        throw err;
      })
      .finally(() => {
        singleVehicleRequests.delete(imei);
      });

    singleVehicleRequests.set(imei, request);
  }

  try {
    const result = await request;
    if (!hasValidSingleVehicleLocationPayload(result) && hasValidCached) {
      return res.json({
        ...cached.result,
        cached: true,
        stale: true,
        staleReason: 'empty_upstream_result',
        cachedAt: new Date(cached.time).toISOString(),
      });
    }
    return res.json({ ...result, cached: false, stale: false });
  } catch (err) {
    console.error('TrackSolid single vehicle error:', err.message);
    const is1006 = String(err.message).includes('1006');

    if (hasValidCached) {
      return res.json({
        ...cached.result,
        cached: true,
        stale: true,
        staleReason: is1006 ? 'rate_limit_1006' : 'upstream_error',
        cachedAt: new Date(cached.time).toISOString(),
        ...(is1006 ? { retryAfterSeconds: Math.ceil(BUS100_COOLDOWN / 1000) } : {}),
      });
    }

    if (is1006) {
      return res.status(429).json({
        error: 'TrackSolid rate limit reached',
        cooldownMinutes: 15,
        retryAfterSeconds: Math.ceil(BUS100_COOLDOWN / 1000),
      });
    }

    return res.status(502).json({
      error: 'Could not retrieve vehicle location',
      details: err.message,
    });
  }
});
app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'ok',
    service: 'protrack365-api',
  });
});

app.get('/api/tracksolid/subaccounts', authenticate, async (req, res) => {
  try {
    const result = await tracksolid.listSubAccounts();
    res.json(result);
  } catch (err) {
    console.error('TrackSolid subaccounts error:', err.message);
    res.status(502).json({
      error: 'Could not retrieve TrackSolid subaccounts',
      details: err.message,
    });
  }
});

app.get('/api/tracksolid/devices', authenticate, async (req, res) => {
  try {
    const target = req.query.target;

    if (typeof target !== 'string' || !target.trim()) {
      return res.status(400).json({
        error: 'A valid target account is required',
      });
    }

    const result = await tracksolid.listDevices(target.trim());
    res.json(result);
  } catch (err) {
    console.error('TrackSolid devices error:', err.message);
    res.status(502).json({
      error: 'Could not retrieve TrackSolid devices',
      details: err.message,
    });
  }
});

async function collectAllDevices() {
  const accountsResponse = await tracksolid.listSubAccounts();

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
      const response = await tracksolid.listDevices(account.trim());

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
        reason: 'Could not retrieve devices',
      });
    }

    if (i < accounts.length - 1) {
      await delay(REQUEST_DELAY);
    }
  }

  const devices = [
    ...devicesByImei.values(),
    ...devicesWithoutImei,
  ];

  return {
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
  };
}

app.get('/api/tracksolid/all-devices', authenticate, async (req, res) => {
  try {
    if (devicesCache && Date.now() - devicesCacheTime < CACHE_TTL) {
      return res.json({
        ...devicesCache,
        cached: true,
      });
    }

    if (!devicesRequestInProgress) {
      devicesRequestInProgress = collectAllDevices()
        .then(result => {
          devicesCache = result;
          devicesCacheTime = Date.now();
          return result;
        })
        .finally(() => {
          devicesRequestInProgress = null;
        });
    }

    const result = await devicesRequestInProgress;

    res.json({
      ...result,
      cached: false,
    });
  } catch (err) {
    console.error('TrackSolid all-devices error:', err.message);

    res.status(502).json({
      error: 'Could not retrieve all TrackSolid devices',
    });
  }
});


// Bus100 real GPS locations - isolated cache and rate-limit protection
const BUS100_ACCOUNT = 'HK-Bus100';
const BUS100_COOLDOWN = 15 * 60 * 1000;

let bus100LocationsCache = null;
let bus100LocationsCacheTime = 0;
let bus100LocationsRequestInProgress = null;
let bus100LocationsCooldownUntil = 0;
// Cache and request deduplication for individually selected vehicles
const singleVehicleLocationsCache = new Map();
const singleVehicleRequests = new Map();
const SINGLE_VEHICLE_CACHE_TTL = 25 * 1000;
app.get('/api/tracksolid/bus100-locations', authenticate, async (req, res) => {
  const now = Date.now();

  if (now < bus100LocationsCooldownUntil) {
    return res.status(429).json({
      error: 'TrackSolid rate-limit cooldown is active',
      retryAfterSeconds: Math.ceil(
        (bus100LocationsCooldownUntil - now) / 1000
      ),
    });
  }

  if (
    bus100LocationsCache &&
    now - bus100LocationsCacheTime < CACHE_TTL
  ) {
    return res.json({
      ...bus100LocationsCache,
      cached: true,
    });
  }

  if (!bus100LocationsRequestInProgress) {
    bus100LocationsRequestInProgress = tracksolid
      .listDeviceLocations(BUS100_ACCOUNT)
      .then(result => {
        bus100LocationsCache = result;
        bus100LocationsCacheTime = Date.now();
        return result;
      })
      .catch(err => {
        if (String(err.message).includes('1006')) {
          bus100LocationsCooldownUntil =
            Date.now() + BUS100_COOLDOWN;
        }
        throw err;
      })
      .finally(() => {
        bus100LocationsRequestInProgress = null;
      });
  }

  try {
    const result = await bus100LocationsRequestInProgress;

    res.json({
      ...result,
      cached: false,
    });
  } catch (err) {
    console.error('TrackSolid Bus100 locations error:', err.message);

    if (String(err.message).includes('1006')) {
      return res.status(429).json({
        error: 'TrackSolid rate limit reached. Please wait before retrying.',
        cooldownMinutes: 15,
      });
    }

    res.status(502).json({
      error: 'Could not retrieve Bus100 GPS locations',
    });
  }
});



const OTHER_TRACKSOLID_ACCOUNTS = [
  { target: 'private200', name: 'خوارج' },
  { target: 'M3000', name: 'البطاطس' },
  { target: 'Egy200', name: 'ايجيبت تريد' },
  { target: 'Captainx', name: 'Captainx' },
  { target: 'Fox40', name: 'Fox40' },
  { target: 'cam.fox', name: 'تسويق' },
  { target: 'Sales.egy', name: 'Sales.egy' },
  { target: 'egypt2026', name: 'المصرين' },
  { target: 'softwfox', name: 'softwfox' },
];

let otherAccountsLocationsCache = null;
let otherAccountsLocationsCacheTime = 0;
let otherAccountsLocationsRequest = null;

app.get('/api/tracksolid/other-account-locations', authenticate, async (req, res) => {
  const now = Date.now();

  if (
    otherAccountsLocationsCache &&
    now - otherAccountsLocationsCacheTime < CACHE_TTL
  ) {
    return res.json({ ...otherAccountsLocationsCache, cached: true });
  }

  if (!otherAccountsLocationsRequest) {
    otherAccountsLocationsRequest = (async () => {
      const allLocations = [];
      const failedAccounts = [];

      for (let i = 0; i < OTHER_TRACKSOLID_ACCOUNTS.length; i++) {
        const account = OTHER_TRACKSOLID_ACCOUNTS[i];

        try {
          if (i > 0) {
            await new Promise(resolve => setTimeout(resolve, 500));
          }

          const response = await tracksolid.listDeviceLocations(account.target);
          const locations = response && Array.isArray(response.result)
            ? response.result
            : [];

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

          if (String(err.message).includes('1006')) {
            break;
          }
        }
      }

      return {
        code: 0,
        result: allLocations,
        failedAccounts,
      };
    })().finally(() => {
      otherAccountsLocationsRequest = null;
    });
  }

  try {
    const result = await otherAccountsLocationsRequest;

    if (result.result.length > 0) {
      otherAccountsLocationsCache = result;
      otherAccountsLocationsCacheTime = Date.now();
    }

    res.json({ ...result, cached: false });
  } catch (err) {
    console.error('Other TrackSolid accounts error:', err.message);
    res.status(502).json({
      error: 'Could not retrieve other account GPS locations',
    });
  }
});



// Isolated single-vehicle refresh for the nine non-BUS100 accounts.
const OTHER_SINGLE_VEHICLE_CACHE_TTL = 25 * 1000;
const OTHER_SINGLE_VEHICLE_COOLDOWN = 15 * 60 * 1000;
const otherSingleVehicleLocationsCache = new Map();
const otherSingleVehicleRequests = new Map();
let otherAccountsSingleVehicleCooldownUntil = 0;

app.get('/api/tracksolid/other-account-device-location', authenticate, async (req, res) => {
  const account = typeof req.query.account === 'string' ? req.query.account.trim() : '';
  const imei = typeof req.query.imei === 'string' ? req.query.imei.trim() : '';

  if (!OTHER_TRACKSOLID_ACCOUNTS.some(item => item.target === account)) {
    return res.status(400).json({ error: 'An allowed account is required' });
  }

  if (!/^\d{10,20}$/.test(imei)) {
    return res.status(400).json({ error: 'A valid IMEI is required' });
  }

  const now = Date.now();

  if (now < otherAccountsSingleVehicleCooldownUntil) {
    return res.status(429).json({
      error: 'TrackSolid request cooldown is active',
      retryAfterSeconds: Math.ceil((otherAccountsSingleVehicleCooldownUntil - now) / 1000),
    });
  }

  const key = account + ':' + imei;
  const cached = otherSingleVehicleLocationsCache.get(key);

  if (cached && now - cached.time < OTHER_SINGLE_VEHICLE_CACHE_TTL) {
    return res.json({ ...cached.result, cached: true });
  }

  let request = otherSingleVehicleRequests.get(key);

  if (!request) {
    request = tracksolid.getDeviceLocation(imei)
      .then(result => {
        otherSingleVehicleLocationsCache.set(key, {
          result,
          time: Date.now(),
        });
        return result;
      })
      .catch(err => {
        if (String(err.message || '').includes('1006')) {
          otherAccountsSingleVehicleCooldownUntil =
            Date.now() + OTHER_SINGLE_VEHICLE_COOLDOWN;
        }
        throw err;
      })
      .finally(() => {
        otherSingleVehicleRequests.delete(key);
      });

    otherSingleVehicleRequests.set(key, request);
  }

  try {
    const result = await request;
    return res.json({ ...result, cached: false });
  } catch (err) {
    console.error('Other account single vehicle location error:', account, imei, err.message);

    if (String(err.message || '').includes('1006')) {
      return res.status(429).json({
        error: 'TrackSolid request frequency limit reached',
        retryAfterSeconds: Math.ceil(OTHER_SINGLE_VEHICLE_COOLDOWN / 1000),
      });
    }

    return res.status(502).json({
      error: 'Could not retrieve vehicle GPS location',
      details: err.message,
    });
  }
});

app.get('/api/tracksolid/test-device-location', authenticate, async (req, res) => {
  const imei = typeof req.query.imei === 'string' ? req.query.imei.trim() : '';

  if (!/^\d{10,20}$/.test(imei)) {
    return res.status(400).json({ error: 'A valid IMEI is required' });
  }

  try {
    const result = await tracksolid.getDeviceLocation(imei);
    res.json(result);
  } catch (err) {
    console.error('TrackSolid test location error:', err.message);
    res.status(502).json({
      error: 'Could not retrieve test device location',
      details: err.message,
    });
  }
});
// Isolated Historical Track Playback cache (5 min TTL, max 50 queries, separate 1006 cooldown)
const DEVICE_TRACK_CACHE_TTL = 5 * 60 * 1000;
const DEVICE_TRACK_COOLDOWN = 15 * 60 * 1000;
const DEVICE_TRACK_MAX_DAYS = 7;
const deviceTrackCache = new Map();
const deviceTrackRequests = new Map();
let deviceTrackCooldownUntil = 0;

app.get('/api/tracksolid/device-track', authenticate, async (req, res) => {
  const imei = typeof req.query.imei === 'string' ? req.query.imei.trim() : '';
  const beginTime = typeof req.query.beginTime === 'string' ? req.query.beginTime.trim() : '';
  const endTime = typeof req.query.endTime === 'string' ? req.query.endTime.trim() : '';
  const dtPattern = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/;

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
  if (endMs - startMs > DEVICE_TRACK_MAX_DAYS * 24 * 60 * 60 * 1000 + 60 * 1000) {
    return res.status(400).json({ error: `Maximum track query range is ${DEVICE_TRACK_MAX_DAYS} days` });
  }

  const now = Date.now();
  if (now < deviceTrackCooldownUntil) {
    return res.status(429).json({
      error: 'TrackSolid historical track cooldown is active',
      retryAfterSeconds: Math.ceil((deviceTrackCooldownUntil - now) / 1000),
    });
  }

  const cacheKey = `${imei}|${beginTime}|${endTime}`;
  const cached = deviceTrackCache.get(cacheKey);
  if (cached && now - cached.time < DEVICE_TRACK_CACHE_TTL) {
    return res.json({ ...cached.result, cached: true });
  }

  let request = deviceTrackRequests.get(cacheKey);
  if (!request) {
    request = tracksolid.getDeviceTrack(imei, beginTime, endTime)
      .then(result => {
        if (deviceTrackCache.size >= 50) {
          const oldestKey = deviceTrackCache.keys().next().value;
          if (oldestKey) deviceTrackCache.delete(oldestKey);
        }
        deviceTrackCache.set(cacheKey, { result, time: Date.now() });
        return result;
      })
      .catch(err => {
        if (String(err.message || '').includes('1006')) {
          deviceTrackCooldownUntil = Date.now() + DEVICE_TRACK_COOLDOWN;
        }
        throw err;
      })
      .finally(() => {
        deviceTrackRequests.delete(cacheKey);
      });
    deviceTrackRequests.set(cacheKey, request);
  }

  try {
    const result = await request;
    return res.json({ ...result, cached: false });
  } catch (err) {
    console.error('TrackSolid historical track error:', imei, err.message);
    if (String(err.message || '').includes('1006')) {
      return res.status(429).json({
        error: 'TrackSolid rate limit reached for historical track query',
        retryAfterSeconds: Math.ceil(DEVICE_TRACK_COOLDOWN / 1000),
      });
    }
    return res.status(502).json({
      error: 'Could not retrieve historical GPS track',
      details: err.message,
    });
  }
});

function start() {
  return new Promise((resolve, reject) => {
    const httpServer = app.listen(
      config.api.port,
      config.api.host,
      () => {
        console.log(`REST API listening on ${config.api.host}:${config.api.port}`);
        resolve(httpServer);
      }
    );

    httpServer.once('error', reject);
  });
}

module.exports = { start };

