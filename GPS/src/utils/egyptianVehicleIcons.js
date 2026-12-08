/**
 * Top-down SVG vehicle icons inspired by real vehicles on Egyptian streets.
 * All icons are drawn facing North (0° = UP) around their exact center (width/2, height/2)
 * so TrackSolid compass heading rotates with 0° offset and never conflicts with zoom scaling.
 *
 * IMPORTANT: Uncle Nabil's approved white rigid Jumbo box truck (IMEI 863379051098618)
 * is kept 100% unchanged in Overview.vue and is NOT altered by this module.
 */

export const VEHICLE_STATUS_PALETTE = Object.freeze({
  moving:  { fill: '#16a34a', border: '#14532d' },
  idle:    { fill: '#f59e0b', border: '#b45309' },
  stopped: { fill: '#64748b', border: '#334155' },
  offline: { fill: '#94a3b8', border: '#475569' },
  alert:   { fill: '#dc2626', border: '#991b1b' },
});

export const EGYPTIAN_VEHICLE_SPECS = Object.freeze({
  automobile: { width: 16, height: 32, label: 'Regular Car (Egyptian Black Sedan)' },
  taxi:       { width: 16, height: 32, label: 'White Cairo Taxi (Checkered Sides)' },
  policeCar:  { width: 16, height: 33, label: 'Egyptian Police Patrol Sedan' },
  bus:        { width: 20, height: 48, label: 'Blue Egyptian Low-Floor City Bus' },
  schoolBus:  { width: 19, height: 42, label: 'Egyptian Yellow School Minibus (Coaster/Rosa)' },
  pickup:     { width: 17, height: 36, label: 'Egyptian Single-Cabin Pickup' },
  truck:      { width: 18, height: 40, label: 'Truck / Jumbo (Approved White Rigid Box Truck)' },
  tricycle:   { width: 14, height: 24, label: 'Egyptian Tuk-Tuk' },
});

export function normalizeEgyptianVehicleCategory(rawCategory) {
  const key = String(rawCategory || '').trim();
  if (Object.prototype.hasOwnProperty.call(EGYPTIAN_VEHICLE_SPECS, key)) {
    return key;
  }
  const lower = key.toLowerCase();
  if (lower.includes('taxi')) return 'taxi';
  if (lower.includes('police')) return 'policeCar';
  if (lower.includes('school')) return 'schoolBus';
  if (lower.includes('bus') || lower.includes('coach')) return 'bus';
  if (lower.includes('pickup')) return 'pickup';
  if (lower.includes('truck')) return 'truck';
  if (lower.includes('tricycle') || lower.includes('tuk')) return 'tricycle';
  return 'automobile';
}

function buildCategoryBodySvg(category, st) {
  switch (category) {
    // 1. Regular Car: Black Egyptian street sedan (16 x 32)
    case 'automobile':
      return `
        <!-- 4 subtle dark wheels -->
        <rect x="0.6" y="5.6" width="1.5" height="4.6" rx="0.6" fill="#09090b" />
        <rect x="13.9" y="5.6" width="1.5" height="4.6" rx="0.6" fill="#09090b" />
        <rect x="0.6" y="21.4" width="1.5" height="4.6" rx="0.6" fill="#09090b" />
        <rect x="13.9" y="21.4" width="1.5" height="4.6" rx="0.6" fill="#09090b" />
        <!-- Side mirrors -->
        <rect x="0.3" y="9.2" width="1.9" height="1.1" rx="0.4" fill="#27272a" />
        <rect x="13.8" y="9.2" width="1.9" height="1.1" rx="0.4" fill="#27272a" />
        <!-- Black sedan body -->
        <rect x="1.8" y="1.4" width="12.4" height="29.2" rx="3.4" fill="#18181b" stroke="#52525b" stroke-width="0.95" />
        <!-- Subtle hood creases -->
        <line x1="5.0" y1="3.4" x2="5.4" y2="8.4" stroke="#3f3f46" stroke-width="0.6" />
        <line x1="11.0" y1="3.4" x2="10.6" y2="8.4" stroke="#3f3f46" stroke-width="0.6" />
        <!-- Front headlights -->
        <rect x="2.7" y="1.7" width="2.4" height="1.1" rx="0.5" fill="#fef08a" />
        <rect x="10.9" y="1.7" width="2.4" height="1.1" rx="0.5" fill="#fef08a" />
        <!-- Dark front windshield -->
        <path d="M3.4 8.6 Q8 7.5 12.6 8.6 L12.0 12.2 L4.0 12.2 Z" fill="#09090b" stroke="#3f3f46" stroke-width="0.45" />
        <line x1="4.8" y1="9.4" x2="11.2" y2="9.4" stroke="#64748b" stroke-width="0.6" opacity="0.55" />
        <!-- Sedan roof -->
        <rect x="3.8" y="12.4" width="8.4" height="9.2" rx="1.6" fill="#27272a" stroke="#3f3f46" stroke-width="0.5" />
        <!-- Dark rear window -->
        <path d="M4.0 21.8 L12.0 21.8 L12.5 24.8 Q8 25.6 3.5 24.8 Z" fill="#09090b" stroke="#3f3f46" stroke-width="0.45" />
        <!-- Red rear taillights -->
        <rect x="2.7" y="29.3" width="2.5" height="0.95" rx="0.4" fill="#ef4444" />
        <rect x="10.8" y="29.3" width="2.5" height="0.95" rx="0.4" fill="#ef4444" />
        <!-- Consistent status indicator bar on rear roof edge -->
        <rect x="5.2" y="19.1" width="5.6" height="2.0" rx="0.9" fill="${st.fill}" stroke="${st.border}" stroke-width="0.6" />
      `;

    // 2. Taxi: All-white traditional Cairo taxi with black-and-white checkered sides & yellow TAXI roof sign (16 x 32)
    case 'taxi':
      return `
        <!-- 4 dark wheels -->
        <rect x="0.6" y="5.6" width="1.5" height="4.6" rx="0.6" fill="#0f172a" />
        <rect x="13.9" y="5.6" width="1.5" height="4.6" rx="0.6" fill="#0f172a" />
        <rect x="0.6" y="21.4" width="1.5" height="4.6" rx="0.6" fill="#0f172a" />
        <rect x="13.9" y="21.4" width="1.5" height="4.6" rx="0.6" fill="#0f172a" />
        <!-- White side mirrors with thin gray outlines -->
        <rect x="0.2" y="9.1" width="2.0" height="1.2" rx="0.45" fill="#ffffff" stroke="#64748b" stroke-width="0.6" />
        <rect x="13.8" y="9.1" width="2.0" height="1.2" rx="0.45" fill="#ffffff" stroke="#64748b" stroke-width="0.6" />
        <!-- Entire vehicle body in crisp white (including hood and trunk) -->
        <rect x="1.8" y="1.4" width="12.4" height="29.2" rx="3.4" fill="#ffffff" stroke="#64748b" stroke-width="0.95" />
        <!-- Subtle white hood & trunk panel contours -->
        <line x1="4.8" y1="3.4" x2="5.1" y2="8.2" stroke="#e2e8f0" stroke-width="0.55" />
        <line x1="11.2" y1="3.4" x2="10.9" y2="8.2" stroke="#e2e8f0" stroke-width="0.55" />
        <!-- Distinctive black-and-white checkered stripes running along BOTH sides (fenders to rear) -->
        <rect x="1.95" y="4.2" width="1.15" height="23.4" fill="#ffffff" />
        <rect x="1.95" y="4.5" width="1.15" height="2.2" fill="#111827" />
        <rect x="1.95" y="8.9" width="1.15" height="2.2" fill="#111827" />
        <rect x="1.95" y="13.3" width="1.15" height="2.2" fill="#111827" />
        <rect x="1.95" y="17.7" width="1.15" height="2.2" fill="#111827" />
        <rect x="1.95" y="22.1" width="1.15" height="2.2" fill="#111827" />
        <rect x="1.95" y="26.1" width="1.15" height="1.6" fill="#111827" />
        <rect x="12.9" y="4.2" width="1.15" height="23.4" fill="#ffffff" />
        <rect x="12.9" y="4.5" width="1.15" height="2.2" fill="#111827" />
        <rect x="12.9" y="8.9" width="1.15" height="2.2" fill="#111827" />
        <rect x="12.9" y="13.3" width="1.15" height="2.2" fill="#111827" />
        <rect x="12.9" y="17.7" width="1.15" height="2.2" fill="#111827" />
        <rect x="12.9" y="22.1" width="1.15" height="2.2" fill="#111827" />
        <rect x="12.9" y="26.1" width="1.15" height="1.6" fill="#111827" />
        <!-- Dark front grille & light-gray headlights -->
        <rect x="5.4" y="1.5" width="5.2" height="0.9" rx="0.35" fill="#1e293b" />
        <rect x="2.7" y="1.8" width="2.3" height="1.05" rx="0.45" fill="#cbd5e1" stroke="#94a3b8" stroke-width="0.35" />
        <rect x="11.0" y="1.8" width="2.3" height="1.05" rx="0.45" fill="#cbd5e1" stroke="#94a3b8" stroke-width="0.35" />
        <!-- Dark front & rear windshields -->
        <path d="M3.4 8.6 Q8 7.6 12.6 8.6 L12.0 12.1 L4.0 12.1 Z" fill="#0f172a" />
        <line x1="4.8" y1="9.3" x2="11.2" y2="9.3" stroke="#64748b" stroke-width="0.55" opacity="0.5" />
        <path d="M4.0 21.8 L12.0 21.8 L12.5 24.7 Q8 25.5 3.5 24.7 Z" fill="#0f172a" />
        <!-- Small yellow TAXI roof sign centered on roof with dark label area -->
        <rect x="4.6" y="14.4" width="6.8" height="2.6" rx="0.7" fill="#facc15" stroke="#a16207" stroke-width="0.6" />
        <rect x="5.7" y="15.1" width="4.6" height="1.2" rx="0.3" fill="#111827" />
        <!-- Red rear taillights -->
        <rect x="2.8" y="29.3" width="2.4" height="0.95" rx="0.4" fill="#ef4444" />
        <rect x="10.8" y="29.3" width="2.4" height="0.95" rx="0.4" fill="#ef4444" />
        <!-- Consistent status indicator on rear roof -->
        <rect x="5.2" y="19.1" width="5.6" height="2.0" rx="0.9" fill="${st.fill}" stroke="${st.border}" stroke-width="0.6" />
      `;

    // 3. Police Car: Egyptian police patrol sedan (16 x 33)
    case 'policeCar':
      return `
        <rect x="0.6" y="5.8" width="1.5" height="4.6" rx="0.6" fill="#0f172a" />
        <rect x="13.9" y="5.8" width="1.5" height="4.6" rx="0.6" fill="#0f172a" />
        <rect x="0.6" y="22.0" width="1.5" height="4.6" rx="0.6" fill="#0f172a" />
        <rect x="13.9" y="22.0" width="1.5" height="4.6" rx="0.6" fill="#0f172a" />
        <rect x="0.3" y="9.4" width="1.9" height="1.1" rx="0.4" fill="#1e3a8a" />
        <rect x="13.8" y="9.4" width="1.9" height="1.1" rx="0.4" fill="#1e3a8a" />
        <!-- Crisp white patrol body -->
        <rect x="1.8" y="1.4" width="12.4" height="30.2" rx="3.4" fill="#ffffff" stroke="#1e3a8a" stroke-width="1.0" />
        <!-- Egyptian police dark navy hood & trunk markings + side stripes -->
        <path d="M2.2 4.6 Q2.2 1.8 5.0 1.8 L11.0 1.8 Q13.8 1.8 13.8 4.6 L13.8 8.6 L2.2 8.6 Z" fill="#1e3a8a" />
        <rect x="6.5" y="3.2" width="3.0" height="3.8" rx="0.6" fill="#ffffff" opacity="0.9" />
        <path d="M2.2 25.4 L13.8 25.4 L13.8 28.2 Q13.8 31.2 11.0 31.2 L5.0 31.2 Q2.2 31.2 2.2 28.2 Z" fill="#1e3a8a" />
        <rect x="2.0" y="9.6" width="1.2" height="15.0" fill="#1e3a8a" />
        <rect x="12.8" y="9.6" width="1.2" height="15.0" fill="#1e3a8a" />
        <!-- Headlights & taillights -->
        <rect x="2.8" y="1.9" width="2.3" height="1.0" rx="0.45" fill="#fef08a" />
        <rect x="10.9" y="1.9" width="2.3" height="1.0" rx="0.45" fill="#fef08a" />
        <rect x="2.8" y="30.1" width="2.4" height="0.95" rx="0.4" fill="#ef4444" />
        <rect x="10.8" y="30.1" width="2.4" height="0.95" rx="0.4" fill="#ef4444" />
        <!-- Dark front & rear windshields -->
        <path d="M3.4 8.8 Q8 7.8 12.6 8.8 L12.0 12.4 L4.0 12.4 Z" fill="#0f172a" />
        <path d="M4.0 22.3 L12.0 22.3 L12.5 25.3 Q8 26.1 3.5 25.3 Z" fill="#0f172a" />
        <!-- Iconic Red & Blue Police Roof Light Bar -->
        <rect x="3.5" y="14.5" width="9.0" height="2.6" rx="0.9" fill="#e2e8f0" stroke="#0f172a" stroke-width="0.55" />
        <rect x="3.8" y="14.8" width="3.6" height="2.0" rx="0.6" fill="#dc2626" />
        <rect x="8.6" y="14.8" width="3.6" height="2.0" rx="0.6" fill="#2563eb" />
        <!-- Status indicator strip -->
        <rect x="5.2" y="19.6" width="5.6" height="2.0" rx="0.9" fill="${st.fill}" stroke="${st.border}" stroke-width="0.6" />
      `;

    // 4. Bus: Blue low-floor Egyptian city bus (20 x 48)
    case 'bus':
      return `
        <!-- 4 wheels -->
        <rect x="0.4" y="8.4" width="1.5" height="5.8" rx="0.6" fill="#0f172a" />
        <rect x="18.1" y="8.4" width="1.5" height="5.8" rx="0.6" fill="#0f172a" />
        <rect x="0.4" y="33.2" width="1.5" height="6.0" rx="0.6" fill="#0f172a" />
        <rect x="18.1" y="33.2" width="1.5" height="6.0" rx="0.6" fill="#0f172a" />
        <!-- Two visible side mirrors extending from front corners -->
        <line x1="0.4" y1="3.4" x2="2.2" y2="4.2" stroke="#1e293b" stroke-width="0.9" />
        <rect x="0.1" y="2.4" width="1.6" height="2.3" rx="0.5" fill="#1e293b" />
        <line x1="19.6" y1="3.4" x2="17.8" y2="4.2" stroke="#1e293b" stroke-width="0.9" />
        <rect x="18.3" y="2.4" width="1.6" height="2.3" rx="0.5" fill="#1e293b" />
        <!-- Long, wide rectangular medium-blue city bus body with darker blue border & subtle 3D roof shading -->
        <rect x="1.8" y="1.4" width="16.4" height="45.2" rx="2.2" fill="#2563eb" stroke="#1e3a8a" stroke-width="1.1" />
        <rect x="3.8" y="9.2" width="12.4" height="31.2" rx="1.2" fill="#3b82f6" opacity="0.55" />
        <!-- Narrow destination display above the front windshield -->
        <rect x="5.0" y="1.9" width="10.0" height="1.5" rx="0.45" fill="#0f172a" />
        <rect x="6.2" y="2.35" width="7.6" height="0.6" rx="0.25" fill="#fbbf24" opacity="0.9" />
        <!-- Large dark front windshield clearly identifying the front -->
        <path d="M3.0 3.9 L17.0 3.9 L16.2 7.8 L3.8 7.8 Z" fill="#0f172a" />
        <line x1="4.4" y1="4.8" x2="15.6" y2="4.8" stroke="#64748b" stroke-width="0.65" opacity="0.55" />
        <!-- Small status-colored stripe on the front roof with crisp white outline -->
        <rect x="6.1" y="9.1" width="7.8" height="2.5" rx="1.0" fill="${st.fill}" stroke="#ffffff" stroke-width="0.9" />
        <!-- Multiple dark passenger windows running along BOTH sides -->
        <rect x="2.0" y="9.2" width="1.4" height="5.2" rx="0.35" fill="#0f172a" />
        <rect x="2.0" y="15.4" width="1.4" height="5.2" rx="0.35" fill="#0f172a" />
        <rect x="2.0" y="21.6" width="1.4" height="5.2" rx="0.35" fill="#0f172a" />
        <rect x="2.0" y="27.8" width="1.4" height="5.2" rx="0.35" fill="#0f172a" />
        <rect x="2.0" y="34.0" width="1.4" height="5.2" rx="0.35" fill="#0f172a" />
        <rect x="16.6" y="9.2" width="1.4" height="5.2" rx="0.35" fill="#0f172a" />
        <rect x="16.6" y="15.4" width="1.4" height="5.2" rx="0.35" fill="#0f172a" />
        <rect x="16.6" y="21.6" width="1.4" height="5.2" rx="0.35" fill="#0f172a" />
        <rect x="16.6" y="27.8" width="1.4" height="5.2" rx="0.35" fill="#0f172a" />
        <rect x="16.6" y="34.0" width="1.4" height="5.2" rx="0.35" fill="#0f172a" />
        <!-- Two raised light-blue rooftop AC ventilation units with visible louvers -->
        <rect x="5.1" y="14.2" width="9.8" height="8.0" rx="1.4" fill="#bfdbfe" stroke="#1d4ed8" stroke-width="0.75" />
        <line x1="6.6" y1="16.0" x2="13.4" y2="16.0" stroke="#3b82f6" stroke-width="0.8" />
        <line x1="6.6" y1="18.2" x2="13.4" y2="18.2" stroke="#3b82f6" stroke-width="0.8" />
        <line x1="6.6" y1="20.4" x2="13.4" y2="20.4" stroke="#3b82f6" stroke-width="0.8" />
        <rect x="5.1" y="25.6" width="9.8" height="8.0" rx="1.4" fill="#bfdbfe" stroke="#1d4ed8" stroke-width="0.75" />
        <line x1="6.6" y1="27.4" x2="13.4" y2="27.4" stroke="#3b82f6" stroke-width="0.8" />
        <line x1="6.6" y1="29.6" x2="13.4" y2="29.6" stroke="#3b82f6" stroke-width="0.8" />
        <line x1="6.6" y1="31.8" x2="13.4" y2="31.8" stroke="#3b82f6" stroke-width="0.8" />
        <!-- Dark rear engine ventilation panel -->
        <rect x="4.4" y="40.8" width="11.2" height="3.6" rx="0.8" fill="#1e293b" stroke="#0f172a" stroke-width="0.55" />
        <line x1="5.6" y1="41.8" x2="14.4" y2="41.8" stroke="#64748b" stroke-width="0.6" />
        <line x1="5.6" y1="42.8" x2="14.4" y2="42.8" stroke="#64748b" stroke-width="0.6" />
        <line x1="5.6" y1="43.7" x2="14.4" y2="43.7" stroke="#64748b" stroke-width="0.6" />
        <!-- Front headlights & red rear taillights -->
        <rect x="2.6" y="1.7" width="2.0" height="0.9" rx="0.4" fill="#fef08a" />
        <rect x="15.4" y="1.7" width="2.0" height="0.9" rx="0.4" fill="#fef08a" />
        <rect x="2.8" y="45.3" width="2.6" height="0.9" rx="0.35" fill="#ef4444" />
        <rect x="14.6" y="45.3" width="2.6" height="0.9" rx="0.35" fill="#ef4444" />
      `;

    // 5. School Bus: Yellow Egyptian school minibus (Toyota Coaster / Mitsubishi Rosa, 19 x 42)
    case 'schoolBus':
      return `
        <rect x="0.4" y="7.4" width="1.5" height="5.4" rx="0.6" fill="#0f172a" />
        <rect x="17.1" y="7.4" width="1.5" height="5.4" rx="0.6" fill="#0f172a" />
        <rect x="0.4" y="29.0" width="1.5" height="5.6" rx="0.6" fill="#0f172a" />
        <rect x="17.1" y="29.0" width="1.5" height="5.6" rx="0.6" fill="#0f172a" />
        <rect x="0.2" y="4.2" width="1.9" height="1.3" rx="0.45" fill="#1e293b" />
        <rect x="16.9" y="4.2" width="1.9" height="1.3" rx="0.45" fill="#1e293b" />
        <!-- Boxy yellow school minibus body -->
        <rect x="1.8" y="1.4" width="15.4" height="39.2" rx="2.6" fill="#facc15" stroke="#a16207" stroke-width="1.05" />
        <!-- Classic black side school-bus stripe & segmented passenger windows -->
        <rect x="2.1" y="9.2" width="1.4" height="26.4" rx="0.4" fill="#111827" />
        <rect x="15.5" y="9.2" width="1.4" height="26.4" rx="0.4" fill="#111827" />
        <line x1="2.1" y1="15.8" x2="3.5" y2="15.8" stroke="#facc15" stroke-width="0.8" />
        <line x1="2.1" y1="22.4" x2="3.5" y2="22.4" stroke="#facc15" stroke-width="0.8" />
        <line x1="2.1" y1="29.0" x2="3.5" y2="29.0" stroke="#facc15" stroke-width="0.8" />
        <line x1="15.5" y1="15.8" x2="16.9" y2="15.8" stroke="#facc15" stroke-width="0.8" />
        <line x1="15.5" y1="22.4" x2="16.9" y2="22.4" stroke="#facc15" stroke-width="0.8" />
        <line x1="15.5" y1="29.0" x2="16.9" y2="29.0" stroke="#facc15" stroke-width="0.8" />
        <!-- Wide dark front windshield & rear glass -->
        <path d="M3.1 3.5 Q9.5 2.4 15.9 3.5 L15.2 7.8 L3.8 7.8 Z" fill="#0f172a" />
        <line x1="4.8" y1="4.4" x2="14.2" y2="4.4" stroke="#64748b" stroke-width="0.65" opacity="0.55" />
        <rect x="4.0" y="36.8" width="11.0" height="2.1" rx="0.7" fill="#0f172a" />
        <!-- Roof AC pod & subtle Coaster/Rosa roof ribs -->
        <rect x="5.4" y="14.0" width="8.2" height="7.6" rx="1.4" fill="#fef9c3" stroke="#ca8a04" stroke-width="0.75" />
        <line x1="5.2" y1="25.2" x2="13.8" y2="25.2" stroke="#eab308" stroke-width="0.8" />
        <line x1="5.2" y1="29.2" x2="13.8" y2="29.2" stroke="#eab308" stroke-width="0.8" />
        <!-- Headlights & red taillights -->
        <rect x="3.0" y="1.7" width="2.6" height="1.0" rx="0.45" fill="#fef9c3" />
        <rect x="13.4" y="1.7" width="2.6" height="1.0" rx="0.45" fill="#fef9c3" />
        <rect x="3.1" y="39.3" width="2.8" height="0.95" rx="0.4" fill="#ef4444" />
        <rect x="13.1" y="39.3" width="2.8" height="0.95" rx="0.4" fill="#ef4444" />
        <!-- Status indicator strip -->
        <rect x="6.1" y="32.4" width="6.8" height="2.4" rx="1.0" fill="${st.fill}" stroke="${st.border}" stroke-width="0.65" />
      `;

    // 6. Pickup Truck: Egyptian single-cabin pickup with open cargo bed (17 x 36)
    case 'pickup':
      return `
        <rect x="0.5" y="5.8" width="1.6" height="5.0" rx="0.7" fill="#1e293b" />
        <rect x="14.9" y="5.8" width="1.6" height="5.0" rx="0.7" fill="#1e293b" />
        <rect x="0.5" y="24.2" width="1.6" height="5.2" rx="0.7" fill="#1e293b" />
        <rect x="14.9" y="24.2" width="1.6" height="5.2" rx="0.7" fill="#1e293b" />
        <rect x="0.2" y="9.2" width="2.0" height="1.2" rx="0.45" fill="#334155" />
        <rect x="14.8" y="9.2" width="2.0" height="1.2" rx="0.45" fill="#334155" />
        <!-- Front single-cabin & hood -->
        <rect x="1.8" y="1.4" width="13.4" height="16.6" rx="2.8" fill="#f1f5f9" stroke="#64748b" stroke-width="1.0" />
        <rect x="2.9" y="1.8" width="2.5" height="1.0" rx="0.45" fill="#fef08a" />
        <rect x="11.6" y="1.8" width="2.5" height="1.0" rx="0.45" fill="#fef08a" />
        <!-- Dark front windshield -->
        <path d="M3.3 8.4 Q8.5 7.4 13.7 8.4 L13.1 11.8 L3.9 11.8 Z" fill="#0f172a" />
        <!-- Single-cab roof -->
        <rect x="3.5" y="12.0" width="10.0" height="5.2" rx="1.1" fill="#ffffff" stroke="#94a3b8" stroke-width="0.6" />
        <!-- Clear gap/separation between cabin and open cargo bed -->
        <rect x="2.2" y="17.8" width="12.6" height="1.0" fill="#1e293b" />
        <!-- Open pickup cargo bed with outer body rails & dark ribbed bed liner -->
        <rect x="1.8" y="18.8" width="13.4" height="15.8" rx="1.6" fill="#e2e8f0" stroke="#64748b" stroke-width="1.0" />
        <rect x="3.2" y="20.1" width="10.6" height="13.2" rx="0.8" fill="#334155" />
        <line x1="5.4" y1="20.6" x2="5.4" y2="32.8" stroke="#475569" stroke-width="0.8" />
        <line x1="8.5" y1="20.6" x2="8.5" y2="32.8" stroke="#475569" stroke-width="0.8" />
        <line x1="11.6" y1="20.6" x2="11.6" y2="32.8" stroke="#475569" stroke-width="0.8" />
        <!-- Red rear taillights -->
        <rect x="2.4" y="33.6" width="2.4" height="0.9" rx="0.35" fill="#ef4444" />
        <rect x="12.2" y="33.6" width="2.4" height="0.9" rx="0.35" fill="#ef4444" />
        <!-- Status indicator strip on cab roof -->
        <rect x="5.6" y="13.8" width="5.8" height="2.1" rx="0.9" fill="${st.fill}" stroke="${st.border}" stroke-width="0.6" />
      `;

    // 7. Truck / Jumbo: Exact approved white rigid box truck (18 x 40 — identical to Uncle Nabil's icon!)
    case 'truck':
      return `
        <!-- Four dark wheels along left and right sides -->
        <rect x="0.9" y="5.8" width="1.7" height="5.0" rx="0.7" fill="#1e293b" />
        <rect x="15.4" y="5.8" width="1.7" height="5.0" rx="0.7" fill="#1e293b" />
        <rect x="0.2" y="28.6" width="1.7" height="6.0" rx="0.7" fill="#1e293b" />
        <rect x="16.1" y="28.6" width="1.7" height="6.0" rx="0.7" fill="#1e293b" />
        <!-- Side mirrors beside front cab -->
        <rect x="0.3" y="4.3" width="2.3" height="1.2" rx="0.5" fill="#334155" />
        <rect x="15.4" y="4.3" width="2.3" height="1.2" rx="0.5" fill="#334155" />
        <!-- Short front cab (slightly narrower than cargo box), colored by live vehicle status -->
        <rect x="2.6" y="1.4" width="12.8" height="10.2" rx="2.5" fill="${st.fill}" stroke="${st.border}" stroke-width="1.15" />
        <!-- Dark windshield clearly marking the front of the vehicle -->
        <rect x="4.0" y="2.6" width="10.0" height="3.2" rx="1.0" fill="#0f172a" />
        <rect x="4.9" y="3.1" width="8.2" height="0.85" rx="0.4" fill="#64748b" opacity="0.55" />
        <!-- Subtle cab-to-box connector seam -->
        <rect x="3.4" y="11.2" width="11.2" height="0.9" fill="#334155" opacity="0.55" />
        <!-- Long, wide white rigid cargo box with thin gray outline & center roof line -->
        <rect x="1.6" y="11.9" width="14.8" height="26.7" rx="1.6" fill="#ffffff" stroke="#94a3b8" stroke-width="1.05" />
        <line x1="9" y1="13.4" x2="9" y2="37.2" stroke="#e2e8f0" stroke-width="1.0" />
        <line x1="2.4" y1="20.6" x2="15.6" y2="20.6" stroke="#f1f5f9" stroke-width="0.7" />
        <line x1="2.4" y1="29.4" x2="15.6" y2="29.4" stroke="#f1f5f9" stroke-width="0.7" />
      `;

    // 8. Tricycle / Egyptian Tuk-Tuk (14 x 24: 1 front wheel + handlebars + colorful cabin + 2 rear wheels)
    case 'tricycle':
      return `
        <!-- 1 front wheel -->
        <rect x="5.9" y="0.6" width="2.2" height="4.4" rx="1.0" fill="#0f172a" />
        <!-- 2 visible rear wheels -->
        <rect x="0.4" y="15.8" width="1.9" height="4.8" rx="0.8" fill="#0f172a" />
        <rect x="11.7" y="15.8" width="1.9" height="4.8" rx="0.8" fill="#0f172a" />
        <!-- Narrow front motorcycle mudguard & handlebars -->
        <rect x="5.0" y="3.0" width="4.0" height="3.2" rx="1.2" fill="#facc15" stroke="#854d0e" stroke-width="0.7" />
        <circle cx="7.0" cy="3.6" r="1.0" fill="#fef08a" stroke="#475569" stroke-width="0.4" />
        <line x1="3.2" y1="5.5" x2="10.8" y2="5.5" stroke="#1e293b" stroke-width="1.3" stroke-linecap="round" />
        <!-- Compact colorful Egyptian tuk-tuk passenger cabin -->
        <path d="M3.2 7.2 Q7 5.8 10.8 7.2 L12.0 10.2 L12.0 21.4 Q12.0 22.8 10.4 22.8 L3.6 22.8 Q2.0 22.8 2.0 21.4 L2.0 10.2 Z" fill="#facc15" stroke="#713f12" stroke-width="0.9" />
        <!-- Front tuk-tuk windshield -->
        <path d="M3.6 7.5 Q7 6.5 10.4 7.5 L10.0 9.9 L4.0 9.9 Z" fill="#0f172a" />
        <!-- Classic black canopy roof with colorful Egyptian accent stripes (teal & red) -->
        <rect x="3.1" y="10.2" width="7.8" height="10.6" rx="1.4" fill="#1f2937" stroke="#374151" stroke-width="0.6" />
        <rect x="3.1" y="11.4" width="7.8" height="1.5" fill="#06b6d4" />
        <rect x="3.1" y="19.1" width="7.8" height="1.5" fill="#ef4444" />
        <!-- Rear taillights -->
        <rect x="2.8" y="21.8" width="2.0" height="0.8" rx="0.35" fill="#ef4444" />
        <rect x="9.2" y="21.8" width="2.0" height="0.8" rx="0.35" fill="#ef4444" />
        <!-- Status indicator dot centered on canopy -->
        <circle cx="7.0" cy="15.8" r="2.1" fill="${st.fill}" stroke="${st.border}" stroke-width="0.7" />
      `;

    default:
      return buildCategoryBodySvg('automobile', st);
  }
}

export function buildEgyptianVehicleSvg({
  category = 'automobile',
  statusKey = 'offline',
  heading = 0,
} = {}) {
  const normCat = normalizeEgyptianVehicleCategory(category);
  const spec = EGYPTIAN_VEHICLE_SPECS[normCat] || EGYPTIAN_VEHICLE_SPECS.automobile;
  const st = VEHICLE_STATUS_PALETTE[statusKey] || VEHICLE_STATUS_PALETTE.offline;
  const cx = spec.width / 2;
  const cy = spec.height / 2;
  const inner = buildCategoryBodySvg(normCat, st);

  return {
    category: normCat,
    width: spec.width,
    height: spec.height,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${spec.width}" height="${spec.height}" viewBox="0 0 ${spec.width} ${spec.height}" aria-hidden="true" class="ts-rigid-truck-svg">
      <g transform="rotate(${heading} ${cx} ${cy})">
        ${inner}
      </g>
    </svg>`,
  };
}
