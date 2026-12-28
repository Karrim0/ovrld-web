"use client";

import Link from "next/link";
import { useLanguage } from "@/contexts/language-context";

export default function NotFound() {
  const { t } = useLanguage();
  return (
    <main className="grid min-h-dvh place-items-center p-6 text-center">
      <div>
        <p className="gc-eyebrow">404</p>
        <h1 className="mt-2 text-2xl font-black">{t("الصفحة دي مش موجودة", "Page not found")}</h1>
        <p className="mt-2 text-sm text-neutral-500">{t("تأكد من الرابط أو ارجع للرئيسية.", "Check the link or head back home.")}</p>
        <Link href="/dashboard" className="gc-primary-button mt-5">{t("ارجع للرئيسية", "Back to Home")}</Link>
      </div>
    </main>
  );
}
