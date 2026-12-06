"use client";

import React from "react";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import { SectionDispatcher } from "@/components/sections/SectionDispatcher";
import { Skeleton } from "@/components/ui/skeleton";

const TradeLawApp = dynamic(
  () => import("@/components/girl-apps/TradeLawApp").then((m) => m.TradeLawApp),
  { loading: () => <Skeleton className="h-96 w-full rounded-2xl" /> }
);

const OilDisputesApp = dynamic(
  () => import("@/components/girl-apps/OilDisputesApp").then((m) => m.OilDisputesApp),
  { loading: () => <Skeleton className="h-96 w-full rounded-2xl" /> }
);

export function GirlSectionRunner({ section }: { section: string }) {
  const searchParams = useSearchParams();
  const tab = searchParams.get("tab") ?? "parallel";

  return (
    <SectionDispatcher
      panel="girl"
      section={section}
      renderGirlModule={(slug) =>
        slug === "trade-law" ? <TradeLawApp initialTab={tab} /> : <OilDisputesApp />
      }
    />
  );
}
