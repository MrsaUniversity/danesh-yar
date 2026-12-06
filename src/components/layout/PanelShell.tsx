"use client";

import React, { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  CalendarDays,
  Check,
  CloudOff,
  GraduationCap,
  Heart,
  LogOut,
  Moon,
  RefreshCw,
  Rocket,
  Search,
  Sparkles,
  Sun,
  Zap,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { Skeleton } from "@/components/ui/skeleton";
import { usePanelStore } from "@/core/storage/store";
import { toPersianDigits } from "@/core/utils/digits";
import { SectionIcon } from "@/core/utils/icons";
import { formatJalaliDateFull, getCalendarDayDiff } from "@/core/utils/jalali";
import { getThemeConfig, type PanelType, type ThemeMode } from "@/themes";
import { GlobalSearchDialog } from "./GlobalSearchDialog";
import { NoticeBanners } from "./NoticeBanners";
import { WelcomeBackModal } from "@/components/sections/WelcomeBackModal";

function resolveEffectiveMode(
  mode: "light" | "night" | "auto",
  startHour: number,
  endHour: number
): ThemeMode {
  if (mode === "light" || mode === "night") return mode;
  const hour = new Date().getHours();
  if (startHour > endHour) {
    return hour >= startHour || hour < endHour ? "night" : "light";
  }
  return hour >= startHour && hour < endHour ? "night" : "light";
}

export function PanelShell({ panel, children }: { panel: PanelType; children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const theme = getThemeConfig(panel);

  const initialize = usePanelStore((s) => s.initialize);
  const hydrated = usePanelStore((s) => s.hydrated);
  const state = usePanelStore((s) => s.state);
  const syncStatus = usePanelStore((s) => s.syncStatus);
  const updateState = usePanelStore((s) => s.updateState);
  const syncNow = usePanelStore((s) => s.syncNow);

  const [searchOpen, setSearchOpen] = useState(false);
  const [liveDateLabel, setLiveDateLabel] = useState(() => formatJalaliDateFull(new Date()));

  useEffect(() => {
    void initialize(panel);
  }, [initialize, panel]);

  useEffect(() => {
    const id = setInterval(() => {
      setLiveDateLabel(formatJalaliDateFull(new Date()));
    }, 60_000);
    return () => clearInterval(id);
  }, []);

  // Online / visibilitychange sync triggers
  useEffect(() => {
    function handleOnline() {
      void syncNow();
    }
    function handleVisibility() {
      if (document.visibilityState === "visible") {
        void syncNow();
      }
    }
    window.addEventListener("online", handleOnline);
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      window.removeEventListener("online", handleOnline);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [syncNow]);

  const effectiveMode: ThemeMode = state
    ? resolveEffectiveMode(
        state.settings.mode,
        state.settings.autoNightStartHour,
        state.settings.autoNightEndHour
      )
    : theme.defaultMode;

  // Apply theme tokens & appearance settings on <html>
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute("data-theme", panel);
    root.setAttribute("data-mode", effectiveMode);
    if (state) {
      root.style.setProperty("--dy-font-scale", String(state.settings.fontScale));
      root.style.setProperty("--dy-line-height", String(state.settings.lineHeight));
      root.style.setProperty(
        "--dy-eye-warmth",
        String((state.settings.eyeProtectionIntensity || 0) / 100)
      );
      const radiusMap = { sm: "0.75rem", md: "1rem", lg: "1.25rem" };
      root.style.setProperty("--radius", radiusMap[state.settings.cardRadius] ?? "1.25rem");
      root.classList.toggle("reduce-motion", Boolean(state.settings.reduceMotion));

      const preset = theme.accentPresets.find((p) => p.id === state.settings.accentPreset);
      if (preset && preset.id !== theme.accentPresets[0]?.id) {
        root.style.setProperty("--primary", preset.primary);
        root.style.setProperty("--dy-hot-accent", preset.accent);
      } else {
        root.style.removeProperty("--primary");
        root.style.removeProperty("--dy-hot-accent");
      }
    }
  }, [panel, effectiveMode, state, theme.accentPresets]);

  // Track last visited route for Preview digest
  useEffect(() => {
    if (!hydrated || !state) return;
    if (state.lastVisitedRoute !== pathname) {
      updateState(
        (prev) => ({
          ...prev,
          lastVisitedRoute: pathname,
        }),
        true
      );
    }
  }, [pathname, hydrated, state, updateState]);

  const isDashboard = pathname === `/${panel}`;

  const visibleSections = useMemo(() => {
    if (!state) return theme.sections;
    const enabled = state.settings.enabledSections;
    const map = new Map(theme.sections.map((s) => [s.id, s]));
    const ordered = enabled
      .map((id) => map.get(id))
      .filter((s): s is NonNullable<typeof s> => Boolean(s));
    if (!ordered.some((s) => s.id === "settings") && map.has("settings")) {
      ordered.push(map.get("settings")!);
    }
    return ordered;
  }, [state, theme.sections]);

  const pendingTaskCount = useMemo(
    () => (state ? state.tasks.filter((t) => t.status !== "done").length : 0),
    [state]
  );

  const notifications = useMemo(() => {
    if (!state) return [];
    const items: Array<{ id: string; title: string; href: string }> = [];
    const today = new Date();
    for (const task of state.tasks) {
      if (task.status === "done") continue;
      if (task.dueDate) {
        const diff = getCalendarDayDiff(task.dueDate, today);
        if (diff <= 0) {
          items.push({
            id: `task-${task.id}`,
            title: diff < 0 ? `کار معوقه: ${task.title}` : `سررسید امروز: ${task.title}`,
            href: `/${panel}/tasks`,
          });
        }
      }
    }
    let dueCards = 0;
    const nowMs = Date.now();
    for (const deck of state.flashcardDecks) {
      for (const c of deck.cards) {
        if (new Date(c.nextReviewAt).getTime() <= nowMs) dueCards++;
      }
    }
    if (dueCards > 0) {
      items.push({
        id: "cards-due",
        title: `${toPersianDigits(dueCards)} فلش‌کارت آماده مرور است`,
        href: `/${panel}/flashcards`,
      });
    }
    return items.slice(0, 6);
  }, [state, panel]);

  function toggleMode() {
    const nextMode: ThemeMode = effectiveMode === "light" ? "night" : "light";
    updateState((prev) => ({
      ...prev,
      settings: { ...prev.settings, mode: nextMode },
      activityLog: [
        {
          id: crypto.randomUUID(),
          type: "settings_mode",
          timestamp: new Date().toISOString(),
          payload: { mode: nextMode },
        },
        ...prev.activityLog,
      ],
    }));
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST", credentials: "include" });
    router.replace("/");
    router.refresh();
  }

  return (
    <div
      data-theme={panel}
      data-mode={effectiveMode}
      className="relative min-h-screen w-full overflow-x-hidden text-foreground"
    >
      {/* Ambient Background Layer */}
      {panel === "girl" ? (
        <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
          <div className="absolute -top-24 right-1/4 h-[620px] w-[620px] rounded-full bg-white/30 blur-[110px]" />
          <div className="absolute bottom-0 left-1/4 h-[560px] w-[560px] rounded-full bg-primary/15 blur-[120px]" />
        </div>
      ) : (
        <div
          className="dy-tech-grid pointer-events-none fixed inset-0 z-0 overflow-hidden"
          aria-hidden="true"
        >
          <div className="absolute -top-24 right-1/4 h-[620px] w-[620px] rounded-full bg-sky-500/15 blur-[120px]" />
          <div className="absolute bottom-0 left-1/4 h-[560px] w-[560px] rounded-full bg-cyan-400/10 blur-[130px]" />
        </div>
      )}

      <SidebarProvider defaultOpen>
        <div className="relative z-10 flex min-h-screen w-full">
          {/* Right-side RTL Navigation Rail */}
          <Sidebar side="right" collapsible="offcanvas" className="border-s border-sidebar-border">
            <div className="dy-sidebar-surface flex h-full flex-col justify-between px-2.5 py-3">
              <SidebarHeader className="items-center pb-2 text-center">
                <div className="relative mb-1 flex size-16 items-center justify-center rounded-full border border-white/25 bg-white/10 shadow-md">
                  <GraduationCap className="size-9 text-sidebar-foreground" aria-hidden="true" />
                  {panel === "boy" && (
                    <span
                      dir="ltr"
                      className="absolute -bottom-1 rounded-full border border-primary/60 bg-background px-1.5 py-0.5 text-[10px] font-extrabold text-primary"
                    >
                      &lt;/&gt;
                    </span>
                  )}
                </div>
                <div className="text-2xl leading-tight font-extrabold text-sidebar-foreground">
                  دانش‌یار
                </div>
                <p className="text-[11px] text-sidebar-foreground/80">{theme.tagline}</p>
              </SidebarHeader>

              <SidebarContent className="px-0.5">
                <SidebarMenu className="gap-1">
                  {visibleSections.map((sec) => {
                    const href = sec.slug ? `/${panel}/${sec.slug}` : `/${panel}`;
                    const active = pathname === href;
                    return (
                      <SidebarMenuItem key={sec.id}>
                        <SidebarMenuButton
                          asChild
                          isActive={active}
                          className={
                            active
                              ? "dy-nav-active min-h-[40px] rounded-full px-3 text-sidebar-foreground hover:bg-transparent"
                              : "min-h-[40px] rounded-full px-3 text-sidebar-foreground/90 hover:bg-white/10"
                          }
                        >
                          <Link href={href} className="flex items-center gap-2.5">
                            <SectionIcon name={sec.icon} className="size-[19px] shrink-0" />
                            <span className="truncate text-[13px] font-bold">{sec.label}</span>
                          </Link>
                        </SidebarMenuButton>
                        {sec.id === "tasks" && pendingTaskCount > 0 && (
                          <SidebarMenuBadge
                            className="rounded-full text-[11px] font-extrabold"
                            style={{
                              backgroundColor: "var(--dy-badge-bg)",
                              color: "var(--dy-badge-fg)",
                            }}
                          >
                            {toPersianDigits(pendingTaskCount)}
                          </SidebarMenuBadge>
                        )}
                      </SidebarMenuItem>
                    );
                  })}
                </SidebarMenu>
              </SidebarContent>

              <SidebarFooter className="pt-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => void handleLogout()}
                  className="w-full justify-start gap-2 rounded-full text-sidebar-foreground/85 hover:bg-white/10 hover:text-sidebar-foreground"
                >
                  <LogOut className="size-4" />
                  <span>خروج از حساب</span>
                </Button>
              </SidebarFooter>
            </div>
          </Sidebar>

          {/* Main Content Shell */}
          <SidebarInset className="flex min-w-0 flex-1 flex-col bg-transparent">
            {/* Hero / Topbar */}
            <header
              className={`dy-hero-bg relative shrink-0 overflow-hidden border-b border-border/50 px-4 pt-4 pb-4 md:px-6 ${
                isDashboard ? "min-h-[210px] md:h-[244px]" : "min-h-[82px]"
              } flex flex-col justify-between`}
            >
              {isDashboard && (
                <>
                  <div
                    aria-hidden="true"
                    className={`dy-hero-img-mask pointer-events-none absolute top-0 left-0 hidden h-full w-[55%] max-w-[770px] select-none md:block ${
                      panel === "girl" ? "top-12 h-[calc(100%-3rem)]" : ""
                    }`}
                  >
                    <Image
                      src={theme.heroImage}
                      alt={theme.heroImageAlt}
                      fill
                      sizes="770px"
                      className="object-cover object-left"
                      priority
                    />
                  </div>
                  <svg
                    className="pointer-events-none absolute inset-0 h-full w-full"
                    viewBox="0 0 1230 244"
                    preserveAspectRatio="none"
                    aria-hidden="true"
                  >
                    <path
                      d="M430,0 C600,122 820,174 1230,68 L1230,244 L300,244 C420,170 425,74 430,0 Z"
                      fill={panel === "girl" ? "rgba(255,255,255,0.25)" : "rgba(34,211,238,0.10)"}
                    />
                  </svg>
                </>
              )}

              {/* Top Controls Row */}
              <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
                {/* Right: Menu Trigger + Jalali Date Pill + Sync Status */}
                <div className="flex flex-wrap items-center gap-2">
                  <SidebarTrigger
                    aria-label="باز و بسته کردن منو"
                    className="dy-glass-pill size-11 rounded-full md:hidden"
                  />

                  <div className="dy-glass-pill inline-flex h-11 items-center gap-2 rounded-full px-3.5 text-xs font-bold md:text-sm">
                    <CalendarDays className="size-4 text-primary" aria-hidden="true" />
                    <span>{liveDateLabel}</span>
                  </div>

                  <Badge
                    variant="secondary"
                    className="dy-glass-pill h-8 gap-1.5 rounded-full px-3 text-[11px] font-semibold"
                  >
                    {syncStatus === "synced" && (
                      <>
                        <Check className="size-3.5 text-emerald-500" />
                        <span>ذخیره شد</span>
                      </>
                    )}
                    {syncStatus === "syncing" && (
                      <>
                        <RefreshCw className="size-3.5 animate-spin text-primary" />
                        <span>در حال همگام‌سازی</span>
                      </>
                    )}
                    {(syncStatus === "offline" || syncStatus === "error") && (
                      <>
                        <CloudOff className="size-3.5 text-amber-500" />
                        <span>آفلاین</span>
                      </>
                    )}
                    {syncStatus === "local-only" && <span>ذخیره محلی</span>}
                  </Badge>
                </div>

                {/* Left: Search + Mode Toggle + Notifications */}
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="glass"
                    onClick={() => setSearchOpen(true)}
                    aria-label="جستجو در همه بخش‌ها"
                    className="h-11 justify-between gap-3 px-4 text-xs text-muted-foreground sm:w-64 md:w-80"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Search className="size-4" />
                      <span className="hidden sm:inline">جستجو در همه بخش‌ها...</span>
                      <span className="sm:hidden">جستجو</span>
                    </span>
                    <kbd
                      dir="ltr"
                      className="hidden rounded bg-background/50 px-1.5 py-0.5 font-mono text-[10px] sm:inline"
                    >
                      Ctrl+K
                    </kbd>
                  </Button>

                  <Button
                    type="button"
                    variant="glass"
                    size="icon"
                    onClick={toggleMode}
                    aria-label={
                      effectiveMode === "light" ? "تغییر به حالت شب" : "تغییر به حالت روز"
                    }
                    className="size-11 rounded-full"
                  >
                    {effectiveMode === "light" ? (
                      <Moon className="size-5" />
                    ) : (
                      <Sun className="size-5" />
                    )}
                  </Button>

                  <Popover>
                    <PopoverTrigger asChild>
                      <Button
                        type="button"
                        variant="glass"
                        size="icon"
                        aria-label="اعلان‌ها"
                        className="relative size-11 rounded-full"
                      >
                        <Bell className="size-5" />
                        {notifications.length > 0 && (
                          <span
                            className="absolute -top-1 -left-1 flex size-5 items-center justify-center rounded-full text-[11px] font-extrabold shadow"
                            style={{
                              backgroundColor: "var(--dy-badge-bg)",
                              color: "var(--dy-badge-fg)",
                            }}
                          >
                            {toPersianDigits(notifications.length)}
                          </span>
                        )}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent align="end" className="w-72 p-3" dir="rtl">
                      <p className="mb-2 text-xs font-extrabold">اعلان‌ها و یادآورها</p>
                      {notifications.length === 0 ? (
                        <p className="text-xs text-muted-foreground">
                          همه‌چیز مرتب است! مورد جدیدی برای یادآوری نیست.
                        </p>
                      ) : (
                        <ul className="flex flex-col gap-1.5">
                          {notifications.map((item) => (
                            <li key={item.id}>
                              <Link
                                href={item.href}
                                className="block rounded-lg px-2.5 py-2 text-xs font-medium hover:bg-accent"
                              >
                                {item.title}
                              </Link>
                            </li>
                          ))}
                        </ul>
                      )}
                    </PopoverContent>
                  </Popover>
                </div>
              </div>

              {/* Greeting Block (Full on Dashboard) */}
              {isDashboard && (
                <div className="relative z-10 mt-3 flex max-w-xl flex-col items-start text-right">
                  <h1 className="flex items-center gap-2 text-2xl font-extrabold tracking-tight md:text-[34px]">
                    <span>{theme.greeting}</span>
                    {theme.greetingEmoji === "flower" ? (
                      <Sparkles className="size-7 text-primary" aria-hidden="true" />
                    ) : (
                      <Rocket className="size-7 text-primary" aria-hidden="true" />
                    )}
                  </h1>
                  <p className="mt-1 flex items-center gap-1.5 text-sm font-bold opacity-90 md:text-base">
                    <span>{theme.subtitle}</span>
                    {panel === "girl" ? (
                      <Sparkles className="size-4 text-amber-500" aria-hidden="true" />
                    ) : (
                      <Zap className="size-4 text-primary" aria-hidden="true" />
                    )}
                  </p>
                  <div className="dy-glass-pill mt-2.5 inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-medium md:text-sm">
                    {panel === "girl" ? (
                      <Heart className="size-4 text-primary" aria-hidden="true" />
                    ) : (
                      <span dir="ltr" className="font-mono text-xs font-extrabold text-primary">
                        &lt;/&gt;
                      </span>
                    )}
                    <span>{theme.pillText}</span>
                  </div>
                </div>
              )}
            </header>

            <NoticeBanners panel={panel} />

            <main className="relative z-10 flex-1 p-4 md:p-6">
              {!hydrated ? (
                <div className="grid gap-4 md:grid-cols-3">
                  <Skeleton className="h-44 rounded-2xl" />
                  <Skeleton className="h-44 rounded-2xl" />
                  <Skeleton className="h-44 rounded-2xl" />
                </div>
              ) : (
                children
              )}
            </main>
          </SidebarInset>
        </div>
      </SidebarProvider>

      <GlobalSearchDialog panel={panel} open={searchOpen} onOpenChange={setSearchOpen} />
      <WelcomeBackModal panel={panel} />
    </div>
  );
}
