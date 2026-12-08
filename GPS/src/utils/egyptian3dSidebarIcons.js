/**
 * Realistic 3D three-quarter front-side SVG vehicle illustrations for the
 * standalone Real-Time GPS Tracking left sidebar ONLY.
 *
 * ViewBox: 0 0 64 52 (compact, high-contrast, crisp at 38x34 sidebar size).
 * Preserves Egyptian street vehicle identities and Uncle Nabil's approved
 * white rigid Jumbo box truck (IMEI 863379051098618).
 */

import { normalizeEgyptianVehicleCategory } from './egyptianVehicleIcons.js';

let uidCounter = 0;

export function buildEgyptian3dSidebarSvg(rawCategory, uniqueHint = '') {
  const category = normalizeEgyptianVehicleCategory(rawCategory);
  const safeId = (String(uniqueHint || '') || String(++uidCounter)).replace(/[^a-zA-Z0-9_-]/g, '_');

  switch (category) {
    // 1. Approved 3D White Rigid Jumbo Box Truck (Uncle Nabil & Trucks)
    case 'truck':
      return `<svg class="ts-sidebar-3d-svg" viewBox="0 0 64 54" width="38" height="34" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Jumbo Truck">
        <defs>
          <linearGradient id="trRoof-${safeId}" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#ffffff"/><stop offset="100%" stop-color="#e2e8f0"/>
          </linearGradient>
          <linearGradient id="trSide-${safeId}" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#f8fafc"/><stop offset="100%" stop-color="#cbd5e1"/>
          </linearGradient>
          <linearGradient id="trCab-${safeId}" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#f1f5f9"/><stop offset="100%" stop-color="#cbd5e1"/>
          </linearGradient>
          <linearGradient id="trGlass-${safeId}" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#475569"/><stop offset="55%" stop-color="#0f172a"/><stop offset="100%" stop-color="#1e293b"/>
          </linearGradient>
        </defs>
        <polygon points="7,40 25,50 60,33 42,24" fill="#0f172a" opacity="0.18"/>
        <polygon points="14,38 26,45 56,30 44,24" fill="#334155"/>
        <ellipse cx="14.5" cy="38.5" rx="3.4" ry="4.3" fill="#1e293b"/>
        <!-- Cargo Box Side, Front, Roof -->
        <polygon points="28,25 57,12 57,28 28,42" fill="url(#trSide-${safeId})" stroke="#94a3b8" stroke-width="0.9" stroke-linejoin="round"/>
        <line x1="37.5" y1="21" x2="37.5" y2="37.2" stroke="#cbd5e1" stroke-width="0.8"/>
        <line x1="47.2" y1="16.6" x2="47.2" y2="32.6" stroke="#cbd5e1" stroke-width="0.8"/>
        <polygon points="28,39.4 57,25.5 57,28 28,42" fill="#cbd5e1"/>
        <rect x="40.5" y="33.2" width="3.2" height="1.4" rx="0.6" transform="rotate(-25 40.5 33.2)" fill="#f59e0b"/>
        <polygon points="19,20 28,25 28,42 19,37" fill="#cbd5e1" stroke="#94a3b8" stroke-width="0.8" stroke-linejoin="round"/>
        <polygon points="19,20 48,7 57,12 28,25" fill="url(#trRoof-${safeId})" stroke="#94a3b8" stroke-width="0.9" stroke-linejoin="round"/>
        <!-- Forward Cab -->
        <polygon points="8,27 19,22 27,26.5 16,32" fill="url(#trRoof-${safeId})" stroke="#94a3b8" stroke-width="0.85" stroke-linejoin="round"/>
        <polygon points="16,32 27,26.5 27,41 16,46.5" fill="url(#trSide-${safeId})" stroke="#94a3b8" stroke-width="0.85" stroke-linejoin="round"/>
        <polygon points="8,27 16,32 16,46.5 8,41.5" fill="url(#trCab-${safeId})" stroke="#94a3b8" stroke-width="0.85" stroke-linejoin="round"/>
        <!-- Cab Windshield & Side Window -->
        <polygon points="9.4,29.2 14.8,32.5 14.8,38.4 9.4,35.2" fill="url(#trGlass-${safeId})"/>
        <polygon points="17.8,32.5 24.4,29.2 24.4,35.0 17.8,38.3" fill="url(#trGlass-${safeId})"/>
        <!-- Grille & Headlights -->
        <polygon points="9.6,37.8 14.6,40.8 14.6,43.0 9.6,40.0" fill="#334155"/>
        <ellipse cx="9.8" cy="41.4" rx="1.2" ry="0.9" fill="#fef08a"/>
        <ellipse cx="14.4" cy="44.0" rx="1.2" ry="0.9" fill="#fef08a"/>
        <!-- Front & Rear 3D Wheels -->
        <ellipse cx="22.5" cy="43.8" rx="3.7" ry="4.7" fill="#0f172a"/>
        <ellipse cx="22.8" cy="43.8" rx="1.7" ry="2.2" fill="#cbd5e1"/>
        <ellipse cx="47.5" cy="32.2" rx="3.7" ry="4.7" fill="#0f172a"/>
        <ellipse cx="47.8" cy="32.2" rx="1.7" ry="2.2" fill="#cbd5e1"/>
      </svg>`;

    // 2. 3D White Cairo Taxi (Checkered Side Stripe + Yellow TAXI Roof Sign)
    case 'taxi':
      return `<svg class="ts-sidebar-3d-svg" viewBox="0 0 64 52" width="38" height="34" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Cairo Taxi">
        <defs>
          <linearGradient id="txTop-${safeId}" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#ffffff"/><stop offset="100%" stop-color="#e2e8f0"/>
          </linearGradient>
          <linearGradient id="txSide-${safeId}" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#ffffff"/><stop offset="100%" stop-color="#cbd5e1"/>
          </linearGradient>
          <linearGradient id="txGlass-${safeId}" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#475569"/><stop offset="100%" stop-color="#0f172a"/>
          </linearGradient>
        </defs>
        <ellipse cx="33" cy="40" rx="25" ry="7.5" fill="#0f172a" opacity="0.16"/>
        <!-- Lower Sedan Body: Front Face + Right Side -->
        <polygon points="7,31 19,38 19,44 7,37" fill="#e2e8f0" stroke="#64748b" stroke-width="0.9" stroke-linejoin="round"/>
        <polygon points="19,38 56,22 56,29 19,44" fill="url(#txSide-${safeId})" stroke="#64748b" stroke-width="0.9" stroke-linejoin="round"/>
        <!-- Hood & Trunk Top Planes -->
        <polygon points="7,31 20,25 32,32 19,38" fill="url(#txTop-${safeId})" stroke="#64748b" stroke-width="0.85" stroke-linejoin="round"/>
        <polygon points="44,15 56,22 49,25 37,18" fill="url(#txTop-${safeId})" stroke="#64748b" stroke-width="0.85" stroke-linejoin="round"/>
        <!-- Cabin Roof & Windows -->
        <polygon points="20,25 36,18 45,23 29,30" fill="#ffffff" stroke="#64748b" stroke-width="0.85" stroke-linejoin="round"/>
        <polygon points="20,25 29,30 22,34 14,29" fill="url(#txGlass-${safeId})" stroke="#334155" stroke-width="0.6"/>
        <polygon points="29,30 45,23 49,26 32,33.5" fill="url(#txGlass-${safeId})" stroke="#334155" stroke-width="0.6"/>
        <line x1="37" y1="26.5" x2="39" y2="30.5" stroke="#cbd5e1" stroke-width="0.9"/>
        <!-- Iconic Black-and-White Checkered Cairo Taxi Side Stripe -->
        <g transform="translate(22,37.8) rotate(-23.5)">
          <rect x="0" y="0" width="3.4" height="2.4" fill="#111827"/>
          <rect x="6.8" y="0" width="3.4" height="2.4" fill="#111827"/>
          <rect x="13.6" y="0" width="3.4" height="2.4" fill="#111827"/>
          <rect x="20.4" y="0" width="3.4" height="2.4" fill="#111827"/>
          <rect x="27.2" y="0" width="3.4" height="2.4" fill="#111827"/>
        </g>
        <!-- Yellow TAXI Roof Sign -->
        <polygon points="27,22 33,19.3 36,21 30,23.8" fill="#facc15" stroke="#a16207" stroke-width="0.7"/>
        <!-- Grille & Headlights -->
        <polygon points="9.5,34.5 16.5,38.5 16.5,41 9.5,37" fill="#1e293b"/>
        <ellipse cx="9.2" cy="35.2" rx="1.4" ry="1.0" fill="#fef08a"/>
        <ellipse cx="17.2" cy="39.8" rx="1.4" ry="1.0" fill="#fef08a"/>
        <!-- 3D Wheels -->
        <ellipse cx="26" cy="41.5" rx="3.8" ry="4.5" fill="#0f172a"/>
        <ellipse cx="26.3" cy="41.5" rx="1.7" ry="2.1" fill="#cbd5e1"/>
        <ellipse cx="48" cy="31.8" rx="3.6" ry="4.3" fill="#0f172a"/>
        <ellipse cx="48.3" cy="31.8" rx="1.6" ry="2.0" fill="#cbd5e1"/>
      </svg>`;

    // 3. 3D Egyptian Police Patrol Sedan (White + Navy Hood/Stripe + Red/Blue Lightbar)
    case 'policeCar':
      return `<svg class="ts-sidebar-3d-svg" viewBox="0 0 64 52" width="38" height="34" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Police Car">
        <defs>
          <linearGradient id="plGlass-${safeId}" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#475569"/><stop offset="100%" stop-color="#0f172a"/>
          </linearGradient>
        </defs>
        <ellipse cx="33" cy="40" rx="25" ry="7.5" fill="#0f172a" opacity="0.18"/>
        <polygon points="7,31 19,38 19,44 7,37" fill="#1e3a8a" stroke="#172554" stroke-width="0.9" stroke-linejoin="round"/>
        <polygon points="19,38 56,22 56,29 19,44" fill="#ffffff" stroke="#1e3a8a" stroke-width="0.9" stroke-linejoin="round"/>
        <polygon points="19,40.5 56,24.5 56,27.2 19,43" fill="#1e3a8a"/>
        <!-- Navy Hood & White Roof -->
        <polygon points="7,31 20,25 32,32 19,38" fill="#1e3a8a" stroke="#172554" stroke-width="0.85" stroke-linejoin="round"/>
        <polygon points="20,25 36,18 45,23 29,30" fill="#ffffff" stroke="#1e3a8a" stroke-width="0.85" stroke-linejoin="round"/>
        <polygon points="20,25 29,30 22,34 14,29" fill="url(#plGlass-${safeId})"/>
        <polygon points="29,30 45,23 49,26 32,33.5" fill="url(#plGlass-${safeId})"/>
        <!-- Iconic Red & Blue Police Lightbar -->
        <polygon points="27,22.2 31.5,20.2 34,21.6 29.5,23.6" fill="#dc2626" stroke="#7f1d1d" stroke-width="0.5"/>
        <polygon points="31.5,20.2 36,18.2 38.5,19.6 34,21.6" fill="#2563eb" stroke="#1e3a8a" stroke-width="0.5"/>
        <ellipse cx="9.2" cy="35.2" rx="1.4" ry="1.0" fill="#fef08a"/>
        <ellipse cx="17.2" cy="39.8" rx="1.4" ry="1.0" fill="#fef08a"/>
        <ellipse cx="26" cy="41.5" rx="3.8" ry="4.5" fill="#0f172a"/>
        <ellipse cx="26.3" cy="41.5" rx="1.7" ry="2.1" fill="#cbd5e1"/>
        <ellipse cx="48" cy="31.8" rx="3.6" ry="4.3" fill="#0f172a"/>
        <ellipse cx="48.3" cy="31.8" rx="1.6" ry="2.0" fill="#cbd5e1"/>
      </svg>`;

    // 4. 3D Blue Egyptian Low-Floor City Bus
    case 'bus':
      return `<svg class="ts-sidebar-3d-svg" viewBox="0 0 64 54" width="38" height="34" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="City Bus">
        <defs>
          <linearGradient id="bsRoof-${safeId}" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#f8fafc"/><stop offset="100%" stop-color="#bfdbfe"/>
          </linearGradient>
          <linearGradient id="bsSide-${safeId}" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#2563eb"/><stop offset="100%" stop-color="#1d4ed8"/>
          </linearGradient>
        </defs>
        <polygon points="5,39 20,49 60,30 45,21" fill="#0f172a" opacity="0.18"/>
        <!-- Bus Roof -->
        <polygon points="6,23 45,6 58,13 19,30" fill="url(#bsRoof-${safeId})" stroke="#1e40af" stroke-width="0.9" stroke-linejoin="round"/>
        <!-- AC Unit on Roof -->
        <polygon points="24,17 36,12 40,14.5 28,19.5" fill="#e2e8f0" stroke="#94a3b8" stroke-width="0.7"/>
        <!-- Bus Front Face -->
        <polygon points="6,23 19,30 19,45 6,38" fill="#1e40af" stroke="#1e3a8a" stroke-width="0.9" stroke-linejoin="round"/>
        <polygon points="7.5,25.5 17.5,31 17.5,38 7.5,32.5" fill="#0f172a"/>
        <ellipse cx="8.5" cy="36.8" rx="1.3" ry="1.0" fill="#fef08a"/>
        <ellipse cx="16.8" cy="41.4" rx="1.3" ry="1.0" fill="#fef08a"/>
        <!-- Bus Side Wall + Panoramic Windows -->
        <polygon points="19,30 58,13 58,28 19,45" fill="url(#bsSide-${safeId})" stroke="#1e3a8a" stroke-width="0.9" stroke-linejoin="round"/>
        <polygon points="21,31.5 56,16 56,22 21,37.5" fill="#0f172a"/>
        <line x1="29" y1="28" x2="29" y2="34.5" stroke="#2563eb" stroke-width="1.2"/>
        <line x1="38" y1="24" x2="38" y2="30.5" stroke="#2563eb" stroke-width="1.2"/>
        <line x1="47" y1="20" x2="47" y2="26.5" stroke="#2563eb" stroke-width="1.2"/>
        <!-- White Side Trim Stripe -->
        <polygon points="19,39 58,22 58,24 19,41" fill="#ffffff" opacity="0.9"/>
        <!-- Wheels -->
        <ellipse cx="26" cy="42.5" rx="3.6" ry="4.4" fill="#0f172a"/>
        <ellipse cx="26.3" cy="42.5" rx="1.6" ry="2.0" fill="#cbd5e1"/>
        <ellipse cx="49" cy="32.2" rx="3.6" ry="4.4" fill="#0f172a"/>
        <ellipse cx="49.3" cy="32.2" rx="1.6" ry="2.0" fill="#cbd5e1"/>
      </svg>`;

    // 5. 3D Yellow Egyptian School Minibus (Coaster / Rosa)
    case 'schoolBus':
      return `<svg class="ts-sidebar-3d-svg" viewBox="0 0 64 54" width="38" height="34" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="School Minibus">
        <defs>
          <linearGradient id="sbSide-${safeId}" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#facc15"/><stop offset="100%" stop-color="#eab308"/>
          </linearGradient>
        </defs>
        <polygon points="7,39 22,48 58,31 43,22" fill="#0f172a" opacity="0.18"/>
        <!-- Roof -->
        <polygon points="8,24 43,9 55,15.5 20,31" fill="#fef08a" stroke="#a16207" stroke-width="0.9" stroke-linejoin="round"/>
        <!-- Front Face -->
        <polygon points="8,24 20,31 20,44.5 8,37.5" fill="#eab308" stroke="#a16207" stroke-width="0.9" stroke-linejoin="round"/>
        <polygon points="9.6,26.8 18.4,31.8 18.4,37.8 9.6,32.8" fill="#0f172a"/>
        <ellipse cx="10.2" cy="36.5" rx="1.3" ry="0.9" fill="#ffffff"/>
        <ellipse cx="17.8" cy="40.8" rx="1.3" ry="0.9" fill="#ffffff"/>
        <!-- Side Wall -->
        <polygon points="20,31 55,15.5 55,29 20,44.5" fill="url(#sbSide-${safeId})" stroke="#a16207" stroke-width="0.9" stroke-linejoin="round"/>
        <!-- Side Windows -->
        <polygon points="22,32.2 53,18.4 53,23.6 22,37.4" fill="#0f172a"/>
        <line x1="30" y1="28.6" x2="30" y2="34.2" stroke="#eab308" stroke-width="1.2"/>
        <line x1="38" y1="25.0" x2="38" y2="30.6" stroke="#eab308" stroke-width="1.2"/>
        <line x1="46" y1="21.4" x2="46" y2="27.0" stroke="#eab308" stroke-width="1.2"/>
        <!-- Black School Bus Stripe -->
        <polygon points="20,39.2 55,23.7 55,25.5 20,41" fill="#1e293b"/>
        <!-- Wheels -->
        <ellipse cx="26.5" cy="42.2" rx="3.5" ry="4.3" fill="#0f172a"/>
        <ellipse cx="26.8" cy="42.2" rx="1.5" ry="1.9" fill="#cbd5e1"/>
        <ellipse cx="47.5" cy="32.8" rx="3.5" ry="4.3" fill="#0f172a"/>
        <ellipse cx="47.8" cy="32.8" rx="1.5" ry="1.9" fill="#cbd5e1"/>
      </svg>`;

    // 6. 3D Egyptian Single-Cabin Pickup Truck
    case 'pickup':
      return `<svg class="ts-sidebar-3d-svg" viewBox="0 0 64 52" width="38" height="34" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Pickup Truck">
        <defs>
          <linearGradient id="pkSide-${safeId}" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#f8fafc"/><stop offset="100%" stop-color="#cbd5e1"/>
          </linearGradient>
        </defs>
        <ellipse cx="33" cy="40" rx="25" ry="7.5" fill="#0f172a" opacity="0.17"/>
        <!-- Open Cargo Bed (3D recessed bed floor + side walls) -->
        <polygon points="34,26 55,17 57,18.2 36,27.2" fill="#e2e8f0" stroke="#64748b" stroke-width="0.7"/>
        <polygon points="35,27 55,18 48,14 29,22.5" fill="#475569" stroke="#334155" stroke-width="0.7"/>
        <polygon points="34,27 57,17 57,27 34,37" fill="url(#pkSide-${safeId})" stroke="#64748b" stroke-width="0.9" stroke-linejoin="round"/>
        <!-- Front Cab -->
        <polygon points="7,31 19,38 19,44 7,37" fill="#e2e8f0" stroke="#64748b" stroke-width="0.9" stroke-linejoin="round"/>
        <polygon points="19,38 34,31.5 34,37.5 19,44" fill="url(#pkSide-${safeId})" stroke="#64748b" stroke-width="0.9" stroke-linejoin="round"/>
        <polygon points="7,31 18,26 28,31.5 19,38" fill="#ffffff" stroke="#64748b" stroke-width="0.85"/>
        <polygon points="18,21 29,16 36,20 25,25" fill="#ffffff" stroke="#64748b" stroke-width="0.85"/>
        <polygon points="18,21 25,25 22,31 14,27" fill="#0f172a"/>
        <polygon points="25,25 36,20 36,29 25,34" fill="#0f172a"/>
        <ellipse cx="9.2" cy="35.2" rx="1.3" ry="0.9" fill="#fef08a"/>
        <ellipse cx="17.2" cy="39.8" rx="1.3" ry="0.9" fill="#fef08a"/>
        <ellipse cx="25.5" cy="41.5" rx="3.7" ry="4.4" fill="#0f172a"/>
        <ellipse cx="25.8" cy="41.5" rx="1.6" ry="2.0" fill="#cbd5e1"/>
        <ellipse cx="48.5" cy="31.5" rx="3.7" ry="4.4" fill="#0f172a"/>
        <ellipse cx="48.8" cy="31.5" rx="1.6" ry="2.0" fill="#cbd5e1"/>
      </svg>`;

    // 7. 3D Egyptian Tuk-Tuk (Black & Yellow Three-Wheeler)
    case 'tricycle':
      return `<svg class="ts-sidebar-3d-svg" viewBox="0 0 64 52" width="38" height="34" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Tuk Tuk">
        <ellipse cx="32" cy="41" rx="19" ry="6.5" fill="#0f172a" opacity="0.18"/>
        <!-- Canopy Roof (Yellow) -->
        <polygon points="18,17 40,10 50,15 28,22" fill="#facc15" stroke="#a16207" stroke-width="0.9" stroke-linejoin="round"/>
        <!-- Front Fairing (Black + Yellow Accent) -->
        <polygon points="15,24 26,30 26,42 15,36" fill="#18181b" stroke="#3f3f46" stroke-width="0.9" stroke-linejoin="round"/>
        <polygon points="17,19 26,24 26,30 17,25" fill="#38bdf8" opacity="0.85" stroke="#0f172a" stroke-width="0.7"/>
        <circle cx="20.5" cy="34.5" r="2.1" fill="#fef08a" stroke="#a16207" stroke-width="0.6"/>
        <!-- Side Body (Black lower + Yellow stripe + Open Passenger Cabin) -->
        <polygon points="26,30 49,21 49,33 26,42" fill="#18181b" stroke="#3f3f46" stroke-width="0.9" stroke-linejoin="round"/>
        <polygon points="26,34 49,25 49,28 26,37" fill="#facc15"/>
        <polygon points="28,22 48,15 48,22 28,29" fill="#0f172a" opacity="0.8"/>
        <!-- Single Front Wheel + Rear Wheel -->
        <ellipse cx="22" cy="41.5" rx="3.2" ry="3.8" fill="#0f172a"/>
        <ellipse cx="22.2" cy="41.5" rx="1.4" ry="1.7" fill="#94a3b8"/>
        <ellipse cx="43.5" cy="34.5" rx="3.4" ry="4.0" fill="#0f172a"/>
        <ellipse cx="43.7" cy="34.5" rx="1.5" ry="1.8" fill="#94a3b8"/>
      </svg>`;

    // 8. 3D Black Egyptian Private Sedan (Default / Automobile)
    case 'automobile':
    default:
      return `<svg class="ts-sidebar-3d-svg" viewBox="0 0 64 52" width="38" height="34" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Private Car">
        <defs>
          <linearGradient id="crTop-${safeId}" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#3f3f46"/><stop offset="100%" stop-color="#18181b"/>
          </linearGradient>
          <linearGradient id="crSide-${safeId}" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#27272a"/><stop offset="100%" stop-color="#09090b"/>
          </linearGradient>
          <linearGradient id="crGlass-${safeId}" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#64748b"/><stop offset="100%" stop-color="#0f172a"/>
          </linearGradient>
        </defs>
        <ellipse cx="33" cy="40" rx="25" ry="7.5" fill="#0f172a" opacity="0.2"/>
        <!-- Front & Side Sedan Body -->
        <polygon points="7,31 19,38 19,44 7,37" fill="#18181b" stroke="#52525b" stroke-width="0.9" stroke-linejoin="round"/>
        <polygon points="19,38 56,22 56,29 19,44" fill="url(#crSide-${safeId})" stroke="#52525b" stroke-width="0.9" stroke-linejoin="round"/>
        <!-- Glossy Hood & Roof -->
        <polygon points="7,31 20,25 32,32 19,38" fill="url(#crTop-${safeId})" stroke="#52525b" stroke-width="0.85" stroke-linejoin="round"/>
        <polygon points="20,25 36,18 45,23 29,30" fill="#3f3f46" stroke="#71717a" stroke-width="0.8" stroke-linejoin="round"/>
        <!-- Tinted Windshield & Side Glass -->
        <polygon points="20,25 29,30 22,34 14,29" fill="url(#crGlass-${safeId})" stroke="#52525b" stroke-width="0.5"/>
        <polygon points="29,30 45,23 49,26 32,33.5" fill="url(#crGlass-${safeId})" stroke="#52525b" stroke-width="0.5"/>
        <!-- Metallic Door Highlight & Headlights -->
        <line x1="23" y1="39.5" x2="53" y2="26.5" stroke="#52525b" stroke-width="0.7" opacity="0.85"/>
        <ellipse cx="9.2" cy="35.2" rx="1.4" ry="1.0" fill="#fef08a"/>
        <ellipse cx="17.2" cy="39.8" rx="1.4" ry="1.0" fill="#fef08a"/>
        <!-- Alloy Wheels -->
        <ellipse cx="26" cy="41.5" rx="3.8" ry="4.5" fill="#09090b" stroke="#3f3f46" stroke-width="0.5"/>
        <ellipse cx="26.3" cy="41.5" rx="1.8" ry="2.2" fill="#cbd5e1"/>
        <ellipse cx="48" cy="31.8" rx="3.6" ry="4.3" fill="#09090b" stroke="#3f3f46" stroke-width="0.5"/>
        <ellipse cx="48.3" cy="31.8" rx="1.7" ry="2.1" fill="#cbd5e1"/>
      </svg>`;
  }
}
