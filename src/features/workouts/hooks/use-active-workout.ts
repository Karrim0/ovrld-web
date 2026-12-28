/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { WorkoutSessionWithDetails } from "../types";
import { fetchActiveWorkoutSession, fetchWorkoutSessionById } from "../services/workout-session.service";

export interface UseActiveWorkoutResult {
  session: WorkoutSessionWithDetails | null;
  isLoading: boolean;
  error: Error | null;
  reload: (options?: { silent?: boolean }) => Promise<void>;
}

export function useActiveWorkout(sessionId?: string | null): UseActiveWorkoutResult {
  const [session, setSession] = useState<WorkoutSessionWithDetails | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const hasLoadedRef = useRef(false);

  const reload = useCallback(async (options?: { silent?: boolean }) => {
    const silent = options?.silent ?? hasLoadedRef.current;
    if (!silent) setIsLoading(true);
    setError(null);
    try {
      const nextSession = sessionId
        ? await fetchWorkoutSessionById(sessionId)
        : await fetchActiveWorkoutSession();
      setSession(nextSession);
      hasLoadedRef.current = true;
    } catch (caught) {
      if (!silent) {
        setError(caught instanceof Error ? caught : new Error("معرفناش نحمّل التمرينة."));
      }
    } finally {
      if (!silent) setIsLoading(false);
    }
  }, [sessionId]);

  useEffect(() => {
    hasLoadedRef.current = false;
    void reload({ silent: false });
  }, [reload]);

  useEffect(() => {
    const refreshWhenVisible = () => {
      if (document.visibilityState === "visible") void reload({ silent: true });
    };
    const refreshWhenOnline = () => void reload({ silent: true });
    window.addEventListener("online", refreshWhenOnline);
    document.addEventListener("visibilitychange", refreshWhenVisible);
    return () => {
      window.removeEventListener("online", refreshWhenOnline);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
    };
  }, [reload]);

  return { session, isLoading, error, reload };
}
