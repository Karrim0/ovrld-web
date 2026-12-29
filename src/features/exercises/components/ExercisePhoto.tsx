"use client";

import { useState } from "react";
import { Dumbbell, Expand, X } from "lucide-react";
import { useLanguage } from "@/contexts/language-context";
import { muscleLabel, translateExerciseName } from "@/lib/localization";
import type { MuscleGroup } from "@/types";
import { getExerciseImagePath } from "../constants/exercise-media";

export interface ExercisePhotoProps {
  name: string;
  muscle?: MuscleGroup | string;
  size?: "sm" | "md" | "lg";
  expandable?: boolean;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<ExercisePhotoProps["size"]>, string> = {
  sm: "h-11 w-11 rounded-xl",
  md: "h-14 w-14 rounded-2xl",
  lg: "h-20 w-20 rounded-2xl",
};

export function ExercisePhoto({
  name,
  muscle,
  size = "sm",
  expandable = true,
  className = "",
}: ExercisePhotoProps) {
  const { language, t } = useLanguage();
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);
  const src = getExerciseImagePath(name);
  const failed = src !== null && failedSrc === src;
  const displayName = translateExerciseName(name, language);
  const sizeClass = SIZE_CLASSES[size];

  if (!src || failed) {
    return (
      <span
        className={`gc-exercise-photo-fallback ${sizeClass} ${className}`}
        aria-hidden
      >
        <Dumbbell className={size === "lg" ? "h-6 w-6" : "h-4 w-4"} />
      </span>
    );
  }

  const thumb = (
    <span className={`gc-exercise-photo-frame ${sizeClass} ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        key={src}
        src={src}
        alt={displayName}
        loading={size === "sm" ? "eager" : "lazy"}
        decoding="async"
        onError={() => setFailedSrc(src)}
        className="h-full w-full object-cover"
      />
      {expandable && size === "lg" ? (
        <span className="gc-exercise-photo-zoom" aria-hidden>
          <Expand className="h-3 w-3" />
        </span>
      ) : null}
    </span>
  );

  if (!expandable) return thumb;

  return (
    <>
      <button
        type="button"
        onClick={(event) => {
          event.stopPropagation();
          setExpanded(true);
        }}
        className="shrink-0 rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
        aria-label={t(`اعرض صورة ${displayName}`, `View photo of ${displayName}`)}
      >
        {thumb}
      </button>

      {expanded ? (
        <div
          className="gc-modal-backdrop fixed inset-0 z-[100] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={displayName}
          onClick={() => setExpanded(false)}
        >
          <div
            className="gc-modal-card w-full max-w-sm overflow-hidden rounded-[26px] p-3"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 px-1 pb-2.5">
              <div className="min-w-0">
                <h3 className="truncate text-base font-black">{displayName}</h3>
                {muscle ? (
                  <p className="mt-0.5 text-xs font-semibold text-neutral-500">
                    {muscleLabel(muscle, language)}
                  </p>
                ) : null}
              </div>
              <button
                type="button"
                onClick={() => setExpanded(false)}
                className="gc-icon-button shrink-0 rounded-full"
                aria-label={t("اقفل", "Close")}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="aspect-square w-full overflow-hidden rounded-2xl bg-[var(--surface-soft)]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={src}
                alt={displayName}
                className="h-full w-full object-cover"
              />
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
