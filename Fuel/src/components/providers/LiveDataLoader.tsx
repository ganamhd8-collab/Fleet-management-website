'use client';

import { useEffect } from 'react';
import { useAppStore } from '@/store/useAppStore';
import { LIVE_DATA } from '@/lib/liveDefaults';

/** Live data: loads the alerts, losses and refuels from the Fuel Monitor server, then every minute. */
export function LiveDataLoader() {
  const load = useAppStore((s) => s.loadLiveData);
  useEffect(() => {
    if (!LIVE_DATA) return;
    const run = () => load().catch((e) => console.warn('Fuel data could not be loaded', e));
    run();
    const t = setInterval(run, 60_000);
    return () => clearInterval(t);
  }, [load]);
  return null;
}
