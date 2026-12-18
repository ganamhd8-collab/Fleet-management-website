/**
 * Unified top-down vehicle markers matching the FleetApp mobile application
 * (`assets/images/vehicles/*_top_view.svg`).
 * All icons face North (0° = UP) around their exact center so TrackSolid compass
 * heading rotates with 0° offset and scales cleanly with map zoom.
 */

export const VEHICLE_STATUS_PALETTE = Object.freeze({
  moving:  { fill: '#16a34a', border: '#14532d' },
  idle:    { fill: '#f59e0b', border: '#b45309' },
  stopped: { fill: '#64748b', border: '#334155' },
  offline: { fill: '#94a3b8', border: '#475569' },
  alert:   { fill: '#dc2626', border: '#991b1b' },
});

export const VEHICLE_ASSET_PREFIX = Object.freeze({
  automobile: 'automobile',
  taxi:       'taxi',
  policeCar:  'police_car',
  bus:        'bus',
  schoolBus:  'school_bus',
  pickup:       'pickup',
  truck:        'truck',
  trailerTruck: 'trailer_truck',
  tricycle:     'tricycle',
});

export const EGYPTIAN_VEHICLE_SPECS = Object.freeze({
  automobile:   { width: 17, height: 32, label: 'Regular Car (Egyptian Black Sedan)' },
  taxi:         { width: 17, height: 32, label: 'White Cairo Taxi (Checkered Sides)' },
  policeCar:    { width: 17, height: 33, label: 'Egyptian Police Patrol Sedan' },
  bus:          { width: 21, height: 48, label: 'Blue Egyptian Low-Floor City Bus' },
  schoolBus:    { width: 21, height: 42, label: 'Egyptian Yellow School Minibus (Coaster/Rosa)' },
  pickup:       { width: 18, height: 36, label: 'Egyptian Single-Cabin Pickup' },
  truck:        { width: 19, height: 41, label: 'Truck / Jumbo (Approved White Rigid Box Truck)' },
  trailerTruck: { width: 22, height: 56, label: 'Trailer Truck (Articulated Semi-Trailer)' },
  tricycle:     { width: 16, height: 24, label: 'Egyptian Tuk-Tuk' },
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
  if (lower.includes('trailer') || lower.includes('semi') || lower.includes('articulated') || lower.includes('تريلا')) return 'trailerTruck';
  if (lower.includes('truck')) return 'truck';
  if (lower.includes('tricycle') || lower.includes('tuk')) return 'tricycle';
  return 'automobile';
}

export function getVehicleAssetBaseUrl() {
  if (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.BASE_URL) {
    return import.meta.env.BASE_URL;
  }
  return './';
}

export function getVehicleTopViewUrl(category = 'automobile') {
  const normCat = normalizeEgyptianVehicleCategory(category);
  const prefix = VEHICLE_ASSET_PREFIX[normCat] || 'automobile';
  return `${getVehicleAssetBaseUrl()}vehicles/${prefix}_top_view.svg`;
}

export function getVehicleSideViewUrl(category = 'automobile') {
  const normCat = normalizeEgyptianVehicleCategory(category);
  const prefix = VEHICLE_ASSET_PREFIX[normCat] || 'automobile';
  return `${getVehicleAssetBaseUrl()}vehicles/${prefix}_side_view.svg`;
}

export function buildEgyptianVehicleSvg({
  category = 'automobile',
  statusKey = 'offline',
  heading = 0,
} = {}) {
  const normCat = normalizeEgyptianVehicleCategory(category);
  const spec = EGYPTIAN_VEHICLE_SPECS[normCat] || EGYPTIAN_VEHICLE_SPECS.automobile;
  const st = VEHICLE_STATUS_PALETTE[statusKey] || VEHICLE_STATUS_PALETTE.offline;
  const src = getVehicleTopViewUrl(normCat);
  const deg = Number.isFinite(Number(heading)) ? Number(heading) : 0;

  return {
    category: normCat,
    width: spec.width,
    height: spec.height,
    svg: `<div style="position:relative;width:${spec.width}px;height:${spec.height}px;display:flex;align-items:center;justify-content:center;"><img src="${src}" alt="${spec.label}" width="${spec.width}" height="${spec.height}" class="ts-rigid-truck-svg" style="width:${spec.width}px;height:${spec.height}px;object-fit:contain;display:block;transform:rotate(${deg}deg);transform-origin:center center;pointer-events:none;" draggable="false" /><span class="ts-vehicle-status-dot" style="position:absolute;bottom:-2px;left:50%;transform:translateX(-50%);width:6px;height:6px;border-radius:50%;background:${st.fill};border:1px solid #ffffff;box-shadow:0 1px 2px rgba(15,23,42,0.45);pointer-events:none;"></span></div>`,
  };
}
