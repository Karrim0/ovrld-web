import { DashboardHeader } from "@/components/layout/DashboardHeader";
import { PageContainer } from "@/components/layout/PageContainer";
import { requireCurrentUser } from "@/features/auth/services/auth.server";
import { createClient } from "@/lib/supabase/server";
import { PersonalSplitOverviewClient } from "@/features/dashboard/components/PersonalSplitOverviewClient";
import { HomeLogDataAction } from "@/features/dashboard/components/HomeLogDataAction";
import { GainModeHomeCard } from "@/features/gain-mode/components/GainModeHomeCard";
import { BebaSplitPromptModal } from "@/features/splits/components/BebaSplitPromptModal";
import { TodaysWorkoutClient } from "@/features/workouts/components/TodaysWorkoutClient";
import { getServerI18n } from "@/lib/localization/server";

export default async function DashboardPage() {
  const user = await requireCurrentUser();
  const [supabase, { ar }] = await Promise.all([createClient(), getServerI18n()]);
  const { data: profile } = await supabase
    .from("profiles")
    .select("display_name")
    .eq("id", user.id)
    .maybeSingle();

  const displayName = profile?.display_name ?? (ar ? "لاعب" : "Athlete");

  return (
    <>
      <DashboardHeader title={`أهلاً، ${displayName}`} titleEn={`Hi, ${displayName}`} />
      <PageContainer className="space-y-5 pb-8 pt-4">
        <TodaysWorkoutClient userId={user.id} compact />
        <HomeLogDataAction userId={user.id} compact />
        <GainModeHomeCard userId={user.id} />
        <PersonalSplitOverviewClient userId={user.id} compact />
      </PageContainer>
      <BebaSplitPromptModal userId={user.id} />
    </>
  );
}
