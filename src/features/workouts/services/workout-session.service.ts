import { createClient } from "@/lib/supabase/client";
import type { Tables } from "@/lib/supabase/types";
import {
  cacheExercises,
  enqueueOfflineMutation,
  getLocalActiveWorkout,
  getLocalCompletedWorkoutForDate,
  getLocalWorkoutHistory,
  getLocalWorkoutSession,
  getOfflineDatabase,
  getCurrentNetworkStatus,
  hasPendingMutationsForWorkoutSession,
  requestSync,
  removeLocalWorkoutSession,
  saveWorkoutLocally,
  workoutExerciseMutation,
  workoutSessionMutation,
  workoutSetMutation,
} from "@/lib/offline";
import { generateClientId } from "@/lib/utils/id";
import type { Exercise, UUID, WorkoutExercise, WorkoutSession, WorkoutSet } from "@/types";
import { fetchExerciseById, mapExercise } from "@/features/exercises/services/exercise.service";
import type { SplitDayWithDetails } from "@/features/splits/types";
import type { PreviousExercisePerformance, PreviousPerformanceMap, WorkoutSessionWithDetails } from "../types";
import { shouldProtectLocalTerminalWorkout } from "../utils/session-lifecycle";
import { isStaleWorkoutSession } from "../utils/session-time";

type SessionRow = Tables<"workout_sessions">;
type WorkoutExerciseRow = Tables<"workout_exercises">;
type WorkoutSetRow = Tables<"workout_sets">;
type ExerciseRow = Tables<"exercises">;

type WorkoutExerciseQueryRow = WorkoutExerciseRow & {
  exercises: ExerciseRow;
  workout_sets: WorkoutSetRow[];
};

type WorkoutSessionQueryRow = SessionRow & {
  workout_exercises: WorkoutExerciseQueryRow[];
};

function mapSet(row: WorkoutSetRow, recordSetIds = new Set<string>()): WorkoutSet {
  return {
    id: row.id,
    workoutExerciseId: row.workout_exercise_id,
    setNumber: row.set_number,
    weightKg: row.weight_kg === null ? null : Number(row.weight_kg),
    reps: row.reps,
    isWarmup: row.is_warmup,
    isCompleted: row.is_completed,
    isPersonalRecord: recordSetIds.has(row.id),
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapWorkoutExercise(row: WorkoutExerciseQueryRow, recordSetIds = new Set<string>()) {
  return {
    id: row.id,
    workoutSessionId: row.workout_session_id,
    exerciseId: row.exercise_id,
    order: row.position,
    isSessionOnlyAddition: row.is_session_only_addition,
    targetRepsMin: row.target_reps_min,
    targetRepsMax: row.target_reps_max,
    notes: row.notes,
    exercise: mapExercise(row.exercises),
    sets: [...row.workout_sets]
      .sort((a, b) => a.set_number - b.set_number)
      .map((set) => mapSet(set, recordSetIds)),
  };
}

function mapSession(
  row: WorkoutSessionQueryRow,
  recordSetIds = new Set<string>(),
): WorkoutSessionWithDetails {
  return {
    id: row.id,
    clientId: row.client_id,
    userId: row.user_id,
    groupId: row.group_id,
    splitDayId: row.split_day_id,
    scheduledDate: row.scheduled_date,
    status: row.status,
    notes: row.notes,
    durationSeconds: row.duration_seconds,
    startedAt: row.started_at,
    completedAt: row.completed_at,
    updatedAt: row.updated_at,
    exercises: [...row.workout_exercises]
      .sort((a, b) => a.position - b.position)
      .map((exercise) => mapWorkoutExercise(exercise, recordSetIds)),
  };
}

const SESSION_SELECT = "*, workout_exercises(*, exercises(*), workout_sets(*))";

async function loadRecordSetIds(session: WorkoutSessionWithDetails): Promise<Set<string>> {
  const setIds = session.exercises.flatMap((exercise) => exercise.sets.map((set) => set.id));
  if (setIds.length === 0) return new Set();
  const supabase = createClient();
  const { data } = await supabase
    .from("personal_records")
    .select("workout_set_id")
    .in("workout_set_id", setIds);
  return new Set((data ?? []).map((record) => record.workout_set_id));
}

async function fetchRemoteSessionById(sessionId: UUID): Promise<WorkoutSessionWithDetails | null> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("workout_sessions")
    .select(SESSION_SELECT)
    .eq("id", sessionId)
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (!data) return null;
  const base = mapSession(data as unknown as WorkoutSessionQueryRow);
  const recordSetIds = await loadRecordSetIds(base);
  const session = mapSession(data as unknown as WorkoutSessionQueryRow, recordSetIds);
  await cacheExercises(session.exercises.map((exercise) => exercise.exercise));
  await saveWorkoutLocally(session);
  return session;
}

export async function fetchWorkoutSessionById(
  sessionId: UUID,
): Promise<WorkoutSessionWithDetails | null> {
  const local = await getLocalWorkoutSession(sessionId);
  if (!getCurrentNetworkStatus()) return local;

  const hasPendingLocalChanges = await hasPendingMutationsForWorkoutSession(sessionId);
  if (local && hasPendingLocalChanges) return local;

  try {
    const remote = await fetchRemoteSessionById(sessionId);
    if (!remote && local) await removeLocalWorkoutSession(sessionId);
    return remote;
  } catch (error) {
    if (local) return local;
    throw error;
  }
}

export async function fetchActiveWorkoutSession(): Promise<WorkoutSessionWithDetails | null> {
  if (!getCurrentNetworkStatus()) {
    return getLocalActiveWorkout();
  }

  const supabase = createClient();
  let currentUserId: UUID | null = null;
  try {
    const { data: userData, error: userError } = await supabase.auth.getUser();
    if (userError || !userData.user) {
      const offlineFallback = await getLocalActiveWorkout();
      if (offlineFallback) return offlineFallback;
      throw new Error("لازم تسجّل دخول الأول.");
    }
    currentUserId = userData.user.id;
  } catch (error) {
    const offlineFallback = await getLocalActiveWorkout();
    if (offlineFallback) return offlineFallback;
    throw error;
  }

  const local = await getLocalActiveWorkout(currentUserId);

  if (local && await hasPendingMutationsForWorkoutSession(local.id)) {
    return local;
  }

  try {
    const { data, error } = await supabase
      .from("workout_sessions")
      .select(SESSION_SELECT)
      .eq("user_id", currentUserId)
      .eq("status", "in_progress")
      .order("started_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) throw new Error(error.message);
    if (data) {
      const session = mapSession(data as unknown as WorkoutSessionQueryRow);
      const localVersion = await getLocalWorkoutSession(session.id);
      const protectTerminalLocalState = shouldProtectLocalTerminalWorkout(
        localVersion,
        session.id,
        localVersion ? await hasPendingMutationsForWorkoutSession(session.id) : false,
      );
      if (protectTerminalLocalState) return null;
      if (local && local.id !== session.id) await removeLocalWorkoutSession(local.id);
      await cacheExercises(session.exercises.map((exercise) => exercise.exercise));
      await saveWorkoutLocally(session);
      return session;
    }

    if (local) {
      // Another client may have finished/cancelled the session. Refresh its
      // final state, which removes it from the local active-workout query.
      const remoteLocalSession = await fetchRemoteSessionById(local.id);
      if (!remoteLocalSession) await removeLocalWorkoutSession(local.id);
    }
    return null;
  } catch (error) {
    if (local) return local;
    throw error;
  }
}

export interface CompletedWorkoutForDateSummary {
  id: UUID;
  scheduledDate: string;
  completedSets: number;
  totalSets: number;
}

export async function fetchCompletedWorkoutForDate(
  userId: UUID,
  scheduledDate: string,
): Promise<CompletedWorkoutForDateSummary | null> {
  const local = await getLocalCompletedWorkoutForDate(userId, scheduledDate);
  if (local) return local;
  if (!getCurrentNetworkStatus()) return null;

  const supabase = createClient();
  const { data, error } = await supabase
    .from("workout_sessions")
    .select("id, scheduled_date, workout_exercises(id, workout_sets(id, is_completed))")
    .eq("user_id", userId)
    .eq("scheduled_date", scheduledDate)
    .eq("status", "completed")
    .order("completed_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;

  const exercises = (data.workout_exercises ?? []) as Array<{ workout_sets: Array<{ is_completed: boolean }> }>;
  const sets = exercises.flatMap((exercise) => exercise.workout_sets ?? []);
  return {
    id: data.id as UUID,
    scheduledDate: data.scheduled_date,
    completedSets: sets.filter((set) => set.is_completed).length,
    totalSets: sets.length,
  };
}

export async function fetchLastCompletedSplitDayId(userId: UUID): Promise<UUID | null> {
  const localHistory = await getLocalWorkoutHistory(userId, 10);
  const localLatest = localHistory.find((session) => Boolean(session.splitDayId)) ?? null;
  if (!getCurrentNetworkStatus()) return localLatest?.splitDayId ?? null;

  try {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("workout_sessions")
      .select("id, split_day_id, completed_at, updated_at")
      .eq("user_id", userId)
      .eq("status", "completed")
      .not("split_day_id", "is", null)
      .order("completed_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) throw new Error(error.message);

    if (localLatest && (await hasPendingMutationsForWorkoutSession(localLatest.id))) {
      const localTime = localLatest.completedAt ?? localLatest.updatedAt;
      const remoteTime = data?.completed_at ?? data?.updated_at ?? "";
      if (!remoteTime || localTime >= remoteTime) return localLatest.splitDayId;
    }

    return data?.split_day_id ?? localLatest?.splitDayId ?? null;
  } catch {
    return localLatest?.splitDayId ?? null;
  }
}

export async function fetchWorkoutHistory(userId: UUID): Promise<WorkoutSessionWithDetails[]> {
  const localHistory = await getLocalWorkoutHistory(userId, 100);
  const merged = new Map(localHistory.map((session) => [session.id, session]));

  try {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("workout_sessions")
      .select(SESSION_SELECT)
      .eq("user_id", userId)
      .eq("status", "completed")
      .order("completed_at", { ascending: false })
      .limit(100);

    if (error) throw new Error(error.message);
    const remoteRows = data as unknown as WorkoutSessionQueryRow[];
    const remoteSessions = remoteRows.map((row) => mapSession(row));
    const remoteIds = new Set(remoteSessions.map((session) => session.id));

    for (const session of remoteSessions) {
      const local = merged.get(session.id);
      if (!local || session.updatedAt > local.updatedAt) {
        merged.set(session.id, session);
        await saveWorkoutLocally(session);
      }
    }

    // While online, Supabase is authoritative for the fetched history window.
    // Keep genuinely offline/pending sessions, but evict stale completed rows
    // left behind by a server-side reset or a deletion from another client.
    const remoteWindowIsComplete = remoteSessions.length < 100;
    const oldestRemoteTimestamp = remoteSessions.length > 0
      ? Math.min(...remoteSessions.map((session) => new Date(session.completedAt ?? session.updatedAt).getTime()))
      : Number.POSITIVE_INFINITY;

    for (const local of localHistory) {
      if (remoteIds.has(local.id)) continue;
      const localTimestamp = new Date(local.completedAt ?? local.updatedAt).getTime();
      const withinFetchedWindow = remoteWindowIsComplete || localTimestamp >= oldestRemoteTimestamp;
      if (!withinFetchedWindow || await hasPendingMutationsForWorkoutSession(local.id)) continue;
      merged.delete(local.id);
      await removeLocalWorkoutSession(local.id);
    }
  } catch {
    // Local history remains the source of truth while offline or when refresh fails.
  }

  return [...merged.values()].sort((a, b) =>
    (b.completedAt ?? b.updatedAt).localeCompare(a.completedAt ?? a.updatedAt),
  );
}

export function hasCompletedSets(session: WorkoutSessionWithDetails): boolean {
  return session.exercises.some((exercise) => exercise.sets.some((set) => set.isCompleted));
}

export async function cancelEmptyActiveSession(): Promise<boolean> {
  const active = await fetchActiveWorkoutSession().catch(() => null);
  if (!active || hasCompletedSets(active)) return false;
  await cancelWorkoutSession(active.id);
  return true;
}

export async function startWorkoutSession(
  userId: UUID,
  splitDay: SplitDayWithDetails,
  scheduledDate = new Date().toISOString().slice(0, 10),
): Promise<WorkoutSessionWithDetails> {
  const existing = await fetchActiveWorkoutSession().catch(() => getLocalActiveWorkout(userId));
  if (existing) {
    const canReplaceSilently =
      !hasCompletedSets(existing) &&
      (isStaleWorkoutSession(existing.startedAt, existing.scheduledDate) ||
        (existing.splitDayId !== null && existing.splitDayId !== splitDay.id));
    if (canReplaceSilently) {
      await cancelWorkoutSession(existing.id);
    } else {
      return existing;
    }
  }

  const now = new Date().toISOString();
  const sessionId = generateClientId();
  const session: WorkoutSessionWithDetails = {
    id: sessionId,
    clientId: generateClientId(),
    userId,
    groupId: splitDay.groupId,
    splitDayId: splitDay.id,
    scheduledDate,
    status: "in_progress",
    notes: "",
    durationSeconds: 0,
    startedAt: now,
    completedAt: null,
    updatedAt: now,
    exercises: splitDay.exercises.map((template, exerciseIndex) => {
      const workoutExerciseId = generateClientId();
      return {
        id: workoutExerciseId,
        workoutSessionId: sessionId,
        exerciseId: template.exerciseId,
        order: exerciseIndex,
        isSessionOnlyAddition: false,
        targetRepsMin: template.targetRepsMin,
        targetRepsMax: template.targetRepsMax,
        notes: "",
        exercise: template.exercise,
        sets: Array.from({ length: template.targetSets }, (_, setIndex) => ({
          id: generateClientId(),
          workoutExerciseId,
          setNumber: setIndex + 1,
          weightKg: null,
          reps: null,
          isWarmup: false,
          isCompleted: false,
          isPersonalRecord: false,
          notes: "",
          createdAt: now,
          updatedAt: now,
        })),
      };
    }),
  };

  await saveWorkoutLocally(session);
  await enqueueOfflineMutation(workoutSessionMutation("create", session));
  for (const exercise of session.exercises) {
    await enqueueOfflineMutation(workoutExerciseMutation("create", exercise));
    for (const set of exercise.sets) {
      await enqueueOfflineMutation(workoutSetMutation("create", set));
    }
  }
  requestSync();
  return session;
}

export async function updateWorkoutSet(
  setId: UUID,
  values: { weightKg: number | null; reps: number | null; isCompleted: boolean; isWarmup?: boolean; notes?: string },
): Promise<WorkoutSet> {
  if (values.weightKg !== null && (!Number.isFinite(values.weightKg) || values.weightKg < 0 || values.weightKg > 5000)) {
    throw new Error("اكتب وزن صحيح.");
  }
  if (values.reps !== null && (!Number.isInteger(values.reps) || values.reps < 0 || values.reps > 1000)) {
    throw new Error("اكتب عدد عدات صحيح.");
  }
  if (values.isCompleted && (values.reps === null || values.reps <= 0)) {
    throw new Error("سجّل عدة واحدة على الأقل قبل ما تخلّص السِت.");
  }
  const db = getOfflineDatabase();
  const existing = await db.workoutSets.get(setId);
  if (!existing) throw new Error("السِت دي مش موجودة على الجهاز.");
  const updated: WorkoutSet = {
    ...existing,
    weightKg: values.weightKg,
    reps: values.reps,
    isCompleted: values.isCompleted,
    ...(values.isWarmup !== undefined ? { isWarmup: values.isWarmup } : {}),
    ...(values.notes !== undefined ? { notes: values.notes } : {}),
    updatedAt: new Date().toISOString(),
  };
  await db.workoutSets.put(updated);
  await enqueueOfflineMutation(workoutSetMutation("update", updated));
  requestSync();
  return updated;
}

export async function addWorkoutSet(
  workoutExerciseId: UUID,
  options?: { weightKg?: number | null; reps?: number | null; isWarmup?: boolean },
): Promise<WorkoutSet> {
  const db = getOfflineDatabase();
  const sets = await db.workoutSets.where("workoutExerciseId").equals(workoutExerciseId).toArray();
  const now = new Date().toISOString();
  const set: WorkoutSet = {
    id: generateClientId(),
    workoutExerciseId,
    setNumber: Math.max(0, ...sets.map((item) => item.setNumber)) + 1,
    weightKg: options?.weightKg ?? null,
    reps: options?.reps ?? null,
    isWarmup: options?.isWarmup ?? false,
    isCompleted: false,
    isPersonalRecord: false,
    notes: "",
    createdAt: now,
    updatedAt: now,
  };
  await db.workoutSets.add(set);
  await enqueueOfflineMutation(workoutSetMutation("create", set));
  requestSync();
  return set;
}

export async function deleteWorkoutSet(setId: UUID): Promise<void> {
  const db = getOfflineDatabase();
  const set = await db.workoutSets.get(setId);
  if (!set) return;
  await enqueueOfflineMutation(workoutSetMutation("delete", set));
  await db.workoutSets.delete(setId);
  requestSync();
}

export async function updateWorkoutExerciseNotes(
  workoutExerciseId: UUID,
  notes: string,
): Promise<void> {
  const db = getOfflineDatabase();
  const exercise = await db.workoutExercises.get(workoutExerciseId);
  if (!exercise) throw new Error("التمرين مش موجود على الجهاز.");
  const updated = { ...exercise, notes };
  await db.workoutExercises.put(updated);
  await enqueueOfflineMutation(workoutExerciseMutation("update", { ...updated, sets: [] }));
  requestSync();
}

export async function updateWorkoutSessionNotes(sessionId: UUID, notes: string): Promise<void> {
  const session = await getLocalWorkoutSession(sessionId);
  if (!session) throw new Error("التمرينة مش موجودة على الجهاز.");
  const updated = { ...session, notes, updatedAt: new Date().toISOString() };
  await saveWorkoutLocally(updated);
  await enqueueOfflineMutation(workoutSessionMutation("update", updated));
  requestSync();
}

export async function resumeStaleWorkoutSession(sessionId: UUID): Promise<WorkoutSessionWithDetails> {
  const session = await getLocalWorkoutSession(sessionId);
  if (!session) throw new Error("التمرينة مش موجودة على الجهاز.");
  const now = new Date().toISOString();
  const resumed: WorkoutSessionWithDetails = {
    ...session,
    // `scheduledDate` is workout identity/history and must never move when a
    // stale session is resumed. `startedAt` is the resumed timer anchor.
    startedAt: now,
    updatedAt: now,
  };
  await saveWorkoutLocally(resumed);
  await enqueueOfflineMutation(workoutSessionMutation("update", resumed));
  requestSync();
  return resumed;
}

async function persistWorkoutExercise(exercise: WorkoutExercise): Promise<void> {
  const db = getOfflineDatabase();
  await db.workoutExercises.put({
    id: exercise.id,
    workoutSessionId: exercise.workoutSessionId,
    exerciseId: exercise.exerciseId,
    order: exercise.order,
    isSessionOnlyAddition: exercise.isSessionOnlyAddition,
    targetRepsMin: exercise.targetRepsMin,
    targetRepsMax: exercise.targetRepsMax,
    notes: exercise.notes,
  });
  await enqueueOfflineMutation(workoutExerciseMutation("update", exercise));
}

export async function updateWorkoutExercisePlan(
  workoutExerciseId: UUID,
  values: { targetSets: number; targetRepsMin: number; targetRepsMax: number },
): Promise<void> {
  if (!Number.isInteger(values.targetSets) || values.targetSets < 1 || values.targetSets > 20) throw new Error("عدد السِتات لازم يبقى من 1 لـ20.");
  if (!Number.isInteger(values.targetRepsMin) || !Number.isInteger(values.targetRepsMax) || values.targetRepsMin < 1 || values.targetRepsMax < values.targetRepsMin || values.targetRepsMax > 100) throw new Error("راجع نطاق العدات المستهدف.");

  const db = getOfflineDatabase();
  const row = await db.workoutExercises.get(workoutExerciseId);
  if (!row) throw new Error("التمرين مش موجود في الجلسة الحالية.");
  const sets = await db.workoutSets.where("workoutExerciseId").equals(workoutExerciseId).sortBy("setNumber");
  const completedCount = sets.filter((set) => set.isCompleted).length;
  if (values.targetSets < completedCount) throw new Error(`مينفعش تقلّل السِتات عن ${completedCount} لأنهم اتسجلوا بالفعل.`);

  const exercise: WorkoutExercise = { ...row, sets, targetRepsMin: values.targetRepsMin, targetRepsMax: values.targetRepsMax };
  await persistWorkoutExercise(exercise);

  if (values.targetSets > sets.length) {
    const now = new Date().toISOString();
    const usedSetNumbers = new Set(sets.map((set) => set.setNumber));
    let candidateSetNumber = 1;
    for (let remaining = values.targetSets - sets.length; remaining > 0; remaining -= 1) {
      while (usedSetNumbers.has(candidateSetNumber)) candidateSetNumber += 1;
      const set: WorkoutSet = {
        id: generateClientId(), workoutExerciseId, setNumber: candidateSetNumber, weightKg: null, reps: null,
        isWarmup: false, isCompleted: false, isPersonalRecord: false, notes: "", createdAt: now, updatedAt: now,
      };
      usedSetNumbers.add(candidateSetNumber);
      candidateSetNumber += 1;
      await db.workoutSets.put(set);
      await enqueueOfflineMutation(workoutSetMutation("create", set));
    }
  } else if (values.targetSets < sets.length) {
    const removable = sets.filter((set) => !set.isCompleted).sort((a, b) => b.setNumber - a.setNumber);
    const removeCount = sets.length - values.targetSets;
    if (removable.length < removeCount) throw new Error("فيه سِتات مكتملة لازم تفضل محفوظة.");
    for (const set of removable.slice(0, removeCount)) {
      await enqueueOfflineMutation(workoutSetMutation("delete", set));
      await db.workoutSets.delete(set.id);
    }
  }

  requestSync();
}

export async function removeRemainingWorkoutExercise(workoutExerciseId: UUID): Promise<{ keptCompletedHistory: boolean }> {
  const db = getOfflineDatabase();
  const row = await db.workoutExercises.get(workoutExerciseId);
  if (!row) return { keptCompletedHistory: false };
  const sets = await db.workoutSets.where("workoutExerciseId").equals(workoutExerciseId).sortBy("setNumber");
  const completed = sets.filter((set) => set.isCompleted);
  if (completed.length === 0) {
    await deleteWorkoutExercise(workoutExerciseId);
    return { keptCompletedHistory: false };
  }

  for (const set of sets.filter((item) => !item.isCompleted)) {
    await enqueueOfflineMutation(workoutSetMutation("delete", set));
    await db.workoutSets.delete(set.id);
  }
  requestSync();
  return { keptCompletedHistory: true };
}

export async function replaceWorkoutExerciseRemaining(
  workoutExerciseId: UUID,
  replacement: Exercise,
): Promise<UUID> {
  const db = getOfflineDatabase();
  const row = await db.workoutExercises.get(workoutExerciseId);
  if (!row) throw new Error("التمرين مش موجود في الجلسة الحالية.");
  const session = await getLocalWorkoutSession(row.workoutSessionId);
  if (!session) throw new Error("التمرينة الشغالة مش موجودة على الجهاز.");
  if (session.exercises.some((item) => item.exerciseId === replacement.id && item.id !== workoutExerciseId)) throw new Error("التمرين البديل موجود بالفعل في التمرينة.");

  const sets = await db.workoutSets.where("workoutExerciseId").equals(workoutExerciseId).sortBy("setNumber");
  const completed = sets.filter((set) => set.isCompleted);
  const incomplete = sets.filter((set) => !set.isCompleted);
  if (incomplete.length === 0) throw new Error("التمرين ده مكتمل بالفعل؛ أضف تمرين جديد بدل استبداله.");

  await cacheExercises([replacement]);
  if (completed.length === 0) {
    const updated: WorkoutExercise = { ...row, exerciseId: replacement.id, sets };
    await persistWorkoutExercise(updated);
    requestSync();
    return workoutExerciseId;
  }

  for (const set of incomplete) {
    await enqueueOfflineMutation(workoutSetMutation("delete", set));
    await db.workoutSets.delete(set.id);
  }

  const replacementId = await addExerciseToWorkout(row.workoutSessionId, replacement.id, incomplete.length, true);
  const replacementRow = await db.workoutExercises.get(replacementId);
  if (!replacementRow) throw new Error("معرفناش نجهّز التمرين البديل.");
  await persistWorkoutExercise({ ...replacementRow, targetRepsMin: row.targetRepsMin, targetRepsMax: row.targetRepsMax, sets: await db.workoutSets.where("workoutExerciseId").equals(replacementId).sortBy("setNumber") });

  const refreshed = await getLocalWorkoutSession(row.workoutSessionId);
  if (refreshed) {
    const ids = refreshed.exercises.map((item) => item.id).filter((id) => id !== replacementId);
    const oldIndex = ids.indexOf(workoutExerciseId);
    ids.splice(Math.max(0, oldIndex + 1), 0, replacementId);
    await reorderWorkoutExercises(row.workoutSessionId, ids);
  }
  requestSync();
  return replacementId;
}

export async function addExerciseToWorkout(
  sessionId: UUID,
  exerciseId: UUID,
  setCount = 2,
  sessionOnly = true,
): Promise<UUID> {
  const session = await getLocalWorkoutSession(sessionId);
  if (!session) throw new Error("التمرينة الشغالة مش موجودة على الجهاز.");
  const exercise = await fetchExerciseById(exerciseId);
  if (!exercise) throw new Error("التمرين مش موجود.");

  const now = new Date().toISOString();
  const workoutExerciseId = generateClientId();
  const workoutExercise = {
    id: workoutExerciseId,
    workoutSessionId: sessionId,
    exerciseId,
    order: Math.max(-1, ...session.exercises.map((item) => item.order)) + 1,
    isSessionOnlyAddition: sessionOnly,
    targetRepsMin: 1,
    targetRepsMax: 12,
    notes: "",
    exercise,
    sets: Array.from({ length: setCount }, (_, index) => ({
      id: generateClientId(),
      workoutExerciseId,
      setNumber: index + 1,
      weightKg: null,
      reps: null,
      isWarmup: false,
      isCompleted: false,
      isPersonalRecord: false,
      notes: "",
      createdAt: now,
      updatedAt: now,
    })),
  };

  const updatedSession = {
    ...session,
    updatedAt: now,
    exercises: [...session.exercises, workoutExercise],
  };
  await saveWorkoutLocally(updatedSession);
  await enqueueOfflineMutation(workoutExerciseMutation("create", workoutExercise));
  for (const set of workoutExercise.sets) {
    await enqueueOfflineMutation(workoutSetMutation("create", set));
  }
  requestSync();
  return workoutExerciseId;
}

export async function reorderWorkoutExercises(
  sessionId: UUID,
  orderedExerciseIds: UUID[],
): Promise<void> {
  const session = await getLocalWorkoutSession(sessionId);
  if (!session) throw new Error("التمرينة الشغالة مش موجودة على الجهاز.");

  const currentIds = new Set(session.exercises.map((exercise) => exercise.id));
  if (
    orderedExerciseIds.length !== session.exercises.length ||
    orderedExerciseIds.some((id) => !currentIds.has(id))
  ) {
    throw new Error("ترتيب التمارين اتغيّر. حدّث الصفحة وجرّب تاني.");
  }

  const db = getOfflineDatabase();
  const updates = orderedExerciseIds.map((id, order) => {
    const exercise = session.exercises.find((item) => item.id === id);
    if (!exercise) throw new Error("التمرين مش موجود.");
    return { ...exercise, order };
  });

  await db.transaction("rw", db.workoutExercises, async () => {
    await db.workoutExercises.bulkPut(
      updates.map((item) => ({
        id: item.id,
        workoutSessionId: item.workoutSessionId,
        exerciseId: item.exerciseId,
        order: item.order,
        isSessionOnlyAddition: item.isSessionOnlyAddition,
        targetRepsMin: item.targetRepsMin,
        targetRepsMax: item.targetRepsMax,
        notes: item.notes,
      })),
    );
  });

  for (const exercise of updates) {
    await enqueueOfflineMutation(workoutExerciseMutation("update", exercise));
  }
  requestSync();
}

export async function deleteWorkoutExercise(workoutExerciseId: UUID): Promise<void> {
  const db = getOfflineDatabase();
  const exerciseRow = await db.workoutExercises.get(workoutExerciseId);
  if (!exerciseRow) return;
  const sets = await db.workoutSets.where("workoutExerciseId").equals(workoutExerciseId).toArray();
  const payload: WorkoutExercise = { ...exerciseRow, sets };
  await enqueueOfflineMutation(workoutExerciseMutation("delete", payload));
  await db.transaction("rw", [db.workoutExercises, db.workoutSets], async () => {
    await db.workoutSets.where("workoutExerciseId").equals(workoutExerciseId).delete();
    await db.workoutExercises.delete(workoutExerciseId);
  });
  requestSync();
}

export async function fetchPreviousPerformances(
  exerciseIds: UUID[],
  options: { excludeSessionId?: UUID } = {},
): Promise<PreviousPerformanceMap> {
  const uniqueExerciseIds = [...new Set(exerciseIds.filter(Boolean))];
  if (uniqueExerciseIds.length === 0) return {};

  const supabase = createClient();
  const { data: sessionData } = await supabase.auth.getSession();
  const currentUser = sessionData.session?.user;
  if (!currentUser) return {};

  const remaining = new Set(uniqueExerciseIds);
  const result: PreviousPerformanceMap = {};
  const history = await fetchWorkoutHistory(currentUser.id);

  for (const session of history) {
    if (session.id === options.excludeSessionId) continue;

    for (const exercise of session.exercises) {
      if (!remaining.has(exercise.exerciseId)) continue;
      const completedSets = exercise.sets
        .filter((set) => set.isCompleted)
        .sort((a, b) => a.setNumber - b.setNumber);
      if (completedSets.length === 0) continue;

      const performance: PreviousExercisePerformance = {
        sessionId: session.id,
        scheduledDate: session.scheduledDate,
        completedAt: session.completedAt,
        exerciseNotes: exercise.notes,
        sets: completedSets,
      };
      result[exercise.exerciseId] = performance;
      remaining.delete(exercise.exerciseId);
    }

    if (remaining.size === 0) break;
  }

  return result;
}

export async function fetchPreviousPerformance(
  exerciseId: UUID,
  options: { excludeSessionId?: UUID } = {},
): Promise<PreviousExercisePerformance | null> {
  const performances = await fetchPreviousPerformances([exerciseId], options);
  return performances[exerciseId] ?? null;
}


export async function cancelWorkoutSession(sessionId: UUID): Promise<void> {
  const session = await getLocalWorkoutSession(sessionId);
  if (!session) throw new Error("التمرينة مش متاحة على الجهاز.");
  const now = new Date().toISOString();
  const cancelled: WorkoutSessionWithDetails = {
    ...session,
    status: "cancelled",
    completedAt: null,
    updatedAt: now,
  };
  await saveWorkoutLocally(cancelled);
  await enqueueOfflineMutation(workoutSessionMutation("update", cancelled));
  requestSync();
}

export async function finishWorkoutSession(
  sessionId: UUID,
  durationSeconds = 0,
  notes?: string,
): Promise<WorkoutSessionWithDetails> {
  const session = await getLocalWorkoutSession(sessionId);
  if (!session) throw new Error("التمرينة مش متاحة على الجهاز.");
  const now = new Date().toISOString();
  const completed: WorkoutSessionWithDetails = {
    ...session,
    status: "completed",
    completedAt: now,
    durationSeconds: Math.max(0, Math.floor(durationSeconds)),
    notes: notes ?? session.notes,
    updatedAt: now,
  };
  await saveWorkoutLocally(completed);
  await enqueueOfflineMutation(workoutSessionMutation("update", completed));
  requestSync();
  return completed;
}


export async function deleteCompletedWorkoutSession(sessionId: UUID): Promise<void> {
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    throw new Error("وصّل النت قبل ما تمسح تمرينة مكتملة.");
  }

  const supabase = createClient();
  const { error } = await supabase.rpc("delete_own_workout_session", {
    target_session_id: sessionId,
  });

  if (error) throw new Error(error.message);
  await removeLocalWorkoutSession(sessionId);
}

export type { WorkoutSession, WorkoutExercise };
