"use client";

import Link from "next/link";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useLanguage } from "@/contexts/language-context";
import { getLocalizedErrorMessage } from "@/lib/localization";
import { forgotPasswordSchema, type ForgotPasswordInput } from "../schemas/forgot-password.schema";
import { sendPasswordResetEmail } from "../services/auth.service";
import { AuthSubmitMessage } from "./AuthSubmitMessage";

export interface ForgotPasswordFormProps {
  onSubmit?: (data: ForgotPasswordInput) => Promise<void> | void;
}

export function ForgotPasswordForm({ onSubmit }: ForgotPasswordFormProps) {
  const { language, t } = useLanguage();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordInput>({ resolver: zodResolver(forgotPasswordSchema) });

  async function submit(data: ForgotPasswordInput) {
    setSubmitError(null);
    setSuccessMessage(null);

    try {
      if (onSubmit) {
        await onSubmit(data);
        return;
      }

      const { error } = await sendPasswordResetEmail(data);
      if (error) throw error;

      setSuccessMessage(t("لو الإيميل ده عليه حساب، بعتنالك لينك تغيير الباسورد.", "If an account exists for this email, we sent a password reset link."));
    } catch (error) {
      setSubmitError(getLocalizedErrorMessage(error, language, "معرفناش نبعت لينك تغيير الباسورد.", "Could not send password reset link."));
    }
  }

  return (
    <form onSubmit={handleSubmit(submit)} className="flex flex-col gap-4" noValidate>
      <div>
        <label htmlFor="email" className="mb-1.5 block text-sm font-bold text-neutral-300">
          {t("الإيميل", "Email")}
        </label>
        <input id="email" type="email" autoComplete="email" className="gc-input" {...register("email")} />
        {errors.email?.message ? (
          <p className="mt-1.5 text-xs font-semibold text-red-400">
            {getLocalizedErrorMessage(errors.email.message, language, errors.email.message, "Enter a valid email address.")}
          </p>
        ) : null}
      </div>

      <AuthSubmitMessage message={submitError} />
      <AuthSubmitMessage message={successMessage} tone="success" />

      <button type="submit" disabled={isSubmitting} className="gc-primary-button mt-1 w-full disabled:cursor-not-allowed disabled:opacity-50">
        {isSubmitting ? t("بنبعت…", "Sending…") : t("ابعت لينك التغيير", "Send reset link")}
      </button>

      <Link href="/login" className="text-sm font-bold text-neutral-400 transition hover:text-emerald-300">
        {t("ارجع لتسجيل الدخول", "Back to sign in")}
      </Link>
    </form>
  );
}
