import { RegisterForm } from "@/features/auth/components/RegisterForm";
import { getServerI18n } from "@/lib/localization/server";

export default async function RegisterPage() {
  const { t } = await getServerI18n();
  return (
    <div>
      <p className="gc-eyebrow">{t("ابدأ تمرينك", "Start training")}</p>
      <h1 className="mt-2 text-3xl font-bold tracking-[-0.04em]">{t("اعمل حسابك على OVRLD.", "Create your OVRLD account.")}</h1>
      <p className="mb-7 mt-2 text-sm leading-6 text-neutral-400">{t("سجّل تمرينك وتابع تقدمك وبياناتك في مكان واحد.", "Log your workouts and track your progress in one place.")}</p>
      <RegisterForm />
    </div>
  );
}
