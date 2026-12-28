"use client";

/* eslint-disable react-hooks/set-state-in-effect */

import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useLanguage } from "@/contexts/language-context";
import {
  Activity,
  ArrowDown,
  ArrowLeftRight,
  ArrowUp,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronLeft,
  Dumbbell,
  Flame,
  Heart,
  Moon,
  MoreVertical,
  Plus,
  Repeat,
  RotateCcw,
  Save,
  Shield,
  Target,
  Trash2,
  WandSparkles,
  Zap,
} from "lucide-react";
import { WEEKDAYS_STARTING_SATURDAY } from "@/constants/schedule";
import { fetchExerciseLibrary } from "@/features/exercises/services/exercise.service";
import { CustomExerciseForm } from "@/features/exercises/components/CustomExerciseForm";
import { ExercisePhoto } from "@/features/exercises/components/ExercisePhoto";
import { fetchLastCompletedSplitDayId } from "@/features/workouts/services/workout-session.service";
import { getPlannedWorkoutMetrics } from "@/features/workouts/utils/workout-metrics";
import { getTodayISODate, getWeekdayFromDate, parseISODateOnly } from "@/lib/dates";
import {
  formatLocalizedDate,
  getLocalizedErrorMessage,
  muscleLabel,
  translateExerciseName,
  translateWorkoutLabel,
  weekdayLabel,
  weekdayShortLabel,
  type AppLanguage,
} from "@/lib/localization";
import type {
  Exercise,
  ISODateOnlyString,
  SplitDayColorKey,
  SplitDayIconKey,
  UUID,
  Weekday,
  WorkoutType,
} from "@/types";
import type { SplitDayWithDetails, SplitExerciseWithDetails, WeeklyScheduleDayWithDetails } from "../types";
import {
  addRotatingWorkoutDay,
  addSplitExercise,
  clearSplitDay,
  fetchEffectiveWeekSchedule,
  fetchPersonalSplit,
  moveSplitExercise,
  removeRotatingWorkoutDay,
  removeSplitExercise,
  reorderPersonalSplitDays,
  replaceSplitExercise,
  resetWeekSchedule,
  swapWeeklyScheduleDays,
  updateSplitDaySettings,
  updateSplitExerciseTargets,
  updateWeeklyScheduleDay,
} from "../services/split.service";
import { useSplitScheduleMode } from "../hooks/use-split-schedule-mode";
import { buildReorderedAllDayIds, getOrderedSplitDays, resolveRotatingSplit } from "../utils/rotation";
import { RotatingSplitView } from "./RotatingSplitView";
import { SplitSetupChooser } from "./SplitSetupChooser";
import { PlanAuditPanel } from "./PlanAuditPanel";

interface SplitManagerProps {
  userId: UUID;
}

const ICONS: Record<SplitDayIconKey, typeof Dumbbell> = {
  dumbbell: Dumbbell,
  zap: Zap,
  target: Target,
  flame: Flame,
  shield: Shield,
  heart: Heart,
  moon: Moon,
  activity: Activity,
};

const ICON_OPTIONS: Array<{ key: SplitDayIconKey; labelAr: string; labelEn: string }> = [
  { key: "dumbbell", labelAr: "قوة", labelEn: "Strength" },
  { key: "zap", labelAr: "طاقة", labelEn: "Power" },
  { key: "target", labelAr: "التركيز", labelEn: "Focus" },
  { key: "activity", labelAr: "جسم كامل", labelEn: "Full body" },
  { key: "flame", labelAr: "شدة", labelEn: "Intensity" },
  { key: "shield", labelAr: "تحكم", labelEn: "Control" },
  { key: "heart", labelAr: "لياقة", labelEn: "Conditioning" },
  { key: "moon", labelAr: "راحة", labelEn: "Rest" },
];

const COLOR_OPTIONS: Array<{ key: SplitDayColorKey; className: string }> = [
  { key: "indigo", className: "bg-indigo-300" },
  { key: "blue", className: "bg-sky-300" },
  { key: "emerald", className: "bg-emerald-300" },
  { key: "amber", className: "bg-amber-300" },
  { key: "rose", className: "bg-rose-300" },
  { key: "violet", className: "bg-violet-300" },
];

const COLOR_TONES: Record<SplitDayColorKey, string> = {
  indigo: "border-indigo-300/35 bg-indigo-300/[0.09] text-indigo-200",
  blue: "border-sky-300/35 bg-sky-300/[0.09] text-sky-200",
  emerald: "border-emerald-300/35 bg-emerald-300/[0.09] text-emerald-200",
  amber: "border-amber-300/35 bg-amber-300/[0.09] text-amber-200",
  rose: "border-rose-300/35 bg-rose-300/[0.09] text-rose-200",
  violet: "border-violet-300/35 bg-violet-300/[0.09] text-violet-200",
};

const COLOR_LABELS: Record<SplitDayColorKey, { ar: string; en: string }> = {
  indigo: { ar: "نيلي", en: "Indigo" },
  blue: { ar: "أزرق", en: "Blue" },
  emerald: { ar: "أخضر", en: "Emerald" },
  amber: { ar: "أصفر", en: "Amber" },
  rose: { ar: "وردي", en: "Rose" },
  violet: { ar: "بنفسجي", en: "Violet" },
};

const WORKOUT_FILTERS: Array<{ value: Exclude<WorkoutType, "rest">; labelAr: string; labelEn: string }> = [
  { value: "custom", labelAr: "مخصص", labelEn: "Custom" },
  { value: "push", labelAr: "تمارين البوش", labelEn: "Push" },
  { value: "pull", labelAr: "تمارين البول", labelEn: "Pull" },
  { value: "legs", labelAr: "تمارين الرجل", labelEn: "Legs" },
];

function titleFor(
  day: Pick<SplitDayWithDetails, "displayName" | "workoutType">,
  language: AppLanguage,
): string {
  const translated = translateWorkoutLabel(day.displayName?.trim(), language);
  if (translated) return translated;
  if (day.workoutType === "rest") return language === "ar" ? "راحة" : "Rest";
  return language === "ar" ? "يوم تمرين" : "Training day";
}

function dateCaption(value: ISODateOnlyString, language: AppLanguage): string {
  return formatLocalizedDate(parseISODateOnly(value), language, { day: "numeric", month: "short" });
}

interface ExerciseEditorProps {
  item: SplitExerciseWithDetails;
  index: number;
  count: number;
  canEdit: boolean;
  alternatives: Exercise[];
  allOtherExercises: Exercise[];
  onReload: () => Promise<void>;
  onError: (message: string) => void;
}

function ExerciseEditor({ item, index, count, canEdit, alternatives, allOtherExercises, onReload, onError }: ExerciseEditorProps) {
  const { language, t } = useLanguage();
  const [sets, setSets] = useState(item.targetSets);
  const [min, setMin] = useState(item.targetRepsMin);
  const [max, setMax] = useState(item.targetRepsMax);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [replacementId, setReplacementId] = useState("");
  const exerciseName = translateExerciseName(item.exercise.name, language);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    try {
      await action();
      await onReload();
    } catch (caught) {
      onError(getLocalizedErrorMessage(caught, language, "معرفناش نعدّل التمرين.", "Could not update this exercise."));
    } finally {
      setBusy(false);
    }
  }

  async function saveTargets() {
    if (!Number.isFinite(sets) || !Number.isFinite(min) || !Number.isFinite(max)) {
      onError(t("اكتب عدد سِتات وعدات صحيح.", "Enter valid sets and reps."));
      return;
    }
    await run(() => updateSplitExerciseTargets(item.id, { targetSets: sets, targetRepsMin: min, targetRepsMax: max }));
    setEditing(false);
  }

  return (
    <li className="gc-split-exercise-card rounded-2xl p-3.5">
      <div className="flex min-w-0 items-center gap-3">
        <div className="relative shrink-0">
          <ExercisePhoto name={item.exercise.name} muscle={item.exercise.primaryMuscle} size="sm" />
          <span className="gc-exercise-order-badge">{index + 1}</span>
        </div>
        <button type="button" onClick={() => canEdit && setEditing((value) => !value)} className="min-w-0 flex-1 text-start">
          <p className="truncate font-bold">{exerciseName}</p>
          <p className="mt-0.5 truncate text-xs text-neutral-500">
            {item.targetSets} {t("سِتات", "sets")} · {item.targetRepsMin}–{item.targetRepsMax} {t("عدات", "reps")} · {muscleLabel(item.exercise.primaryMuscle, language)}
          </p>
        </button>
        {canEdit ? (
          <details className="gc-exercise-desktop-menu relative shrink-0">
            <summary className="gc-icon-button list-none [&::-webkit-details-marker]:hidden" aria-label={t("خيارات التمرين", "Exercise options")}>
              <MoreVertical className="h-4 w-4" />
            </summary>
            <div className="gc-action-menu">
              <button type="button" disabled={busy || index === 0} onClick={() => void run(() => moveSplitExercise(item.id, -1))} className="gc-action-menu-item disabled:opacity-30">
                <ArrowUp className="h-4 w-4" /> {t("طلّع لفوق", "Move up")}
              </button>
              <button type="button" disabled={busy || index === count - 1} onClick={() => void run(() => moveSplitExercise(item.id, 1))} className="gc-action-menu-item disabled:opacity-30">
                <ArrowDown className="h-4 w-4" /> {t("نزّل لتحت", "Move down")}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  if (window.confirm(t(`تشيل ${exerciseName} من اليوم ده؟`, `Remove ${exerciseName} from this day?`))) {
                    void run(() => removeSplitExercise(item.id));
                  }
                }}
                className="gc-action-menu-item text-red-500"
              >
                <Trash2 className="h-4 w-4" /> {t("شيل", "Remove")}
              </button>
            </div>
          </details>
        ) : null}
      </div>

      {canEdit && editing ? (
        <div className="gc-exercise-mobile-actions">
          <button type="button" disabled={busy || index === 0} onClick={() => void run(() => moveSplitExercise(item.id, -1))} className="gc-exercise-mobile-action disabled:opacity-30">
            <ArrowUp className="h-4 w-4" /> {t("طلّع", "Up")}
          </button>
          <button type="button" disabled={busy || index === count - 1} onClick={() => void run(() => moveSplitExercise(item.id, 1))} className="gc-exercise-mobile-action disabled:opacity-30">
            <ArrowDown className="h-4 w-4" /> {t("نزّل", "Down")}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              if (window.confirm(t(`تشيل ${exerciseName} من اليوم ده؟`, `Remove ${exerciseName} from this day?`))) {
                void run(() => removeSplitExercise(item.id));
              }
            }}
            className="gc-exercise-mobile-action gc-exercise-mobile-action-danger"
          >
            <Trash2 className="h-4 w-4" /> {t("شيل", "Remove")}
          </button>
        </div>
      ) : null}

      {editing ? (
        <div className="mt-3 space-y-3 border-t border-white/[0.06] pt-3">
          <div className="grid grid-cols-1 gap-2 min-[360px]:grid-cols-3">
            <label className="text-[10px] font-bold uppercase tracking-wide text-neutral-500">
              {t("السِتات", "Sets")}
              <input type="number" inputMode="numeric" min={1} max={20} value={sets} onChange={(event) => setSets(event.target.valueAsNumber)} className="gc-input mt-1 min-h-11 text-center text-lg font-bold" />
            </label>
            <label className="text-[10px] font-bold uppercase tracking-wide text-neutral-500">
              {t("أقل عدات", "Min reps")}
              <input type="number" inputMode="numeric" min={1} max={100} value={min} onChange={(event) => setMin(event.target.valueAsNumber)} className="gc-input mt-1 min-h-11 text-center text-lg font-bold" />
            </label>
            <label className="text-[10px] font-bold uppercase tracking-wide text-neutral-500">
              {t("أعلى عدات", "Max reps")}
              <input type="number" inputMode="numeric" min={1} max={100} value={max} onChange={(event) => setMax(event.target.valueAsNumber)} className="gc-input mt-1 min-h-11 text-center text-lg font-bold" />
            </label>
            <button type="button" disabled={busy} onClick={() => void saveTargets()} className="gc-primary-button min-h-11 min-[360px]:col-span-3">
              <Save className="h-4 w-4" /> {t("احفظ الأهداف", "Save targets")}
            </button>
          </div>
          {alternatives.length || allOtherExercises.length ? (
            <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-3">
              <p className="text-[10px] font-bold uppercase tracking-wide text-neutral-500">{t("بدّل التمرين بأي تمرين تاني", "Swap with another exercise")}</p>
              <div className="mt-2 flex gap-2">
                <select value={replacementId} onChange={(event) => setReplacementId(event.target.value)} className="gc-input min-w-0 flex-1 text-sm">
                  <option value="">{t("اختار بديل…", "Choose alternative…")}</option>
                  {alternatives.length ? (
                    <optgroup label={t("نفس العضلة", "Same muscle")}>
                      {alternatives.map((exercise) => (
                        <option key={exercise.id} value={exercise.id}>{translateExerciseName(exercise.name, language)}</option>
                      ))}
                    </optgroup>
                  ) : null}
                  {allOtherExercises.length ? (
                    <optgroup label={t("كل التمارين", "All exercises")}>
                      {allOtherExercises.map((exercise) => (
                        <option key={exercise.id} value={exercise.id}>
                          {translateExerciseName(exercise.name, language)} · {muscleLabel(exercise.primaryMuscle, language)}
                        </option>
                      ))}
                    </optgroup>
                  ) : null}
                </select>
                <button
                  type="button"
                  disabled={!replacementId || busy}
                  onClick={() => void run(async () => { await replaceSplitExercise(item.id, replacementId as UUID); setReplacementId(""); })}
                  className="gc-secondary-button shrink-0 px-3 disabled:opacity-40"
                >
                  {t("بدّل", "Replace")}
                </button>
              </div>
              <p className="mt-1.5 text-[10px] leading-4 text-neutral-600">
                {t(
                  "بنحافظ على السِتات والعدات، وتقدر تبدّل مع نفس العضلة أو أي تمرين من المكتبة.",
                  "Sets and rep targets stay the same; swap with the same muscle or any exercise in the library.",
                )}
              </p>
            </div>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}

export function SplitManager({ userId }: SplitManagerProps) {
  const searchParams = useSearchParams();
  const { language, t } = useLanguage();
  const { mode: scheduleMode, setMode: setScheduleMode } = useSplitScheduleMode();
  const requestedWeekday = searchParams.get("day") as Weekday | null;
  const [view, setView] = useState<"week" | "base">("week");
  const [editingDay, setEditingDay] = useState(false);
  const [days, setDays] = useState<SplitDayWithDetails[]>([]);
  const [weekDays, setWeekDays] = useState<WeeklyScheduleDayWithDetails[]>([]);
  const [lastCompletedSplitDayId, setLastCompletedSplitDayId] = useState<UUID | null>(null);
  const [library, setLibrary] = useState<Exercise[]>([]);
  const [selectedBaseId, setSelectedBaseId] = useState<string | null>(null);
  const [selectedWeekDate, setSelectedWeekDate] = useState<ISODateOnlyString | null>(null);
  const [swapTargetDate, setSwapTargetDate] = useState<ISODateOnlyString | "">("");
  const [selectedExercise, setSelectedExercise] = useState("");
  const [showCustomExercise, setShowCustomExercise] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const canEdit = true;
  const anchorDate = getTodayISODate();
  const effectiveView = scheduleMode === "rotating" ? "base" : view;

  const fetchDays = useCallback(() => fetchPersonalSplit(userId), [userId]);

  const loadAll = useCallback(async () => {
    const [nextDays, nextWeek, nextLastCompleted] = await Promise.all([
      fetchDays(),
      fetchEffectiveWeekSchedule(userId, anchorDate),
      fetchLastCompletedSplitDayId(userId),
    ]);
    setDays(nextDays);
    setWeekDays(nextWeek);
    setLastCompletedSplitDayId(nextLastCompleted);
    setSelectedBaseId((current) =>
      current && nextDays.some((day) => day.id === current) ? current : nextDays[0]?.id ?? null,
    );
    setSelectedWeekDate((current) =>
      current && nextWeek.some((day) => day.scheduleDate === current)
        ? current
        : nextWeek.find((day) => day.scheduleDate === anchorDate)?.scheduleDate ?? nextWeek[0]?.scheduleDate ?? null,
    );
  }, [anchorDate, fetchDays, userId]);

  useEffect(() => {
    let active = true;
    void Promise.all([
      fetchDays(),
      fetchExerciseLibrary(),
      fetchEffectiveWeekSchedule(userId, anchorDate),
      fetchLastCompletedSplitDayId(userId),
    ])
      .then(([nextDays, nextLibrary, nextWeek, nextLastCompleted]) => {
        if (!active) return;
        setDays(nextDays);
        setLibrary(nextLibrary);
        setWeekDays(nextWeek);
        setLastCompletedSplitDayId(nextLastCompleted);
        const preferred = requestedWeekday && WEEKDAYS_STARTING_SATURDAY.includes(requestedWeekday)
          ? requestedWeekday
          : getWeekdayFromDate(new Date());
        setSelectedBaseId(nextDays.find((day) => day.weekday === preferred)?.id ?? nextDays[0]?.id ?? null);
        setSelectedWeekDate(
          nextWeek.find((day) => getWeekdayFromDate(parseISODateOnly(day.scheduleDate)) === preferred)?.scheduleDate ??
          nextWeek[0]?.scheduleDate ?? null,
        );
      })
      .catch((caught) => {
        if (active) setError(getLocalizedErrorMessage(caught, language, "معرفناش نحمّل الجدول.", "Could not load your split."));
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => { active = false; };
  }, [anchorDate, fetchDays, language, requestedWeekday, userId]);

  const orderedDays = useMemo(() => getOrderedSplitDays(days), [days]);
  const orderedWeek = useMemo(() => [...weekDays].sort((a, b) => a.scheduleDate.localeCompare(b.scheduleDate)), [weekDays]);
  const rotation = useMemo(() => resolveRotatingSplit(days, lastCompletedSplitDayId), [days, lastCompletedSplitDayId]);
  const selectedBase = orderedDays.find((day) => day.id === selectedBaseId) ?? orderedDays[0] ?? null;
  const selectedWeek = orderedWeek.find((day) => day.scheduleDate === selectedWeekDate) ?? orderedWeek[0] ?? null;
  const selectedRotationItem = selectedBase
    ? rotation.items.find((item) => item.day.id === selectedBase.id) ?? null
    : null;

  const [formName, setFormName] = useState("");
  const [formFocus, setFormFocus] = useState("");
  const [formType, setFormType] = useState<WorkoutType>("custom");
  const [formIcon, setFormIcon] = useState<SplitDayIconKey>("dumbbell");
  const [formColor, setFormColor] = useState<SplitDayColorKey>("indigo");
  const [formNotes, setFormNotes] = useState("");
  const [weekSourceId, setWeekSourceId] = useState("");

  useEffect(() => {
    const current = effectiveView === "base" ? selectedBase : selectedWeek;
    if (!current) return;
    setFormName(titleFor(current, language));
    setFormFocus(
      current.focusLabel ??
      (current.workoutType === "rest" ? (language === "ar" ? "راحة" : "Rest") : (language === "ar" ? "مخصص" : "Custom")),
    );
    setFormType(current.workoutType);
    setFormIcon(current.iconKey);
    setFormColor(current.colorKey);
    setFormNotes(current.dayNotes);
    if (effectiveView === "week" && selectedWeek) {
      setWeekSourceId(selectedWeek.sourceSplitDayId ?? orderedDays.find((day) => day.workoutType !== "rest")?.id ?? "");
    }
  }, [effectiveView, language, orderedDays, selectedBase, selectedWeek]);

  const availableExercises = useMemo(() => {
    if (!selectedBase) return [];
    return library.filter((exercise) => {
      const typeMatches =
        selectedBase.workoutType === "custom" ||
        selectedBase.workoutType === "rest" ||
        exercise.workoutType === selectedBase.workoutType ||
        exercise.workoutType === "custom";
      return typeMatches && !selectedBase.exercises.some((item) => item.exerciseId === exercise.id);
    });
  }, [library, selectedBase]);

  function switchScheduleMode(nextMode: "rotating" | "weekly") {
    setScheduleMode(nextMode);
    setEditingDay(false);
    setError(null);
    setMessage(null);
  }

  function selectBase(day: SplitDayWithDetails) {
    setSelectedBaseId(day.id);
    setSelectedExercise("");
    setShowCustomExercise(false);
    setMessage(null);
  }

  function chooseWeekSource(sourceId: string) {
    setWeekSourceId(sourceId);
    const source = orderedDays.find((day) => day.id === sourceId);
    if (!source) return;
    setFormType(source.workoutType === "rest" ? "custom" : source.workoutType);
    setFormName(titleFor(source, language));
    setFormFocus(source.focusLabel ?? (language === "ar" ? "مخصص" : "Custom"));
    setFormIcon(source.iconKey);
    setFormColor(source.colorKey);
    setFormNotes(source.dayNotes);
  }

  function setAsTrainingDay() {
    if (effectiveView === "week") {
      const currentSource = orderedDays.find((day) => day.id === weekSourceId && day.workoutType !== "rest");
      const source = currentSource ?? orderedDays.find((day) => day.workoutType !== "rest");
      if (source) {
        chooseWeekSource(source.id);
        return;
      }
    }

    setFormType("custom");
    if (formIcon === "moon") setFormIcon("dumbbell");
    if (formName.toLowerCase().includes("recovery") || formName.toLowerCase().includes("rest") || formName === "راحة") {
      setFormName(language === "ar" ? "يوم تمرين" : "Training day");
    }
    if (formFocus.toLowerCase().includes("recovery") || formFocus.toLowerCase().includes("rest") || formFocus === "راحة") {
      setFormFocus(language === "ar" ? "مخصص" : "Custom");
    }
  }

  async function handleMoveRotatingDay(index: number, direction: -1 | 1) {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= rotation.trainingDays.length) return;
    const nextTraining = [...rotation.trainingDays];
    const [moved] = nextTraining.splice(index, 1);
    nextTraining.splice(targetIndex, 0, moved);

    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const orderedIds = buildReorderedAllDayIds(days, nextTraining);
      await reorderPersonalSplitDays(orderedIds);
      await loadAll();
      setMessage(t("اتحدّث ترتيب أيام الدورة.", "Cycle order updated."));
    } catch (caught) {
      setError(getLocalizedErrorMessage(caught, language, "معرفناش نعيد ترتيب الأيام.", "Could not reorder days."));
    } finally {
      setBusy(false);
    }
  }

  async function handleAddRotatingDay() {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const newDayId = await addRotatingWorkoutDay(days, language);
      await loadAll();
      setSelectedBaseId(newDayId);
      setView("base");
      setEditingDay(true);
      setMessage(t("اتضاف يوم تمرين جديد. سمّيه وضيف تمارينه.", "Added a new workout day. Name it and add exercises."));
    } catch (caught) {
      setError(getLocalizedErrorMessage(caught, language, "معرفناش نضيف يوم تمرين.", "Could not add a workout day."));
    } finally {
      setBusy(false);
    }
  }

  async function handleRemoveRotatingDay(day: SplitDayWithDetails) {
    const dayTitle = titleFor(day, language);
    const confirmed = window.confirm(
      t(
        `تشيل "${dayTitle}" وكل تمارينه من الدورة؟`,
        `Remove "${dayTitle}" and all its exercises from your cycle?`,
      ),
    );
    if (!confirmed) return;

    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await removeRotatingWorkoutDay(days, day.id, language);
      if (selectedBaseId === day.id) setEditingDay(false);
      await loadAll();
      setMessage(t("اليوم اتشال من الدورة.", "Day removed from your cycle."));
    } catch (caught) {
      setError(getLocalizedErrorMessage(caught, language, "معرفناش نشيل اليوم.", "Could not remove this day."));
    } finally {
      setBusy(false);
    }
  }

  async function saveIdentity() {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      if (effectiveView === "base") {
        if (!selectedBase) return;
        await updateSplitDaySettings({
          splitDayId: selectedBase.id,
          workoutType: formType,
          displayName: formName,
          focusLabel: formFocus,
          iconKey: formIcon,
          colorKey: formColor,
          dayNotes: formNotes,
        });
        setMessage(
          scheduleMode === "rotating"
            ? t("اليوم اتحفظ في الدورة.", "Day saved to your cycle.")
            : t(
                `${weekdayLabel(selectedBase.weekday, "ar")} اتحفظ لكل أسبوع.`,
                `${weekdayLabel(selectedBase.weekday, "en")} saved for every week.`,
              ),
        );
      } else {
        if (!selectedWeek || !weekSourceId) {
          throw new Error(t("اختار اليوم ده هياخد أنهي تمرينة.", "Choose which workout this day uses."));
        }
        const sourceDay = orderedDays.find((day) => day.id === weekSourceId) ?? null;
        if (formType !== "rest" && (!sourceDay || sourceDay.workoutType === "rest")) {
          throw new Error(t("اختار يوم تمرين من جدولك الأساسي.", "Choose a training day from your base plan."));
        }
        await updateWeeklyScheduleDay({
          scheduleDate: selectedWeek.scheduleDate,
          sourceSplitDayId: weekSourceId,
          workoutType: formType,
          displayName: formName,
          focusLabel: formFocus,
          iconKey: formIcon,
          colorKey: formColor,
          dayNotes: formNotes,
        });
        setMessage(
          t(
            `${dateCaption(selectedWeek.scheduleDate, "ar")} اتغيّر للأسبوع ده بس.`,
            `${dateCaption(selectedWeek.scheduleDate, "en")} updated for this week only.`,
          ),
        );
      }
      await loadAll();
    } catch (caught) {
      setError(getLocalizedErrorMessage(caught, language, "معرفناش نحفظ اليوم ده.", "Could not save this day."));
    } finally {
      setBusy(false);
    }
  }

  async function addExercise(exerciseOverride?: Exercise) {
    if (!selectedBase) return;
    const exercise = exerciseOverride ?? library.find((item) => item.id === selectedExercise);
    if (!exercise) return;
    setBusy(true);
    setError(null);
    try {
      await addSplitExercise({ splitDayId: selectedBase.id, exercise, isPersonalAddition: true });
      setSelectedExercise("");
      setShowCustomExercise(false);
      await loadAll();
      setMessage(
        t(
          `${translateExerciseName(exercise.name, "ar")} اتضاف لـ${titleFor(selectedBase, "ar")}.`,
          `${translateExerciseName(exercise.name, "en")} added to ${titleFor(selectedBase, "en")}.`,
        ),
      );
    } catch (caught) {
      setError(getLocalizedErrorMessage(caught, language, "معرفناش نضيف التمرين.", "Could not add this exercise."));
    } finally {
      setBusy(false);
    }
  }

  async function swapSelectedWeekDay() {
    if (!selectedWeek || !swapTargetDate || selectedWeek.scheduleDate === swapTargetDate) return;
    const target = weekDays.find((day) => day.scheduleDate === swapTargetDate);
    if (!target) return;

    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await swapWeeklyScheduleDays(selectedWeek.scheduleDate, swapTargetDate);
      await loadAll();
      setMessage(
        t(
          `${dateCaption(selectedWeek.scheduleDate, "ar")} اتبدّل مع ${dateCaption(target.scheduleDate, "ar")} من غير ما نغيّر جدولك الأساسي.`,
          `${dateCaption(selectedWeek.scheduleDate, "en")} swapped with ${dateCaption(target.scheduleDate, "en")} without changing your base plan.`,
        ),
      );
      setSwapTargetDate("");
    } catch (caught) {
      setError(getLocalizedErrorMessage(caught, language, "معرفناش نبدّل اليومين.", "Could not swap these days."));
    } finally {
      setBusy(false);
    }
  }

  async function resetCurrentWeek() {
    if (!window.confirm(t("تمسح تعديلات الأسبوع ده وترجع لجدولك الأساسي؟", "Clear this week's overrides and restore your base plan?"))) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await resetWeekSchedule(anchorDate);
      await loadAll();
      setMessage(t("الأسبوع ده بقى زي جدولك الأساسي.", "This week now matches your base plan."));
    } catch (caught) {
      setError(getLocalizedErrorMessage(caught, language, "معرفناش نرجّع الأسبوع ده.", "Could not reset this week."));
    } finally {
      setBusy(false);
    }
  }

  async function clearDay() {
    if (!selectedBase || !window.confirm(t(`تشيل كل التمارين من ${titleFor(selectedBase, "ar")}؟`, `Remove all exercises from ${titleFor(selectedBase, "en")}?`))) {
      return;
    }
    setBusy(true);
    try {
      await clearSplitDay(selectedBase.id);
      await loadAll();
      setMessage(t("اليوم فاضي. ضيف التمارين اللي محتاجها بس.", "This day is empty. Add only the exercises you need."));
    } catch (caught) {
      setError(getLocalizedErrorMessage(caught, language, "معرفناش نفضّي اليوم.", "Could not clear this day."));
    } finally {
      setBusy(false);
    }
  }

  if (isLoading) return <div className="h-72 animate-pulse rounded-[24px] border border-white/[0.06] bg-white/[0.035]" />;
  if (!selectedBase) {
    return (
      <div className="space-y-4 pb-20 pt-4">
        <section className="gc-plan-hero p-5">
          <p className="gc-eyebrow">{t("ابدأ خطتك", "Start your plan")}</p>
          <h2 className="mt-2 text-2xl font-black tracking-[-0.04em]">{t("جدولك هو قلب OVRLD", "Your plan is the core of OVRLD")}</h2>
          <p className="mt-2 text-sm leading-6 text-neutral-500">
            {t(
              "اعمل جدول يدوي، استورده، أو ابدأ بقالب وبعدها عدّل أي يوم براحتك.",
              "Build manually, import a plan, or start from a template and edit any day later.",
            )}
          </p>
        </section>
        <SplitSetupChooser onChanged={loadAll} />
      </div>
    );
  }

  const selected = effectiveView === "base" ? selectedBase : selectedWeek;
  const SelectedIcon = ICONS[formIcon];
  const selectedWeekday = selectedWeek ? getWeekdayFromDate(parseISODateOnly(selectedWeek.scheduleDate)) : null;
  const selectedWeekSource = orderedDays.find((day) => day.id === weekSourceId) ?? null;
  const hasValidWeekSource = effectiveView !== "week" || formType === "rest" || Boolean(selectedWeekSource && selectedWeekSource.workoutType !== "rest");
  const baseTrainingDays = orderedDays.filter((day) => day.workoutType !== "rest").length;
  const weekTrainingDays = orderedWeek.filter((day) => day.workoutType !== "rest").length;
  const baseExerciseCount = orderedDays.reduce((total, day) => total + day.exercises.length, 0);
  const activeTrainingDays = effectiveView === "week" ? weekTrainingDays : baseTrainingDays;
  const planRevision = orderedDays
    .map((day) => `${day.id}:${day.workoutType}:${day.exercises.map((item) => `${item.id}-${item.targetSets}-${item.targetRepsMin}-${item.targetRepsMax}`).join(",")}`)
    .join("|");
  const editorHeading = scheduleMode === "rotating"
    ? selectedRotationItem
      ? t(`اليوم ${selectedRotationItem.dayNumber}`, `Day ${selectedRotationItem.dayNumber}`)
      : titleFor(selectedBase, language)
    : effectiveView === "week" && selectedWeekday
      ? `${weekdayLabel(selectedWeekday, language)} · ${dateCaption(selectedWeek!.scheduleDate, language)}`
      : weekdayLabel(selectedBase.weekday, language);

  return (
    <div className="space-y-4 pb-20 pt-4">
      <section className="gc-card p-2">
        <div className="grid grid-cols-2 gap-1 rounded-2xl bg-black/20 p-1" role="tablist" aria-label={t("نظام الجدول", "Schedule mode")}>
          <button
            type="button"
            role="tab"
            aria-selected={scheduleMode === "rotating"}
            onClick={() => switchScheduleMode("rotating")}
            className={`flex min-h-14 flex-col items-center justify-center rounded-xl px-2 text-sm font-bold transition ${scheduleMode === "rotating" ? "bg-emerald-300 text-[#11131a]" : "text-neutral-400"}`}
          >
            <span className="inline-flex items-center gap-1.5">
              <Repeat className="h-3.5 w-3.5" />
              {t("دوراني", "Rotating")}
            </span>
            <span className="mt-0.5 block text-[10px] font-semibold opacity-70">{t("Day 1 / 2 / 3", "Day 1 / 2 / 3")}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={scheduleMode === "weekly"}
            onClick={() => switchScheduleMode("weekly")}
            className={`flex min-h-14 flex-col items-center justify-center rounded-xl px-2 text-sm font-bold transition ${scheduleMode === "weekly" ? "bg-emerald-300 text-[#11131a]" : "text-neutral-400"}`}
          >
            <span className="inline-flex items-center gap-1.5">
              <CalendarDays className="h-3.5 w-3.5" />
              {t("أسبوعي", "Weekly")}
            </span>
            <span className="mt-0.5 block text-[10px] font-semibold opacity-70">{t("سبت – جمعة", "Sat – Fri")}</span>
          </button>
        </div>
      </section>

      {scheduleMode === "rotating" ? (
        <RotatingSplitView
          rotation={rotation}
          selectedDayId={editingDay ? selectedBase.id : null}
          busy={busy}
          canAddDay={days.some((day) => day.workoutType === "rest")}
          onSelectEdit={(day) => {
            selectBase(day);
            setView("base");
            setEditingDay(true);
          }}
          onMoveDay={handleMoveRotatingDay}
          onAddDay={handleAddRotatingDay}
          onRemoveDay={handleRemoveRotatingDay}
        />
      ) : (
        <>
          <section className="gc-card p-2">
            <div className="grid grid-cols-2 gap-1 rounded-2xl bg-black/20 p-1">
              <button
                type="button"
                onClick={() => { setView("week"); setEditingDay(false); }}
                className={`min-h-14 rounded-xl text-sm font-bold transition ${view === "week" ? "bg-emerald-300 text-[#11131a]" : "text-neutral-400"}`}
              >
                {t("الأسبوع ده", "This Week")}
                <span className="mt-0.5 block text-[9px] font-semibold opacity-65">{t("تغييرات الأسبوع الحالي فقط", "Changes only this week")}</span>
              </button>
              <button
                type="button"
                onClick={() => { setView("base"); setEditingDay(false); }}
                className={`min-h-14 rounded-xl text-sm font-bold transition ${view === "base" ? "bg-emerald-300 text-[#11131a]" : "text-neutral-400"}`}
              >
                {t("الخطة المتكررة", "Repeating Plan")}
                <span className="mt-0.5 block text-[9px] font-semibold opacity-65">{t("جدولك الافتراضي كل أسبوع", "Your default weekly schedule")}</span>
              </button>
            </div>
          </section>

          <section className="gc-card p-4 sm:p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="gc-eyebrow">{view === "week" ? t("الأسبوع ده", "This Week") : t("الجدول الأساسي", "Repeating Plan")}</p>
                <h2 className="mt-1 text-lg font-black">{view === "week" ? t("اختار اليوم وعدّله", "Choose a day to edit") : t("اختار اليوم وعدّل تمارينه", "Choose a day and edit its workout")}</h2>
              </div>
              {view === "week" ? (
                <button type="button" disabled={busy} onClick={() => void resetCurrentWeek()} className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-white/[0.08]" aria-label={t("رجّع الأسبوع ده", "Reset this week")}>
                  <RotateCcw className="h-4 w-4" />
                </button>
              ) : null}
            </div>

            <div className="gc-plan-inline-stats mt-3">
              <span><strong>{activeTrainingDays}</strong> {t("تمرين", "training days")}</span>
              <span><strong>{Math.max(0, 7 - activeTrainingDays)}</strong> {t("راحة", "rest days")}</span>
              <span><strong>{baseExerciseCount}</strong> {t("تمرين محفوظ", "saved exercises")}</span>
            </div>

            <div className="gc-week-strip mt-3" role="tablist" aria-label={t("اختار يوم من الجدول", "Choose a plan day")}>
              {(view === "week" ? orderedWeek : orderedDays).map((day) => {
                const isWeekDay = "scheduleDate" in day;
                const weekday = isWeekDay ? getWeekdayFromDate(parseISODateOnly(day.scheduleDate)) : day.weekday;
                const active = isWeekDay ? day.scheduleDate === selectedWeek?.scheduleDate : day.id === selectedBase.id;
                const Icon = ICONS[day.iconKey];
                return (
                  <button
                    key={isWeekDay ? day.scheduleDate : day.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      if (isWeekDay) setSelectedWeekDate(day.scheduleDate);
                      else selectBase(day);
                      setEditingDay(false);
                      setMessage(null);
                    }}
                    className={`gc-week-day-card ${active ? "gc-week-day-card-active gc-week-day-card-selected" : ""}`}
                  >
                    <span className={`block text-[10px] font-black uppercase ${active ? "text-emerald-200" : "text-neutral-500"}`}>{weekdayShortLabel(weekday, language)}</span>
                    <span className={`gc-week-day-icon ${day.workoutType === "rest" ? "gc-week-day-icon-rest" : ""}`}><Icon className="h-4 w-4" /></span>
                    <span className={`mt-1.5 block truncate text-[11px] font-bold ${day.workoutType === "rest" ? "text-neutral-500" : "text-neutral-200"}`}>{translateWorkoutLabel(day.displayName, language) || t("تمرين", "Workout")}</span>
                    {isWeekDay ? <span className="mt-1 block text-[9px] font-semibold text-neutral-600">{dateCaption(day.scheduleDate, language)}</span> : null}
                  </button>
                );
              })}
            </div>

            {selected ? (() => {
              const exercises = view === "week" ? (selectedWeek?.exercises ?? []) : selectedBase.exercises;
              const metrics = getPlannedWorkoutMetrics(exercises);
              return (
                <div className="gc-split-overview-day mt-4">
                  <div className="min-w-0 flex-1">
                    <p className="gc-eyebrow">{weekdayLabel(view === "week" && selectedWeekday ? selectedWeekday : selectedBase.weekday, language)}</p>
                    <h3 className="mt-1 truncate text-xl font-black">{formType === "rest" ? t("راحة", "Rest") : formName}</h3>
                    <p className="mt-1 text-xs font-semibold text-neutral-500">
                      {formType === "rest"
                        ? t("يوم راحة", "Rest day")
                        : t(
                            `${metrics.exerciseCount} تمارين · ${metrics.totalSets} سِتات · ~${metrics.estimatedMinutes} د`,
                            `${metrics.exerciseCount} exercises · ${metrics.totalSets} sets · ~${metrics.estimatedMinutes} min`,
                          )}
                    </p>
                  </div>
                  {canEdit ? <button type="button" onClick={() => setEditingDay(true)} className="gc-secondary-button shrink-0">{t("عدّل التمرين", "Edit workout")}</button> : null}
                </div>
              );
            })() : null}
          </section>
        </>
      )}

      {error ? <p className="rounded-xl border border-red-400/20 bg-red-400/10 p-3 text-sm font-semibold text-red-300">{error}</p> : null}
      {message ? <p className="rounded-xl border border-emerald-400/20 bg-emerald-400/10 p-3 text-sm font-semibold text-emerald-300">{message}</p> : null}

      {selected && editingDay ? (
        <section className="gc-card overflow-visible">
          <div className="flex items-center gap-3 border-b border-[var(--border)] p-3 sm:px-5">
            <button type="button" onClick={() => setEditingDay(false)} className="gc-icon-button" aria-label={t("ارجع", "Back")}>
              <ChevronLeft className="h-4 w-4 rtl:rotate-180" />
            </button>
            <div>
              <p className="gc-eyebrow">{t("تعديل التمرين", "Edit Workout")}</p>
              <strong className="text-sm">{editorHeading}</strong>
            </div>
          </div>
          <div className="p-4 sm:p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="gc-eyebrow">{editorHeading}</p>
                <h2 className="mt-1 text-xl font-black">{formName || t("يوم تمرين", "Training day")}</h2>
                <p className="mt-1 text-xs font-semibold text-neutral-500">
                  {formType === "rest"
                    ? t("راحة", "Rest")
                    : `${effectiveView === "week" ? selectedWeek?.exercises.length ?? 0 : selectedBase.exercises.length} ${t("تمارين", "exercises")}`}
                </p>
              </div>
              <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl border ${COLOR_TONES[formColor]}`}>
                <SelectedIcon className="h-4 w-4" />
              </span>
            </div>

            {canEdit ? (
              <div className="mt-5 space-y-4">
                {effectiveView === "week" ? (
                  <>
                    <details className="rounded-xl border border-[var(--border)] bg-[var(--surface-overlay)] group">
                      <summary className="flex min-h-11 list-none items-center gap-2 px-3 text-xs font-black [&::-webkit-details-marker]:hidden">
                        <ArrowLeftRight className="h-4 w-4 text-neutral-500" />
                        <span className="min-w-0 flex-1">{t("بدّل اليوم مع يوم تاني", "Swap with another day")}</span>
                        <ChevronDown className="h-4 w-4 text-neutral-500 transition-transform group-open:rotate-180" />
                      </summary>
                      <div className="flex gap-2 border-t border-[var(--border)] p-3">
                        <select value={swapTargetDate} onChange={(event) => setSwapTargetDate(event.target.value as ISODateOnlyString | "")} className="gc-input min-w-0 flex-1 text-sm">
                          <option value="">{t("اختار يوم…", "Choose a day…")}</option>
                          {orderedWeek.filter((day) => day.scheduleDate !== selectedWeek?.scheduleDate).map((day) => (
                            <option key={day.scheduleDate} value={day.scheduleDate}>
                              {weekdayLabel(getWeekdayFromDate(parseISODateOnly(day.scheduleDate)), language)} · {titleFor(day, language)}
                            </option>
                          ))}
                        </select>
                        <button type="button" disabled={!swapTargetDate || busy} onClick={() => void swapSelectedWeekDay()} className="gc-secondary-button shrink-0 px-3 disabled:opacity-40" aria-label={t("بدّل اليومين", "Swap days")}>
                          <ArrowLeftRight className="h-4 w-4" />
                        </button>
                      </div>
                    </details>

                    <details className="rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] group">
                      <summary className="gc-list-row min-h-12 list-none [&::-webkit-details-marker]:hidden">
                        <Dumbbell className="h-4 w-4 text-emerald-400" />
                        <span className="min-w-0 flex-1">
                          <strong className="block text-sm">{t("غيّر التمرين", "Change workout")}</strong>
                          <small className="mt-0.5 block text-[11px] font-semibold text-neutral-500">{selectedWeekSource ? titleFor(selectedWeekSource, language) : t("اختار من خطتك", "Choose from your plan")}</small>
                        </span>
                        <ChevronDown className="h-4 w-4 text-neutral-500 transition-transform group-open:rotate-180" />
                      </summary>
                      <div className="grid gap-2 border-t border-[var(--border)] p-3 sm:grid-cols-2">
                        {orderedDays.filter((day) => day.workoutType !== "rest").map((day) => {
                          const active = weekSourceId === day.id && formType !== "rest";
                          const Icon = ICONS[day.iconKey];
                          return (
                            <button key={day.id} type="button" onClick={() => chooseWeekSource(day.id)} className={`flex min-h-12 items-center gap-3 rounded-xl border px-3 text-start ${active ? "border-emerald-300/45 bg-emerald-300/[0.1]" : "border-white/[0.08] bg-white/[0.025]"}`}>
                              <Icon className="h-4 w-4 text-emerald-200" />
                              <span className="min-w-0">
                                <strong className="block truncate text-sm">{titleFor(day, language)}</strong>
                                <span className="block truncate text-[11px] text-neutral-500">{day.focusLabel ?? t("مخصص", "Custom")}</span>
                              </span>
                              {active ? <Check className="ms-auto h-4 w-4 text-emerald-200" /> : null}
                            </button>
                          );
                        })}
                        <button type="button" onClick={() => { setView("base"); setEditingDay(true); }} className="gc-secondary-button sm:col-span-2">
                          <Plus className="h-4 w-4" /> {t("أنشئ تمرين جديد", "Create new workout")}
                        </button>
                      </div>
                    </details>
                  </>
                ) : null}

                {scheduleMode === "weekly" ? (
                  <fieldset>
                    <legend className="text-[10px] font-bold uppercase tracking-[0.09em] text-neutral-500">{t("خطة اليوم ده", "Day type")}</legend>
                    <div className="mt-2 grid grid-cols-2 gap-2">
                      <button type="button" onClick={setAsTrainingDay} className={`min-h-11 rounded-xl border text-sm font-bold ${formType !== "rest" ? "border-emerald-300/50 bg-emerald-300 text-[#11131a]" : "border-white/[0.08] text-neutral-400"}`}>
                        {t("تمرين", "Training day")}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setFormType("rest");
                          setFormName(language === "ar" ? "راحة" : "Rest");
                          setFormFocus(language === "ar" ? "راحة" : "Rest");
                          setFormIcon("moon");
                          setFormColor("blue");
                        }}
                        className={`min-h-11 rounded-xl border text-sm font-bold ${formType === "rest" ? "border-emerald-300/50 bg-emerald-300 text-[#11131a]" : "border-white/[0.08] text-neutral-400"}`}
                      >
                        {effectiveView === "week" ? t("راحة / إجازة", "Rest / off") : t("راحة", "Rest")}
                      </button>
                    </div>
                  </fieldset>
                ) : null}

                {effectiveView === "week" ? (
                  <p className="text-[10px] leading-4 text-neutral-600">
                    {t(
                      "تغيير اليوم هنا للأسبوع ده بس. لو عندك مشوار أو محتاج راحة، سجّلها عادي وGain Mode هيحسب الالتزام على الواقع بدل ما يمنعك.",
                      "This change applies only to this week. Mark rest or schedule changes as they actually happen; Gain Mode will use real adherence.",
                    )}
                  </p>
                ) : null}

                <label className="block text-xs font-bold uppercase tracking-wide text-neutral-500">
                  {t("اسم اليوم", "Day name")}
                  <input value={formName} onChange={(event) => setFormName(event.target.value)} maxLength={40} placeholder={t("مثال: Upper Strength", "e.g. Upper Strength")} className="gc-input mt-1 normal-case" />
                </label>

                <details className="group rounded-2xl border border-white/[0.07] bg-white/[0.02]">
                  <summary className="flex min-h-12 list-none items-center gap-3 px-3.5 text-sm font-bold [&::-webkit-details-marker]:hidden">
                    <MoreVertical className="h-4 w-4 text-neutral-500" />
                    <span className="min-w-0 flex-1">{t("خيارات إضافية", "More options")}</span>
                    <span className="text-xs font-semibold text-neutral-600">{t("تركيز · شكل · ملاحظات", "Focus · appearance · notes")}</span>
                    <ChevronDown className="h-4 w-4 text-neutral-600 transition-transform group-open:rotate-180" />
                  </summary>
                  <div className="space-y-4 border-t border-white/[0.06] p-3.5">
                    <label className="text-xs font-bold uppercase tracking-wide text-neutral-500">
                      {t("تركيز اليوم", "Day focus")}
                      <input value={formFocus} onChange={(event) => setFormFocus(event.target.value)} maxLength={32} placeholder={t("مثال: صدر وضهر", "e.g. Chest & back")} className="gc-input mt-1 normal-case" />
                    </label>
                    {effectiveView === "base" && formType !== "rest" ? (
                      <fieldset>
                        <legend className="text-[10px] font-bold uppercase tracking-[0.09em] text-neutral-500">{t("فلتر مكتبة التمارين", "Exercise library filter")}</legend>
                        <div className="mt-2 flex flex-wrap gap-2">
                          {WORKOUT_FILTERS.map((filter) => (
                            <button key={filter.value} type="button" onClick={() => setFormType(filter.value)} className={`rounded-full border px-3 py-2 text-xs font-bold ${formType === filter.value ? "border-emerald-300/45 bg-emerald-300/[0.12] text-emerald-100" : "border-white/[0.08] text-neutral-500"}`}>
                              {t(filter.labelAr, filter.labelEn)}
                            </button>
                          ))}
                        </div>
                      </fieldset>
                    ) : null}
                    <fieldset>
                      <legend className="text-[10px] font-bold uppercase tracking-[0.09em] text-neutral-500">{t("الأيقونة", "Icon")}</legend>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {ICON_OPTIONS.map(({ key, labelAr, labelEn }) => {
                          const Icon = ICONS[key];
                          const label = t(labelAr, labelEn);
                          return (
                            <button key={key} type="button" title={label} aria-label={label} onClick={() => setFormIcon(key)} className={`grid h-11 w-11 place-items-center rounded-xl border ${formIcon === key ? "border-emerald-300/50 bg-emerald-300 text-[#11131a]" : "border-white/[0.08] bg-white/[0.025] text-neutral-400"}`}>
                              <Icon className="h-4 w-4" />
                            </button>
                          );
                        })}
                      </div>
                    </fieldset>
                    <fieldset>
                      <legend className="text-[10px] font-bold uppercase tracking-[0.09em] text-neutral-500">{t("اللون", "Color")}</legend>
                      <div className="mt-2 flex gap-2">
                        {COLOR_OPTIONS.map(({ key, className }) => {
                          const colorName = t(COLOR_LABELS[key].ar, COLOR_LABELS[key].en);
                          return (
                            <button key={key} type="button" aria-label={t(`لون ${colorName}`, `${colorName} color`)} onClick={() => setFormColor(key)} className={`relative grid h-10 w-10 place-items-center rounded-full border ${formColor === key ? "border-white/70" : "border-white/[0.08]"}`}>
                              <span className={`h-5 w-5 rounded-full ${className}`} />
                              {formColor === key ? <Check className="absolute h-3 w-3 text-[#11131a]" /> : null}
                            </button>
                          );
                        })}
                      </div>
                    </fieldset>
                    <label className="block text-xs font-bold uppercase tracking-wide text-neutral-500">
                      {t("ملاحظات اليوم", "Day notes")}
                      <textarea value={formNotes} onChange={(event) => setFormNotes(event.target.value)} maxLength={240} rows={3} placeholder={t("المسكة، سرعة الحركة، شدة التمرين…", "Grip, tempo, training intensity…")} className="gc-input mt-1 resize-none text-sm normal-case" />
                    </label>
                  </div>
                </details>

                <button
                  type="button"
                  disabled={busy || formName.trim().length < 2 || formFocus.trim().length < 2 || (effectiveView === "week" && (!weekSourceId || !hasValidWeekSource))}
                  onClick={() => void saveIdentity()}
                  className="gc-primary-button w-full min-h-12 disabled:opacity-40"
                >
                  <Save className="h-4 w-4" /> {t("احفظ", "Save")}
                </button>
              </div>
            ) : null}
          </div>

          {effectiveView === "week" ? (
            <div className="border-t border-white/[0.06] p-4 sm:p-5">
              <p className="text-sm leading-6 text-neutral-500">
                {t("التمارين جاية من", "Exercises come from")}{" "}
                <strong className="text-neutral-300">{selectedWeek?.sourceDay ? titleFor(selectedWeek.sourceDay, language) : t("جدولك الأساسي", "your repeating plan")}</strong>.{" "}
                {t("تعديلات الأسبوع هنا لا تغيّر قائمة التمارين الدائمة.", "This-week changes do not rewrite the repeating exercise list.")}
              </p>
              <button
                type="button"
                onClick={() => {
                  setView("base");
                  if (selectedWeek?.sourceSplitDayId) setSelectedBaseId(selectedWeek.sourceSplitDayId);
                  setEditingDay(true);
                }}
                className="gc-secondary-button mt-3"
              >
                {t("افتح تعديل الخطة المتكررة", "Open repeating plan editor")}
              </button>
            </div>
          ) : formType === "rest" ? (
            <div className="border-t border-white/[0.06] p-4 sm:p-5">
              <div className="rounded-2xl border border-dashed border-white/[0.1] p-5 text-center">
                <Moon className="mx-auto h-5 w-5 text-sky-200" />
                <p className="mt-2 font-bold">{t("يوم راحة", "Rest day")}</p>
                <p className="mt-1 text-sm text-neutral-500">
                  {t(
                    "التمارين المحفوظة هتفضل موجودة وترجع لو اليوم بقى تمرين تاني.",
                    "Saved exercises stay attached and return if this becomes a training day again.",
                  )}
                </p>
              </div>
            </div>
          ) : (
            <div className="border-t border-white/[0.06] p-4 sm:p-5">
              <div className="mb-3 flex items-center gap-3">
                <div className="min-w-0 flex-1">
                  <p className="gc-eyebrow">{t("قائمة التمرين", "Workout exercises")}</p>
                  <h3 className="text-lg font-black">{formName}</h3>
                  <p className="mt-1 text-[11px] font-semibold text-neutral-500">
                    {t("الترتيب · الاستبدال · السِتات والعدات في نفس شاشة التعديل", "Order · replacement · sets and reps in the same editor")}
                  </p>
                </div>
                <span className="gc-chip">{selectedBase.exercises.length}</span>
              </div>
              <ul className="space-y-2">
                {selectedBase.exercises.map((item, index) => (
                  <ExerciseEditor
                    key={`${item.id}:${item.targetSets}:${item.targetRepsMin}:${item.targetRepsMax}`}
                    item={item}
                    index={index}
                    count={selectedBase.exercises.length}
                    canEdit={canEdit}
                    alternatives={library.filter(
                      (exercise) =>
                        exercise.primaryMuscle === item.exercise.primaryMuscle &&
                        exercise.id !== item.exerciseId &&
                        !selectedBase.exercises.some((saved) => saved.exerciseId === exercise.id),
                    )}
                    allOtherExercises={library.filter(
                      (exercise) =>
                        exercise.primaryMuscle !== item.exercise.primaryMuscle &&
                        exercise.id !== item.exerciseId &&
                        !selectedBase.exercises.some((saved) => saved.exerciseId === exercise.id),
                    )}
                    onReload={loadAll}
                    onError={setError}
                  />
                ))}
              </ul>
              {selectedBase.exercises.length === 0 ? (
                <p className="rounded-2xl border border-dashed border-white/[0.1] p-5 text-center text-sm text-neutral-500">
                  {t("اليوم ده فاضي. ضيف التمارين اللي بتلعبها فعلًا في الجيم.", "This day is empty. Add the exercises you actually train.")}
                </p>
              ) : null}
              {canEdit ? (
                <div className="mt-4 space-y-3">
                  <div className="flex gap-2">
                    <select value={selectedExercise} onChange={(event) => setSelectedExercise(event.target.value)} className="gc-input min-w-0 flex-1 text-sm">
                      <option value="">{t("اختار تمرين…", "Choose an exercise…")}</option>
                      {availableExercises.map((exercise) => (
                        <option key={exercise.id} value={exercise.id}>{translateExerciseName(exercise.name, language)}</option>
                      ))}
                    </select>
                    <button type="button" disabled={!selectedExercise || busy} onClick={() => void addExercise()} className="gc-primary-button min-h-12 px-4 disabled:opacity-40">
                      <Plus className="h-4 w-4" /> {t("ضيف", "Add")}
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button type="button" onClick={() => setShowCustomExercise((value) => !value)} className="gc-secondary-button">
                      <Plus className="h-4 w-4" /> {t("تمرين مخصص", "Custom exercise")}
                    </button>
                    <button type="button" disabled={selectedBase.exercises.length === 0 || busy} onClick={() => void clearDay()} className="gc-secondary-button text-red-300 disabled:opacity-40">
                      <Trash2 className="h-4 w-4" /> {t("فضّي اليوم", "Clear day")}
                    </button>
                  </div>
                  {showCustomExercise ? (
                    <CustomExerciseForm
                      defaultWorkoutType={selectedBase.workoutType === "rest" ? "custom" : selectedBase.workoutType}
                      onCreated={addExercise}
                      onCancel={() => setShowCustomExercise(false)}
                    />
                  ) : null}
                </div>
              ) : null}
            </div>
          )}
        </section>
      ) : null}

      <details className="gc-list-panel group">
        <summary className="gc-list-row min-h-16 list-none [&::-webkit-details-marker]:hidden">
          <span className="gc-workout-option-icon"><WandSparkles className="h-4 w-4" /></span>
          <span className="min-w-0 flex-1">
            <strong className="block text-sm">{t("أدوات الخطة", "Plan tools")}</strong>
            <small className="mt-0.5 block text-[11px] font-semibold text-neutral-500">{t("إنشاء · استيراد · تحليل", "Create · Import · Analyze")}</small>
          </span>
          <ChevronDown className="h-4 w-4 text-neutral-500 transition-transform group-open:rotate-180" />
        </summary>
        <div className="space-y-3 border-t border-[var(--border)] p-3">
          <SplitSetupChooser onChanged={loadAll} />
          <details className="rounded-xl border border-[var(--border)]">
            <summary className="gc-list-row list-none [&::-webkit-details-marker]:hidden">
              <Target className="h-4 w-4 text-emerald-400" />
              <span className="min-w-0 flex-1 font-bold">{t("تحليل الخطة", "Plan analysis")}</span>
              <ChevronDown className="h-4 w-4 text-neutral-500" />
            </summary>
            <div className="border-t border-[var(--border)] p-2">
              <PlanAuditPanel userId={userId} revision={planRevision} />
            </div>
          </details>
        </div>
      </details>
    </div>
  );
}
