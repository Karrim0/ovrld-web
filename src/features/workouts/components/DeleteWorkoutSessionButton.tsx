"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Trash2, X } from "lucide-react";
import { useLanguage } from "@/contexts/language-context";
import { getLocalizedErrorMessage } from "@/lib/localization";
import type { UUID } from "@/types";
import { deleteCompletedWorkoutSession } from "../services/workout-session.service";

export function DeleteWorkoutSessionButton({ sessionId }: { sessionId: UUID }) {
  const router = useRouter();
  const { language, t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function confirmDelete() {
    setIsDeleting(true);
    setError(null);
    try {
      await deleteCompletedWorkoutSession(sessionId);
      router.replace("/workout/history?deleted=1");
      router.refresh();
    } catch (caught) {
      setError(getLocalizedErrorMessage(caught, language, "معرفناش نمسح التمرينة.", "Could not delete workout."));
      setIsDeleting(false);
    }
  }

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="gc-danger-button w-full sm:w-auto">
        <Trash2 className="h-4 w-4" /> {t("امسح التمرينة", "Delete workout")}
      </button>

      {open ? (
        <div className="fixed inset-0 z-[80] grid place-items-end bg-black/70 p-3 backdrop-blur-sm sm:place-items-center" role="presentation">
          <section role="dialog" aria-modal="true" aria-labelledby="delete-workout-title" className="gc-modal-card w-full max-w-md rounded-[22px] p-5">
            <div className="flex items-start gap-3">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-red-400/10 text-red-300"><AlertTriangle className="h-5 w-5" /></span>
              <div className="min-w-0 flex-1">
                <h2 id="delete-workout-title" className="text-lg font-bold">{t("تمسح التمرينة دي؟", "Delete this workout?")}</h2>
                <p className="mt-1 text-sm leading-6 text-neutral-400">
                  {t("ده هيمسح التمرينة وسِتاتها وتأثيرها على الإحصائيات والأرقام والالتزام. مينفعش ترجعها.", "This permanently removes the workout, sets, and their effect on stats and records.")}
                </p>
              </div>
              <button type="button" onClick={() => setOpen(false)} disabled={isDeleting} className="grid h-9 w-9 place-items-center rounded-full text-neutral-400 hover:bg-white/5" aria-label={t("قفل", "Close")}><X className="h-4 w-4" /></button>
            </div>

            {error ? <p className="mt-4 rounded-xl border border-red-400/20 bg-red-400/10 p-3 text-sm text-red-300">{error}</p> : null}

            <div className="mt-5 grid grid-cols-2 gap-3">
              <button type="button" onClick={() => setOpen(false)} disabled={isDeleting} className="gc-secondary-button">{t("سيب التمرينة", "Keep it")}</button>
              <button type="button" onClick={() => void confirmDelete()} disabled={isDeleting} className="gc-danger-button">
                <Trash2 className="h-4 w-4" /> {isDeleting ? t("بنمسح…", "Deleting…") : t("امسح", "Delete")}
              </button>
            </div>
          </section>
        </div>
      ) : null}
    </>
  );
}
