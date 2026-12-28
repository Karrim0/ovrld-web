"use client";

import { useCallback, useSyncExternalStore } from "react";
import { STORAGE_KEYS } from "@/config/storage";
import type { SplitScheduleMode } from "../utils/rotation";

function subscribe(callback: () => void) {
  if (typeof window === "undefined") return () => undefined;
  const handler = () => callback();
  window.addEventListener("storage", handler);
  window.addEventListener(STORAGE_KEYS.splitModeChangedEvent, handler);
  return () => {
    window.removeEventListener("storage", handler);
    window.removeEventListener(STORAGE_KEYS.splitModeChangedEvent, handler);
  };
}

export function readSplitScheduleMode(): SplitScheduleMode {
  if (typeof window === "undefined") return "rotating";
  try {
    const stored = window.localStorage.getItem(STORAGE_KEYS.splitScheduleMode);
    return stored === "weekly" ? "weekly" : "rotating";
  } catch {
    return "rotating";
  }
}

function getSnapshot(): SplitScheduleMode {
  return readSplitScheduleMode();
}

function getServerSnapshot(): SplitScheduleMode {
  return "rotating";
}

export function useSplitScheduleMode() {
  const mode = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const setMode = useCallback((nextMode: SplitScheduleMode) => {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(STORAGE_KEYS.splitScheduleMode, nextMode);
    } catch {
      // Ignore private browsing or quota errors.
    }
    window.dispatchEvent(new CustomEvent(STORAGE_KEYS.splitModeChangedEvent));
  }, []);

  return { mode, setMode };
}
