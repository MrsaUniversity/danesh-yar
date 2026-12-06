"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowUp,
  Database,
  Download,
  LogOut,
  Palette,
  RefreshCw,
  Shield,
  Sliders,
  Trash2,
  Upload,
} from "lucide-react";
import { SectionHeader } from "@/components/shared/SectionHeader";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useNotice } from "@/core/notices/NoticeContext";
import { usePanelStore } from "@/core/storage/store";
import { toPersianDigits } from "@/core/utils/digits";
import { formatJalaliDateTime } from "@/core/utils/jalali";
import { getThemeConfig, type PanelType, type SectionId } from "@/themes";

interface ActiveSessionInfo {
  jti: string;
  userAgent: string;
  createdAt: string;
  lastSeenAt: string;
  remember: boolean;
}

export function SettingsSection({ panel }: { panel: PanelType }) {
  const router = useRouter();
  const theme = getThemeConfig(panel);
  const { notify, confirmDestructive } = useNotice();

  const state = usePanelStore((s) => s.state);
  const storageMode = usePanelStore((s) => s.storageMode);
  const syncStatus = usePanelStore((s) => s.syncStatus);
  const lastSyncedAt = usePanelStore((s) => s.lastSyncedAt);
  const estimatedBytes = usePanelStore((s) => s.estimatedBytes);
  const sessionExpiresAt = usePanelStore((s) => s.sessionExpiresAt);
  const updateState = usePanelStore((s) => s.updateState);
  const syncNow = usePanelStore((s) => s.syncNow);
  const exportBackupJson = usePanelStore((s) => s.exportBackupJson);
  const importBackupJson = usePanelStore((s) => s.importBackupJson);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [sessions, setSessions] = useState<ActiveSessionInfo[]>([]);
  const [srsInput, setSrsInput] = useState("");

  useEffect(() => {
    if (state) {
      setSrsInput(state.settings.srsIntervalsHours.join(", "));
    }
  }, [state?.settings.srsIntervalsHours]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    fetch("/api/auth/session", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { activeSessions?: ActiveSessionInfo[] } | null) => {
        if (d?.activeSessions) setSessions(d.activeSessions);
      })
      .catch(() => {});
  }, []);

  if (!state) return null;
  const { settings } = state;

  function patchSettings(partial: Partial<typeof settings>) {
    updateState((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...partial },
    }));
  }

  function toggleSectionEnabled(id: SectionId, enabled: boolean) {
    if (id === "settings") return;
    const current = [...settings.enabledSections];
    const next = enabled
      ? current.includes(id)
        ? current
        : [...current, id]
      : current.filter((x) => x !== id);
    patchSettings({ enabledSections: next });
  }

  function moveSectionOrder(id: SectionId, delta: -1 | 1) {
    const arr = [...settings.enabledSections];
    const idx = arr.indexOf(id);
    const target = idx + delta;
    if (idx < 0 || target < 0 || target >= arr.length) return;
    const tmp = arr[idx]!;
    arr[idx] = arr[target]!;
    arr[target] = tmp;
    patchSettings({ enabledSections: arr });
  }

  function toggleWidgetHidden(widgetId: string, visible: boolean) {
    const cur = settings.hiddenWidgets;
    const next = visible
      ? cur.filter((w) => w !== widgetId)
      : Array.from(new Set([...cur, widgetId]));
    patchSettings({ hiddenWidgets: next });
  }

  function triggerDownload(filename: string, content: string) {
    const blob = new Blob([content], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function handleDownloadBackup() {
    const json = exportBackupJson();
    triggerDownload(
      `daneshyar-${panel}-backup-${new Date().toISOString().slice(0, 10)}.json`,
      json
    );
    notify.success("فایل پشتیبان دانلود شد");
  }

  function handleImportFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result ?? "");
      confirmDestructive({
        title: "بازیابی از فایل پشتیبان",
        description:
          "هشدار: بازیابی بکاپ، داده‌های فعلی این پنل را بازنویسی می‌کند. قبل از اعمال، یک بکاپ خودکار از وضعیت فعلی برای شما دانلود خواهد شد.",
        confirmWord: "بازیابی",
        confirmButtonLabel: "تأیید و بازنویسی داده‌ها",
        onConfirm: () => {
          // Automatic pre-restore snapshot first (Addendum §E.4)
          const snapshot = exportBackupJson();
          triggerDownload(
            `daneshyar-${panel}-pre-restore-${new Date().toISOString().slice(0, 10)}.json`,
            snapshot
          );
          const result = importBackupJson(text);
          if (!result.ok) {
            notify.error(result.error);
            return;
          }
          notify.success("بازیابی بکاپ با موفقیت انجام شد");
        },
      });
    };
    reader.readAsText(file);
  }

  function clearOldLogs(days: number) {
    confirmDestructive({
      title: `پاک‌سازی گزارش‌های قدیمی‌تر از ${toPersianDigits(days)} روز`,
      description: "رویدادهای ثبت‌شده قدیمی‌تر از بازه انتخابی حذف خواهند شد.",
      onConfirm: () => {
        const cutoff = Date.now() - days * 86400_000;
        updateState((prev) => ({
          ...prev,
          activityLog: prev.activityLog.filter((e) => new Date(e.timestamp).getTime() >= cutoff),
        }));
        notify.success("گزارش‌های قدیمی پاک‌سازی شدند");
      },
    });
  }

  function resetSection(target: "tasks" | "notes" | "flashcards") {
    const names = {
      tasks: "کارها و تکالیف",
      notes: "جزوه و یادداشت‌ها",
      flashcards: "فلش‌کارت‌ها",
    };
    confirmDestructive({
      title: `بازنشانی بخش ${names[target]}`,
      description: `تمامی موارد بخش ${names[target]} به طور کامل پاک خواهند شد و قابل بازگشت نیستند.`,
      onConfirm: () => {
        updateState((prev) => ({
          ...prev,
          ...(target === "tasks" ? { tasks: [] } : {}),
          ...(target === "notes" ? { notes: [] } : {}),
          ...(target === "flashcards" ? { flashcardDecks: [] } : {}),
        }));
        notify.info(`بخش ${names[target]} بازنشانی شد`);
      },
    });
  }

  async function handleLogoutAll() {
    await fetch("/api/auth/session", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "logout-all" }),
    });
    router.replace("/");
    router.refresh();
  }

  function saveSrsTable() {
    const nums = srsInput
      .split(/[،,]/)
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isFinite(n) && n > 0);
    if (nums.length === 0) {
      notify.error("حداقل یک عدد معتبر وارد کن");
      return;
    }
    patchSettings({ srsIntervalsHours: nums });
    notify.success("جدول بازه‌های SRS ذخیره شد");
  }

  return (
    <div>
      <SectionHeader
        panel={panel}
        sectionId="settings"
        title="تنظیمات"
        description="شخصی‌سازی ظاهر، حالت شب مطالعه، بخش‌ها، تایمر، بکاپ‌گیری و امنیت حساب"
      />

      <Tabs defaultValue="appearance" dir="rtl" className="w-full">
        <TabsList className="mb-4 flex h-auto flex-wrap gap-1">
          <TabsTrigger value="appearance" className="gap-1.5">
            <Palette className="size-4" />
            ظاهر و نور
          </TabsTrigger>
          <TabsTrigger value="sections" className="gap-1.5">
            <Sliders className="size-4" />
            بخش‌ها و ویجت‌ها
          </TabsTrigger>
          <TabsTrigger value="study">مطالعه و پیش‌نمایش</TabsTrigger>
          <TabsTrigger value="data" className="gap-1.5">
            <Database className="size-4" />
            داده‌ها و بکاپ
          </TabsTrigger>
          <TabsTrigger value="account" className="gap-1.5">
            <Shield className="size-4" />
            حساب و نشست‌ها
          </TabsTrigger>
        </TabsList>

        {/* APPEARANCE */}
        <TabsContent value="appearance">
          <Card variant="glass" className="grid gap-5 p-5 md:grid-cols-2">
            <div>
              <Label htmlFor="sel-mode" className="mb-2 block font-bold">
                حالت نمایش
              </Label>
              <Select
                value={settings.mode}
                onValueChange={(v) => patchSettings({ mode: v as "light" | "night" | "auto" })}
              >
                <SelectTrigger id="sel-mode" aria-label="حالت نمایش">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="light">حالت روز (روشن)</SelectItem>
                  <SelectItem value="night">حالت مطالعه شبانه (تیره)</SelectItem>
                  <SelectItem value="auto">خودکار بر اساس ساعت</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label htmlFor="sel-accent" className="mb-2 block font-bold">
                تم رنگی تاکیدی
              </Label>
              <Select
                value={settings.accentPreset}
                onValueChange={(v) => patchSettings({ accentPreset: v })}
              >
                <SelectTrigger id="sel-accent" aria-label="تم رنگی تاکیدی">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {theme.accentPresets.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label className="mb-2 block text-xs font-bold">
                فیلتر محافظ چشم (نور گرم): {toPersianDigits(settings.eyeProtectionIntensity)}٪
              </Label>
              <Slider
                aria-label="فیلتر محافظ چشم"
                value={[settings.eyeProtectionIntensity]}
                min={0}
                max={100}
                step={5}
                onValueChange={(v) => patchSettings({ eyeProtectionIntensity: v[0] ?? 0 })}
              />
            </div>

            <div>
              <Label className="mb-2 block text-xs font-bold">
                اندازه فونت: {toPersianDigits(Math.round(settings.fontScale * 100))}٪
              </Label>
              <Slider
                aria-label="اندازه فونت"
                value={[Math.round(settings.fontScale * 100)]}
                min={85}
                max={120}
                step={5}
                onValueChange={(v) => patchSettings({ fontScale: (v[0] ?? 100) / 100 })}
              />
            </div>

            <div>
              <Label htmlFor="sel-radius" className="mb-2 block font-bold">
                گردی گوشه کارت‌ها
              </Label>
              <Select
                value={settings.cardRadius}
                onValueChange={(v) => patchSettings({ cardRadius: v as "sm" | "md" | "lg" })}
              >
                <SelectTrigger id="sel-radius" aria-label="گردی گوشه کارت‌ها">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="sm">متوسط (۱۲px)</SelectItem>
                  <SelectItem value="md">نرم (۱۶px)</SelectItem>
                  <SelectItem value="lg">گرد رویایی (۲۰px)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label htmlFor="sel-density" className="mb-2 block font-bold">
                تراکم چیدمان
              </Label>
              <Select
                value={settings.density}
                onValueChange={(v) => patchSettings({ density: v as "comfortable" | "compact" })}
              >
                <SelectTrigger id="sel-density" aria-label="تراکم چیدمان">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="comfortable">راحت (استاندارد)</SelectItem>
                  <SelectItem value="compact">فشرده</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-center justify-between rounded-xl bg-background/30 p-3">
              <Label htmlFor="sw-motion" className="text-xs font-bold">
                کاهش انیمیشن‌ها (Reduce Motion)
              </Label>
              <Switch
                id="sw-motion"
                checked={settings.reduceMotion}
                onCheckedChange={(c) => patchSettings({ reduceMotion: c })}
              />
            </div>

            <div className="flex items-center justify-between rounded-xl bg-background/30 p-3">
              <Label htmlFor="sw-decor" className="text-xs font-bold">
                {panel === "girl" ? "نمایش تزیینات روبان و درخشش" : "نمایش تزیینات کدنویسی"}
              </Label>
              <Switch
                id="sw-decor"
                checked={settings.decorationsEnabled}
                onCheckedChange={(c) => patchSettings({ decorationsEnabled: c })}
              />
            </div>
          </Card>
        </TabsContent>

        {/* SECTIONS & WIDGETS */}
        <TabsContent value="sections">
          <div className="grid gap-5 lg:grid-cols-2">
            <Card variant="glass" className="flex flex-col gap-2.5 p-5">
              <h3 className="text-base font-extrabold">فعال‌سازی و ترتیب بخش‌های منو</h3>
              {theme.sections.map((sec) => {
                const enabled = settings.enabledSections.includes(sec.id);
                return (
                  <div
                    key={sec.id}
                    className="flex items-center justify-between rounded-xl bg-background/30 px-3 py-2"
                  >
                    <div className="flex items-center gap-2">
                      <Switch
                        checked={enabled}
                        disabled={sec.id === "settings"}
                        onCheckedChange={(c) => toggleSectionEnabled(sec.id, c)}
                        aria-label={`فعال‌سازی ${sec.label}`}
                      />
                      <span className="text-xs font-bold">{sec.label}</span>
                    </div>
                    {enabled && (
                      <div className="flex gap-1">
                        <Button
                          size="icon-xs"
                          variant="ghost"
                          aria-label="بالا"
                          onClick={() => moveSectionOrder(sec.id, -1)}
                        >
                          <ArrowUp className="size-3.5" />
                        </Button>
                        <Button
                          size="icon-xs"
                          variant="ghost"
                          aria-label="پایین"
                          onClick={() => moveSectionOrder(sec.id, 1)}
                        >
                          <ArrowDown className="size-3.5" />
                        </Button>
                      </div>
                    )}
                  </div>
                );
              })}
            </Card>

            <Card variant="glass" className="flex flex-col gap-2.5 p-5">
              <h3 className="text-base font-extrabold">ویجت‌های صفحه داشبورد</h3>
              {[
                { id: "calendar", label: "تقویم شمسی" },
                { id: "countdown", label: "شمارش معکوس امتحان" },
                { id: "today-tasks", label: "کارهای امروز" },
                { id: "progress", label: "پیشرفت کلی" },
                { id: "important-tasks", label: "لیست کارهای مهم" },
                { id: "timer", label: "تایمر مطالعه" },
                { id: "courses", label: "درس‌های من" },
                { id: "quote", label: "جمله انگیزشی" },
                { id: "recent-notes", label: "یادداشت‌های اخیر" },
                { id: "flashcards", label: "خلاصه فلش‌کارت‌ها" },
                { id: "monthly-stats", label: "آمار مطالعه ماهانه" },
              ].map((w) => (
                <div
                  key={w.id}
                  className="flex items-center justify-between rounded-xl bg-background/30 px-3 py-2"
                >
                  <span className="text-xs font-bold">{w.label}</span>
                  <Switch
                    checked={!settings.hiddenWidgets.includes(w.id)}
                    onCheckedChange={(c) => toggleWidgetHidden(w.id, c)}
                  />
                </div>
              ))}
            </Card>
          </div>
        </TabsContent>

        {/* STUDY & PREVIEW */}
        <TabsContent value="study">
          <Card variant="glass" className="grid gap-4 p-5 md:grid-cols-2">
            <div>
              <Label htmlFor="set-pomo" className="mb-1 block text-xs font-bold">
                مدت پیش‌فرض پومودورو (دقیقه)
              </Label>
              <Input
                id="set-pomo"
                type="number"
                dir="ltr"
                value={settings.pomodoroMinutes}
                onChange={(e) =>
                  patchSettings({ pomodoroMinutes: Math.max(1, Number(e.target.value) || 25) })
                }
              />
            </div>

            <div>
              <Label htmlFor="set-daily" className="mb-1 block text-xs font-bold">
                هدف مطالعه روزانه (دقیقه)
              </Label>
              <Input
                id="set-daily"
                type="number"
                dir="ltr"
                value={settings.dailyStudyGoalMinutes}
                onChange={(e) =>
                  patchSettings({
                    dailyStudyGoalMinutes: Math.max(10, Number(e.target.value) || 120),
                  })
                }
              />
            </div>

            <div className="md:col-span-2">
              <Label htmlFor="set-srs" className="mb-1 block text-xs font-bold">
                بازه جعبه‌های مرور فاصله‌دار SRS (به ساعت، جداشده با کاما)
              </Label>
              <div className="flex gap-2">
                <Input
                  id="set-srs"
                  dir="ltr"
                  value={srsInput}
                  onChange={(e) => setSrsInput(e.target.value)}
                />
                <Button variant="outline" onClick={saveSrsTable}>
                  ذخیره بازه‌ها
                </Button>
              </div>
            </div>

            <div className="flex items-center justify-between rounded-xl bg-background/30 p-3">
              <Label htmlFor="sw-welcome" className="text-xs font-bold">
                نمایش مودال «پیش‌نمایش» بعد از ورود
              </Label>
              <Switch
                id="sw-welcome"
                checked={settings.showWelcomeModal}
                onCheckedChange={(c) => patchSettings({ showWelcomeModal: c })}
              />
            </div>

            <div className="flex items-center justify-between rounded-xl bg-background/30 p-3">
              <Label htmlFor="sw-sound" className="text-xs font-bold">
                صدای اعلان پایان تایمر
              </Label>
              <Switch
                id="sw-sound"
                checked={settings.soundEnabled}
                onCheckedChange={(c) => patchSettings({ soundEnabled: c })}
              />
            </div>
          </Card>
        </TabsContent>

        {/* DATA & BACKUP */}
        <TabsContent value="data">
          <div className="flex flex-col gap-4">
            {storageMode === "local-only" && (
              <Alert className="border-amber-400/70 bg-amber-500/15">
                <AlertDescription className="text-xs font-semibold">
                  متغیرهای محیطی Upstash Redis تنظیم نشده‌اند؛ همگام‌سازی ابری غیرفعال است و داده‌ها
                  تنها روی IndexedDB همین مرورگر نگهداری می‌شوند.
                </AlertDescription>
              </Alert>
            )}

            <Card variant="glass" className="flex flex-col gap-4 p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-extrabold">وضعیت همگام‌سازی و فضای داده</h3>
                  <p className="mt-1 text-xs text-muted-foreground">
                    حالت: <Badge variant="secondary">{storageMode}</Badge> • وضعیت:{" "}
                    <strong>{syncStatus}</strong> • حجم تخمینی:{" "}
                    {toPersianDigits(Math.round(estimatedBytes / 1024))} کیلوبایت
                    {lastSyncedAt
                      ? ` • آخرین همگام‌سازی: ${formatJalaliDateTime(lastSyncedAt)}`
                      : ""}
                  </p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => void syncNow()}
                  className="gap-2"
                >
                  <RefreshCw className="size-4" />
                  همگام‌سازی فوری
                </Button>
              </div>

              <div className="flex flex-wrap gap-2 border-t border-border/40 pt-4">
                <Button
                  variant="gradient"
                  size="sm"
                  onClick={handleDownloadBackup}
                  className="gap-2"
                >
                  <Download className="size-4" />
                  دریافت بکاپ کامل (JSON)
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => fileInputRef.current?.click()}
                  className="gap-2"
                >
                  <Upload className="size-4" />
                  بازیابی از فایل بکاپ
                </Button>
                <Input
                  ref={fileInputRef}
                  type="file"
                  accept="application/json,.json"
                  className="hidden"
                  onChange={handleImportFile}
                />
                <Button variant="outline" size="sm" onClick={() => clearOldLogs(90)}>
                  پاک‌سازی گزارش‌های قدیمی‌تر از ۹۰ روز
                </Button>
              </div>
            </Card>

            <Card variant="glass" className="border-destructive/50 p-5">
              <h3 className="mb-2 text-base font-extrabold text-destructive">
                منطقه خطر (بازنشانی بخش‌ها)
              </h3>
              <p className="mb-3 text-xs text-muted-foreground">
                بازنشانی هر بخش نیازمند تایید تایپی «حذف» است و بلافاصله ذخیره می‌شود.
              </p>
              <div className="flex flex-wrap gap-2">
                <Button variant="destructive" size="xs" onClick={() => resetSection("tasks")}>
                  <Trash2 className="size-3.5" />
                  پاک‌کردن کارها
                </Button>
                <Button variant="destructive" size="xs" onClick={() => resetSection("notes")}>
                  <Trash2 className="size-3.5" />
                  پاک‌کردن جزوه‌ها
                </Button>
                <Button variant="destructive" size="xs" onClick={() => resetSection("flashcards")}>
                  <Trash2 className="size-3.5" />
                  پاک‌کردن فلش‌کارت‌ها
                </Button>
              </div>
            </Card>
          </div>
        </TabsContent>

        {/* ACCOUNT & SESSIONS */}
        <TabsContent value="account">
          <Card variant="glass" className="flex flex-col gap-4 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-extrabold">نشست‌های فعال و امنیت حساب</h3>
                {sessionExpiresAt && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    اعتبار نشست فعلی تا: {formatJalaliDateTime(sessionExpiresAt)}
                  </p>
                )}
              </div>
              <Button
                variant="destructive"
                size="sm"
                onClick={() => void handleLogoutAll()}
                className="gap-2"
              >
                <LogOut className="size-4" />
                خروج از همه دستگاه‌ها
              </Button>
            </div>

            {sessions.length > 0 && (
              <div className="flex flex-col gap-2">
                {sessions.map((s) => (
                  <div
                    key={s.jti}
                    className="flex items-center justify-between rounded-xl bg-background/35 px-3 py-2 text-xs"
                  >
                    <span className="font-bold">{s.userAgent}</span>
                    <span className="text-muted-foreground">
                      آخرین فعالیت: {formatJalaliDateTime(s.lastSeenAt)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
