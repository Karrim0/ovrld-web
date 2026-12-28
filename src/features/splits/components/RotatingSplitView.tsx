"use client";

import { ArrowDown, ArrowUp, Dumbbell, Pencil, Plus, Repeat, Trash2 } from "lucide-react";
import { useLanguage } from "@/contexts/language-context";
import { translateWorkoutLabel } from "@/lib/localization";
import { getPlannedWorkoutMetrics } from "@/features/workouts/utils/workout-metrics";
import type { SplitDayWithDetails } from "../types";
import type { ResolvedRotatingSplit } from "../utils/rotation";

interface RotatingSplitViewProps {
  rotation: ResolvedRotatingSplit;
  selectedDayId: string | null;
  busy: boolean;
  canAddDay: boolean;
  onSelectEdit: (day: SplitDayWithDetails) => void;
  onMoveDay: (index: number, direction: -1 | 1) => Promise<void>;
  onAddDay: () => Promise<void>;
  onRemoveDay: (day: SplitDayWithDetails) => Promise<void>;
}

export function RotatingSplitView({
  rotation,
  selectedDayId,
  busy,
  canAddDay,
  onSelectEdit,
  onMoveDay,
  onAddDay,
  onRemoveDay,
}: RotatingSplitViewProps) {
  const { language, t } = useLanguage();
  const totalExercises = rotation.trainingDays.reduce((sum, day) => sum + day.exercises.length, 0);

  return (
    <section className="gc-card p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="gc-eyebrow">{t("جدول دوراني", "Rotating cycle")}</p>
          <h2 className="mt-1 text-lg font-black">{t("أيام التمرين بالترتيب", "Workouts in order")}</h2>
          <p className="mt-1 text-xs leading-5 text-neutral-500">
            {t(
              "بتكمل من اليوم اللي عليه الدور تلقائيًا — لو فوت يوم أو ريحت، دورك مش بيضيع.",
              "Always picks up on your next day — rest whenever you need without losing your place.",
            )}
          </p>
        </div>
        <span className="gc-rotation-badge-icon shrink-0"><Repeat className="h-4 w-4" /></span>
      </div>

      <div className="gc-plan-inline-stats mt-3">
        <span><strong>{rotation.trainingDays.length}</strong> {t("أيام تمرين", "workout days")}</span>
        <span><strong>{totalExercises}</strong> {t("تمارين", "exercises")}</span>
      </div>

      {rotation.items.length === 0 ? (
        <div className="mt-4 rounded-2xl border border-dashed border-[var(--border-strong)] p-5 text-center">
          <Dumbbell className="mx-auto h-6 w-6 text-emerald-400" />
          <p className="mt-2 text-sm font-bold">{t("مفيش أيام تمرين في الدورة لسه", "No workout days in your cycle yet")}</p>
          <p className="mt-1 text-xs text-neutral-500">{t("ضيف أول يوم تمرين أو اختار خطة جاهزة تحت.", "Add your first workout day or pick a starter plan below.")}</p>
        </div>
      ) : (
        <div className="gc-rotation-list mt-4">
          {rotation.items.map(({ dayNumber, day, isUpNext, isLastCompleted }, index) => {
            const metrics = getPlannedWorkoutMetrics(day.exercises);
            const isSelected = selectedDayId === day.id;
            const title = translateWorkoutLabel(day.displayName, language) || t(`اليوم ${dayNumber}`, `Day ${dayNumber}`);

            return (
              <article
                key={day.id}
                className={`gc-rotation-card ${isUpNext ? "gc-rotation-card-next" : ""} ${isSelected ? "gc-rotation-card-selected" : ""}`}
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className={`gc-rotation-number ${isUpNext ? "gc-rotation-number-next" : ""}`}>
                    <small>{t("يوم", "Day")}</small>
                    <strong>{dayNumber}</strong>
                  </span>

                  <button
                    type="button"
                    onClick={() => onSelectEdit(day)}
                    className="min-w-0 flex-1 text-start"
                  >
                    <span className="flex flex-wrap items-center gap-1.5">
                      <strong className="truncate text-sm font-black">{title}</strong>
                      {isUpNext ? (
                        <span className="gc-rotation-pill gc-rotation-pill-next">{t("عليه الدور", "Up next")}</span>
                      ) : isLastCompleted ? (
                        <span className="gc-rotation-pill">{t("آخر تمرينة", "Last done")}</span>
                      ) : null}
                    </span>
                    <span className="mt-1 block truncate text-xs font-semibold text-neutral-500">
                      {metrics.exerciseCount === 0
                        ? t("فاضي · اضغط لإضافة تمارين", "Empty · tap to add exercises")
                        : t(
                            `${metrics.exerciseCount} تمارين · ${metrics.totalSets} سِتات · ~${metrics.estimatedMinutes} د`,
                            `${metrics.exerciseCount} exercises · ${metrics.totalSets} sets · ~${metrics.estimatedMinutes} min`,
                          )}
                    </span>
                  </button>
                </div>

                <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-[var(--border)] pt-2.5">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={busy || index === 0}
                      onClick={() => void onMoveDay(index, -1)}
                      className="gc-mini-icon disabled:opacity-25"
                      aria-label={t(`اطلع اليوم ${dayNumber}`, `Move day ${dayNumber} up`)}
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={busy || index === rotation.items.length - 1}
                      onClick={() => void onMoveDay(index, 1)}
                      className="gc-mini-icon disabled:opacity-25"
                      aria-label={t(`نزّل اليوم ${dayNumber}`, `Move day ${dayNumber} down`)}
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => onSelectEdit(day)}
                      className="gc-compact-action"
                    >
                      <Pencil className="h-3.5 w-3.5" /> {t("تعديل", "Edit")}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void onRemoveDay(day)}
                      className="gc-mini-icon text-red-400 hover:bg-red-400/10 disabled:opacity-30"
                      aria-label={t(`حذف ${title}`, `Remove ${title}`)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {canAddDay ? (
        <button
          type="button"
          disabled={busy}
          onClick={() => void onAddDay()}
          className="gc-secondary-button mt-3 w-full min-h-11 disabled:opacity-50"
        >
          <Plus className="h-4 w-4" />
          {t("ضيف يوم تمرين", "Add workout day")}
        </button>
      ) : null}
    </section>
  );
}
