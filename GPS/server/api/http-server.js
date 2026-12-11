
'use strict';

const express = require('express');
const crypto = require('crypto');
const config = require('../config');
const tracksolid = require('./tracksolid-client');
const {
  createDeviceLocationHandler,
  createBus100LocationsHandler,
  createOtherAccountDeviceLocationHandler,
  createDeviceTrackHandler,
  createAllDevicesHandler,
  createOtherAccountLocationsHandler,
  createSubaccountsHandler,
  createDevicesByTargetHandler,
} = require('./tracksolid-route-handlers');

const app = express();

const CACHE_TTL = 5 * 60 * 1000;
const REQUEST_DELAY = 2000;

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
// Isolated cooldown, cache, and request deduplication for single-vehicle location lookups
const SINGLE_VEHICLE_CACHE_TTL = 25 * 1000;
const SINGLE_VEHICLE_COOLDOWN = 15 * 60 * 1000;
const singleVehicleLocationsCache = new Map();
const singleVehicleRequests = new Map();
let singleVehicleCooldownUntil = 0;

// Get the latest location of one selected vehicle
app.get(
  '/api/tracksolid/device-location',
  authenticate,
  createDeviceLocationHandler({
    getDeviceLocation: imei => tracksolid.getDeviceLocation(imei),
    cache: singleVehicleLocationsCache,
    requests: singleVehicleRequests,
    cacheTtlMs: SINGLE_VEHICLE_CACHE_TTL,
    cooldownMs: SINGLE_VEHICLE_COOLDOWN,
    getCooldownUntil: () => singleVehicleCooldownUntil,
    setCooldownUntil: ts => {
      singleVehicleCooldownUntil = ts;
    },
  })
);
app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'ok',
    service: 'protrack365-api',
  });
});

app.get(
  '/api/tracksolid/subaccounts',
  authenticate,
  createSubaccountsHandler({
    listSubAccounts: () => tracksolid.listSubAccounts(),
    cacheTtlMs: CACHE_TTL,
    cooldownMs: 15 * 60 * 1000,
  })
);

app.get(
  '/api/tracksolid/devices',
  authenticate,
  createDevicesByTargetHandler({
    listDevices: target => tracksolid.listDevices(target),
    cacheTtlMs: CACHE_TTL,
    cooldownMs: 15 * 60 * 1000,
  })
);

app.get(
  '/api/tracksolid/all-devices',
  authenticate,
  createAllDevicesHandler({
    listSubAccounts: () => tracksolid.listSubAccounts(),
    listDevices: account => tracksolid.listDevices(account),
    cacheTtlMs: CACHE_TTL,
    cooldownMs: 15 * 60 * 1000,
    requestDelayMs: REQUEST_DELAY,
    delayFn: delay,
  })
);

// Bus100 real GPS locations - isolated cache and rate-limit protection
const BUS100_ACCOUNT = 'HK-Bus100';
const BUS100_COOLDOWN = 15 * 60 * 1000;
let bus100LocationsCooldownUntil = 0;

app.get(
  '/api/tracksolid/bus100-locations',
  authenticate,
  createBus100LocationsHandler({
    account: BUS100_ACCOUNT,
    listDeviceLocations: account => tracksolid.listDeviceLocations(account),
    cacheTtlMs: CACHE_TTL,
    cooldownMs: BUS100_COOLDOWN,
    getCooldownUntil: () => bus100LocationsCooldownUntil,
    setCooldownUntil: ts => {
      bus100LocationsCooldownUntil = ts;
    },
  })
);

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

app.get(
  '/api/tracksolid/other-account-locations',
  authenticate,
  createOtherAccountLocationsHandler({
    accounts: OTHER_TRACKSOLID_ACCOUNTS,
    listDeviceLocations: target => tracksolid.listDeviceLocations(target),
    cacheTtlMs: CACHE_TTL,
    cooldownMs: 15 * 60 * 1000,
    requestDelayMs: 500,
    delayFn: delay,
  })
);

// Isolated single-vehicle refresh for the nine non-BUS100 accounts.
const OTHER_SINGLE_VEHICLE_CACHE_TTL = 25 * 1000;
const OTHER_SINGLE_VEHICLE_COOLDOWN = 15 * 60 * 1000;
const otherSingleVehicleLocationsCache = new Map();
const otherSingleVehicleRequests = new Map();
let otherAccountsSingleVehicleCooldownUntil = 0;

app.get(
  '/api/tracksolid/other-account-device-location',
  authenticate,
  createOtherAccountDeviceLocationHandler({
    allowedAccounts: OTHER_TRACKSOLID_ACCOUNTS,
    getDeviceLocation: imei => tracksolid.getDeviceLocation(imei),
    cache: otherSingleVehicleLocationsCache,
    requests: otherSingleVehicleRequests,
    cacheTtlMs: OTHER_SINGLE_VEHICLE_CACHE_TTL,
    cooldownMs: OTHER_SINGLE_VEHICLE_COOLDOWN,
    getCooldownUntil: () => otherAccountsSingleVehicleCooldownUntil,
    setCooldownUntil: ts => {
      otherAccountsSingleVehicleCooldownUntil = ts;
    },
  })
);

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

app.get(
  '/api/tracksolid/device-track',
  authenticate,
  createDeviceTrackHandler({
    getDeviceTrack: (imei, beginTime, endTime) => tracksolid.getDeviceTrack(imei, beginTime, endTime),
    cache: deviceTrackCache,
    requests: deviceTrackRequests,
    cacheTtlMs: DEVICE_TRACK_CACHE_TTL,
    cooldownMs: DEVICE_TRACK_COOLDOWN,
    maxDays: DEVICE_TRACK_MAX_DAYS,
    getCooldownUntil: () => deviceTrackCooldownUntil,
    setCooldownUntil: ts => {
      deviceTrackCooldownUntil = ts;
    },
  })
);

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

