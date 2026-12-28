import { DashboardHeader } from "@/components/layout/DashboardHeader";
import { PageContainer } from "@/components/layout/PageContainer";
import { requireCurrentUser } from "@/features/auth/services/auth.server";
import { GainReviewClient } from "@/features/gain-mode/components/GainReviewClient";

export default async function GainReviewPage() {
  const user = await requireCurrentUser();
  return (
    <>
      <DashboardHeader title="المراجعة" titleEn="Adaptive review" showBackButton />
      <PageContainer><GainReviewClient userId={user.id} /></PageContainer>
    </>
  );
}
