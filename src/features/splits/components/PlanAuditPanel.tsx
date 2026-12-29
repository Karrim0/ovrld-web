"use client";

import { useEffect, useState } from "react";
import { CircleAlert, ScanSearch, Sparkles, Target } from "lucide-react";
import { useLanguage } from "@/contexts/language-context";
import { getLocalizedErrorMessage, muscleLabel } from "@/lib/localization";
import type { UUID } from "@/types";
import { fetchPlanAudit, type PlanAuditResult } from "../services/plan-audit.service";

const ALIGNMENT = {
  good: {
    ar: "الخطة شكلها متماسك",
    en: "Plan looks well-balanced",
    detailAr: "التغطية الأساسية موجودة ومفيش فجوة كبيرة ظاهرة من تركيب الجدول.",
    detailEn: "Core muscle coverage is solid with no major structural gaps.",
  },
  partial: {
    ar: "الخطة محتاجة نظرة",
    en: "Plan could use a quick look",
    detailAr: "في شوية توزيع أو تغطية يستاهلوا مراجعة، من غير ما نفترض إن الخطة غلط.",
    detailEn: "Some distribution or coverage areas are worth reviewing.",
  },
  needs_work: {
    ar: "في فجوات واضحة",
    en: "Clear coverage gaps",
    detailAr: "الجدول الحالي سايب كذا منطقة كبيرة برا الصورة أو لسه ناقص تمارين.",
    detailEn: "Your plan leaves several major muscle groups under-covered.",
  },
  not_enough_data: {
    ar: "كمّل الجدول الأول",
    en: "Finish building your plan first",
    detailAr: "التدقيق محتاج أيام تمرين وتمارين محفوظة عشان يقول حاجة مفيدة.",
    detailEn: "Add workout days and exercises to run a meaningful analysis.",
  },
} as const;

export function PlanAuditPanel({ userId, revision }: { userId: UUID; revision?: string }) {
  const { language, ar, t } = useLanguage();
  const [data, setData] = useState<PlanAuditResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void fetchPlanAudit(userId, language)
      .then((next) => {
        if (!active) return;
        setData(next);
        setError(null);
      })
      .catch((caught) => {
        if (active) setError(getLocalizedErrorMessage(caught, language, "معرفناش نراجع الجدول دلوقتي.", "Could not analyze plan right now."));
      });
    return () => { active = false; };
  }, [language, revision, userId]);

  if (error) return <section className="gc-card p-4"><p className="text-sm text-neutral-500">{error}</p></section>;
  if (!data) return <section className="h-44 animate-pulse rounded-[24px] border border-white/[0.06] bg-white/[0.035]" />;

  const meta = ALIGNMENT[data.alignment];
  const visibleMuscles = data.muscles.filter((item) => item.weightedSets > 0).slice(0, 8);
  const maxLoad = Math.max(1, ...visibleMuscles.map((item) => item.weightedSets));

  return (
    <section className="gc-card overflow-hidden">
      <div className="p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-emerald-300/10 text-emerald-200"><ScanSearch className="h-5 w-5" /></span>
          <div className="min-w-0 flex-1">
            <p className="gc-eyebrow">{t("تحليل الخطة", "Plan Audit")}</p>
            <h3 className="mt-1 text-lg font-black">{ar ? meta.ar : meta.en}</h3>
            <p className="mt-1 text-xs leading-5 text-neutral-500">{ar ? meta.detailAr : meta.detailEn}</p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-4 gap-2">
          <div className="gc-stat"><strong>{data.trainingDays}</strong><span className="mt-1 block text-[9px] font-bold text-neutral-600">{t("أيام", "Days")}</span></div>
          <div className="gc-stat"><strong>{data.plannedSets}</strong><span className="mt-1 block text-[9px] font-bold text-neutral-600">{t("سِتات", "Sets")}</span></div>
          <div className="gc-stat"><strong>{data.avgMinutesPerSession > 0 ? `~${data.avgMinutesPerSession}${t("د", "m")}` : "—"}</strong><span className="mt-1 block text-[9px] font-bold text-neutral-600">{t("متوسط الجلسة", "Avg session")}</span></div>
          <div className="gc-stat"><strong>{data.coveredMuscles}/10</strong><span className="mt-1 block text-[9px] font-bold text-neutral-600">{t("تغطية", "Coverage")}</span></div>
        </div>

        {(data.upperSharePct > 0 || data.lowerSharePct > 0) ? (
          <div className="mt-3 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
            <div className="flex items-center justify-between text-[11px] font-bold">
              <span className="text-sky-300">{t(`علوي ${data.upperSharePct}%`, `Upper ${data.upperSharePct}%`)}</span>
              <span className="text-emerald-300">{t(`سفلي ${data.lowerSharePct}%`, `Lower ${data.lowerSharePct}%`)}</span>
            </div>
            <div className="mt-1.5 flex h-2 overflow-hidden rounded-full bg-white/[0.05]">
              <div className="h-full bg-sky-400/75" style={{ width: `${data.upperSharePct}%` }} />
              <div className="h-full bg-emerald-400/75" style={{ width: `${data.lowerSharePct}%` }} />
            </div>
          </div>
        ) : null}
      </div>

      {visibleMuscles.length > 0 ? (
        <div className="border-t border-white/[0.06] p-4 sm:p-5">
          <div className="flex items-center justify-between gap-3">
            <div><p className="gc-eyebrow">{t("خريطة الخطة", "Volume map")}</p><h4 className="mt-1 font-bold">{t("فين السِتات رايحة؟", "Where are sets going?")}</h4></div>
            <Target className="h-4 w-4 text-neutral-600" />
          </div>
          <div className="mt-4 space-y-2.5">
            {visibleMuscles.map((item) => (
              <div key={item.muscle} className="grid grid-cols-[78px_1fr_auto] items-center gap-2 text-xs">
                <span className="truncate font-bold text-neutral-400">{muscleLabel(item.muscle, language)}</span>
                <span className="h-2 overflow-hidden rounded-full bg-white/[0.05]"><span className="block h-full rounded-full bg-emerald-300/70" style={{ width: `${Math.max(7, (item.weightedSets / maxLoad) * 100)}%` }} /></span>
                <span className="min-w-[4.5rem] text-end text-[10px] font-bold tabular-nums text-neutral-500">
                  {item.directSets} {t("سِت", "sets")} · {item.exposureDays}×
                </span>
              </div>
            ))}
          </div>
          <p className="mt-3 text-[10px] leading-5 text-neutral-600">
            {t("الخريطة تقريبية: السِت الأساسي بيتحسب كامل، والعضلات المساعدة بوزن أقل.", "Approximate map: primary sets count fully, secondary muscles count partially.")}
          </p>
        </div>
      ) : null}

      <div className="border-t border-white/[0.06] p-4 sm:p-5">
        <div className="space-y-2">
          {data.insights.map((insight) => (
            <div key={insight.id} className="flex items-start gap-3 rounded-2xl bg-white/[0.025] p-3">
              <span className={`mt-0.5 ${insight.tone === "watch" ? "text-amber-200" : "text-emerald-200"}`}>
                {insight.tone === "positive" ? <Sparkles className="h-4 w-4" /> : <CircleAlert className="h-4 w-4" />}
              </span>
              <div><p className="text-sm font-bold">{insight.title}</p><p className="mt-1 text-[11px] leading-5 text-neutral-600">{insight.detail}</p></div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
