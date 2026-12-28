"use client";

import { useEffect } from "react";
import { useSessionContext } from "@/contexts/session-context";
import { useNetworkStatus } from "@/hooks/use-network-status";

const WARMUP_SESSION_KEY = "ovrld:sw-warmed";

const CORE_OFFLINE_ROUTES = [
  "/dashboard",
  "/workout/today",
  "/workout/active",
  "/workout/quick",
  "/workout/history",
  "/split/personal",
  "/progress",
  "/progress/body",
  "/progress/gain/nutrition",
  "/progress/history",
  "/progress/records",
  "/progress/exercises",
  "/profile",
];

/** Warms the authenticated app shell once per session so core workout routes can reopen offline. */
export function OfflineCacheWarmer() {
  const { user, isLoading } = useSessionContext();
  const { isOnline } = useNetworkStatus();

  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (isLoading || !user || !isOnline || !("serviceWorker" in navigator)) return;
    if (window.sessionStorage.getItem(WARMUP_SESSION_KEY) === "1") return;
    let cancelled = false;

    void navigator.serviceWorker.ready.then(async () => {
      let warmedAny = false;
      for (const route of CORE_OFFLINE_ROUTES) {
        if (cancelled) break;
        const response = await fetch(route, {
          credentials: "include",
          headers: { "X-OVRLD-Offline-Warmup": "1" },
        }).catch(() => null);
        if (response?.ok) warmedAny = true;
      }
      if (!cancelled && warmedAny) {
        window.sessionStorage.setItem(WARMUP_SESSION_KEY, "1");
      }
    });

    return () => {
      cancelled = true;
    };
  }, [isLoading, isOnline, user]);

  return null;
}
