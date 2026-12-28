"use client";

import { useEffect, useMemo, useState } from "react";
import { Award } from "lucide-react";
import { useLanguage } from "@/contexts/language-context";
import { formatLocalizedDate, muscleLabel, personalRecordTypeLabel, translateExerciseName } from "@/lib/localization";
import { formatWeight } from "@/lib/utils/format";
import type { PersonalRecordType, UUID } from "@/types";
import { fetchPersonalRecords } from "../services/personal-record.service";
import type { PersonalRecordWithExerciseName } from "../types";

interface PersonalRecordsClientProps { userId: UUID }

const FILTERS: Array<{ value: "all" | PersonalRecordType; ar: string; en: string }> = [
  { value: "all", ar: "الكل", en: "All" },
  { value: "max_weight", ar: "أعلى وزن", en: "Max weight" },
  { value: "max_reps", ar: "أعلى عدات", en: "Max reps" },
  { value: "max_volume", ar: "حجم السِت", en: "Max volume" },
];

export function PersonalRecordsClient({ userId }: PersonalRecordsClientProps) {
  const { language, ar, t } = useLanguage();
  const [records, setRecords] = useState<PersonalRecordWithExerciseName[]>([]);
  const [filter, setFilter] = useState<"all" | PersonalRecordType>("all");
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    fetchPersonalRecords(userId).then(setRecords).finally(() => setIsLoading(false));
  }, [userId]);

  const visible = useMemo(
    () => records.filter((record) => filter === "all" || record.type === filter),
    [filter, records],
  );

  if (isLoading) return <p className="py-12 text-center text-sm text-neutral-500">{t("بندور على أرقامك…", "Loading your records…")}</p>;

  return (
    <div className="space-y-4">
      <div className="flex gap-2 overflow-x-auto pb-1">
        {FILTERS.map((item) => (
          <button key={item.value} type="button" onClick={() => setFilter(item.value)} className={`whitespace-nowrap rounded-full border px-3 py-1.5 text-sm ${filter === item.value ? "bg-emerald-300 text-neutral-950" : ""}`}>
            {ar ? item.ar : item.en}
          </button>
        ))}
      </div>
      {visible.length === 0 ? (
        <p className="rounded-2xl border bg-white p-6 text-center text-sm text-neutral-500 dark:bg-neutral-950">{t("مفيش أرقام في القسم ده لسه.", "No records in this category yet.")}</p>
      ) : (
        <div className="space-y-3">
          {visible.map((record) => (
            <article key={`${record.exerciseId}-${record.type}`} className="rounded-2xl border bg-white p-4 dark:bg-neutral-950">
              <div className="flex items-start gap-3">
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-amber-100 text-amber-700 dark:bg-amber-950/40"><Award className="h-5 w-5" /></span>
                <div className="min-w-0 flex-1">
                  <h2 className="font-bold">{translateExerciseName(record.exerciseName, language)}</h2>
                  <p className="text-xs capitalize text-neutral-500">{muscleLabel(record.primaryMuscle, language)} · {personalRecordTypeLabel(record.type, language)}</p>
                </div>
                <strong className="text-lg">{record.type === "max_reps" ? t(`${record.value} عدة`, `${record.value} reps`) : formatWeight(record.value, language)}</strong>
              </div>
              <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-neutral-500">
                {record.weightKg !== null ? <span>{t("الوزن:", "Weight:")} {formatWeight(record.weightKg, language)}</span> : null}
                {record.reps !== null ? <span>{t("العدات:", "Reps:")} {record.reps}</span> : null}
                <span>{formatLocalizedDate(record.achievedAt, language)}</span>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
