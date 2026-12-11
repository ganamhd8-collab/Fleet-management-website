'use client';

import { useEffect, useState } from 'react';
import { isDemoMode } from '@/lib/demoMode';

/**
 * Hydration-safe client hook that reflects whether the Fuel dashboard is
 * running in Demo Account mode (`demo@awafleet.com`).
 */
export function useDemoMode(): boolean {
  const [demo, setDemo] = useState(false);

  useEffect(() => {
    setDemo(isDemoMode());
  }, []);

  return demo;
}
