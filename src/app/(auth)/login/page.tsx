import { LoginForm } from "@/features/auth/components/LoginForm";
import { getServerI18n } from "@/lib/localization/server";

export default async function LoginPage() {
  const { t } = await getServerI18n();
  return (
    <div>
      <p className="gc-eyebrow">{t("أهلاً برجوعك", "Welcome back")}</p>
      <h1 className="mt-2 text-3xl font-bold tracking-[-0.04em]">{t("سجّل دخول وابدأ تمرينك.", "Sign in and start training.")}</h1>
      <p className="mb-7 mt-2 text-sm leading-6 text-neutral-400">{t("جدولك وتمرينتك وتقدمك مستنيينك.", "Your plan, workout, and progress are waiting.")}</p>
      <LoginForm />
    </div>
  );
}
