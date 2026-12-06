"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Clock, HardDrive, RefreshCw, ShieldAlert, WifiOff } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useNotice } from "@/core/notices/NoticeContext";
import { usePanelStore } from "@/core/storage/store";
import { toPersianDigits } from "@/core/utils/digits";
import type { PanelType } from "@/themes/types";

export function NoticeBanners({ panel }: { panel: PanelType }) {
  const { notify } = useNotice();
  const state = usePanelStore((s) => s.state);
  const syncStatus = usePanelStore((s) => s.syncStatus);
  const pendingChanges = usePanelStore((s) => s.pendingChanges);
  const consecutiveFailures = usePanelStore((s) => s.consecutiveFailures);
  const storageMode = usePanelStore((s) => s.storageMode);
  const estimatedBytes = usePanelStore((s) => s.estimatedBytes);
  const quotaPercent = usePanelStore((s) => s.quotaPercent);
  const lastSyncedAt = usePanelStore((s) => s.lastSyncedAt);
  const conflict = usePanelStore((s) => s.conflict);
  const passwordIsDefault = usePanelStore((s) => s.passwordIsDefault);
  const sessionExpiresAt = usePanelStore((s) => s.sessionExpiresAt);
  const sessionRemember = usePanelStore((s) => s.sessionRemember);
  const syncNow = usePanelStore((s) => s.syncNow);
  const resolveConflict = usePanelStore((s) => s.resolveConflict);
  const setSessionMeta = usePanelStore((s) => s.setSessionMeta);

  const [nowMs, setNowMs] = useState(() => Date.now());
  const [dismissedLocalNotice, setDismissedLocalNotice] = useState(false);

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);

  const nearExpiry =
    !sessionRemember &&
    sessionExpiresAt !== null &&
    sessionExpiresAt - nowMs > 0 &&
    sessionExpiresAt - nowMs <= 5 * 60_000;

  const isQuotaWarning = quotaPercent >= 80 || estimatedBytes >= 900 * 1024;

  const daysSinceBackup = state?.settings.lastBackupAt
    ? (nowMs - new Date(state.settings.lastBackupAt).getTime()) / (24 * 60 * 60 * 1000)
    : null;
  const daysSinceSync = lastSyncedAt
    ? (nowMs - new Date(lastSyncedAt).getTime()) / (24 * 60 * 60 * 1000)
    : null;
  const showBackupReminder =
    (daysSinceBackup !== null && daysSinceBackup > 30) ||
    (daysSinceSync !== null && daysSinceSync > 7);

  async function handleExtendSession() {
    try {
      const res = await fetch("/api/auth/session", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "extend" }),
      });
      if (res.ok) {
        const data = (await res.json()) as { expiresAt?: number };
        setSessionMeta({ sessionExpiresAt: data.expiresAt ?? null });
        notify.success("نشست با موفقیت تمدید شد");
      } else {
        notify.error("تمدید نشست ناموفق بود");
      }
    } catch {
      notify.error("خطا در ارتباط با سرور برای تمدید نشست");
    }
  }

  return (
    <div className="flex flex-col gap-2 px-4 pt-3 md:px-6">
      {passwordIsDefault && (
        <Alert className="border-amber-400/70 bg-amber-500/15 text-foreground">
          <ShieldAlert className="size-4 text-amber-500" />
          <AlertTitle className="text-xs font-extrabold">هشدار امنیتی رمز عبور</AlertTitle>
          <AlertDescription className="text-xs leading-6">
            رمز فعلی پیش‌فرض است؛ از طریق Environment Variables در Vercel تغییرش بده.
          </AlertDescription>
        </Alert>
      )}

      {nearExpiry && (
        <Alert className="flex flex-wrap items-center justify-between gap-2 border-amber-400/70 bg-amber-500/15">
          <div className="flex items-center gap-2">
            <Clock className="size-4 text-amber-500" />
            <AlertDescription className="text-xs font-bold">
              نشست شما کمتر از ۵ دقیقه دیگر منقضی می‌شود.
            </AlertDescription>
          </div>
          <Button size="xs" variant="outline" onClick={() => void handleExtendSession()}>
            تمدید نشست
          </Button>
        </Alert>
      )}

      {storageMode === "local-only" && !dismissedLocalNotice && (
        <Alert className="flex flex-wrap items-center justify-between gap-2 border-amber-400/60 bg-amber-500/10">
          <div className="flex items-center gap-2">
            <AlertTriangle className="size-4 text-amber-500" />
            <AlertDescription className="text-xs">
              همگام‌سازی سرور غیرفعال است (Redis پیکربندی نشده)؛ داده‌ها روی همین دستگاه ذخیره
              می‌شوند.
            </AlertDescription>
          </div>
          <Button size="xs" variant="ghost" onClick={() => setDismissedLocalNotice(true)}>
            متوجه شدم
          </Button>
        </Alert>
      )}

      {storageMode === "redis" &&
        (syncStatus === "offline" || (syncStatus === "error" && consecutiveFailures < 3)) && (
          <Alert className="flex flex-wrap items-center justify-between gap-2 border-amber-400/70 bg-amber-500/15">
            <div className="flex items-center gap-2">
              <WifiOff className="size-4 text-amber-500" />
              <AlertDescription className="text-xs font-semibold">
                همگام‌سازی با سرور قطع است؛ داده‌ها فعلاً فقط روی این دستگاه ذخیره می‌شوند (
                {toPersianDigits(pendingChanges)} تغییر در صف).
              </AlertDescription>
            </div>
            <Button size="xs" variant="outline" onClick={() => void syncNow()}>
              <RefreshCw className="size-3.5" />
              تلاش مجدد
            </Button>
          </Alert>
        )}

      {storageMode === "redis" && consecutiveFailures >= 3 && (
        <Alert
          variant="destructive"
          className="flex flex-wrap items-center justify-between gap-2 border-destructive/70 bg-destructive/15"
        >
          <div className="flex items-center gap-2">
            <AlertTriangle className="size-4" />
            <AlertDescription className="text-xs font-bold">
              خطای مکرر در همگام‌سازی با سرور ({toPersianDigits(pendingChanges)} تغییر همگام‌نشده).
            </AlertDescription>
          </div>
          <Button size="xs" variant="destructive" onClick={() => void syncNow()}>
            <RefreshCw className="size-3.5" />
            تلاش مجدد همین الان
          </Button>
        </Alert>
      )}

      {isQuotaWarning && (
        <Alert className="flex flex-wrap items-center justify-between gap-2 border-amber-400/70 bg-amber-500/15">
          <div className="flex items-center gap-2">
            <HardDrive className="size-4 text-amber-500" />
            <AlertDescription className="text-xs">
              حجم داده‌های ذخیره‌شده به حد هشدار نزدیک است (
              {toPersianDigits(Math.round(estimatedBytes / 1024))} کیلوبایت). پیشنهاد می‌شود بکاپ
              بگیرید و گزارش‌های قدیمی را پاک‌سازی کنید.
            </AlertDescription>
          </div>
          <Button asChild size="xs" variant="outline">
            <Link href={`/${panel}/settings`}>مدیریت داده‌ها</Link>
          </Button>
        </Alert>
      )}

      {showBackupReminder && (
        <Alert className="flex flex-wrap items-center justify-between gap-2 border-primary/40 bg-primary/10">
          <AlertDescription className="text-xs font-medium">
            یادآور دوره‌ای: برای اطمینان کامل، از بخش تنظیمات یک نسخه پشتیبان (بکاپ JSON) دریافت
            کنید.
          </AlertDescription>
          <Button asChild size="xs" variant="outline">
            <Link href={`/${panel}/settings`}>بکاپ بگیر</Link>
          </Button>
        </Alert>
      )}

      {/* 409 Sync Conflict Resolution Modal */}
      <Dialog open={Boolean(conflict)}>
        <DialogContent dir="rtl" className="sm:max-w-md">
          <DialogHeader className="text-right">
            <DialogTitle>تداخل نسخه در همگام‌سازی</DialogTitle>
            <DialogDescription className="leading-7">
              داده‌های شما روی یک دستگاه دیگر نیز تغییر کرده‌اند (نسخه سرور:{" "}
              {conflict ? toPersianDigits(conflict.serverState.rev) : ""}، نسخه فعلی:{" "}
              {conflict ? toPersianDigits(conflict.localState.rev) : ""}). کدام روش را انتخاب
              می‌کنید؟
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex-col gap-2 sm:flex-col">
            <Button
              variant="gradient"
              onClick={() => void resolveConflict("merge")}
              className="w-full"
            >
              ادغام هوشمند هر دو (بر اساس جدیدترین تغییر)
            </Button>
            <Button
              variant="outline"
              onClick={() => void resolveConflict("mine")}
              className="w-full"
            >
              نگه‌داشتن تغییرات این دستگاه
            </Button>
            <Button
              variant="secondary"
              onClick={() => void resolveConflict("server")}
              className="w-full"
            >
              دریافت کامل نسخه سرور
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
