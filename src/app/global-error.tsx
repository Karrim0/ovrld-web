"use client";

import { ErrorState } from "@/components/feedback/ErrorState";
import { useLanguage } from "@/contexts/language-context";

export default function GlobalError({ error, reset }: { error: Error; reset: () => void }) {
  const { t } = useLanguage();
  return (
    <html>
      <body>
        <main className="grid min-h-dvh place-items-center p-6">
          <ErrorState
            title={t("حصلت مشكلة في التطبيق", "Something went wrong")}
            message={error.message || t("جرّب تحمل الصفحة تاني.", "Try reloading the page.")}
            onRetry={reset}
          />
        </main>
      </body>
    </html>
  );
}
