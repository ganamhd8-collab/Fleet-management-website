'use client';

import { useEffect } from 'react';
import { useAppStore } from '@/store/useAppStore';
import { LIVE_DATA } from '@/lib/liveDefaults';
import { registerVehicleAliases } from '@/lib/search';
import { api } from '@/services/api';

/** Live data: loads the alerts, losses and refuels (and the vehicle names for searching) from the Fuel
 * Monitor server, then every minute. */
export function LiveDataLoader() {
  const load = useAppStore((s) => s.loadLiveData);
  useEffect(() => {
    if (!LIVE_DATA) return;
    const run = () => {
      load().catch((e) => console.warn('Fuel data could not be loaded', e));
      // what each vehicle is also known by (driver, device), so every search box finds it by any of them
      api
        .getVehicleProfiles()
        .then((list) =>
          list.forEach((p) => registerVehicleAliases(p.vehicleNo, p.assignedDriver, p.deviceIMEI, p.driverId))
        )
        .catch(() => undefined);
      // (the driver rate report has always named the driver, also on a server not yet updated)
      api
        .getDriverRateReport()
        .then((rows) => rows.forEach((r) => registerVehicleAliases(r.vehicleNo, r.driverName, r.driverId)))
        .catch(() => undefined);
    };
    run();
    const t = setInterval(run, 60_000);
    return () => clearInterval(t);
  }, [load]);
  return null;
}
