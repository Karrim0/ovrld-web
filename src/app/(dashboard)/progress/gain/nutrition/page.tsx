import { DashboardHeader } from "@/components/layout/DashboardHeader";
import { PageContainer } from "@/components/layout/PageContainer";
import { requireCurrentUser } from "@/features/auth/services/auth.server";
import { GainNutritionPageClient } from "@/features/gain-mode/components/GainNutritionPageClient";
import { ProgressTabs } from "@/features/progress/components/ProgressTabs";

export default async function GainNutritionPage() {
  const user = await requireCurrentUser();
  return (
    <>
      <DashboardHeader title="الأكل والتغذية" titleEn="Food & nutrition" />
      <PageContainer className="pb-8">
        <div className="sticky top-[66px] z-20 mt-3"><ProgressTabs active="nutrition" /></div>
        <GainNutritionPageClient userId={user.id} />
      </PageContainer>
    </>
  );
}
