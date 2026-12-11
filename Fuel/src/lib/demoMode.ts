import { cairoTodayIso, CURRENT_YEAR } from '@/lib/liveDefaults';

const DEMO_MODE_STORAGE_KEY = 'awa-fuel-workspace-mode';
const AUTH_MODE_COOKIE_NAME = 'awa_fleet_mode';

function readCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const parts = document.cookie ? document.cookie.split('; ') : [];
  for (const part of parts) {
    const eqIdx = part.indexOf('=');
    if (eqIdx === -1) continue;
    const key = part.slice(0, eqIdx).trim();
    if (key === name) {
      return decodeURIComponent(part.slice(eqIdx + 1));
    }
  }
  return null;
}

/**
 * Resolves whether the current session is running in isolated Demo Account mode.
 * Priority:
 * 1. Explicit `?mode=demo` / `?mode=live` URL query param (also synced to sessionStorage)
 * 2. Portal session cookie `awa_fleet_mode` (`demo` vs `live`)
 * 3. Persisted sessionStorage value
 */
export function isDemoMode(): boolean {
  if (typeof window === 'undefined') return false;

  try {
    const queryMode = new URLSearchParams(window.location.search).get('mode');
    if (queryMode === 'demo' || queryMode === 'live') {
      window.sessionStorage.setItem(DEMO_MODE_STORAGE_KEY, queryMode);
      return queryMode === 'demo';
    }
  } catch {
    // Ignore URL/storage access issues
  }

  const cookieMode = readCookie(AUTH_MODE_COOKIE_NAME);
  if (cookieMode === 'demo') return true;
  if (cookieMode === 'live') return false;

  try {
    return window.sessionStorage.getItem(DEMO_MODE_STORAGE_KEY) === 'demo';
  } catch {
    return false;
  }
}

export function setDemoModeSession(mode: 'demo' | 'live'): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(DEMO_MODE_STORAGE_KEY, mode);
  } catch {
    // Ignore storage write issues
  }
}

// ---------------------------------------------------------------------------
// Demo Dataset Normalization (Vehicle plates, IMEIs, drivers, EGP & live dates)
// ---------------------------------------------------------------------------

const DEMO_VEHICLE_MAP: Readonly<Record<string, string>> = {
  MH12AB1234: 'EG-TRK-1042',
  MH14CD5678: 'EG-TRK-1087',
  GJ01EF9012: 'EG-VAN-2015',
  DL04GH3456: 'EG-VAN-2034',
  KA05IJ7890: 'EG-TRK-1109',
  TN09KL2345: 'EG-REF-3012',
  RJ14MN6789: 'EG-TRK-1156',
  UP32OP1122: 'EG-PKP-4021',
  WB02QR3344: 'EG-REF-3048',
  HR26ST5566: 'EG-TRK-1193',
  MH01UV7788: 'EG-VAN-2067',
  GJ05WX9900: 'EG-TRK-1218',
  KA01YZ2211: 'EG-PKP-4055',
  TN01AA4433: 'EG-VAN-2091',
  DL08BB6655: 'EG-PKP-4082',
  RJ27CC8877: 'EG-TRK-1244',
  UP16DD1010: 'EG-VAN-2118',
  MP09EE2020: 'EG-TRK-1289',
  AP28FF3030: 'EG-REF-3074',
  TS07GG4040: 'EG-TRK-1315',
};

const DEMO_IMEI_MAP: Readonly<Record<string, string>> = {
  '864251040112341': '869420061010421',
  '864251040112342': '869420061010872',
  '864251040112343': '869420061020153',
  '864251040112344': '869420061020344',
  '864251040112345': '869420061011095',
  '864251040112346': '869420061030126',
  '864251040112347': '869420061011567',
  '864251040112348': '869420061040218',
  '864251040112349': '869420061030489',
  '864251040112350': '869420061011930',
  '864251040112351': '869420061020671',
  '864251040112352': '869420061012182',
  '864251040112353': '869420061040553',
  '864251040112354': '869420061020914',
  '864251040112355': '869420061040825',
  '864251040112356': '869420061012446',
  '864251040112357': '869420061021187',
  '864251040112358': '869420061012898',
  '864251040112359': '869420061030749',
  '864251040112360': '869420061013150',
};

const DEMO_DRIVER_MAP: Readonly<Record<string, string>> = {
  'Rajesh Kumar': 'Khaled Mansour',
  'Suresh Patil': 'Youssef Adel',
  'Vikram Desai': 'Hossam El-Din',
  'Amit Sharma': 'Mostafa Samir',
  'Manjunath Gowda': 'Karim Nabil',
  'Karthik Subramanian': 'Tamer Fawzy',
  'Mahendra Singh': 'Mahmoud Hassan',
  'Deepak Verma': 'Omar Khaled',
  'Subhash Banerjee': 'Sherif Galal',
  'Rakesh Yadav': 'Wael Ibrahim',
  'Santosh Jadhav': 'Ayman Fathy',
  'Nitin Patel': 'Hany Magdy',
  'Prakash Shetty': 'Ramy Ashraf',
  'Murugan Vel': 'Islam Saeed',
  'Pankaj Tiwari': 'Amr Gamal',
  'Gopal Rathore': 'Sameh Lotfy',
  'Anil Chauhan': 'Bassem Yasser',
  'Dinesh Joshi': 'Mohamed Tarek',
  'Venkatesh Reddy': 'Hesham Fouad',
  'Srinivas Rao': 'Adel Shawky',
};

const DEMO_LOCATION_REPLACEMENTS: ReadonlyArray<[RegExp, string]> = [
  [/Pune Depot/gi, '10th of Ramadan Depot'],
  [/Mumbai Port/gi, 'Alexandria Port Gate 3'],
  [/Delhi Yard/gi, '6th of October Logistics Hub'],
  [/Bangalore Hub/gi, 'Cairo Ring Road Hub'],
  [/Chennai Terminal/gi, 'Ain Sokhna Terminal'],
  [/Ahmedabad Depot/gi, 'Sadat City Industrial Depot'],
  [/Hyderabad Yard/gi, 'Ismailia Distribution Yard'],
  [/Jaipur Highway/gi, 'Cairo-Alexandria Desert Rd'],
  [/Kolkata Depot/gi, 'Port Said Logistics Yard'],
  [/Surat Bypass/gi, 'Suez Highway Bypass'],
  [/INR\s?/gi, 'EGP '],
  [/₹\s?/g, 'EGP '],
];

const ANCHOR_DATE_UTC = Date.UTC(2025, 4, 31); // 2025-05-31

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function parseIsoDateUtc(isoDate: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!m) return null;
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

function formatUtcIsoDate(ms: number): string {
  const d = new Date(ms);
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
}

function getDemoAnchorTargetUtc(shiftToYesterday: boolean = false): number {
  const todayIso = cairoTodayIso();
  const base = parseIsoDateUtc(todayIso) ?? ANCHOR_DATE_UTC;
  return shiftToYesterday ? base - 86_400_000 : base;
}

export function rebaseDemoIsoDate(
  isoDate: string,
  options?: { anchorToYesterday?: boolean }
): string {
  const srcMs = parseIsoDateUtc(isoDate);
  if (srcMs === null) return isoDate;
  const targetAnchor = getDemoAnchorTargetUtc(options?.anchorToYesterday);
  const deltaMs = targetAnchor - ANCHOR_DATE_UTC;
  return formatUtcIsoDate(srcMs + deltaMs);
}

export function rebaseDemoTimestamp(
  timestamp: string,
  options?: { anchorToYesterday?: boolean }
): string {
  const match = /^(\d{4}-\d{2}-\d{2})(T.*)$/.exec(timestamp);
  if (!match) return timestamp;
  const nextDate = rebaseDemoIsoDate(match[1], options);
  return `${nextDate}${match[2]}`;
}

export function rebaseDemoMonthLabel(monthLabel: string): string {
  const todayIso = cairoTodayIso();
  const [curY, curM] = todayIso.split('-').map(Number);
  const months = [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
  ];
  const m = /^([A-Za-z]+)\s+(\d{4})$/.exec(monthLabel.trim());
  if (!m) return monthLabel;
  const srcMonthIdx = months.findIndex((name) => name.toLowerCase() === m[1].toLowerCase());
  if (srcMonthIdx === -1) return monthLabel;
  const srcYear = Number(m[2]);
  // Anchor: May 2025 (index 4, year 2025) -> current month & year
  const monthOffset = (srcYear - 2025) * 12 + (srcMonthIdx - 4);
  const targetDate = new Date(Date.UTC(curY, curM - 1 + monthOffset, 1));
  return `${months[targetDate.getUTCMonth()]} ${targetDate.getUTCFullYear()}`;
}

export function rebaseDemoYear(year: number): number {
  const curYear = Number(CURRENT_YEAR) || new Date().getFullYear();
  return curYear + (year - 2025);
}

export function mapDemoVehicleNo(vehicleNo: string): string {
  return DEMO_VEHICLE_MAP[vehicleNo] ?? vehicleNo;
}

export function mapDemoImei(imei: string): string {
  return DEMO_IMEI_MAP[imei] ?? imei;
}

export function mapDemoDriverName(name: string): string {
  return DEMO_DRIVER_MAP[name] ?? name;
}

export function sanitizeDemoText(text: string): string {
  let out = text;
  for (const [oldPlate, newPlate] of Object.entries(DEMO_VEHICLE_MAP)) {
    if (out.includes(oldPlate)) {
      out = out.split(oldPlate).join(newPlate);
    }
  }
  for (const [oldDriver, newDriver] of Object.entries(DEMO_DRIVER_MAP)) {
    if (out.includes(oldDriver)) {
      out = out.split(oldDriver).join(newDriver);
    }
  }
  for (const [pattern, replacement] of DEMO_LOCATION_REPLACEMENTS) {
    out = out.replace(pattern, replacement);
  }
  return out;
}
