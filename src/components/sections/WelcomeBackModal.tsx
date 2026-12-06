"use client";

import React, { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { usePanelStore } from "@/core/storage/store";
import { toIsoDateKey } from "@/core/utils/jalali";
import { getThemeConfig, type PanelType } from "@/themes";
import { PreviewDigestContent } from "./PreviewSection";

export function WelcomeBackModal({ panel }: { panel: PanelType }) {
  const theme = getThemeConfig(panel);
  const hydrated = usePanelStore((s) => s.hydrated);
  const state = usePanelStore((s) => s.state);
  const updateState = usePanelStore((s) => s.updateState);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!hydrated || !state) return;
    if (!state.settings.showWelcomeModal) return;
    const todayYmd = toIsoDateKey(new Date());
    if (state.settings.welcomeModalDismissedDate === todayYmd) return;

    const welcomePending =
      typeof window !== "undefined" && sessionStorage.getItem("dy_welcome_pending") === "1";
    if (!welcomePending) return;

    // Show right after login when user has prior activity
    if (state.previousLoginAt || state.activityLog.length > 0) {
      setOpen(true);
    }
  }, [hydrated, state?.lastLoginAt]); // eslint-disable-line react-hooks/exhaustive-deps

  function closeForSession() {
    if (typeof window !== "undefined") {
      sessionStorage.removeItem("dy_welcome_pending");
    }
    setOpen(false);
  }

  function dismissToday() {
    const todayYmd = toIsoDateKey(new Date());
    updateState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        welcomeModalDismissedDate: todayYmd,
      },
    }));
    closeForSession();
  }

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? setOpen(true) : closeForSession())}>
      <DialogContent dir="rtl" className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader className="text-right">
          <DialogTitle className="text-lg font-extrabold">
            خوش برگشتی، {theme.userDisplayName} جان!
          </DialogTitle>
        </DialogHeader>

        <PreviewDigestContent panel={panel} compact onNavigate={closeForSession} />

        <DialogFooter className="gap-2 sm:justify-start">
          <Button variant="gradient" onClick={closeForSession}>
            شروع مطالعه
          </Button>
          <Button variant="outline" onClick={dismissToday}>
            امروز دیگر نشان نده
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
