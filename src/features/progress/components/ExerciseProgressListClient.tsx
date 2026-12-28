"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, Search } from "lucide-react";
import { useLanguage } from "@/contexts/language-context";
import { formatLocalizedDate, muscleLabel, translateExerciseName } from "@/lib/localization";
import { formatWeight } from "@/lib/utils/format";
import type { UUID } from "@/types";
import { fetchExerciseProgressSummaries, type ExerciseProgressSummary } from "../services/progress.service";

export function ExerciseProgressListClient({ userId }: { userId: UUID }) {
  const { language, t } = useLanguage();
  const [items, setItems] = useState<ExerciseProgressSummary[]>([]);
  const [query, setQuery] = useState("");
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    fetchExerciseProgressSummaries(userId).then(setItems).finally(() => setIsLoading(false));
  }, [userId]);

  const visible = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return items.filter(
      (item) =>
        !normalized ||
        item.exerciseName.toLowerCase().includes(normalized) ||
        translateExerciseName(item.exerciseName, "ar").toLowerCase().includes(normalized) ||
        item.primaryMuscle.includes(normalized),
    );
  }, [items, query]);

  if (isLoading) return <p className="py-12 text-center text-sm text-neutral-500">{t("بنجهّز سجل التمرين…", "Loading exercise history…")}</p>;

  return (
    <div className="space-y-4">
      <label className="flex items-center gap-2 rounded-xl border bg-white px-3 dark:bg-neutral-950">
        <Search className="h-4 w-4 text-neutral-400" />
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t("دوّر على تمرين أو عضلة", "Search exercise or muscle")} className="w-full bg-transparent py-3 outline-none" />
      </label>
      {visible.length === 0 ? <p className="rounded-2xl border p-6 text-center text-sm text-neutral-500">{t("مفيش تمارين مكتملة لسه.", "No completed exercises yet.")}</p> : null}
      <div className="space-y-3">
        {visible.map((item) => (
          <Link key={item.exerciseId} href={`/progress/exercises/${item.exerciseId}`} className="flex items-center gap-3 rounded-2xl border bg-white p-4 dark:bg-neutral-950">
            <div className="min-w-0 flex-1">
              <h2 className="truncate font-bold">{translateExerciseName(item.exerciseName, language)}</h2>
              <p className="text-xs capitalize text-neutral-500">
                {muscleLabel(item.primaryMuscle, language)} · {t(`${item.sessionCount} تمرينات`, `${item.sessionCount} sessions`)} · {t("آخر مرة", "Last")} {formatLocalizedDate(item.lastTrainedAt, language)}
              </p>
              <div className="mt-2 flex gap-4 text-sm">
                <span>{t("أعلى وزن", "Max")} <strong>{formatWeight(item.maxWeightKg, language)}</strong></span>
                <span>{t("أقصى عدة متوقعة", "Est. 1RM")} <strong>{formatWeight(item.estimatedOneRepMaxKg, language)}</strong></span>
              </div>
            </div>
            <ChevronLeft className="h-5 w-5 ltr:rotate-180" />
          </Link>
        ))}
      </div>
    </div>
  );
}
