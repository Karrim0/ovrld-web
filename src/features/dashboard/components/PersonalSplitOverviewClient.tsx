"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { Activity, ArrowLeft, CalendarDays, Dumbbell, Flame, Heart, Moon, PencilLine, Repeat, Shield, Target, Zap } from "lucide-react";
import { useLanguage } from "@/contexts/language-context";
import { STORAGE_KEYS } from "@/config/storage";
import { fetchEffectiveWeekSchedule, fetchPersonalSplit } from "@/features/splits/services/split.service";
import { useSplitScheduleMode } from "@/features/splits/hooks/use-split-schedule-mode";
import { resolveRotatingSplit } from "@/features/splits/utils/rotation";
import { fetchLastCompletedSplitDayId } from "@/features/workouts/services/workout-session.service";
import type { SplitDayWithDetails, WeeklyScheduleDayWithDetails } from "@/features/splits/types";
import { getWeekdayFromDate, parseISODateOnly } from "@/lib/dates";
import { translateWorkoutLabel, weekdayShortLabel } from "@/lib/localization";
import type { SplitDayIconKey, UUID } from "@/types";

const ICONS: Record<SplitDayIconKey, typeof Dumbbell> = {
  dumbbell: Dumbbell, zap: Zap, target: Target, flame: Flame, shield: Shield, heart: Heart, moon: Moon, activity: Activity,
};

function subscribeToDate() { return () => undefined; }
function getBrowserDate() {
  const date = new Date();
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 10);
}
function getServerDate(): null { return null; }

export function PersonalSplitOverviewClient({ userId, compact = false }: { userId: UUID; compact?: boolean }) {
  const { language, t } = useLanguage();
  const { mode } = useSplitScheduleMode();
  const [weekDays, setWeekDays] = useState<WeeklyScheduleDayWithDetails[]>([]);
  const [baseDays, setBaseDays] = useState<SplitDayWithDetails[]>([]);
  const [lastCompletedSplitDayId, setLastCompletedSplitDayId] = useState<UUID | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [refreshTick, setRefreshTick] = useState(0);
  const today = useSyncExternalStore(subscribeToDate, getBrowserDate, getServerDate);

  useEffect(() => {
    const onSplitUpdated = () => setRefreshTick((tick) => tick + 1);
    window.addEventListener(STORAGE_KEYS.splitUpdatedEvent, onSplitUpdated);
    return () => window.removeEventListener(STORAGE_KEYS.splitUpdatedEvent, onSplitUpdated);
  }, []);

  useEffect(() => {
    if (!today) return;
    let active = true;
    const load = mode === "rotating"
      ? Promise.all([fetchPersonalSplit(userId), fetchLastCompletedSplitDayId(userId)]).then(
          ([split, lastId]) => {
            if (!active) return;
            setBaseDays(split);
            setLastCompletedSplitDayId(lastId);
            setStatus("ready");
          },
        )
      : fetchEffectiveWeekSchedule(userId, today).then((result) => {
          if (!active) return;
          setWeekDays(result);
          setStatus("ready");
        });

    void load.catch(() => { if (active) setStatus("error"); });
    return () => { active = false; };
  }, [mode, refreshTick, today, userId]);

  const orderedWeekDays = useMemo(() => [...weekDays].sort((a, b) => a.scheduleDate.localeCompare(b.scheduleDate)), [weekDays]);
  const rotation = useMemo(() => resolveRotatingSplit(baseDays, lastCompletedSplitDayId), [baseDays, lastCompletedSplitDayId]);

  const heading = mode === "rotating" ? t("دورة التمرين", "Training cycle") : t("الأسبوع", "This week");

  if (status === "loading") return <div className="h-40 animate-pulse rounded-[22px] border border-white/[0.06] bg-white/[0.035]" />;
  if (status === "error") {
    return (
      <section className="gc-card p-5">
        <p className="gc-eyebrow">{heading}</p>
        <h2 className="mt-1 text-xl font-bold">{t("معرفناش نحمّل جدولك.", "Could not load your split.")}</h2>
        <p className="mt-2 text-sm text-neutral-500">{t("افتح جدولي عشان تجرّب تاني أو تعدّل الخطة.", "Open My Split to retry or edit your plan.")}</p>
        <Link href="/split/personal" className="gc-secondary-button mt-4">{t("افتح جدولي", "Open My Split")} <ArrowLeft className="h-4 w-4 ltr:rotate-180" /></Link>
      </section>
    );
  }

  return (
    <section className={compact ? "gc-home-section" : "gc-card p-4 sm:p-5"}>
      {compact ? (
        <div className="mb-2.5 flex items-center justify-between gap-3 px-1">
          <h2 className="flex items-center gap-1.5 text-base font-black">
            {mode === "rotating" ? <Repeat className="h-4 w-4 text-[var(--accent-strong)]" /> : null}
            {heading}
          </h2>
          <Link href="/split/personal" className="text-xs font-bold text-[var(--accent-strong)]">{t("تعديل", "Edit")}</Link>
        </div>
      ) : (
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="gc-eyebrow">{t("جدولك", "Your split")}</p>
            <h2 className="mt-1 text-xl font-bold">{heading}</h2>
            <p className="mt-1 text-sm text-neutral-500">
              {mode === "rotating"
                ? t("اليوم اللي عليه الدور متعلّم تلقائيًا.", "Your next day is highlighted automatically.")
                : t("أيامك قدامك؛ افتح أي يوم لو محتاج تعدّله.", "Tap any day to adjust your week.")}
            </p>
          </div>
          <Link href="/split/personal" className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-white/[0.08] bg-white/[0.04] text-emerald-200" aria-label={t("عدّل جدولك الشخصي", "Edit your split")}><PencilLine className="h-4 w-4" /></Link>
        </div>
      )}

      {mode === "rotating" ? (
        rotation.items.length === 0 ? (
          <Link href="/split/personal" className="gc-card-interactive flex items-center gap-3 p-4">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-emerald-300/10 text-emerald-300"><Dumbbell className="h-5 w-5" /></span>
            <span className="min-w-0 flex-1">
              <strong className="block text-sm">{t("ظبّط أيام التمرين بتاعتك", "Set up your workout days")}</strong>
              <small className="block text-xs text-neutral-500">{t("ابدأ بـ Day 1 / Day 2 أو خطة جاهزة.", "Start with Day 1 / Day 2 or a ready plan.")}</small>
            </span>
            <ArrowLeft className="h-4 w-4 text-neutral-500 ltr:rotate-180" />
          </Link>
        ) : (
          <div className={`gc-week-strip ${compact ? "" : "mt-4"}`} aria-label={t("ملخص دورة التمرين", "Training cycle overview")}>
            {rotation.items.map(({ dayNumber, day, isUpNext }) => {
              const Icon = ICONS[day.iconKey];
              const label = translateWorkoutLabel(day.displayName, language) || t(`اليوم ${dayNumber}`, `Day ${dayNumber}`);
              return (
                <Link
                  key={day.id}
                  href={`/split/personal?day=${day.weekday}`}
                  className={`gc-week-day-card ${isUpNext ? "gc-week-day-card-active" : ""}`}
                  aria-current={isUpNext ? "step" : undefined}
                >
                  <span className={`block text-[10px] font-black uppercase tracking-wide ${isUpNext ? "text-emerald-200" : "text-neutral-500"}`}>
                    {t(`يوم ${dayNumber}`, `D${dayNumber}`)}
                  </span>
                  <span className="gc-week-day-icon"><Icon className="h-4 w-4" /></span>
                  <span className="mt-1.5 block truncate text-[11px] font-bold text-neutral-200">{label}</span>
                  <span className="mt-1 block text-[9px] font-semibold text-neutral-500">
                    {isUpNext ? t("عليه الدور", "Next") : `${day.exercises.length} ${t("تمارين", "ex")}`}
                  </span>
                </Link>
              );
            })}
          </div>
        )
      ) : (
        <div className={`gc-week-strip ${compact ? "" : "mt-4"}`} aria-label={t("ملخص جدول الأسبوع", "Weekly schedule overview")}>
          {orderedWeekDays.map((day) => {
            const weekday = getWeekdayFromDate(parseISODateOnly(day.scheduleDate));
            const active = day.scheduleDate === today;
            const Icon = ICONS[day.iconKey];
            return (
              <Link key={day.scheduleDate} href={`/split/personal?day=${weekday}`} className={`gc-week-day-card ${active ? "gc-week-day-card-active" : ""}`} aria-current={active ? "date" : undefined}>
                <span className={`block text-[10px] font-black uppercase tracking-wide ${active ? "text-emerald-200" : "text-neutral-500"}`}>{weekdayShortLabel(weekday, language)}</span>
                <span className={`gc-week-day-icon ${day.workoutType === "rest" ? "gc-week-day-icon-rest" : ""}`}><Icon className="h-4 w-4" /></span>
                <span className={`mt-1.5 block truncate text-[11px] font-bold ${day.workoutType === "rest" ? "text-neutral-500" : "text-neutral-200"}`}>{translateWorkoutLabel(day.displayName, language)}</span>
                <span className="mt-1 block text-[9px] font-semibold text-neutral-600">
                  {active ? t("النهارده", "Today") : new Intl.DateTimeFormat(language === "ar" ? "ar-EG" : "en-US", { day: "numeric" }).format(parseISODateOnly(day.scheduleDate))}
                </span>
              </Link>
            );
          })}
        </div>
      )}

      {compact ? null : (
        <Link href="/split/personal" className="mt-4 flex items-center gap-3 rounded-xl border border-white/[0.07] bg-white/[0.025] p-3.5 transition hover:border-emerald-300/25">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-emerald-300/10 text-emerald-200"><CalendarDays className="h-4 w-4" /></span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-bold">{t("عدّل الجدول أو بدّل نظامه", "Edit split or switch mode")}</span>
            <span className="block text-xs text-neutral-500">{t("دوراني (Day 1/2/3) أو أسبوعي", "Rotating (Day 1/2/3) or weekly")}</span>
          </span>
          <ArrowLeft className="h-4 w-4 text-neutral-500 ltr:rotate-180" />
        </Link>
      )}
    </section>
  );
}
