"use client";

import { ErrorState } from "@/components/feedback/ErrorState";
import { useLanguage } from "@/contexts/language-context";

export default function AppError({ error, reset }: { error: Error; reset: () => void }) {
  const { t } = useLanguage();
  return (
    <main className="grid min-h-[70dvh] place-items-center p-6">
      <ErrorState
        title={t("حصلت مشكلة غير متوقعة", "Unexpected error")}
        message={error.message || t("جرّب تاني بعد ثانية.", "Please try again in a moment.")}
        onRetry={reset}
      />
    </main>
  );
}
