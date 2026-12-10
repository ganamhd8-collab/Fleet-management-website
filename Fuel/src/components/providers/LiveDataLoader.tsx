'use client';

import { useEffect } from 'react';
import { useAppStore } from '@/store/useAppStore';
import { LIVE_DATA } from '@/lib/liveDefaults';
import { isDemoMode } from '@/lib/demoMode';
import { registerVehicleAliases } from '@/lib/search';
import { api } from '@/services/api';

/** Live/Demo data loader: loads alerts, losses, refuels, and vehicle search aliases. */
export function LiveDataLoader() {
  const load = useAppStore((s) => s.loadLiveData);
  useEffect(() => {
    const demo = isDemoMode();
    if (!LIVE_DATA && !demo) return;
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
    if (demo) return;
    const t = setInterval(run, 60_000);
    return () => clearInterval(t);
  }, [load]);
  return null;
}
