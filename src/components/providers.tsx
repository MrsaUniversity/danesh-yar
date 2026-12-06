"use client";

import React, { useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MotionConfig } from "framer-motion";
import { DirectionProvider } from "@/components/ui/direction";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/sonner";
import { NoticeProvider } from "@/core/notices/NoticeContext";

export function AppProviders({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            retry: 2,
          },
        },
      })
  );

  return (
    <DirectionProvider dir="rtl">
      <QueryClientProvider client={queryClient}>
        <MotionConfig reducedMotion="user">
          <TooltipProvider delayDuration={200}>
            <NoticeProvider>
              {children}
              <Toaster dir="rtl" position="top-center" richColors closeButton />
              <div className="dy-eye-shield" aria-hidden="true" />
            </NoticeProvider>
          </TooltipProvider>
        </MotionConfig>
      </QueryClientProvider>
    </DirectionProvider>
  );
}
