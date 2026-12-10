'use client';

import { useEffect } from 'react';
import { useAppStore } from '@/store/useAppStore';
import { LIVE_DATA } from '@/lib/liveDefaults';
import { isDemoMode } from '@/lib/demoMode';

/** Live/Demo data loader: loads alerts, losses and refuels from Fuel Monitor server (or demo dummy dataset). */
export function LiveDataLoader() {
  const load = useAppStore((s) => s.loadLiveData);
  useEffect(() => {
    const demo = isDemoMode();
    if (!LIVE_DATA && !demo) return;
    const run = () => load().catch((e) => console.warn('Fuel data could not be loaded', e));
    run();
    if (demo) return;
    const t = setInterval(run, 60_000);
    return () => clearInterval(t);
  }, [load]);
  return null;
}
