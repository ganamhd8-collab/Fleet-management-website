/**
 * Unified side-profile vehicle illustrations matching the FleetApp mobile application
 * (`assets/images/vehicles/*_side_view.svg`) for the GPS Tracking sidebar and reports.
 */

import {
  EGYPTIAN_VEHICLE_SPECS,
  getVehicleSideViewUrl,
  normalizeEgyptianVehicleCategory,
} from './egyptianVehicleIcons.js';

export function buildEgyptian3dSidebarSvg(rawCategory) {
  const category = normalizeEgyptianVehicleCategory(rawCategory);
  const spec = EGYPTIAN_VEHICLE_SPECS[category] || EGYPTIAN_VEHICLE_SPECS.automobile;
  const src = getVehicleSideViewUrl(category);

  return `<img src="${src}" alt="${spec.label}" width="38" height="34" class="ts-sidebar-3d-svg" style="width:38px;height:34px;object-fit:contain;display:block;pointer-events:none;" draggable="false" />`;
}
