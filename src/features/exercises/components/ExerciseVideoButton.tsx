"use client";

import { PlayCircle } from "lucide-react";
import { useLanguage } from "@/contexts/language-context";
import { cn } from "@/lib/utils/cn";
import { getExerciseVideoUrl } from "../constants/exercise-guidance";

interface ExerciseVideoButtonProps {
  name: string;
  compact?: boolean;
  className?: string;
}

export function ExerciseVideoButton({
  name,
  compact = false,
  className,
}: ExerciseVideoButtonProps) {
  const { t } = useLanguage();
  const label = t(`شرح ${name} بالفيديو`, `Watch ${name} form video`);

  return (
    <a
      href={getExerciseVideoUrl(name)}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(event) => event.stopPropagation()}
      aria-label={label}
      title={t("شرح بالفيديو", "Form video")}
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-xl border border-rose-400/20 bg-rose-400/10 text-rose-400 transition hover:border-rose-400/40 hover:bg-rose-400/20",
        compact ? "h-8 w-8" : "h-9 w-9",
        className,
      )}
    >
      <PlayCircle className={compact ? "h-4 w-4" : "h-4.5 w-4.5"} aria-hidden />
    </a>
  );
}
