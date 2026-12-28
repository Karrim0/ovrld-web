import { ForgotPasswordForm } from "@/features/auth/components/ForgotPasswordForm";
import { getServerI18n } from "@/lib/localization/server";

export default async function ForgotPasswordPage() {
  const { t } = await getServerI18n();
  return (
    <div>
      <p className="gc-eyebrow">{t("استرجاع الحساب", "Account recovery")}</p>
      <h1 className="mt-2 text-3xl font-bold tracking-[-0.04em]">{t("غيّر الباسورد بتاعك.", "Reset your password.")}</h1>
      <p className="mb-7 mt-2 text-sm leading-6 text-neutral-400">{t("هنبعتلك لينك آمن على الإيميل عشان تغيّر الباسورد.", "We'll send a secure link to your email so you can reset your password.")}</p>
      <ForgotPasswordForm />
    </div>
  );
}
