export const LAST_VALID_JUMBO_STORAGE_KEY = 'awa_fuel_gps_last_valid_jumbo_v1';

export function hasValidVehicleCoordinates(lat, lng) {
  const numLat = Number(lat);
  const numLng = Number(lng);
  if (!Number.isFinite(numLat) || !Number.isFinite(numLng)) return false;
  if (Math.abs(numLat) < 1e-6 && Math.abs(numLng) < 1e-6) return false;
  if (numLat < -90 || numLat > 90 || numLng < -180 || numLng > 180) return false;
  return true;
}

function getDefaultStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {}
  return null;
}

function stripTransientFields(vehicle) {
  if (!vehicle || typeof vehicle !== 'object') return null;
  const copy = { ...vehicle };
  delete copy._isStale;
  delete copy._staleReason;
  delete copy._staleSource;
  delete copy._cachedAt;
  return copy;
}

export function loadLastValidVehicleSnapshot(expectedImei, storage = getDefaultStorage()) {
  if (!storage || !expectedImei) return null;
  try {
    const raw = storage.getItem(LAST_VALID_JUMBO_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const vehicle = parsed && typeof parsed === 'object' ? parsed.vehicle : null;
    if (!vehicle || typeof vehicle !== 'object') return null;
    if (String(vehicle.imei || '').trim() !== String(expectedImei).trim()) return null;
    if (!hasValidVehicleCoordinates(vehicle.lat, vehicle.lng)) return null;

    return {
      vehicle: {
        ...stripTransientFields(vehicle),
        lat: Number(vehicle.lat),
        lng: Number(vehicle.lng),
        _isStale: true,
        _staleReason: 'local_cache_hydrating',
        _staleSource: 'local-storage',
      },
      savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : null,
    };
  } catch {
    return null;
  }
}

export function saveLastValidVehicleSnapshot(vehicle, expectedImei, storage = getDefaultStorage()) {
  if (!storage || !vehicle || !expectedImei) return false;
  if (String(vehicle.imei || '').trim() !== String(expectedImei).trim()) return false;
  if (!hasValidVehicleCoordinates(vehicle.lat, vehicle.lng)) return false;

  try {
    const cleanVehicle = stripTransientFields(vehicle);
    cleanVehicle.lat = Number(vehicle.lat);
    cleanVehicle.lng = Number(vehicle.lng);
    storage.setItem(
      LAST_VALID_JUMBO_STORAGE_KEY,
      JSON.stringify({
        savedAt: new Date().toISOString(),
        vehicle: cleanVehicle,
      })
    );
    return true;
  } catch {
    return false;
  }
}

function extractRetryAfterSeconds(payload) {
  if (!payload || typeof payload !== 'object') return null;
  const sec = Number(payload.retryAfterSeconds);
  if (Number.isFinite(sec) && sec > 0) return Math.ceil(sec);
  const mins = Number(payload.cooldownMinutes);
  if (Number.isFinite(mins) && mins > 0) return Math.ceil(mins * 60);
  return null;
}

function markExistingAsStale(existingVehicle, reason, source = 'memory') {
  if (!existingVehicle || !hasValidVehicleCoordinates(existingVehicle.lat, existingVehicle.lng)) {
    return null;
  }
  return {
    ...existingVehicle,
    lat: Number(existingVehicle.lat),
    lng: Number(existingVehicle.lng),
    _isStale: true,
    _staleReason: reason,
    _staleSource: source,
  };
}

/**
 * Pure state transition for GET /api/tracksolid/device-location responses and errors.
 * Guarantees that temporary API failures, empty responses, or invalid coordinates
 * never erase an existing valid vehicle position and never fabricate fake records.
 */
export function resolveDeviceLocationUpdate({
  responseOk,
  responseStatus,
  payload,
  networkError = false,
  expectedImei,
  inactiveImei = '',
  existingVehicle = null,
  accountTarget = 'fox-company-fleet:jumbo',
  displayName = 'نبيل عبد العال (جامبو)',
}) {
  const hasExistingValid = Boolean(
    existingVehicle && hasValidVehicleCoordinates(existingVehicle.lat, existingVehicle.lng)
  );
  const retryAfterSeconds = extractRetryAfterSeconds(payload);

  // 1. Handle HTTP / network failures without wiping last valid position
  if (networkError || !responseOk) {
    let reason = 'network_error';
    if (!networkError) {
      if (responseStatus === 401) reason = 'auth_401';
      else if (responseStatus === 429) reason = 'rate_limit_429';
      else if (responseStatus === 502 || responseStatus === 503 || responseStatus === 504) reason = 'upstream_502';
      else reason = `http_${responseStatus || 'error'}`;
    }

    const preserved = markExistingAsStale(existingVehicle, reason, 'memory');
    return {
      vehicle: preserved,
      preserveExisting: true,
      shouldPersist: false,
      syncState: {
        freshness: hasExistingValid ? 'stale' : 'error',
        source: hasExistingValid ? 'memory' : null,
        reason,
        retryAfterSeconds,
        lastGpsTime: preserved?.gpsTime || null,
        cachedAt: null,
      },
    };
  }

  // 2. Parse HTTP 200 payload
  const rawList = Array.isArray(payload?.result) ? payload.result : [];
  const match = rawList.find(v => {
    const imei = String(v?.imei || '').trim();
    return imei === String(expectedImei).trim() && imei !== String(inactiveImei).trim();
  });

  if (!match) {
    const reason = 'empty_response';
    const preserved = markExistingAsStale(existingVehicle, reason, 'memory');
    return {
      vehicle: preserved,
      preserveExisting: true,
      shouldPersist: false,
      syncState: {
        freshness: hasExistingValid ? 'stale' : 'error',
        source: hasExistingValid ? 'memory' : null,
        reason,
        retryAfterSeconds,
        lastGpsTime: preserved?.gpsTime || null,
        cachedAt: null,
      },
    };
  }

  // 3. Validate coordinates (reject NaN, null, or 0,0 cold-start fix)
  if (!hasValidVehicleCoordinates(match.lat, match.lng)) {
    const reason = 'invalid_coords';
    if (hasExistingValid) {
      const merged = {
        ...existingVehicle,
        ...stripTransientFields(match),
        rawDeviceName: match.deviceName || existingVehicle.rawDeviceName || '',
        imei: String(expectedImei).trim(),
        account: accountTarget,
        accountName: 'Jumbo',
        deviceName: displayName,
        lat: Number(existingVehicle.lat),
        lng: Number(existingVehicle.lng),
        gpsTime: existingVehicle.gpsTime || match.gpsTime || null,
        _isStale: true,
        _staleReason: reason,
        _staleSource: 'memory',
      };
      return {
        vehicle: merged,
        preserveExisting: true,
        shouldPersist: false,
        syncState: {
          freshness: 'stale',
          source: 'memory',
          reason,
          retryAfterSeconds: null,
          lastGpsTime: merged.gpsTime || null,
          cachedAt: null,
        },
      };
    }

    // No prior valid fix exists — do NOT fabricate coordinates
    return {
      vehicle: null,
      preserveExisting: true,
      shouldPersist: false,
      syncState: {
        freshness: 'error',
        source: null,
        reason,
        retryAfterSeconds: null,
        lastGpsTime: match.gpsTime || null,
        cachedAt: null,
      },
    };
  }

  // 4. Valid real GPS record received (either live or backend stale-cache fallback)
  const isBackendStale = Boolean(payload?.stale);
  const staleReason = isBackendStale ? (payload?.staleReason || 'upstream_stale') : null;
  const normalizedVehicle = {
    ...stripTransientFields(match),
    rawDeviceName: match.deviceName || '',
    imei: String(expectedImei).trim(),
    account: accountTarget,
    accountName: 'Jumbo',
    deviceName: displayName,
    lat: Number(match.lat),
    lng: Number(match.lng),
    _isStale: isBackendStale,
    _staleReason: staleReason,
    _staleSource: isBackendStale ? 'api-stale-cache' : 'api-live',
    _cachedAt: isBackendStale && typeof payload?.cachedAt === 'string' ? payload.cachedAt : null,
  };

  return {
    vehicle: normalizedVehicle,
    preserveExisting: false,
    shouldPersist: true,
    syncState: {
      freshness: isBackendStale ? 'stale' : 'live',
      source: isBackendStale ? 'api-stale-cache' : 'api-live',
      reason: staleReason,
      retryAfterSeconds,
      lastGpsTime: normalizedVehicle.gpsTime || null,
      cachedAt: normalizedVehicle._cachedAt,
    },
  };
}

export function formatLiveSyncBanner(syncState, isRtl, formatGpsTimeFn = v => v) {
  if (!syncState || syncState.freshness === 'live' || syncState.freshness === 'loading') {
    return null;
  }

  const isAuthError = syncState.reason === 'auth_401';
  const hasPosition = syncState.freshness === 'stale';
  const gpsTimeDisplay = syncState.lastGpsTime ? formatGpsTimeFn(String(syncState.lastGpsTime)) : null;
  const retrySec = Number(syncState.retryAfterSeconds);
  const hasRetry = Number.isFinite(retrySec) && retrySec > 0;

  let reasonText = '';
  switch (syncState.reason) {
    case 'auth_401':
      reasonText = isRtl
        ? 'انتهت جلسة المصادقة (401) — يرجى تحديث الصفحة أو إعادة تسجيل الدخول.'
        : 'Authentication required (401) — please refresh the session or sign in again.';
      break;
    case 'rate_limit_429':
    case 'cooldown_1006':
    case 'rate_limit_1006':
      reasonText = isRtl
        ? (hasRetry
            ? `حد طلبات TrackSolid مؤقت (429) — إعادة المحاولة خلال ${retrySec} ثانية.`
            : 'حد طلبات TrackSolid مؤقت (429) — جارٍ إعادة المحاولة تلقائياً.')
        : (hasRetry
            ? `TrackSolid rate limit (429) — retrying in ${retrySec}s.`
            : 'TrackSolid rate limit (429) — retrying automatically.');
      break;
    case 'upstream_502':
    case 'upstream_error':
      reasonText = isRtl
        ? 'تعذر الاتصال بخادم TrackSolid مؤقتاً (502) — جارٍ إعادة المحاولة تلقائياً.'
        : 'Temporary TrackSolid upstream error (502) — retrying automatically.';
      break;
    case 'empty_response':
    case 'empty_upstream_result':
      reasonText = isRtl
        ? 'استجابة مؤقتة فارغة من الخادم — تم الاحتفاظ بآخر موقع معروف.'
        : 'Temporary empty API response — keeping last known position.';
      break;
    case 'invalid_coords':
      reasonText = isRtl
        ? 'إحداثيات GPS غير متاحة حالياً (0,0) — تم الاحتفاظ بآخر موقع صالح.'
        : 'GPS coordinates temporarily unavailable (0,0) — keeping last valid position.';
      break;
    case 'local_cache_hydrating':
      reasonText = isRtl
        ? 'جارٍ الاتصال بالخادم لتحديث الموقع المباشر...'
        : 'Connecting to live server for latest position...';
      break;
    default:
      reasonText = isRtl
        ? 'تعذر تحديث الموقع المباشر مؤقتاً — جارٍ إعادة المحاولة.'
        : 'Live GPS sync temporarily unavailable — retrying automatically.';
      break;
  }

  const badge = hasPosition
    ? (isRtl ? 'آخر موقع معروف • غير مباشر' : 'Last Known • Not Live')
    : (isRtl ? 'تعذر التحميل المباشر' : 'Live Sync Error');

  return {
    severity: isAuthError ? 'error' : (hasPosition ? 'warning' : 'error'),
    badge,
    gpsTimeDisplay,
    reasonText,
  };
}
