"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2, MailCheck, RotateCw } from "lucide-react";
import { useLanguage } from "@/contexts/language-context";
import { getLocalizedErrorMessage } from "@/lib/localization";
import { registerSchema, type RegisterInput } from "../schemas/register.schema";
import { resendSignUpEmail, signUpWithPassword } from "../services/auth.service";
import { AuthSubmitMessage } from "./AuthSubmitMessage";
import { GoogleSignInButton } from "./GoogleSignInButton";

export interface RegisterFormProps {
  onSubmit?: (data: RegisterInput) => Promise<void> | void;
}

export function RegisterForm({ onSubmit }: RegisterFormProps) {
  const router = useRouter();
  const { language, t } = useLanguage();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [createdEmail, setCreatedEmail] = useState<string | null>(null);
  const [isResending, setIsResending] = useState(false);
  const [resendMessage, setResendMessage] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<RegisterInput>({ resolver: zodResolver(registerSchema) });

  async function submit(data: RegisterInput) {
    setSubmitError(null);
    setResendMessage(null);

    try {
      if (onSubmit) {
        await onSubmit(data);
        return;
      }

      const { data: authData, error } = await signUpWithPassword(data);
      if (error) throw error;

      if (!authData.user) {
        throw new Error(t("الحساب متعملش بشكل صحيح. جرّب تاني.", "Could not create your account properly. Please try again."));
      }

      if (authData.user.identities?.length === 0) {
        throw new Error(t("الإيميل ده مسجل قبل كده. اعمل تسجيل دخول أو غيّر الباسورد.", "This email is already registered. Sign in or reset your password."));
      }

      if (authData.session) {
        router.replace("/onboarding");
        router.refresh();
        return;
      }

      setCreatedEmail(data.email.trim().toLowerCase());
      reset();
    } catch (error) {
      setSubmitError(getLocalizedErrorMessage(error, language, "معرفناش نعمل الحساب.", "Could not create account."));
    }
  }

  async function resend() {
    if (!createdEmail) return;
    setIsResending(true);
    setSubmitError(null);
    setResendMessage(null);

    try {
      const { error } = await resendSignUpEmail(createdEmail);
      if (error) throw error;
      setResendMessage(t("بعتنالك إيميل تأكيد جديد. شوف السبام لو موصلش.", "We sent a new confirmation email. Check your spam folder if you don't see it."));
    } catch (error) {
      setSubmitError(getLocalizedErrorMessage(error, language, "معرفناش نعيد إرسال الإيميل.", "Could not resend confirmation email."));
    } finally {
      setIsResending(false);
    }
  }

  if (createdEmail) {
    return (
      <section className="gc-card space-y-5 p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-emerald-300/15 text-emerald-200">
            <MailCheck className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-lg font-bold">{t("أكد إيميلك", "Confirm your email")}</h2>
            <p className="mt-1 text-sm leading-6 text-neutral-400">
              {t("عملنالك حساب على", "We created an account for")} <strong>{createdEmail}</strong>.{" "}
              {t("افتح الإيميل اللي جالك من OVRLD، وبعدها ارجع وسجّل دخول.", "Open the email from OVRLD, then come back and sign in.")}
            </p>
          </div>
        </div>

        <div className="rounded-xl border border-emerald-300/15 bg-emerald-300/[0.06] p-3 text-sm text-neutral-300">
          <p className="flex items-center gap-2 font-semibold">
            <CheckCircle2 className="h-4 w-4 text-emerald-200" />
            {t("لينك التأكيد هيرجّعك لـ OVRLD مباشرة.", "The confirmation link will bring you right back to OVRLD.")}
          </p>
        </div>

        <AuthSubmitMessage message={submitError} />
        <AuthSubmitMessage message={resendMessage} tone="success" />

        <button type="button" onClick={() => void resend()} disabled={isResending} className="gc-secondary-button w-full disabled:opacity-50">
          <RotateCw className={`h-4 w-4 ${isResending ? "animate-spin" : ""}`} />
          {isResending ? t("بنبعت…", "Sending…") : t("ابعت إيميل التأكيد تاني", "Resend confirmation email")}
        </button>
        <Link href="/login" className="gc-primary-button w-full">{t("روح لتسجيل الدخول", "Go to sign in")}</Link>
      </section>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <GoogleSignInButton
        nextPath="/dashboard"
        disabled={isSubmitting}
        onError={setSubmitError}
      />

      <div className="flex items-center gap-3 text-xs font-bold text-[var(--muted)]" aria-hidden="true">
        <span className="h-px flex-1 bg-[var(--border)]" />
        <span>{t("أو بالإيميل", "or with email")}</span>
        <span className="h-px flex-1 bg-[var(--border)]" />
      </div>

      <form onSubmit={handleSubmit(submit)} className="flex flex-col gap-4" noValidate>
      <div>
        <label htmlFor="displayName" className="mb-1.5 block text-sm font-bold text-[var(--muted-strong)]">{t("الاسم", "Name")}</label>
        <input id="displayName" autoComplete="name" className="gc-input" {...register("displayName")} />
        {errors.displayName?.message ? (
          <p className="mt-1.5 text-xs font-semibold text-red-600 dark:text-red-400">
            {getLocalizedErrorMessage(errors.displayName.message, language, errors.displayName.message, "Enter a valid name (at least 2 characters).")}
          </p>
        ) : null}
      </div>
      <div>
        <label htmlFor="email" className="mb-1.5 block text-sm font-bold text-[var(--muted-strong)]">{t("الإيميل", "Email")}</label>
        <input id="email" type="email" autoComplete="email" className="gc-input" {...register("email")} />
        {errors.email?.message ? (
          <p className="mt-1.5 text-xs font-semibold text-red-600 dark:text-red-400">
            {getLocalizedErrorMessage(errors.email.message, language, errors.email.message, "Enter a valid email address.")}
          </p>
        ) : null}
      </div>
      <div>
        <label htmlFor="password" className="mb-1.5 block text-sm font-bold text-[var(--muted-strong)]">{t("الباسورد", "Password")}</label>
        <input id="password" type="password" autoComplete="new-password" className="gc-input" {...register("password")} />
        {errors.password?.message ? (
          <p className="mt-1.5 text-xs font-semibold text-red-600 dark:text-red-400">
            {getLocalizedErrorMessage(errors.password.message, language, errors.password.message, "Password must be at least 8 characters.")}
          </p>
        ) : null}
      </div>
      <div>
        <label htmlFor="confirmPassword" className="mb-1.5 block text-sm font-bold text-[var(--muted-strong)]">{t("أكد الباسورد", "Confirm password")}</label>
        <input id="confirmPassword" type="password" autoComplete="new-password" className="gc-input" {...register("confirmPassword")} />
        {errors.confirmPassword?.message ? (
          <p className="mt-1.5 text-xs font-semibold text-red-600 dark:text-red-400">
            {getLocalizedErrorMessage(errors.confirmPassword.message, language, errors.confirmPassword.message, "Passwords do not match.")}
          </p>
        ) : null}
      </div>

      <AuthSubmitMessage message={submitError} />

      <button type="submit" disabled={isSubmitting} className="gc-primary-button mt-1 w-full disabled:cursor-not-allowed disabled:opacity-50">
        {isSubmitting ? t("بنعمل الحساب…", "Creating account…") : t("اعمل حساب", "Create account")}
      </button>

      <p className="text-sm text-[var(--muted)]">
        {t("عندك حساب بالفعل؟", "Already have an account?")}{" "}
        <Link href="/login" className="font-semibold text-[var(--foreground)] transition hover:text-[var(--accent-strong)]">{t("سجّل دخول", "Sign in")}</Link>
      </p>
      </form>
    </div>
  );
}
