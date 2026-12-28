"use client";

import Link from "next/link";
import { useLanguage } from "@/contexts/language-context";
import { cn } from "@/lib/utils/cn";

export function ProgressTabs({ active }: { active: "training" | "body" }) {
  const { t } = useLanguage();
  return (
    <nav className="gc-segmented" aria-label={t("نوع التقدم", "Progress view")}>
      <Link href="/progress" aria-current={active === "training" ? "page" : undefined} className={cn("gc-segmented-item", active === "training" && "gc-segmented-item-active")}>{t("التمرين", "Training")}</Link>
      <Link href="/progress/body" aria-current={active === "body" ? "page" : undefined} className={cn("gc-segmented-item", active === "body" && "gc-segmented-item-active")}>{t("الجسم", "Body")}</Link>
    </nav>
  );
}
