import React, { Suspense } from "react";
import { SectionDispatcher } from "@/components/sections/SectionDispatcher";
import { Skeleton } from "@/components/ui/skeleton";

export default async function GirlSectionPage({
  params,
}: {
  params: Promise<{ section: string }>;
}) {
  const { section } = await params;
  return (
    <Suspense fallback={<Skeleton className="h-64 w-full rounded-2xl" />}>
      <SectionDispatcher panel="girl" section={section} />
    </Suspense>
  );
}
