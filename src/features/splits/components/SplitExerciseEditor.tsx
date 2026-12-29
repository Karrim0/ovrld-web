"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, MoreVertical, Save, Trash2 } from "lucide-react";
import { useLanguage } from "@/contexts/language-context";
import { ExercisePhoto } from "@/features/exercises/components/ExercisePhoto";
import { ExerciseVideoButton } from "@/features/exercises/components/ExerciseVideoButton";
import { getExerciseEffortHint } from "@/features/exercises/constants/exercise-guidance";
import { getLocalizedErrorMessage, muscleLabel, setsLabel, translateExerciseName } from "@/lib/localization";
import type { Exercise, UUID } from "@/types";
import type { SplitExerciseWithDetails } from "../types";
import {
  moveSplitExercise,
  removeSplitExercise,
  replaceSplitExercise,
  updateSplitExerciseTargets,
} from "../services/split.service";

export interface SplitExerciseEditorProps {
  item: SplitExerciseWithDetails;
  index: number;
  count: number;
  canEdit: boolean;
  alternatives: Exercise[];
  allOtherExercises: Exercise[];
  onReload: () => Promise<void>;
  onError: (message: string) => void;
}

export function SplitExerciseEditor({
  item,
  index,
  count,
  canEdit,
  alternatives,
  allOtherExercises,
  onReload,
  onError,
}: SplitExerciseEditorProps) {
  const { language, t } = useLanguage();
  const [sets, setSets] = useState(item.targetSets);
  const [min, setMin] = useState(item.targetRepsMin);
  const [max, setMax] = useState(item.targetRepsMax);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [replacementId, setReplacementId] = useState("");
  const exerciseName = translateExerciseName(item.exercise.name, language);
  const effortHint = getExerciseEffortHint(item.exercise.name, item.targetSets);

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
          <p className="mt-0.5 truncate text-xs text-[var(--muted)]">
            {setsLabel(item.targetSets, language)} · <bdi dir="ltr" className="inline-block tabular-nums">{item.targetRepsMin}–{item.targetRepsMax}</bdi> {t("عدات", "reps")} ·{" "}
            <span className={effortHint.mode === "rir_1_2" ? "font-bold text-amber-700 dark:text-amber-300" : effortHint.mode === "control" ? "font-bold text-sky-700 dark:text-sky-300" : "font-bold text-emerald-700 dark:text-emerald-300"}>
              {t(effortHint.badgeAr, effortHint.badgeEn)}
            </span>
          </p>
        </button>
        <ExerciseVideoButton name={item.exercise.name} compact />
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
