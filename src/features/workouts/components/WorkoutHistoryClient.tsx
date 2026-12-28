"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CalendarDays, CheckCircle2, ChevronLeft, Clock, Dumbbell } from "lucide-react";
import { useLanguage } from "@/contexts/language-context";
import type { UUID } from "@/types";
import { formatDuration } from "@/lib/utils/format";
import { formatLocalizedDate, getLocalizedErrorMessage } from "@/lib/localization";
import type { WorkoutSessionWithDetails } from "../types";
import { fetchWorkoutHistory } from "../services/workout-session.service";

interface WorkoutHistoryClientProps { userId: UUID }

export function WorkoutHistoryClient({ userId }: WorkoutHistoryClientProps) {
  const { language, t } = useLanguage();
  const searchParams = useSearchParams();
  const [sessions, setSessions] = useState<WorkoutSessionWithDetails[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchWorkoutHistory(userId)
      .then(setSessions)
      .catch((caught) => setError(getLocalizedErrorMessage(caught, language, "معرفناش نحمّل سجل التمارين.", "Could not load workout history.")))
      .finally(() => setIsLoading(false));
  }, [language, userId]);

  if (isLoading) return <div className="space-y-3 py-4">{Array.from({ length: 4 }, (_, index) => <div key={index} className="h-24 animate-pulse rounded-[18px] bg-white/[0.035]" />)}</div>;
  if (error) return <p className="rounded-xl border border-red-400/20 bg-red-400/10 p-4 text-sm text-red-300">{error}</p>;

  return (
    <div className="space-y-3">
      {searchParams.get("deleted") === "1" ? (
        <p className="flex items-center gap-2 rounded-xl border border-emerald-400/20 bg-emerald-400/10 p-3 text-sm text-emerald-200">
          <CheckCircle2 className="h-4 w-4" /> {t("التمرينة اتمسحت والإحصائيات اتحدثت.", "Workout deleted and stats updated.")}
        </p>
      ) : null}

      {sessions.length === 0 ? (
        <div className="gc-card p-8 text-center">
          <Dumbbell className="mx-auto h-8 w-8 text-neutral-500" />
          <h2 className="mt-3 font-semibold">{t("مفيش تمرينات مكتملة لسه", "No completed workouts yet")}</h2>
          <Link href="/workout/today" className="mt-4 inline-flex text-sm font-semibold text-emerald-200">{t("ابدأ تمرينة النهارده", "Start today's workout")}</Link>
        </div>
      ) : sessions.map((session) => {
        const completedSets = session.exercises.flatMap((item) => item.sets).filter((set) => set.isCompleted).length;
        return (
          <Link key={session.id} href={`/workout/${session.id}`} className="gc-card-interactive flex items-center gap-3 p-4">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white/[0.045] text-emerald-200"><Dumbbell className="h-5 w-5" /></span>
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{t(`${session.exercises.length} تمارين · ${completedSets} سِتات`, `${session.exercises.length} exercises · ${completedSets} sets`)}</p>
              <div className="mt-1.5 flex flex-wrap gap-3 text-xs text-neutral-500">
                <span className="inline-flex items-center gap-1"><CalendarDays className="h-3 w-3" /> {formatLocalizedDate(session.scheduledDate, language)}</span>
                <span className="inline-flex items-center gap-1"><Clock className="h-3 w-3" /> {formatDuration(session.durationSeconds)}</span>
              </div>
              <p className="mt-2 text-[11px] font-semibold text-emerald-200/80">{t("افتح عشان تراجع أو تمسح", "Open to review or delete")}</p>
            </div>
            <ChevronLeft className="h-5 w-5 text-neutral-600 ltr:rotate-180" />
          </Link>
        );
      })}
    </div>
  );
}
