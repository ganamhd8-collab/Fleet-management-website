// Isolated Demo Mode data & fetch interceptor for the Standalone GPS Tracking Dashboard.
// Active ONLY when the user is signed into the Demo account (`demo@awafleet.com`).
// Matches the Fuel Live Monitoring map fleet 1-to-1 (identical vehicles, IDs, icons, and positions).
// Never affects Fox Company Fleet (`fox@awafleet.com`) live telemetry.

const DEMO_MODE_STORAGE_KEY = 'awa-gps-workspace-mode';
const AUTH_MODE_COOKIE_NAME = 'awa_fleet_mode';

function readCookie(name) {
  if (typeof document === 'undefined') return null;
  const parts = document.cookie ? document.cookie.split('; ') : [];
  for (const part of parts) {
    const eqIdx = part.indexOf('=');
    if (eqIdx === -1) continue;
    if (part.slice(0, eqIdx).trim() === name) {
      return decodeURIComponent(part.slice(eqIdx + 1));
    }
  }
  return null;
}

export function isDemoSession() {
  if (typeof window === 'undefined') return false;
  try {
    const qMode = new URLSearchParams(window.location.search).get('mode');
    if (qMode === 'demo' || qMode === 'live') {
      window.sessionStorage.setItem(DEMO_MODE_STORAGE_KEY, qMode);
      return qMode === 'demo';
    }
  } catch {}

  const cookieMode = readCookie(AUTH_MODE_COOKIE_NAME);
  if (cookieMode === 'demo') return true;
  if (cookieMode === 'live') return false;

  try {
    return window.sessionStorage.getItem(DEMO_MODE_STORAGE_KEY) === 'demo';
  } catch {
    return false;
  }
}

export function setDemoSessionMode(mode) {
  if (typeof window === 'undefined') return;
  try {
    if (mode === 'demo' || mode === 'live') {
      window.sessionStorage.setItem(DEMO_MODE_STORAGE_KEY, mode);
    }
  } catch {}
}

export const DEMO_ROOT_NAME = 'NileLine Logistics';

export const DEMO_ACCOUNT_OPTIONS = [
  { target: 'fox.co', name: DEMO_ROOT_NAME },
  { target: 'nileline.heavy', name: 'Heavy Freight' },
  { target: 'nileline.delivery', name: 'City Delivery' },
  { target: 'nileline.coldchain', name: 'Cold-Chain' },
];

// Exact same 10 live fleet units as the Fuel Live Monitoring Map
const DEMO_VEHICLES_SEED = [
  {
    imei: '869420061010421',
    deviceName: 'EG-TRK-1042',
    plateNumber: 'EG-TRK-1042',
    driverName: 'Khaled Mansour',
    account: 'nileline.heavy',
    accountName: 'Heavy Freight',
    mcType: 'FMB920',
    vehicleType: 'heavyTruck',
    lat: 30.0882,
    lng: 31.3485,
    speed: 68,
    direction: 72,
    status: '1',
    accStatus: '1',
    online: true,
    hasAlert: false,
    address: 'Cairo Ring Road, Gate 4, Cairo, Egypt',
  },
  {
    imei: '869420061010872',
    deviceName: 'EG-TRK-1087',
    plateNumber: 'EG-TRK-1087',
    driverName: 'Youssef Adel',
    account: 'nileline.heavy',
    accountName: 'Heavy Freight',
    mcType: 'FMC130',
    vehicleType: 'heavyTruck',
    lat: 30.2968,
    lng: 31.7412,
    speed: 0,
    direction: 140,
    status: '1',
    accStatus: '0',
    online: true,
    hasAlert: true,
    address: '10th of Ramadan Industrial Zone B3, Sharqia, Egypt',
  },
  {
    imei: '869420061020153',
    deviceName: 'EG-VAN-2015',
    plateNumber: 'EG-VAN-2015',
    driverName: 'Hossam El-Din',
    account: 'nileline.delivery',
    accountName: 'City Delivery',
    mcType: 'GT06N',
    vehicleType: 'automobile',
    lat: 30.0444,
    lng: 31.2357,
    speed: 42,
    direction: 215,
    status: '1',
    accStatus: '1',
    online: true,
    hasAlert: false,
    address: '6th of October Bridge, Downtown Cairo, Egypt',
  },
  {
    imei: '869420061020344',
    deviceName: 'EG-VAN-2034',
    plateNumber: 'EG-VAN-2034',
    driverName: 'Mostafa Samir',
    account: 'nileline.delivery',
    accountName: 'City Delivery',
    mcType: 'FMB920',
    vehicleType: 'automobile',
    lat: 29.9725,
    lng: 30.9462,
    speed: 54,
    direction: 295,
    status: '1',
    accStatus: '1',
    online: true,
    hasAlert: false,
    address: '26th of July Corridor, 6th of October City, Giza, Egypt',
  },
  {
    imei: '869420061011095',
    deviceName: 'EG-TRK-1109',
    plateNumber: 'EG-TRK-1109',
    driverName: 'Karim Nabil',
    account: 'nileline.heavy',
    accountName: 'Heavy Freight',
    mcType: 'FMC130',
    vehicleType: 'heavyTruck',
    lat: 30.7865,
    lng: 30.2284,
    speed: 78,
    direction: 325,
    status: '1',
    accStatus: '1',
    online: true,
    hasAlert: false,
    address: 'Cairo-Alexandria Desert Road KM 118, Beheira, Egypt',
  },
  {
    imei: '869420061030126',
    deviceName: 'EG-REF-3012',
    plateNumber: 'EG-REF-3012',
    driverName: 'Tamer Fawzy',
    account: 'nileline.coldchain',
    accountName: 'Cold-Chain',
    mcType: 'FMB140',
    vehicleType: 'automobile',
    lat: 30.0131,
    lng: 31.4913,
    speed: 36,
    direction: 95,
    status: '1',
    accStatus: '1',
    online: true,
    hasAlert: false,
    address: 'South 90th Street, New Cairo, Egypt',
  },
  {
    imei: '869420061011567',
    deviceName: 'EG-TRK-1156',
    plateNumber: 'EG-TRK-1156',
    driverName: 'Mahmoud Hassan',
    account: 'nileline.coldchain',
    accountName: 'Cold-Chain',
    mcType: 'FMC130',
    vehicleType: 'heavyTruck',
    lat: 29.9668,
    lng: 32.5498,
    speed: 0,
    direction: 180,
    status: '0',
    accStatus: '0',
    online: false,
    hasAlert: false,
    address: 'Suez Logistics Terminal, Suez, Egypt',
  },
  {
    imei: '869420061040218',
    deviceName: 'EG-PKP-4021',
    plateNumber: 'EG-PKP-4021',
    driverName: 'Omar Khaled',
    account: 'nileline.delivery',
    accountName: 'City Delivery',
    mcType: 'GT06N',
    vehicleType: 'pickup',
    lat: 31.2001,
    lng: 29.9187,
    speed: 48,
    direction: 55,
    status: '1',
    accStatus: '1',
    online: true,
    hasAlert: false,
    address: 'Corniche Road, Sidi Gaber, Alexandria, Egypt',
  },
  {
    imei: '869420061030489',
    deviceName: 'EG-REF-3048',
    plateNumber: 'EG-REF-3048',
    driverName: 'Sherif Galal',
    account: 'nileline.coldchain',
    accountName: 'Cold-Chain',
    mcType: 'FMB140',
    vehicleType: 'automobile',
    lat: 29.6012,
    lng: 32.3168,
    speed: 0,
    direction: 15,
    status: '0',
    accStatus: '0',
    online: false,
    hasAlert: true,
    address: 'Ain Sokhna Port Logistics Yard B, Suez, Egypt',
  },
  {
    imei: '869420061011930',
    deviceName: 'EG-TRK-1193',
    plateNumber: 'EG-TRK-1193',
    driverName: 'Wael Ibrahim',
    account: 'nileline.heavy',
    accountName: 'Heavy Freight',
    mcType: 'FMB920',
    vehicleType: 'heavyTruck',
    lat: 30.5965,
    lng: 32.2715,
    speed: 74,
    direction: 40,
    status: '1',
    accStatus: '1',
    online: true,
    hasAlert: false,
    address: 'Ismailia-Port Said Desert Highway KM 18, Ismailia, Egypt',
  },
];

const startedAtMs = Date.now();

function formatUtcTimestamp(date) {
  const pad = n => String(n).padStart(2, '0');
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())} ${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}:${pad(date.getUTCSeconds())}`;
}

function getLiveDemoVehicles() {
  const elapsedMinutes = (Date.now() - startedAtMs) / 60000;
  const nowUtc = formatUtcTimestamp(new Date());
  const offlineUtc = formatUtcTimestamp(new Date(Date.now() - 4.5 * 3600 * 1000));

  return DEMO_VEHICLES_SEED.map((v, idx) => {
    let lat = v.lat;
    let lng = v.lng;
    let speed = v.speed;
    if (v.online && v.speed > 0) {
      const rad = (v.direction * Math.PI) / 180;
      const offsetDeg = Math.sin(elapsedMinutes * 0.45 + idx) * 0.008;
      lat = Number((v.lat + Math.cos(rad) * offsetDeg).toFixed(6));
      lng = Number((v.lng + Math.sin(rad) * offsetDeg).toFixed(6));
      speed = Math.max(22, Math.round(v.speed + Math.sin(elapsedMinutes + idx) * 6));
    }
    return {
      imei: v.imei,
      deviceName: v.deviceName,
      plateNumber: v.plateNumber,
      driverName: v.driverName,
      account: v.account,
      accountName: v.accountName,
      mcType: v.mcType,
      vehicleType: v.vehicleType,
      hasAlert: v.hasAlert,
      lat,
      lng,
      speed,
      gpsSpeed: speed,
      direction: v.direction,
      status: v.status,
      accStatus: v.accStatus,
      ignition: v.accStatus === '1' ? 'ON' : 'OFF',
      gpsTime: v.online ? nowUtc : offlineUtc,
      hbTime: v.online ? nowUtc : offlineUtc,
      posType: 'GPS',
      satellite: v.online ? 11 + (idx % 4) : 0,
      electQuantity: v.online ? 96 : 82,
      locDesc: v.address,
      address: v.address,
    };
  });
}

function buildDemoTrackPoints(imei, beginTimeStr, endTimeStr) {
  const seed = DEMO_VEHICLES_SEED.find(v => v.imei === String(imei)) || DEMO_VEHICLES_SEED[0];
  const parseUtc = (s, fallbackMs) => {
    if (!s) return fallbackMs;
    const ms = Date.parse(String(s).replace(' ', 'T') + 'Z');
    return Number.isNaN(ms) ? fallbackMs : ms;
  };
  const endMs = parseUtc(endTimeStr, Date.now());
  const startMs = parseUtc(beginTimeStr, endMs - 4 * 3600 * 1000);
  const spanMs = Math.max(45 * 60 * 1000, Math.min(endMs - startMs, 18 * 3600 * 1000));
  const totalPts = 42;
  const rad = (seed.direction * Math.PI) / 180;

  const points = [];
  for (let i = 0; i < totalPts; i++) {
    const t = i / (totalPts - 1);
    const ts = new Date(endMs - spanMs * (1 - t));
    const curve = Math.sin(t * Math.PI * 2) * 0.014;
    const dist = (t - 0.5) * 0.18;
    const lat = Number((seed.lat + Math.cos(rad) * dist + curve).toFixed(6));
    const lng = Number((seed.lng + Math.sin(rad) * dist - curve * 0.6).toFixed(6));
    const isStop = i === 0 || i === totalPts - 1 || (i >= 14 && i <= 17) || (i >= 29 && i <= 31);
    const gpsSpeed = isStop
      ? 0
      : i === 22
        ? 106
        : Math.max(30, Math.round((seed.speed || 62) + Math.sin(i * 0.7) * 14));
    points.push({
      lat,
      lng,
      gpsTime: formatUtcTimestamp(ts),
      gpsSpeed,
      direction: (seed.direction + Math.round(Math.sin(i * 0.45) * 20) + 360) % 360,
      ignition: isStop && i >= 29 ? 'OFF' : 'ON',
      accStatus: isStop && i >= 29 ? '0' : '1',
      posType: 'GPS',
      satellite: 12,
    });
  }
  return points;
}

function resolveDemoAddress(lat, lng) {
  const numLat = Number(lat);
  const numLng = Number(lng);
  let closest = DEMO_VEHICLES_SEED[0];
  let minDist = Infinity;
  for (const v of DEMO_VEHICLES_SEED) {
    const d = Math.hypot(v.lat - numLat, v.lng - numLng);
    if (d < minDist) {
      minDist = d;
      closest = v;
    }
  }
  return closest.address;
}

function jsonResponse(payload) {
  return new Response(JSON.stringify(payload), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}

let interceptorInstalled = false;

export function installDemoFetchInterceptor() {
  if (typeof window === 'undefined' || interceptorInstalled) return;
  interceptorInstalled = true;

  const originalFetch = window.fetch.bind(window);
  window.fetch = async (input, init) => {
    if (!isDemoSession()) {
      return originalFetch(input, init);
    }

    const rawUrl = typeof input === 'string' ? input : input instanceof Request ? input.url : String(input);
    let parsed;
    try {
      parsed = new URL(rawUrl, window.location.origin);
    } catch {
      return originalFetch(input, init);
    }

    const path = parsed.pathname;

    if (path.includes('/api/geocode/reverse')) {
      const address = resolveDemoAddress(
        parsed.searchParams.get('lat'),
        parsed.searchParams.get('lon')
      );
      return jsonResponse({ address, display_name: address, result: { address } });
    }

    if (path.includes('/api/tracksolid/')) {
      const vehicles = getLiveDemoVehicles();

      if (path.includes('/bus100-locations')) {
        return jsonResponse({ code: 0, result: [] });
      }

      if (path.includes('/other-account-locations')) {
        return jsonResponse({ code: 0, result: vehicles, failedAccounts: [] });
      }

      if (path.includes('/other-account-device-location') || path.includes('/device-location')) {
        const imei = parsed.searchParams.get('imei');
        const filtered = imei ? vehicles.filter(v => v.imei === imei) : vehicles;
        return jsonResponse({ code: 0, result: filtered.length ? filtered : vehicles.slice(0, 1) });
      }

      if (path.includes('/subaccounts')) {
        return jsonResponse({
          code: 0,
          result: DEMO_ACCOUNT_OPTIONS.filter(o => o.target !== 'fox.co').map((o, idx) => ({
            account: o.target,
            name: o.name,
            userId: `41020${idx + 1}`,
            parentId: '410200',
            type: 9,
            language: 'en',
            companyName: 'NileLine Logistics',
          })),
        });
      }

      if (path.includes('/all-devices')) {
        return jsonResponse({
          code: 0,
          result: {
            devices: vehicles.map(v => ({
              imei: v.imei,
              deviceName: v.deviceName,
              mcType: v.mcType,
              account: v.account,
              accountName: v.accountName,
              deviceGroup: v.accountName,
              status: 'NORMAL',
              activationTime: '2025-01-15 09:00:00',
              expiration: '2027-12-31 23:59:59',
            })),
          },
        });
      }

      if (path.includes('/device-track')) {
        const imei = parsed.searchParams.get('imei') || '';
        const beginTime = parsed.searchParams.get('beginTime') || '';
        const endTime = parsed.searchParams.get('endTime') || '';
        return jsonResponse({ code: 0, result: buildDemoTrackPoints(imei, beginTime, endTime) });
      }
    }

    return originalFetch(input, init);
  };
}
