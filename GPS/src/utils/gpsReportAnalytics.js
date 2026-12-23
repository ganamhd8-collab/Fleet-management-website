/**
 * Pure analytics engine for Real-Time GPS Tracking Reports Center.
 * Operates exclusively on real GPS points returned by GET /api/tracksolid/device-track
 * (Tracksolid Pro jimi.device.track.list). Never fabricates or mocks records.
 */

export function haversineKm(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
    Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export function parseTrackTimestampMs(raw) {
  if (!raw) return NaN;
  const str = String(raw).trim();
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(str)) {
    return Date.parse(str.replace(' ', 'T') + 'Z');
  }
  return Date.parse(str);
}

const CAIRO_PARTS_FMT = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Africa/Cairo',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
});

export function getCairoDateParts(date = new Date()) {
  const parts = {};
  for (const p of CAIRO_PARTS_FMT.formatToParts(date)) {
    if (p.type !== 'literal') parts[p.type] = p.value;
  }
  const hour = parts.hour === '24' ? '00' : parts.hour;
  const dateStr = `${parts.year}-${parts.month}-${parts.day}`;
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    hour: Number(hour),
    minute: Number(parts.minute),
    second: Number(parts.second),
    dateStr,
    dateTimeStr: `${dateStr} ${hour}:${parts.minute}:${parts.second}`,
  };
}

export function cairoTodayDateStr(now = new Date()) {
  return getCairoDateParts(now).dateStr;
}

export function cairoDaysAgoDateStr(days, now = new Date()) {
  const p = getCairoDateParts(now);
  const d = new Date(Date.UTC(p.year, p.month - 1, p.day - days));
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

/**
 * DST-aware conversion of an Africa/Cairo local calendar date + time
 * into an exact UTC Date (handles both UTC+2 standard and UTC+3 DST).
 */
export function cairoLocalToUtcDate(dateStr, timeStr = '00:00:00') {
  const dMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateStr || '').trim());
  const tMatch = /^(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(String(timeStr || '').trim());
  if (!dMatch || !tMatch) return null;
  const y = Number(dMatch[1]);
  const m = Number(dMatch[2]);
  const d = Number(dMatch[3]);
  const hh = Number(tMatch[1]);
  const mm = Number(tMatch[2]);
  const ss = Number(tMatch[3] || 0);
  const desiredWallMs = Date.UTC(y, m - 1, d, hh, mm, ss);
  let guessMs = desiredWallMs - 2 * 3600 * 1000;
  for (let i = 0; i < 4; i++) {
    const actual = getCairoDateParts(new Date(guessMs));
    const actualWallMs = Date.UTC(actual.year, actual.month - 1, actual.day, actual.hour, actual.minute, actual.second);
    const diff = desiredWallMs - actualWallMs;
    if (diff === 0) break;
    guessMs += diff;
  }
  return new Date(guessMs);
}

export function formatUtcDateForTrackSolid(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())} ${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}:${pad(date.getUTCSeconds())}`;
}

export function formatTrackSolidUtcToCairo(gpsTime) {
  const ms = parseTrackTimestampMs(gpsTime);
  if (!Number.isFinite(ms)) return String(gpsTime || '');
  return getCairoDateParts(new Date(ms)).dateTimeStr;
}

/**
 * Normalizes raw Tracksolid device-track points into clean, sorted points.
 * Filters invalid coordinates and unrealistic GPS teleports (> 240 km/h jump).
 */
export function normalizeTrackPoints(rawPoints) {
  if (!Array.isArray(rawPoints)) return [];
  const parsed = [];
  for (const pt of rawPoints) {
    const lat = Number(pt?.lat ?? pt?.latitude);
    const lng = Number(pt?.lng ?? pt?.lon ?? pt?.longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    if (lat === 0 && lng === 0) continue;
    if (lat < -90 || lat > 90 || lng < -180 || lng > 180) continue;

    const gpsTime = String(pt?.gpsTime || pt?.gps_time || pt?.time || '').trim();
    const ts = parseTrackTimestampMs(gpsTime);
    if (!Number.isFinite(ts)) continue;

    const hasExplicitSpeed = pt?.gpsSpeed !== undefined && pt?.gpsSpeed !== null
      ? true
      : (pt?.speed !== undefined && pt?.speed !== null);
    const rawSpeed = Number(pt?.gpsSpeed ?? pt?.speed ?? 0);
    const speed = Number.isFinite(rawSpeed) && rawSpeed >= 0 ? rawSpeed : 0;
    const rawDir = Number(pt?.direction ?? pt?.course ?? 0);
    const direction = Number.isFinite(rawDir) ? ((rawDir % 360) + 360) % 360 : 0;

    const cairoParts = getCairoDateParts(new Date(ts));
    parsed.push({
      lat,
      lng,
      gpsTime,
      cairoTime: cairoParts.dateTimeStr,
      cairoDate: cairoParts.dateStr,
      ts,
      speed,
      speedMissing: !hasExplicitSpeed,
      direction,
    });
  }

  parsed.sort((a, b) => a.ts - b.ts);

  // Deduplicate identical timestamps, recover from stale 0-speed reconnect packets, and filter impossible GPS jumps
  const cleaned = [];
  for (const pt of parsed) {
    if (cleaned.length === 0) {
      cleaned.push(pt);
      continue;
    }
    const prev = cleaned[cleaned.length - 1];
    if (pt.ts === prev.ts) continue;
    const dtHours = (pt.ts - prev.ts) / 3600000;
    const distKm = haversineKm(prev.lat, prev.lng, pt.lat, pt.lng);
    if (dtHours > 0 && distKm > 0.5 && distKm / dtHours > 240) {
      // Check if `prev` was a stale 0 km/h reconnect packet holding older coordinates while `pt` is valid relative to `prev2`
      if (cleaned.length >= 2 && prev.speed < 2) {
        const prev2 = cleaned[cleaned.length - 2];
        const distPrev2ToPrev = haversineKm(prev2.lat, prev2.lng, prev.lat, prev.lng);
        const dtPrev2ToPtHours = (pt.ts - prev2.ts) / 3600000;
        const distPrev2ToPt = haversineKm(prev2.lat, prev2.lng, pt.lat, pt.lng);
        if (distPrev2ToPrev < 0.05 && dtPrev2ToPtHours > 0 && distPrev2ToPt / dtPrev2ToPtHours <= 240) {
          cleaned.pop();
          cleaned.push(pt);
          continue;
        }
      }
      continue;
    }
    if (pt.speedMissing && dtHours > 0 && dtHours <= 0.5 && distKm >= 0.05) {
      pt.speed = Number((distKm / dtHours).toFixed(1));
    }
    cleaned.push(pt);
  }
  return cleaned;
}

/**
 * Segments real GPS track points into Trips and Parking/Stop intervals.
 */
export function analyzeTrackData(rawPoints, options = {}) {
  const minStopMinutes = Number(options.minStopMinutes) > 0 ? Number(options.minStopMinutes) : 2;
  const speedLimitKmh = Number(options.speedLimitKmh) > 0 ? Number(options.speedLimitKmh) : 80;
  const movingThresholdKmh = 2;

  const points = normalizeTrackPoints(rawPoints);
  if (points.length === 0) {
    return {
      points: [],
      trips: [],
      stops: [],
      dailyMileage: [],
      overspeedEvents: [],
      summary: {
        pointCount: 0,
        totalDistanceKm: 0,
        totalDrivingSec: 0,
        totalStoppedSec: 0,
        maxSpeedKmh: 0,
        avgMovingSpeedKmh: 0,
        tripCount: 0,
        stopCount: 0,
        overspeedCount: 0,
      },
    };
  }

  let totalDistanceKm = 0;
  let totalDrivingSec = 0;
  let totalStoppedSec = 0;
  let maxSpeedKmh = 0;
  let movingSpeedSum = 0;
  let movingSpeedCount = 0;

  const dailyMap = new Map();
  const ensureDay = (dayKey) => {
    if (!dailyMap.has(dayKey)) {
      dailyMap.set(dayKey, {
        date: dayKey,
        distanceKm: 0,
        drivingSec: 0,
        stoppedSec: 0,
        maxSpeedKmh: 0,
        speedSum: 0,
        movingCount: 0,
        points: 0,
      });
    }
    return dailyMap.get(dayKey);
  };

  // Split any [startMs, endMs] interval cleanly across Africa/Cairo 00:00–24:00 calendar-day boundaries.
  const addSplitDuration = (startMs, endMs, totalAttrSec, isMovingSeg) => {
    if (endMs <= startMs || totalAttrSec <= 0) return;
    const rawSpan = endMs - startMs;
    // Attribute only up to totalAttrSec (capped at 30 min gap so missing GPS is never treated as a stop)
    const effectiveEndMs = startMs + Math.min(rawSpan, totalAttrSec * 1000);
    let cursor = startMs;
    while (cursor < effectiveEndMs) {
      const cDate = getCairoDateParts(new Date(cursor)).dateStr;
      const nextDayStart = cairoLocalToUtcDate(cDate, '23:59:59');
      const boundaryMs = nextDayStart ? nextDayStart.getTime() + 1000 : effectiveEndMs;
      const segEnd = Math.min(effectiveEndMs, boundaryMs);
      const sec = Math.max(0, (segEnd - cursor) / 1000);
      if (sec > 0) {
        const dRec = ensureDay(cDate);
        if (isMovingSeg) {
          dRec.drivingSec += sec;
        } else {
          dRec.stoppedSec += sec;
        }
      }
      cursor = segEnd <= cursor ? effectiveEndMs : segEnd;
    }
  };

  // Pass 1: Distance, daily breakdown (Africa/Cairo calendar day), speed stats
  for (let i = 0; i < points.length; i++) {
    const pt = points[i];
    const dayKey = pt.cairoDate || getCairoDateParts(new Date(pt.ts)).dateStr;
    const day = ensureDay(dayKey);
    day.points += 1;
    if (pt.speed > maxSpeedKmh) maxSpeedKmh = pt.speed;
    if (pt.speed > day.maxSpeedKmh) day.maxSpeedKmh = pt.speed;
    if (pt.speed >= movingThresholdKmh) {
      movingSpeedSum += pt.speed;
      movingSpeedCount += 1;
      day.speedSum += pt.speed;
      day.movingCount += 1;
    }

    if (i > 0) {
      const prev = points[i - 1];
      const dtSec = Math.max(0, (pt.ts - prev.ts) / 1000);
      const segDist = haversineKm(prev.lat, prev.lng, pt.lat, pt.lng);
      const impliedKmh = dtSec > 0 ? segDist / (dtSec / 3600) : 0;
      const isEndpointMoving = pt.speed >= movingThresholdKmh || prev.speed >= movingThresholdKmh;
      // Multi-minute gaps (>3 min) only count as moving if displacement implies >= 2 km/h; gaps > 30 min are missing coverage (neither driving nor stop)
      const isMovingSeg = dtSec > 180
        ? (dtSec <= 1800 && isEndpointMoving && impliedKmh >= movingThresholdKmh)
        : isEndpointMoving;

      if (isMovingSeg) {
        totalDistanceKm += segDist;
        day.distanceKm += segDist;
      }

      if (dtSec <= 1800) {
        if (isMovingSeg) {
          totalDrivingSec += dtSec;
        } else {
          totalStoppedSec += dtSec;
        }
        addSplitDuration(prev.ts, pt.ts, dtSec, isMovingSeg);
      }
    }
  }

  // Pass 2: Detect Parking / Stop intervals (continuous stationary points >= minStopMinutes)
  const stops = [];
  let stopStartIdx = -1;
  const finalizeStop = (startIdx, endIdx) => {
    const startPt = points[startIdx];
    const endPt = points[endIdx];
    const durationSec = Math.max(0, Math.round((endPt.ts - startPt.ts) / 1000));
    if (durationSec >= minStopMinutes * 60) {
      stops.push({
        id: `stop-${stops.length + 1}`,
        index: stops.length + 1,
        startTime: startPt.cairoTime || startPt.gpsTime,
        endTime: endPt.cairoTime || endPt.gpsTime,
        durationSec,
        lat: Number(startPt.lat.toFixed(6)),
        lng: Number(startPt.lng.toFixed(6)),
        pointCount: endIdx - startIdx + 1,
      });
    }
  };

  for (let i = 0; i < points.length; i++) {
    const isStationary = points[i].speed < movingThresholdKmh;
    if (isStationary) {
      if (stopStartIdx === -1) stopStartIdx = i;
    } else if (stopStartIdx !== -1) {
      finalizeStop(stopStartIdx, i - 1);
      stopStartIdx = -1;
    }
  }
  if (stopStartIdx !== -1) {
    finalizeStop(stopStartIdx, points.length - 1);
  }

  // Pass 3: Segment into Trips (separated by stops >= minStopMinutes or time gap >= 30 min)
  const trips = [];
  let tripStartIdx = -1;
  let idleRunStartIdx = -1;
  const pushTrip = (sIdx, eIdx) => {
    if (sIdx < 0 || eIdx <= sIdx) return;
    let dist = 0;
    let maxSpd = 0;
    let spdSum = 0;
    let spdCnt = 0;
    for (let k = sIdx; k <= eIdx; k++) {
      const p = points[k];
      if (p.speed > maxSpd) maxSpd = p.speed;
      if (p.speed >= movingThresholdKmh) {
        spdSum += p.speed;
        spdCnt += 1;
      }
      if (k > sIdx) {
        dist += haversineKm(points[k - 1].lat, points[k - 1].lng, p.lat, p.lng);
      }
    }
    const durationSec = Math.max(0, Math.round((points[eIdx].ts - points[sIdx].ts) / 1000));
    if (dist < 0.05 && maxSpd < movingThresholdKmh) return;
    trips.push({
      id: `trip-${trips.length + 1}`,
      index: trips.length + 1,
      startTime: points[sIdx].cairoTime || points[sIdx].gpsTime,
      endTime: points[eIdx].cairoTime || points[eIdx].gpsTime,
      startLat: Number(points[sIdx].lat.toFixed(6)),
      startLng: Number(points[sIdx].lng.toFixed(6)),
      endLat: Number(points[eIdx].lat.toFixed(6)),
      endLng: Number(points[eIdx].lng.toFixed(6)),
      distanceKm: Number(dist.toFixed(2)),
      durationSec,
      maxSpeedKmh: Number(maxSpd.toFixed(1)),
      avgSpeedKmh: spdCnt > 0 ? Number((spdSum / spdCnt).toFixed(1)) : 0,
      pointCount: eIdx - sIdx + 1,
    });
  };

  for (let i = 0; i < points.length; i++) {
    const pt = points[i];
    const prev = i > 0 ? points[i - 1] : null;
    const dtSec = prev ? (pt.ts - prev.ts) / 1000 : 0;
    const largeGap = prev && dtSec > 30 * 60;
    const segDistKm = prev ? haversineKm(prev.lat, prev.lng, pt.lat, pt.lng) : 0;
    const impliedKmh = prev && dtSec > 0 ? segDistKm / (dtSec / 3600) : 0;
    const isStationaryGap = prev && dtSec >= minStopMinutes * 60 && impliedKmh < movingThresholdKmh && segDistKm < 0.15;

    if ((largeGap || isStationaryGap) && tripStartIdx !== -1) {
      const endIdx = idleRunStartIdx !== -1 ? idleRunStartIdx - 1 : i - 1;
      pushTrip(tripStartIdx, endIdx);
      tripStartIdx = -1;
      idleRunStartIdx = -1;
    }

    if (pt.speed >= movingThresholdKmh) {
      if (tripStartIdx === -1) tripStartIdx = i;
      idleRunStartIdx = -1;
    } else if (tripStartIdx !== -1) {
      if (idleRunStartIdx === -1) idleRunStartIdx = i;
      const idleSec = (pt.ts - points[idleRunStartIdx].ts) / 1000;
      if (idleSec >= minStopMinutes * 60) {
        pushTrip(tripStartIdx, Math.max(tripStartIdx, idleRunStartIdx - 1));
        tripStartIdx = -1;
        idleRunStartIdx = -1;
      }
    }
  }
  if (tripStartIdx !== -1) {
    const endIdx = idleRunStartIdx !== -1 ? Math.max(tripStartIdx, idleRunStartIdx - 1) : points.length - 1;
    pushTrip(tripStartIdx, endIdx);
  }

  // Pass 4: Detect Overspeed events (continuous points > speedLimitKmh)
  const overspeedEvents = [];
  let overStartIdx = -1;
  const finalizeOverspeed = (sIdx, eIdx) => {
    let peak = 0;
    let peakPt = points[sIdx];
    for (let k = sIdx; k <= eIdx; k++) {
      if (points[k].speed > peak) {
        peak = points[k].speed;
        peakPt = points[k];
      }
    }
    const durationSec = Math.max(1, Math.round((points[eIdx].ts - points[sIdx].ts) / 1000));
    overspeedEvents.push({
      id: `over-${overspeedEvents.length + 1}`,
      index: overspeedEvents.length + 1,
      startTime: points[sIdx].cairoTime || points[sIdx].gpsTime,
      endTime: points[eIdx].cairoTime || points[eIdx].gpsTime,
      durationSec,
      peakSpeedKmh: Number(peak.toFixed(1)),
      limitKmh: speedLimitKmh,
      excessKmh: Number((peak - speedLimitKmh).toFixed(1)),
      lat: Number(peakPt.lat.toFixed(6)),
      lng: Number(peakPt.lng.toFixed(6)),
    });
  };

  for (let i = 0; i < points.length; i++) {
    if (points[i].speed > speedLimitKmh) {
      if (overStartIdx === -1) overStartIdx = i;
    } else if (overStartIdx !== -1) {
      finalizeOverspeed(overStartIdx, i - 1);
      overStartIdx = -1;
    }
  }
  if (overStartIdx !== -1) {
    finalizeOverspeed(overStartIdx, points.length - 1);
  }

  const dailyMileage = Array.from(dailyMap.values())
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((d) => ({
      date: d.date,
      distanceKm: Number(d.distanceKm.toFixed(2)),
      drivingSec: Math.round(d.drivingSec),
      stoppedSec: Math.round(d.stoppedSec),
      maxSpeedKmh: Number(d.maxSpeedKmh.toFixed(1)),
      avgSpeedKmh: d.movingCount > 0 ? Number((d.speedSum / d.movingCount).toFixed(1)) : 0,
      points: d.points,
    }));

  return {
    points,
    trips,
    stops,
    dailyMileage,
    overspeedEvents,
    summary: {
      pointCount: points.length,
      totalDistanceKm: Number(totalDistanceKm.toFixed(2)),
      totalDrivingSec: Math.round(totalDrivingSec),
      totalStoppedSec: Math.round(totalStoppedSec),
      maxSpeedKmh: Number(maxSpeedKmh.toFixed(1)),
      avgMovingSpeedKmh:
        movingSpeedCount > 0 ? Number((movingSpeedSum / movingSpeedCount).toFixed(1)) : 0,
      tripCount: trips.length,
      stopCount: stops.length,
      overspeedCount: overspeedEvents.length,
    },
  };
}

export function formatDurationCompact(totalSec, isRtl = false) {
  const sec = Math.max(0, Math.round(Number(totalSec) || 0));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (isRtl) {
    if (h > 0) return `${h} س ${m} د`;
    if (m > 0) return `${m} د ${s} ث`;
    return `${s} ث`;
  }
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}
