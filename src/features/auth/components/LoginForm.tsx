"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useLanguage } from "@/contexts/language-context";
import { getLocalizedErrorMessage } from "@/lib/localization";
import { loginSchema, type LoginInput } from "../schemas/login.schema";
import { signInWithPassword } from "../services/auth.service";
import { resolvePostAuthDestination } from "@/features/onboarding/services/onboarding.service";
import { AuthSubmitMessage } from "./AuthSubmitMessage";

export interface LoginFormProps {
  onSubmit?: (data: LoginInput) => Promise<void> | void;
}

function getSafeLoginDestination(value: string | null): string | null {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return null;
  if (value.startsWith("/login") || value.startsWith("/register")) return null;
  return value;
}

export function LoginForm({ onSubmit }: LoginFormProps) {
  const router = useRouter();
  const { language, t } = useLanguage();
  const searchParams = useSearchParams();
  const [submitError, setSubmitError] = useState<string | null>(searchParams.get("error"));
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({ resolver: zodResolver(loginSchema) });

  async function submit(data: LoginInput) {
    setSubmitError(null);

    try {
      if (onSubmit) {
        await onSubmit(data);
        return;
      }

      const { data: authData, error } = await signInWithPassword(data);
      if (error) throw error;
      if (!authData.user) {
        throw new Error(t("تسجيل الدخول تم بس الجلسة مش موجودة. جرّب تاني.", "Sign-in succeeded but no session was returned. Please try again."));
      }

      const requestedDestination = getSafeLoginDestination(searchParams.get("next"));
      const destination = requestedDestination ?? await resolvePostAuthDestination(authData.user.id);
      router.replace(destination);
      router.refresh();
    } catch (error) {
      setSubmitError(getLocalizedErrorMessage(error, language, "مش قادرين نسجّلك دخول دلوقتي. جرّب تاني.", "Could not sign you in right now. Please try again."));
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
      <div>
        <label htmlFor="password" className="mb-1.5 block text-sm font-bold text-neutral-300">
          {t("الباسورد", "Password")}
        </label>
        <input id="password" type="password" autoComplete="current-password" className="gc-input" {...register("password")} />
        {errors.password?.message ? (
          <p className="mt-1.5 text-xs font-semibold text-red-400">
            {getLocalizedErrorMessage(errors.password.message, language, errors.password.message, "Enter your password.")}
          </p>
        ) : null}
      </div>

      <AuthSubmitMessage message={submitError} />

      <button type="submit" disabled={isSubmitting} className="gc-primary-button mt-1 w-full disabled:cursor-not-allowed disabled:opacity-50">
        {isSubmitting ? t("بنسجّل دخول…", "Signing in…") : t("سجّل دخول", "Sign in")}
      </button>

      <div className="flex justify-between gap-3 text-sm font-semibold text-neutral-400">
        <Link href="/forgot-password" className="transition hover:text-emerald-300">
          {t("نسيت الباسورد؟", "Forgot password?")}
        </Link>
        <Link href="/register" className="transition hover:text-emerald-300">
          {t("اعمل حساب", "Create account")}
        </Link>
      </div>
    </form>
  );
}
