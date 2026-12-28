import { Suspense } from "react";
import { DashboardHeader } from "@/components/layout/DashboardHeader";
import { PageContainer } from "@/components/layout/PageContainer";
import { requireCurrentUser } from "@/features/auth/services/auth.server";
import { SplitManager } from "@/features/splits/components/SplitManager";

export default async function PersonalSplitPage() {
  const user = await requireCurrentUser();
  return (
    <>
      <DashboardHeader title="جدولي" titleEn="My Split" />
      <PageContainer className="pb-8">
        <Suspense fallback={<div className="mt-4 h-72 animate-pulse rounded-[24px] border border-white/[0.06] bg-white/[0.035]" />}>
          <SplitManager userId={user.id} />
        </Suspense>
      </PageContainer>
    </>
  );
}
