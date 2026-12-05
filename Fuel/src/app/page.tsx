'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { ROUTES } from '@/lib/constants';

export default function HomePage() {
  const router = useRouter();

  useEffect(() => {
    router.replace(ROUTES.LIVE_MONITORING);
  }, [router]);

  return null;
}
