"use client";

import React, { useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { usePanelStore } from "@/core/storage/store";
import { SectionIcon } from "@/core/utils/icons";
import { getThemeConfig, type PanelType } from "@/themes";

interface GlobalSearchDialogProps {
  panel: PanelType;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function GlobalSearchDialog({ panel, open, onOpenChange }: GlobalSearchDialogProps) {
  const router = useRouter();
  const state = usePanelStore((s) => s.state);
  const theme = getThemeConfig(panel);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        onOpenChange(!open);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onOpenChange]);

  const basePath = `/${panel}`;

  const sections = useMemo(() => {
    const enabled = new Set(state?.settings.enabledSections ?? theme.sections.map((s) => s.id));
    return theme.sections.filter((s) => enabled.has(s.id));
  }, [state?.settings.enabledSections, theme.sections]);

  function navigate(href: string) {
    onOpenChange(false);
    router.push(href);
  }

  return (
    <CommandDialog
      open={open}
      onOpenChange={onOpenChange}
      title="جستجو در دانش‌یار"
      description="بخش‌ها، کارها، یادداشت‌ها و دروس خود را سریع پیدا کنید"
    >
      <CommandInput placeholder="جستجو در بخش‌ها، کارها، جزوه‌ها و درس‌ها..." />
      <CommandList dir="rtl">
        <CommandEmpty>نتیجه‌ای یافت نشد.</CommandEmpty>

        <CommandGroup heading="بخش‌های پنل">
          {sections.map((sec) => (
            <CommandItem
              key={sec.id}
              value={`${sec.label} ${sec.description}`}
              onSelect={() => navigate(sec.slug ? `${basePath}/${sec.slug}` : basePath)}
            >
              <SectionIcon name={sec.icon} className="size-4" />
              <span>{sec.label}</span>
            </CommandItem>
          ))}
        </CommandGroup>

        {state && state.tasks.length > 0 && (
          <CommandGroup heading="کارها و تکالیف">
            {state.tasks.slice(0, 12).map((t) => (
              <CommandItem
                key={t.id}
                value={`کار ${t.title} ${t.tags.join(" ")}`}
                onSelect={() => navigate(`${basePath}/tasks`)}
              >
                <SectionIcon name="check-circle" className="size-4" />
                <span>{t.title}</span>
              </CommandItem>
            ))}
          </CommandGroup>
        )}

        {state && state.notes.length > 0 && (
          <CommandGroup heading="جزوه و یادداشت‌ها">
            {state.notes.slice(0, 12).map((n) => (
              <CommandItem
                key={n.id}
                value={`یادداشت ${n.title} ${n.tags.join(" ")}`}
                onSelect={() => navigate(`${basePath}/notes`)}
              >
                <SectionIcon name="file-text" className="size-4" />
                <span>{n.title}</span>
              </CommandItem>
            ))}
          </CommandGroup>
        )}

        {state && state.courses.length > 0 && (
          <CommandGroup heading="درس‌ها و منابع">
            {state.courses.map((c) => (
              <CommandItem
                key={c.id}
                value={`درس ${c.title} ${c.code ?? ""}`}
                onSelect={() =>
                  navigate(
                    c.moduleSlug
                      ? `${basePath}/courses?module=${c.moduleSlug}`
                      : `${basePath}/courses`
                  )
                }
              >
                <SectionIcon name="book-open" className="size-4" />
                <span>{c.title}</span>
              </CommandItem>
            ))}
          </CommandGroup>
        )}
      </CommandList>
    </CommandDialog>
  );
}
