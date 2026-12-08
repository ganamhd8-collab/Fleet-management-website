"use client";

import React, { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import PortalLoadingSkeleton from "@/components/portal/PortalLoadingSkeleton";
import { ROUTES } from "@/config/routes";
import { getSafeRedirectPath } from "@/lib/security";
import { useAuth } from "@/providers/AuthProvider";

export default function PortalLayout({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      const safeNext = getSafeRedirectPath(pathname, ROUTES.PORTAL);
      const loginTarget =
        safeNext && safeNext !== ROUTES.PORTAL
          ? `${ROUTES.LOGIN}?next=${encodeURIComponent(safeNext)}`
          : ROUTES.LOGIN;
      router.replace(loginTarget);
    }
  }, [isAuthenticated, isLoading, pathname, router]);

  if (isLoading || !isAuthenticated) {
    return <PortalLoadingSkeleton variant="fullscreen" />;
  }

  return (
    <main id="main-content" className="min-h-screen overflow-x-clip bg-white">
      {children}
    </main>
  );
}
