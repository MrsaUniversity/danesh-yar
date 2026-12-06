"use client";

import { useCallback, useState } from "react";
import { useNotice } from "@/core/notices/NoticeContext";
import { usePanelStore } from "@/core/storage/store";

export function useSectionExport() {
  const { notify } = useNotice();
  const state = usePanelStore((s) => s.state);
  const logEvent = usePanelStore((s) => s.logEvent);
  const [exporting, setExporting] = useState(false);

  const exportSection = useCallback(
    async (section: string, format: "pdf" | "xlsx") => {
      if (!state) {
        notify.error("داده‌ای برای خروجی گرفتن وجود ندارد");
        return;
      }
      setExporting(true);
      try {
        const res = await fetch(`/api/export/${encodeURIComponent(section)}?format=${format}`, {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ state }),
        });

        if (!res.ok) {
          const errJson = (await res.json().catch(() => null)) as { error?: string } | null;
          notify.error(errJson?.error || "تولید فایل خروجی با خطا مواجه شد");
          return;
        }

        const blob = await res.blob();
        if (blob.size === 0) {
          notify.error("فایل خروجی خالی است؛ لطفاً داده‌های این بخش را بررسی کنید.");
          return;
        }

        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `daneshyar-${section}.${format}`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);

        logEvent("export", { section, format });
        notify.success(`فایل ${format.toUpperCase()} با موفقیت دانلود شد`);
      } catch {
        notify.error("خطا در دریافت فایل خروجی از سرور");
      } finally {
        setExporting(false);
      }
    },
    [state, notify, logEvent]
  );

  return { exportSection, exporting };
}
