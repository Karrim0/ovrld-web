import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

function getSafeNextPath(value: string | null): string {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) {
    return "/dashboard";
  }
  if (value.startsWith("/login") || value.startsWith("/register")) {
    return "/dashboard";
  }
  return value;
}

function getAllowedHosts(requestUrl: URL): Set<string> {
  const allowed = new Set<string>([requestUrl.host.toLowerCase()]);
  const configuredAppUrl = process.env.NEXT_PUBLIC_APP_URL;
  if (configuredAppUrl) {
    try {
      allowed.add(new URL(configuredAppUrl).host.toLowerCase());
    } catch {
      // Ignore malformed env var; fall back to request host only.
    }
  }
  return allowed;
}

function getRequestOrigin(request: Request): string {
  const requestUrl = new URL(request.url);
  const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const forwardedProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() ?? "https";

  if (forwardedHost && getAllowedHosts(requestUrl).has(forwardedHost.toLowerCase())) {
    const protocol = forwardedProto === "http" ? "http" : "https";
    return `${protocol}://${forwardedHost}`;
  }

  return requestUrl.origin;
}

function pickMetadataString(metadata: Record<string, unknown>, keys: string[]): string | null {
  for (const key of keys) {
    const value = metadata[key];
    if (typeof value === "string" && value.trim().length > 0) {
      return value.trim();
    }
  }
  return null;
}

function isSafeAvatarUrl(value: string | null): value is string {
  if (!value) return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export async function GET(request: Request) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get("code");
  const oauthError = requestUrl.searchParams.get("error");
  const next = getSafeNextPath(requestUrl.searchParams.get("next"));
  const origin = getRequestOrigin(request);

  if (oauthError) {
    const loginUrl = new URL("/login", `${origin}/`);
    loginUrl.searchParams.set(
      "error",
      oauthError === "access_denied"
        ? "اتلغى تسجيل الدخول بجوجل. تقدر تجرب تاني."
        : "معرفناش نأكد الطلب. ممكن يكون اللينك انتهت صلاحيته.",
    );
    return NextResponse.redirect(loginUrl);
  }

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);

    if (!error) {
      if (next === "/update-password") {
        return NextResponse.redirect(new URL(next, `${origin}/`));
      }

      const { data: userData } = await supabase.auth.getUser();
      const user = userData.user;

      if (user) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("display_name, avatar_url, onboarding_completed_at")
          .eq("id", user.id)
          .maybeSingle();

        const metadata = (user.user_metadata ?? {}) as Record<string, unknown>;
        const googleName = pickMetadataString(metadata, ["full_name", "name"]);
        const googleAvatar = pickMetadataString(metadata, ["avatar_url", "picture"]);
        const emailPrefix = user.email?.split("@")[0]?.trim().toLowerCase() ?? "";
        const currentName = profile?.display_name?.trim() ?? "";

        const updates: { display_name?: string; avatar_url?: string } = {};

        if (
          googleName &&
          (!currentName ||
            currentName.toLowerCase() === "athlete" ||
            (emailPrefix.length > 0 && currentName.toLowerCase() === emailPrefix))
        ) {
          updates.display_name = googleName.slice(0, 40);
        }

        if (!profile?.avatar_url && isSafeAvatarUrl(googleAvatar)) {
          updates.avatar_url = googleAvatar;
        }

        if (profile && Object.keys(updates).length > 0) {
          await supabase.from("profiles").update(updates).eq("id", user.id);
        }

        const destination = !profile?.onboarding_completed_at ? "/onboarding" : next;
        return NextResponse.redirect(new URL(destination, `${origin}/`));
      }

      return NextResponse.redirect(new URL(next, `${origin}/`));
    }
  }

  const loginUrl = new URL("/login", `${origin}/`);
  loginUrl.searchParams.set("error", "معرفناش نأكد الطلب. ممكن يكون اللينك انتهت صلاحيته.");
  return NextResponse.redirect(loginUrl);
}
