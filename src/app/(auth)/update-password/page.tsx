import { UpdatePasswordForm } from "@/features/auth/components/UpdatePasswordForm";
import { getServerI18n } from "@/lib/localization/server";

export default async function UpdatePasswordPage() {
  const { t } = await getServerI18n();
  return (
    <div>
      <p className="gc-eyebrow">{t("فاضل خطوة", "One last step")}</p>
      <h1 className="mt-2 text-3xl font-bold tracking-[-0.04em]">{t("اختار باسورد جديد.", "Choose a new password.")}</h1>
      <p className="mb-7 mt-2 text-sm leading-6 text-neutral-400">{t("اختار باسورد قوي ومختلف لحسابك.", "Pick a strong, unique password for your account.")}</p>
      <UpdatePasswordForm />
    </div>
  );
}
