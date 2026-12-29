"use client";

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeftRight, Check, Dumbbell, ListChecks, Moon, Play, Repeat, RotateCcw, X } from "lucide-react";
import { useLanguage } from "@/contexts/language-context";
import { STORAGE_KEYS } from "@/config/storage";
import { ExercisePhoto } from "@/features/exercises/components/ExercisePhoto";
import { ExerciseVideoButton } from "@/features/exercises/components/ExerciseVideoButton";
import { getExerciseEffortHint } from "@/features/exercises/constants/exercise-guidance";
import {
  formatLocalizedDate,
  getLocalizedErrorMessage,
  setsLabel,
  translateExerciseName,
  translateWorkoutLabel,
  weekdayLabel,
  weekdayShortLabel,
} from "@/lib/localization";
import { getWeekdayFromDate, parseISODateOnly } from "@/lib/dates";
import type { ISODateOnlyString, UUID, Weekday } from "@/types";
import type { SplitDayWithDetails, WeeklyScheduleDayWithDetails } from "@/features/splits/types";
import {
  fetchEffectiveWeekSchedule,
  fetchPersonalSplit,
  swapWeeklyScheduleDays,
} from "@/features/splits/services/split.service";
import { useSplitScheduleMode } from "@/features/splits/hooks/use-split-schedule-mode";
import { resolveRotatingSplit } from "@/features/splits/utils/rotation";
import type { WorkoutSessionWithDetails } from "../types";
import { getPlannedWorkoutMetrics, getSessionWorkoutMetrics } from "../utils/workout-metrics";
import { isStaleWorkoutSession } from "../utils/session-time";
import {
  cancelWorkoutSession,
  fetchActiveWorkoutSession,
  fetchCompletedWorkoutForDate,
  fetchLastCompletedSplitDayId,
  finishWorkoutSession,
  hasCompletedSets,
  startWorkoutSession,
  type CompletedWorkoutForDateSummary,
} from "../services/workout-session.service";

const DAY_BY_JS_INDEX: Record<number, Weekday> = {
  0: "sunday", 1: "monday", 2: "tuesday", 3: "wednesday", 4: "thursday", 5: "friday", 6: "saturday",
};

function getLocalDateValue(date: Date): string {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 10);
}

const PREFERRED_MODE_KEY = "ovrld:preferred-workout-mode";
const PREFERRED_MODE_EVENT = "ovrld:preferred-workout-mode-change";

function getPreferredWorkoutMode(): "guided" | "quick" {
  if (typeof window === "undefined") return "guided";
  try {
    return window.localStorage.getItem(PREFERRED_MODE_KEY) === "quick" ? "quick" : "guided";
  } catch {
    return "guided";
  }
}

function subscribePreferredWorkoutMode(callback: () => void) {
  if (typeof window === "undefined") return () => undefined;
  const onChange = () => callback();
  window.addEventListener("storage", onChange);
  window.addEventListener(PREFERRED_MODE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(PREFERRED_MODE_EVENT, onChange);
  };
}

interface TodaysWorkoutClientProps { userId: UUID; compact?: boolean }

export function TodaysWorkoutClient({ userId, compact = false }: TodaysWorkoutClientProps) {
  const router = useRouter();
  const { language, t } = useLanguage();
  const { mode } = useSplitScheduleMode();
  const preferredMode = useSyncExternalStore(
    subscribePreferredWorkoutMode,
    getPreferredWorkoutMode,
    () => "guided",
  );
  const [baseDays, setBaseDays] = useState<SplitDayWithDetails[]>([]);
  const [weekDays, setWeekDays] = useState<WeeklyScheduleDayWithDetails[]>([]);
  const [lastCompletedSplitDayId, setLastCompletedSplitDayId] = useState<UUID | null>(null);
  const [selectedRotationDayId, setSelectedRotationDayId] = useState<UUID | null>(null);
  const [selectedWeekDate, setSelectedWeekDate] = useState<ISODateOnlyString | null>(null);
  const [activeSession, setActiveSession] = useState<WorkoutSessionWithDetails | null>(null);
  const [completedToday, setCompletedToday] = useState<CompletedWorkoutForDateSummary | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isStarting, setIsStarting] = useState(false);
  const [isSwapping, setIsSwapping] = useState(false);
  const [isResolvingStale, setIsResolvingStale] = useState(false);
  const [alternateDayId, setAlternateDayId] = useState("");
  const [error, setError] = useState<string | null>(null);

  const currentDate = useSyncExternalStore(
    () => () => undefined,
    () => getLocalDateValue(new Date()),
    () => null,
  );

  const load = useCallback(async () => {
    if (!currentDate) return;
    setIsLoading(true);
    setError(null);
    try {
      const needsSplit = mode === "rotating" || !compact;
      const [split, week, lastSplitDayId, active, completed] = await Promise.all([
        needsSplit ? fetchPersonalSplit(userId) : Promise.resolve([] as SplitDayWithDetails[]),
        mode === "weekly" ? fetchEffectiveWeekSchedule(userId, currentDate) : Promise.resolve([] as WeeklyScheduleDayWithDetails[]),
        mode === "rotating" ? fetchLastCompletedSplitDayId(userId) : Promise.resolve(null),
        fetchActiveWorkoutSession(),
        fetchCompletedWorkoutForDate(userId, currentDate),
      ]);
      let nextActiveSession = active;
      if (nextActiveSession) {
        const knownSplitDayIds = new Set<UUID>(
          mode === "rotating"
            ? split.map((day) => day.id)
            : week
                .map((day) => day.sourceSplitDayId)
                .filter((id): id is UUID => Boolean(id)),
        );
        const isStale = isStaleWorkoutSession(
          nextActiveSession.startedAt,
          nextActiveSession.scheduledDate,
        );
        const isOrphanedFromSplitChange = Boolean(
          nextActiveSession.splitDayId &&
          knownSplitDayIds.size > 0 &&
          !knownSplitDayIds.has(nextActiveSession.splitDayId),
        );
        if ((isStale || isOrphanedFromSplitChange) && !hasCompletedSets(nextActiveSession)) {
          await cancelWorkoutSession(nextActiveSession.id).catch(() => undefined);
          nextActiveSession = null;
        }
      }

      setBaseDays(split);
      setWeekDays(week);
      setLastCompletedSplitDayId(lastSplitDayId);
      setActiveSession(nextActiveSession);
      setCompletedToday(completed);
    } catch (caught) {
      setError(getLocalizedErrorMessage(caught, language, "معرفناش نحمّل تمرينة النهارده.", "Could not load today's workout."));
    } finally {
      setIsLoading(false);
    }
  }, [compact, currentDate, language, mode, userId]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    const onSplitUpdated = () => void load();
    window.addEventListener(STORAGE_KEYS.splitUpdatedEvent, onSplitUpdated);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener(STORAGE_KEYS.splitUpdatedEvent, onSplitUpdated);
    };
  }, [load]);

  const weekday = currentDate ? DAY_BY_JS_INDEX[new Date(`${currentDate}T12:00:00`).getDay()] : null;
  const orderedWeekDays = useMemo(() => [...weekDays].sort((a, b) => a.scheduleDate.localeCompare(b.scheduleDate)), [weekDays]);
  const selectedWeekly = useMemo(() => {
    if (!currentDate || orderedWeekDays.length === 0) return null;
    const target = selectedWeekDate ?? currentDate;
    return orderedWeekDays.find((day) => day.scheduleDate === target)
      ?? orderedWeekDays.find((day) => day.scheduleDate === currentDate)
      ?? orderedWeekDays[0];
  }, [currentDate, orderedWeekDays, selectedWeekDate]);
  const todayWeekly = useMemo(() => (currentDate ? orderedWeekDays.find((day) => day.scheduleDate === currentDate) ?? null : null), [currentDate, orderedWeekDays]);

  const rotation = useMemo(() => resolveRotatingSplit(baseDays, lastCompletedSplitDayId), [baseDays, lastCompletedSplitDayId]);
  const activeRotationItem = useMemo(() => {
    if (rotation.items.length === 0) return null;
    if (selectedRotationDayId) {
      const picked = rotation.items.find((item) => item.day.id === selectedRotationDayId);
      if (picked) return picked;
    }
    return rotation.items[rotation.upNextIndex] ?? rotation.items[0] ?? null;
  }, [rotation, selectedRotationDayId]);

  const trainableDays = baseDays.filter((day) => day.workoutType !== "rest" && day.exercises.length > 0);
  const alternateDay = trainableDays.find((day) => day.id === alternateDayId) ?? null;

  function rememberMode(nextMode: "guided" | "quick") {
    try {
      window.localStorage.setItem(PREFERRED_MODE_KEY, nextMode);
      window.dispatchEvent(new Event(PREFERRED_MODE_EVENT));
    } catch {
      // Ignore storage errors.
    }
  }

  async function discardActiveSession(session: WorkoutSessionWithDetails) {
    const logged = getSessionWorkoutMetrics(session.exercises).completedSets;
    if (hasCompletedSets(session)) {
      const ok = window.confirm(
        t(
          `تلغي التمرينة دي وتمسح الـ ${logged} سِتات المتسجلة فيها؟`,
          `Discard this workout and lose its ${logged} logged sets?`,
        ),
      );
      if (!ok) return;
    }
    setIsResolvingStale(true);
    setError(null);
    try {
      await cancelWorkoutSession(session.id);
      await load();
    } catch (caught) {
      setError(getLocalizedErrorMessage(caught, language, "معرفناش نلغي التمرينة.", "Could not discard workout."));
    } finally {
      setIsResolvingStale(false);
    }
  }

  async function saveStaleSession(session: WorkoutSessionWithDetails) {
    setIsResolvingStale(true);
    setError(null);
    try {
      await finishWorkoutSession(
        session.id,
        Math.max(0, Math.floor(session.durationSeconds)),
        session.notes,
      );
      await load();
    } catch (caught) {
      setError(getLocalizedErrorMessage(caught, language, "معرفناش نحفظ التمرينة.", "Could not save workout."));
    } finally {
      setIsResolvingStale(false);
    }
  }

  async function startFromDay(day: SplitDayWithDetails | null, launchMode: "guided" | "quick" = "guided") {
    if (!day || day.workoutType === "rest" || !currentDate) return;
    rememberMode(launchMode);
    setIsStarting(true);
    setError(null);
    try {
      if (activeSession && isStaleWorkoutSession(activeSession.startedAt, activeSession.scheduledDate)) {
        const logged = getSessionWorkoutMetrics(activeSession.exercises).completedSets;
        if (hasCompletedSets(activeSession)) {
          const dateLabel = formatLocalizedDate(activeSession.scheduledDate, language, {
            weekday: "long",
            month: "short",
            day: "numeric",
          });
          const ok = window.confirm(
            t(
              `فيه تمرينة قديمة من ${dateLabel} فيها ${logged} سِتات متسجلة. نحفظ اللي اتسجل فيها ونبدأ تمرينة النهارده؟`,
              `There's an older workout from ${dateLabel} with ${logged} logged sets. Save what's logged and start today's workout?`,
            ),
          );
          if (!ok) {
            setIsStarting(false);
            return;
          }
          await finishWorkoutSession(
            activeSession.id,
            Math.max(0, Math.floor(activeSession.durationSeconds)),
            activeSession.notes,
          );
        } else {
          await cancelWorkoutSession(activeSession.id);
        }
        setActiveSession(null);
      }

      const session = await startWorkoutSession(userId, day, currentDate);
      router.push(launchMode === "quick" ? `/workout/quick?session=${session.id}` : `/workout/active?session=${session.id}`);
    } catch (caught) {
      setError(getLocalizedErrorMessage(caught, language, "معرفناش نبدأ التمرينة.", "Could not start workout."));
    } finally {
      setIsStarting(false);
    }
  }

  async function swapWithToday(targetDate: ISODateOnlyString) {
    if (!currentDate || targetDate === currentDate) return;
    setIsSwapping(true);
    setError(null);
    try {
      await swapWeeklyScheduleDays(currentDate, targetDate);
      setSelectedWeekDate(currentDate);
      window.dispatchEvent(new CustomEvent(STORAGE_KEYS.splitUpdatedEvent));
      await load();
    } catch (caught) {
      setError(getLocalizedErrorMessage(caught, language, "معرفناش نبدّل اليومين.", "Could not swap days."));
    } finally {
      setIsSwapping(false);
    }
  }

  if (isLoading || !currentDate || !weekday) {
    return <div className="h-48 animate-pulse rounded-[20px] border border-[var(--border)] bg-[var(--surface-soft)]" />;
  }

  const isActiveStale = activeSession
    ? isStaleWorkoutSession(activeSession.startedAt, activeSession.scheduledDate)
    : false;

  const staleNotice = activeSession && isActiveStale
    ? renderStaleSessionNotice(activeSession)
    : null;

  if (activeSession && !isActiveStale) {
    const activeMetrics = getSessionWorkoutMetrics(activeSession.exercises);
    const { totalSets, completedSets } = activeMetrics;

    if (compact) {
      return (
        <section className="gc-home-train-card gc-home-train-card-active">
          <div className="flex items-start gap-3">
            <span className="gc-home-train-icon"><Play className="h-5 w-5" /></span>
            <div className="min-w-0 flex-1">
              <span className="gc-home-action-label">{t("تدرّب", "Train")}</span>
              <h2 className="mt-1 truncate text-2xl font-black tracking-[-0.04em]">
                {t("كمّل تمرينتك", "Resume workout")}
              </h2>
              <p className="mt-1 text-sm font-semibold text-[var(--muted)]">
                {t(`${completedSets}/${totalSets} سِتات مكتملة`, `${completedSets}/${totalSets} sets completed`)}
              </p>
            </div>
            <button
              type="button"
              disabled={isResolvingStale}
              onClick={() => void discardActiveSession(activeSession)}
              className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface-overlay)] px-2 text-[11px] font-bold text-[var(--muted-strong)] transition hover:border-red-400/40 hover:text-red-600 dark:hover:text-red-300 disabled:opacity-50"
              aria-label={t("إلغاء التمرينة", "Discard workout")}
            >
              <X className="h-3.5 w-3.5" />
              <span>{t("إلغاء", "Discard")}</span>
            </button>
          </div>
          <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-[var(--surface-soft)]">
            <div className="h-full rounded-full bg-[var(--accent)]" style={{ width: `${totalSets > 0 ? (completedSets / totalSets) * 100 : 0}%` }} />
          </div>
          <div className="gc-home-train-actions mt-4">
            <Link href={`/workout/active?session=${activeSession.id}`} onClick={() => rememberMode("guided")} className={`${preferredMode === "quick" ? "gc-secondary-button" : "gc-primary-button"} min-h-12 min-w-0 flex-1`}>
              <Play className="h-4 w-4" /> {t("كمّل التمرينة", "Resume workout")}
            </Link>
            <Link href={`/workout/quick?session=${activeSession.id}`} onClick={() => rememberMode("quick")} className={`${preferredMode === "quick" ? "gc-primary-button" : "gc-secondary-button"} gc-home-quick-log-button min-h-12`}>
              <ListChecks className="h-4 w-4" /> <span>{t("تسجيل سريع", "Quick log")}</span>
            </Link>
          </div>
        </section>
      );
    }

    return (
      <section className="gc-card border-[color:color-mix(in_srgb,var(--accent)_22%,var(--border))] p-5 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <p className="gc-eyebrow">{t("فيه تمرينة شغالة", "Workout in progress")}</p>
            <h2 className="mt-2 text-2xl font-bold tracking-[-0.03em]">
              {t("كمّل تمرينتك", "Resume workout")}
            </h2>
          </div>
          <button
            type="button"
            disabled={isResolvingStale}
            onClick={() => void discardActiveSession(activeSession)}
            className="inline-flex h-9 shrink-0 items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--surface-overlay)] px-2.5 text-xs font-bold text-[var(--muted-strong)] transition hover:border-red-400/40 hover:text-red-600 dark:hover:text-red-300 disabled:opacity-50"
          >
            <X className="h-3.5 w-3.5" />
            <span>{t("إلغاء", "Discard")}</span>
          </button>
        </div>
        <p className="mt-2 text-sm text-[var(--muted)]">
          {t(`خلصت ${completedSets} من ${totalSets} سِتات.`, `${completedSets} of ${totalSets} sets completed.`)}
        </p>
        <div className="mt-4 h-2 overflow-hidden rounded-full bg-[var(--surface-soft)]">
          <div className="h-full rounded-full bg-[var(--accent)]" style={{ width: `${totalSets > 0 ? (completedSets / totalSets) * 100 : 0}%` }} />
        </div>
        <Link href={`/workout/active?session=${activeSession.id}`} className="gc-primary-button mt-5 w-full sm:w-auto">
          <Play className="h-4 w-4" /> {t("كمّل التمرينة", "Resume workout")}
        </Link>
      </section>
    );
  }

  if (completedToday) {
    const nextItem = mode === "rotating" ? rotation.items[rotation.upNextIndex] ?? null : null;
    const nextTitle = nextItem
      ? translateWorkoutLabel(nextItem.day.displayName, language) || t(`اليوم ${nextItem.dayNumber}`, `Day ${nextItem.dayNumber}`)
      : null;

    return (
      <div className="space-y-3">
        <section className="gc-home-train-card">
          <div className="flex items-start gap-3">
            <span className="gc-home-train-icon"><Check className="h-5 w-5" /></span>
            <div className="min-w-0 flex-1">
              <span className="gc-home-action-label">{t("تمرين النهارده", "Today's workout")}</span>
              <h2 className="mt-1 text-2xl font-black tracking-[-0.04em]">{t("التمرين مكتمل", "Workout complete")}</h2>
              <p className="mt-1 text-sm font-semibold text-neutral-500">
                {t(`${completedToday.completedSets} سِت محفوظة · تقدر تعدّل أي رقم`, `${completedToday.completedSets} sets saved · edit any number if needed`)}
              </p>
              {nextTitle ? (
                <p className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-bold text-[var(--accent-strong)]">
                  <Repeat className="h-3.5 w-3.5" />
                  {t(`الجاي: اليوم ${nextItem!.dayNumber} · ${nextTitle}`, `Up next: Day ${nextItem!.dayNumber} · ${nextTitle}`)}
                </p>
              ) : null}
            </div>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <Link href={`/workout/${completedToday.id}`} className="gc-secondary-button">{t("التفاصيل", "Details")}</Link>
            <Link href={`/workout/quick?session=${completedToday.id}&edit=1`} className="gc-primary-button"><ListChecks className="h-4 w-4" /> {t("تعديل", "Edit")}</Link>
          </div>
        </section>
        {staleNotice}
      </div>
    );
  }

  // ROTATING SPLIT MODE
  if (mode === "rotating") {
    if (!activeRotationItem) {
      return (
        <section className="gc-card p-5 sm:p-6">
          <p className="gc-eyebrow">{t("دورة التمرين", "Training cycle")}</p>
          <h2 className="mt-2 text-xl font-bold">{t("مفيش أيام تمرين في جدولك لسه", "No workout days in your split yet")}</h2>
          <p className="mt-2 text-sm text-neutral-500">{t("ضيف أيام تمرين أو اختار خطة جاهزة عشان نبدأ.", "Add workout days or choose a ready plan to get started.")}</p>
          <Link href="/split/personal" className="gc-primary-button mt-4 w-full sm:w-auto">{t("ظبّط جدولي", "Set up my split")}</Link>
        </section>
      );
    }

    const day = activeRotationItem.day;
    const title = translateWorkoutLabel(day.displayName, language) || t(`اليوم ${activeRotationItem.dayNumber}`, `Day ${activeRotationItem.dayNumber}`);
    const displayedExercises = compact ? day.exercises.slice(0, 3) : day.exercises;
    const plannedMetrics = getPlannedWorkoutMetrics(day.exercises);

    return (
      <div className="space-y-4">
        {error ? <p className="rounded-xl border border-red-400/20 bg-red-400/10 p-3 text-sm text-red-300">{error}</p> : null}
        {staleNotice}
        <section className={compact ? "gc-home-train-card" : "gc-card overflow-hidden p-0"}>
          <div className="p-5 sm:p-6">
            <div className="flex items-start gap-3">
              <span className={`gc-home-train-icon ${compact ? "h-10 w-10" : "h-12 w-12"}`}><Dumbbell className={compact ? "h-5 w-5" : "h-6 w-6"} /></span>
              <div className="min-w-0 flex-1">
                <p className="gc-eyebrow flex items-center gap-1.5">
                  <Repeat className="h-3 w-3" />
                  {activeRotationItem.isUpNext
                    ? t(`اللي عليه الدور · يوم ${activeRotationItem.dayNumber} من ${rotation.items.length}`, `Up next · Day ${activeRotationItem.dayNumber} of ${rotation.items.length}`)
                    : t(`يوم ${activeRotationItem.dayNumber} من ${rotation.items.length}`, `Day ${activeRotationItem.dayNumber} of ${rotation.items.length}`)}
                </p>
                <h2 className="mt-1 truncate text-2xl font-black tracking-[-0.03em]">{title}</h2>
                <p className="mt-1 text-xs font-semibold text-neutral-500">
                  {t(`${plannedMetrics.exerciseCount} تمارين · ${plannedMetrics.totalSets} سِتات`, `${plannedMetrics.exerciseCount} exercises · ${plannedMetrics.totalSets} sets`)}
                </p>
              </div>
            </div>

            {rotation.items.length > 1 ? (
              <div className="gc-rotation-picker mt-4" role="tablist" aria-label={t("بدّل اليوم", "Switch workout day")}>
                {rotation.items.map((item) => {
                  const selected = item.day.id === activeRotationItem.day.id;
                  const shortTitle = translateWorkoutLabel(item.day.displayName, language) || t(`يوم ${item.dayNumber}`, `D${item.dayNumber}`);
                  return (
                    <button
                      key={item.day.id}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() => setSelectedRotationDayId(item.day.id)}
                      className={`gc-rotation-picker-pill ${selected ? "gc-rotation-picker-pill-active" : ""}`}
                    >
                      <span>{t(`يوم ${item.dayNumber}`, `D${item.dayNumber}`)}</span>
                      <small>{shortTitle}</small>
                    </button>
                  );
                })}
              </div>
            ) : null}

            {!compact && day.dayNotes ? (
              <p className="mt-4 rounded-xl border border-white/[0.07] bg-white/[0.025] p-3 text-sm leading-6 text-neutral-400">{day.dayNotes}</p>
            ) : null}

            {day.exercises.length === 0 ? (
              <Link href="/split/personal" className="gc-secondary-button mt-5 w-full">
                {t("ضيف تمارين لليوم ده", "Add exercises to this day")}
              </Link>
            ) : (
              <div className="gc-home-train-actions mt-5">
                <button type="button" disabled={isStarting} onClick={() => void startFromDay(day, "guided")} className={`${preferredMode === "quick" ? "gc-secondary-button" : "gc-primary-button"} min-h-12 min-w-0 flex-1 disabled:opacity-50`}>
                  <Play className="h-5 w-5" /> {isStarting ? t("بنبدأ…", "Starting…") : t("ابدأ التمرينة", "Start workout")}
                </button>
                <button type="button" disabled={isStarting} onClick={() => void startFromDay(day, "quick")} className={`${preferredMode === "quick" ? "gc-primary-button" : "gc-secondary-button"} gc-home-quick-log-button min-h-12 disabled:opacity-50`}>
                  <ListChecks className="h-4 w-4" /> <span>{t("تسجيل سريع", "Quick log")}</span>
                </button>
              </div>
            )}
          </div>

          {day.exercises.length > 0 ? (
            compact ? (
              <div className="border-t border-white/[0.06] px-4 pb-4 pt-3 sm:px-5 sm:pb-5">
                <div className="gc-today-exercise-strip">
                  {displayedExercises.map((item, index) => (
                    <span key={item.id} className="gc-today-exercise-pill">
                      <span className="gc-today-exercise-index">{index + 1}</span>
                      <span className="min-w-0 truncate">{translateExerciseName(item.exercise.name, language)}</span>
                    </span>
                  ))}
                  {day.exercises.length > displayedExercises.length ? (
                    <span className="gc-today-exercise-more">+{day.exercises.length - displayedExercises.length}</span>
                  ) : null}
                </div>
              </div>
            ) : (
              <div className="border-t border-white/[0.06] p-4 sm:p-5">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <h3 className="font-semibold">{t("التمارين", "Exercises")}</h3>
                  <span className="text-xs font-semibold text-neutral-500">{t(`${plannedMetrics.exerciseCount} تمارين`, `${plannedMetrics.exerciseCount} exercises`)}</span>
                </div>
                <ol className="space-y-2">
                  {displayedExercises.map((item, index) => {
                    const hint = getExerciseEffortHint(item.exercise.name, item.targetSets);
                    return (
                    <li key={item.id} className="flex items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] p-3">
                      <span className="relative shrink-0">
                        <ExercisePhoto name={item.exercise.name} muscle={item.exercise.primaryMuscle} size="sm" />
                        <span className="gc-exercise-order-badge">{index + 1}</span>
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold">{translateExerciseName(item.exercise.name, language)}</p>
                        <p className="mt-0.5 text-xs text-[var(--muted)]">
                          {setsLabel(item.targetSets, language)} · <bdi dir="ltr" className="inline-block tabular-nums">{item.targetRepsMin}–{item.targetRepsMax}</bdi> {t("عدات", "reps")} ·{" "}
                          <span className={hint.mode === "rir_1_2" ? "font-bold text-amber-700 dark:text-amber-300" : hint.mode === "control" ? "font-bold text-sky-700 dark:text-sky-300" : "font-bold text-emerald-700 dark:text-emerald-300"}>
                            {t(hint.badgeAr, hint.badgeEn)}
                          </span>
                        </p>
                      </div>
                      <ExerciseVideoButton name={item.exercise.name} compact />
                    </li>
                    );
                  })}
                </ol>
              </div>
            )
          ) : null}
        </section>
      </div>
    );
  }

  // WEEKLY MODE (DEFAULT — matches weekly schedule + seamless postpone / swap)
  if (!selectedWeekly) {
    return (
      <div className="space-y-4">
        <section className="gc-card p-5 sm:p-6">
          <p className="gc-eyebrow">{t("تمرين النهارده", "Today's Workout")}</p>
          <h2 className="mt-2 text-xl font-bold">{t("مفيش تمرين متحدد للنهارده", "No workout scheduled today")}</h2>
          <p className="mt-2 text-sm text-neutral-500">{t("اختار تمرينة من خطتك وابدأ على طول.", "Choose a workout from your plan and start right away.")}</p>
        </section>
        {renderAlternateStarter()}
      </div>
    );
  }

  const isViewingToday = selectedWeekly.scheduleDate === currentDate;
  const selectedWeekday = getWeekdayFromDate(parseISODateOnly(selectedWeekly.scheduleDate));
  const isRest = selectedWeekly.workoutType === "rest";
  const title = isRest
    ? t("راحة", "Rest")
    : translateWorkoutLabel(selectedWeekly.displayName, language) || t("تمرين النهارده", "Today's Workout");
  const displayedExercises = compact ? selectedWeekly.exercises.slice(0, 3) : selectedWeekly.exercises;
  const plannedMetrics = getPlannedWorkoutMetrics(selectedWeekly.exercises);
  const nextWorkoutDay = orderedWeekDays.find(
    (day) => day.scheduleDate >= currentDate && day.workoutType !== "rest" && day.exercises.length > 0,
  ) ?? orderedWeekDays.find((day) => day.workoutType !== "rest" && day.exercises.length > 0) ?? null;

  return (
    <div className="space-y-4">
      {error ? <p className="rounded-xl border border-red-400/20 bg-red-400/10 p-3 text-sm text-red-300">{error}</p> : null}
      {staleNotice}
      <section className={compact ? "gc-home-train-card" : "gc-card overflow-hidden p-0"}>
        <div className="p-4 sm:p-5">
          {/* Card Header */}
          <div className="flex items-center gap-3">
            <span className={`gc-home-train-icon shrink-0 ${isRest ? "gc-home-train-icon-rest" : ""} ${compact ? "h-10 w-10" : "h-11 w-11"}`}>
              {isRest ? <Moon className="h-5 w-5" /> : <Dumbbell className="h-5 w-5" />}
            </span>
            <div className="min-w-0 flex-1">
              <p className="gc-eyebrow">
                {isViewingToday
                  ? `${weekdayLabel(weekday, language)} · ${t("النهارده", "Today")}`
                  : weekdayLabel(selectedWeekday, language)}
              </p>
              <h2 className="mt-0.5 truncate text-2xl font-black tracking-[-0.03em]">{title}</h2>
              <p className="mt-0.5 text-xs font-semibold text-[var(--muted)]">
                {isRest
                  ? t("يوم استشفاء وراحة", "Recovery & rest day")
                  : t(`${plannedMetrics.exerciseCount} تمارين · ${plannedMetrics.totalSets} سِتات`, `${plannedMetrics.exerciseCount} exercises · ${plannedMetrics.totalSets} sets`)}
              </p>
            </div>
            {compact ? (
              <Link href="/split/personal" className="shrink-0 rounded-lg border border-[var(--border)] bg-[var(--surface-overlay)] px-2.5 py-1.5 text-[11px] font-bold text-[var(--accent-strong)] transition hover:border-[var(--accent)]">
                {t("جدولي", "Split")}
              </Link>
            ) : null}
          </div>

          {/* Interactive 7-day Weekly Strip */}
          {orderedWeekDays.length > 0 ? (
            <div className="mt-4 grid grid-cols-7 gap-1" role="tablist" aria-label={t("أيام الأسبوع", "Weekly schedule")}>
              {orderedWeekDays.map((day) => {
                const wd = getWeekdayFromDate(parseISODateOnly(day.scheduleDate));
                const isToday = day.scheduleDate === currentDate;
                const isSelected = day.scheduleDate === selectedWeekly.scheduleDate;
                const restDay = day.workoutType === "rest";
                const shortLabel = restDay
                  ? t("راحة", "Rest")
                  : translateWorkoutLabel(day.displayName, language) || t("تمرين", "Train");
                return (
                  <button
                    key={day.scheduleDate}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => setSelectedWeekDate(day.scheduleDate)}
                    className={`flex min-w-0 flex-col items-center rounded-xl border px-0.5 py-2 text-center transition ${
                      isSelected
                        ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--foreground)]"
                        : isToday
                          ? "border-[color:color-mix(in_srgb,var(--accent)_40%,var(--border))] bg-[var(--surface-overlay)] text-[var(--foreground)]"
                          : "border-[var(--border)] bg-[var(--surface-overlay)] text-[var(--muted)] hover:text-[var(--foreground)]"
                    }`}
                  >
                    <span className="truncate text-[10px] font-black">{weekdayShortLabel(wd, language)}</span>
                    <span
                      className={`my-1 h-1.5 w-1.5 rounded-full ${
                        restDay ? "bg-neutral-400/45" : isSelected ? "bg-[var(--accent)]" : "bg-[var(--accent)]/75"
                      }`}
                    />
                    <span className="w-full truncate px-0.5 text-[9px] font-bold opacity-85">{shortLabel}</span>
                  </button>
                );
              })}
            </div>
          ) : null}

          {/* Swap / Postpone Strip when browsing another day */}
          {!isViewingToday && todayWeekly ? (
            <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-overlay)] px-3 py-2">
              <span className="min-w-0 flex-1 truncate text-[11px] font-semibold text-neutral-400">
                {todayWeekly.workoutType === "rest" && !isRest
                  ? t(`بدّل راحة النهارده بتمرين ${weekdayShortLabel(selectedWeekday, language)}؟`, `Swap today's rest with ${weekdayShortLabel(selectedWeekday, language)}?`)
                  : todayWeekly.workoutType !== "rest" && isRest
                    ? t(`أجّل تمرين النهارده لـ${weekdayShortLabel(selectedWeekday, language)}؟`, `Move today's workout to ${weekdayShortLabel(selectedWeekday, language)}?`)
                    : t(`بدّل النهارده مع ${weekdayShortLabel(selectedWeekday, language)}`, `Swap today with ${weekdayShortLabel(selectedWeekday, language)}`)}
              </span>
              <button
                type="button"
                disabled={isSwapping}
                onClick={() => void swapWithToday(selectedWeekly.scheduleDate)}
                className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[var(--accent-soft)] px-2.5 py-1.5 text-[11px] font-black text-[var(--accent-strong)] transition hover:opacity-90 disabled:opacity-50"
              >
                <ArrowLeftRight className="h-3.5 w-3.5" />
                {isSwapping ? t("بنبدّل…", "Swapping…") : t("بدّل اليومين", "Swap")}
              </button>
            </div>
          ) : null}

          {!compact && selectedWeekly.dayNotes ? (
            <p className="mt-3 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] p-3 text-sm leading-6 text-[var(--muted-strong)]">{selectedWeekly.dayNotes}</p>
          ) : null}

          {/* Primary Actions */}
          {isRest ? (
            <div className="mt-4 flex items-center gap-2">
              {nextWorkoutDay ? (
                <button
                  type="button"
                  onClick={() => setSelectedWeekDate(nextWorkoutDay.scheduleDate)}
                  className="gc-secondary-button min-h-11 min-w-0 flex-1 text-xs"
                >
                  <RotateCcw className="h-4 w-4" />
                  {t(
                    `التمرينة الجاية: ${weekdayShortLabel(getWeekdayFromDate(parseISODateOnly(nextWorkoutDay.scheduleDate)), language)} · ${translateWorkoutLabel(nextWorkoutDay.displayName, language)}`,
                    `Next workout: ${weekdayShortLabel(getWeekdayFromDate(parseISODateOnly(nextWorkoutDay.scheduleDate)), language)} · ${translateWorkoutLabel(nextWorkoutDay.displayName, language)}`,
                  )}
                </button>
              ) : (
                <Link href="/split/personal" className="gc-secondary-button min-h-11 w-full text-xs">
                  {t("ظبّط جدولك", "Manage split")}
                </Link>
              )}
            </div>
          ) : (
            <div className="mt-4 grid grid-cols-[1fr_auto] gap-2">
              <button
                type="button"
                disabled={isStarting || selectedWeekly.exercises.length === 0 || !selectedWeekly.sourceDay}
                onClick={() => void startFromDay(selectedWeekly.sourceDay, "guided")}
                className={`${preferredMode === "quick" ? "gc-secondary-button" : "gc-primary-button"} min-h-12 min-w-0 disabled:opacity-50`}
              >
                <Play className="h-4 w-4" /> {isStarting ? t("بنبدأ…", "Starting…") : t("ابدأ التمرينة", "Start workout")}
              </button>
              <button
                type="button"
                disabled={isStarting || selectedWeekly.exercises.length === 0 || !selectedWeekly.sourceDay}
                onClick={() => void startFromDay(selectedWeekly.sourceDay, "quick")}
                className={`${preferredMode === "quick" ? "gc-primary-button" : "gc-secondary-button"} min-h-12 px-3.5 text-xs disabled:opacity-50`}
              >
                <ListChecks className="h-4 w-4" /> <span>{t("تسجيل سريع", "Quick log")}</span>
              </button>
            </div>
          )}
        </div>

        {/* Exercise preview strip or full list */}
        {!isRest && selectedWeekly.exercises.length > 0 ? (
          compact ? (
            <div className="border-t border-[var(--border)] px-4 pb-4 pt-3">
              <div className="gc-today-exercise-strip">
                {displayedExercises.map((item, index) => (
                  <span key={item.id} className="gc-today-exercise-pill">
                    <span className="gc-today-exercise-index">{index + 1}</span>
                    <span className="min-w-0 truncate">{translateExerciseName(item.exercise.name, language)}</span>
                  </span>
                ))}
                {selectedWeekly.exercises.length > displayedExercises.length ? (
                  <span className="gc-today-exercise-more"><bdi dir="ltr">+{selectedWeekly.exercises.length - displayedExercises.length}</bdi></span>
                ) : null}
              </div>
            </div>
          ) : (
            <div className="border-t border-[var(--border)] p-4 sm:p-5">
              <div className="mb-3 flex items-center justify-between gap-3">
                <h3 className="font-semibold">{t("التمارين", "Exercises")}</h3>
                <span className="text-xs font-semibold text-[var(--muted)]">{t(`${plannedMetrics.exerciseCount} تمارين`, `${plannedMetrics.exerciseCount} exercises`)}</span>
              </div>
              <ol className="space-y-2">
                {displayedExercises.map((item, index) => {
                  const hint = getExerciseEffortHint(item.exercise.name, item.targetSets);
                  return (
                  <li key={item.id} className="flex items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] p-3">
                    <span className="relative shrink-0">
                      <ExercisePhoto name={item.exercise.name} muscle={item.exercise.primaryMuscle} size="sm" />
                      <span className="gc-exercise-order-badge">{index + 1}</span>
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{translateExerciseName(item.exercise.name, language)}</p>
                      <p className="mt-0.5 text-xs text-[var(--muted)]">
                        {setsLabel(item.targetSets, language)} · <bdi dir="ltr" className="inline-block tabular-nums">{item.targetRepsMin}–{item.targetRepsMax}</bdi> {t("عدات", "reps")} ·{" "}
                        <span className={hint.mode === "rir_1_2" ? "font-bold text-amber-700 dark:text-amber-300" : hint.mode === "control" ? "font-bold text-sky-700 dark:text-sky-300" : "font-bold text-emerald-700 dark:text-emerald-300"}>
                          {t(hint.badgeAr, hint.badgeEn)}
                        </span>
                      </p>
                    </div>
                    <ExerciseVideoButton name={item.exercise.name} compact />
                  </li>
                  );
                })}
              </ol>
            </div>
          )
        ) : null}
      </section>
      {!compact ? renderAlternateStarter() : null}
    </div>
  );

  function renderStaleSessionNotice(session: WorkoutSessionWithDetails) {
    const metrics = getSessionWorkoutMetrics(session.exercises);
    const dateLabel = formatLocalizedDate(session.scheduledDate, language, {
      weekday: "short",
      month: "short",
      day: "numeric",
    });

    return (
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-400/30 bg-amber-500/[0.08] px-3.5 py-2.5">
        <p className="min-w-0 flex-1 text-xs font-semibold text-[var(--foreground)]">
          {t(
            `تمرينة مفتوحة من ${dateLabel} · ${metrics.completedSets} سِتات متسجلة`,
            `Open workout from ${dateLabel} · ${metrics.completedSets} sets logged`,
          )}
        </p>
        <div className="flex shrink-0 items-center gap-1.5">
          <Link
            href={`/workout/active?session=${session.id}`}
            className="rounded-lg border border-[var(--border-strong)] bg-[var(--surface-elevated)] px-2.5 py-1.5 text-[11px] font-bold text-[var(--foreground)] transition hover:bg-[var(--surface-soft)]"
          >
            {t("كمّلها", "Resume")}
          </Link>
          <button
            type="button"
            disabled={isResolvingStale}
            onClick={() => void saveStaleSession(session)}
            className="rounded-lg bg-[var(--accent)] px-2.5 py-1.5 text-[11px] font-bold text-[var(--accent-contrast)] transition hover:opacity-90 disabled:opacity-50"
          >
            {t("احفظها", "Save")}
          </button>
          <button
            type="button"
            disabled={isResolvingStale}
            onClick={() => void discardActiveSession(session)}
            className="rounded-lg border border-red-400/30 bg-red-500/10 px-2.5 py-1.5 text-[11px] font-bold text-red-700 dark:text-red-300 transition hover:opacity-90 disabled:opacity-50"
          >
            {t("إلغاء", "Discard")}
          </button>
        </div>
      </div>
    );
  }

  function renderAlternateStarter() {
    return (
      <section id="alternate-workout" className="gc-card scroll-mt-24 p-4 sm:p-5">
        <h3 className="font-semibold">{t("تمرّن حاجة تانية", "Train another workout")}</h3>
        <p className="mt-1 text-sm text-neutral-500">{t("اختار تمرينة من خطتك من غير ما تغيّر الجدول.", "Choose a workout from your plan without changing the schedule.")}</p>
        <div className="mt-3 flex gap-2">
          <select value={alternateDayId} onChange={(event) => setAlternateDayId(event.target.value)} className="gc-input min-w-0 flex-1">
            <option value="">{t("اختار تمرينة…", "Choose a workout…")}</option>
            {trainableDays.map((day) => (
              <option key={day.id} value={day.id}>{translateWorkoutLabel(day.displayName, language) || t("يوم تمرين", "Workout day")}</option>
            ))}
          </select>
          <button type="button" disabled={!alternateDay || isStarting} onClick={() => void startFromDay(alternateDay)} className="gc-secondary-button shrink-0 disabled:opacity-40">{t("ابدأ", "Start")}</button>
        </div>
      </section>
    );
  }
}
