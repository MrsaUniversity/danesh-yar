"use client";

import React, { useEffect, useRef, useState } from "react";
import { Lock, Plus, ShieldAlert, Trash2, Unlock } from "lucide-react";
import { SectionHeader } from "@/components/shared/SectionHeader";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  createPinVerifier,
  decryptJournalPayload,
  deriveJournalKey,
  encryptJournalPayload,
  generateSaltB64,
  verifyPinWithCanary,
} from "@/core/crypto/journalCrypto";
import { useNotice } from "@/core/notices/NoticeContext";
import { usePanelStore } from "@/core/storage/store";
import type { EncryptedJournalEntry } from "@/core/storage/types";
import { toPersianDigits } from "@/core/utils/digits";
import { formatJalaliDateTime } from "@/core/utils/jalali";
import type { PanelType } from "@/themes/types";

interface PlainJournalEntry {
  id: string;
  title: string;
  content: string;
  createdAt: string;
}

export function JournalSection({ panel }: { panel: PanelType }) {
  const { notify, confirmDestructive } = useNotice();
  const state = usePanelStore((s) => s.state);
  const updateState = usePanelStore((s) => s.updateState);
  const journal = state?.journal ?? { entries: [] };

  const [pinInput, setPinInput] = useState("");
  const [confirmPinInput, setConfirmPinInput] = useState("");
  const [cryptoKey, setCryptoKey] = useState<CryptoKey | null>(null);
  const [decryptedEntries, setDecryptedEntries] = useState<PlainJournalEntry[]>([]);
  const [newTitle, setNewTitle] = useState("");
  const [newBody, setNewBody] = useState("");
  const [busy, setBusy] = useState(false);

  const idleMinutes = state?.settings.journalAutoLockMinutes ?? 10;
  const idleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const lockJournal = () => {
    setCryptoKey(null);
    setDecryptedEntries([]);
    setPinInput("");
  };

  // Auto-lock after N idle minutes (Addendum §D)
  useEffect(() => {
    if (!cryptoKey) return;
    const resetIdle = () => {
      if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
      idleTimerRef.current = setTimeout(() => {
        lockJournal();
        notify.info("دفترچه شخصی به دلیل عدم فعالیت قفل شد.");
      }, idleMinutes * 60_000);
    };
    resetIdle();
    window.addEventListener("mousemove", resetIdle);
    window.addEventListener("keydown", resetIdle);
    return () => {
      if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
      window.removeEventListener("mousemove", resetIdle);
      window.removeEventListener("keydown", resetIdle);
    };
  }, [cryptoKey, idleMinutes, notify]);

  // Unsaved draft guard
  useEffect(() => {
    function onBeforeUnload(e: BeforeUnloadEvent) {
      if (newTitle.trim() || newBody.trim()) {
        e.preventDefault();
        e.returnValue = "";
      }
    }
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [newTitle, newBody]);

  const isPinConfigured = Boolean(journal.saltB64 && journal.pinVerifier);

  async function setupPin() {
    if (pinInput.length < 4) {
      notify.error("پین باید حداقل ۴ کاراکتر باشد");
      return;
    }
    if (pinInput !== confirmPinInput) {
      notify.error("تکرار پین مطابقت ندارد");
      return;
    }
    setBusy(true);
    try {
      const saltB64 = generateSaltB64();
      const key = await deriveJournalKey(pinInput, saltB64);
      const verifier = await createPinVerifier(key);
      updateState((prev) => ({
        ...prev,
        journal: { ...prev.journal, saltB64, pinVerifier: verifier },
      }));
      setCryptoKey(key);
      setDecryptedEntries([]);
      setPinInput("");
      setConfirmPinInput("");
      notify.success("رمزنگاری دفترچه با کلید AES-GCM فعال شد");
    } finally {
      setBusy(false);
    }
  }

  async function unlockJournal() {
    if (!journal.saltB64 || !journal.pinVerifier) return;
    setBusy(true);
    try {
      const key = await deriveJournalKey(pinInput, journal.saltB64);
      const ok = await verifyPinWithCanary(key, journal.pinVerifier);
      if (!ok) {
        notify.error("پین اشتباه است");
        return;
      }
      const list: PlainJournalEntry[] = [];
      for (const item of journal.entries) {
        try {
          const dec = await decryptJournalPayload<{ title: string; content: string }>(
            key,
            item.ivB64,
            item.ciphertextB64
          );
          list.push({
            id: item.id,
            title: dec.title,
            content: dec.content,
            createdAt: item.createdAt,
          });
        } catch {
          // skip unreadable
        }
      }
      setCryptoKey(key);
      setDecryptedEntries(list);
      setPinInput("");
    } finally {
      setBusy(false);
    }
  }

  async function addEntry() {
    if (!cryptoKey) return;
    if (!newTitle.trim() || !newBody.trim()) {
      notify.error("عنوان و متن یادداشت را بنویس");
      return;
    }
    const nowIso = new Date().toISOString();
    const id = crypto.randomUUID();
    const encrypted = await encryptJournalPayload(cryptoKey, {
      title: newTitle.trim(),
      content: newBody.trim(),
    });
    const record: EncryptedJournalEntry = {
      id,
      ivB64: encrypted.ivB64,
      ciphertextB64: encrypted.ciphertextB64,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    updateState((prev) => ({
      ...prev,
      journal: {
        ...prev.journal,
        entries: [record, ...prev.journal.entries],
      },
      activityLog: [
        {
          id: crypto.randomUUID(),
          type: "journal_save",
          timestamp: nowIso,
          payload: { entryId: id }, // never log plaintext!
        },
        ...prev.activityLog,
      ],
    }));
    setDecryptedEntries((prev) => [
      { id, title: newTitle.trim(), content: newBody.trim(), createdAt: nowIso },
      ...prev,
    ]);
    setNewTitle("");
    setNewBody("");
    notify.success("یادداشت رمزنگاری و ذخیره شد");
  }

  function deleteEntry(id: string) {
    confirmDestructive({
      title: "حذف یادداشت خصوصی",
      description: "این یادداشت رمزنگاری‌شده برای همیشه حذف خواهد شد.",
      onConfirm: () => {
        updateState((prev) => ({
          ...prev,
          journal: {
            ...prev.journal,
            entries: prev.journal.entries.filter((e) => e.id !== id),
          },
        }));
        setDecryptedEntries((prev) => prev.filter((e) => e.id !== id));
        notify.info("یادداشت حذف شد");
      },
    });
  }

  return (
    <div>
      <SectionHeader
        panel={panel}
        sectionId="journal"
        title="دفترچه شخصی (رمزنگاری‌شده)"
        description="رمزنگاری سرتاسری در مرورگر با AES-GCM و کلید PBKDF2؛ متن ساده هرگز به سرور ارسال نمی‌شود"
        actions={
          cryptoKey ? (
            <Button variant="outline" size="sm" onClick={lockJournal} className="gap-1.5">
              <Lock className="size-4" />
              <span>قفل کردن فوری</span>
            </Button>
          ) : undefined
        }
      />

      <Alert className="mb-4 border-amber-400/60 bg-amber-500/10">
        <ShieldAlert className="size-4 text-amber-500" />
        <AlertDescription className="text-xs leading-6">
          یادداشت‌های دفترچه شخصی تنها با پین شما رمزگشایی می‌شوند. در صورت فراموشی پین، هیچ راهی
          برای بازیابی یادداشت‌های رمزنگاری‌شده وجود ندارد. قفل خودکار پس از{" "}
          {toPersianDigits(idleMinutes)} دقیقه عدم فعالیت فعال است.
        </AlertDescription>
      </Alert>

      {!isPinConfigured ? (
        <Card variant="glass" className="mx-auto max-w-md p-6">
          <div className="mb-4 flex items-center gap-2">
            <Lock className="size-5 text-primary" />
            <h3 className="text-base font-extrabold">تنظیم پین دفترچه شخصی</h3>
          </div>
          <div className="flex flex-col gap-3">
            <div>
              <Label htmlFor="j-pin-setup">پین جدید (حداقل ۴ کاراکتر)</Label>
              <Input
                id="j-pin-setup"
                type="password"
                dir="ltr"
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                className="mt-1"
              />
            </div>
            <div>
              <Label htmlFor="j-pin-confirm">تکرار پین</Label>
              <Input
                id="j-pin-confirm"
                type="password"
                dir="ltr"
                value={confirmPinInput}
                onChange={(e) => setConfirmPinInput(e.target.value)}
                className="mt-1"
              />
            </div>
            <Button variant="gradient" disabled={busy} onClick={() => void setupPin()}>
              فعال‌سازی دفترچه امن
            </Button>
          </div>
        </Card>
      ) : !cryptoKey ? (
        <Card variant="glass" className="mx-auto max-w-md p-6 text-center">
          <Lock className="mx-auto mb-3 size-10 text-primary" />
          <h3 className="text-base font-extrabold">دفترچه قفل است</h3>
          <p className="mt-1 mb-4 text-xs text-muted-foreground">
            برای مشاهده و ثبت یادداشت‌های محرمانه ({toPersianDigits(journal.entries.length)} مورد)،
            پین خود را وارد کنید.
          </p>
          <div className="flex flex-col gap-3 text-right">
            <Input
              type="password"
              dir="ltr"
              placeholder="پین دفترچه..."
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
            />
            <Button
              variant="gradient"
              disabled={busy}
              onClick={() => void unlockJournal()}
              className="gap-2"
            >
              <Unlock className="size-4" />
              <span>باز کردن قفل</span>
            </Button>
          </div>
        </Card>
      ) : (
        <div className="grid gap-5 lg:grid-cols-[1fr_1.2fr]">
          <Card variant="glass" className="flex flex-col gap-3 p-5">
            <h3 className="text-base font-extrabold">یادداشت محرمانه جدید</h3>
            <div>
              <Label htmlFor="j-title">عنوان</Label>
              <Input
                id="j-title"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                className="mt-1"
              />
            </div>
            <div>
              <Label htmlFor="j-body">متن</Label>
              <Textarea
                id="j-body"
                rows={7}
                value={newBody}
                onChange={(e) => setNewBody(e.target.value)}
                className="mt-1"
              />
            </div>
            <Button variant="gradient" onClick={() => void addEntry()} className="gap-2">
              <Plus className="size-4" />
              <span>رمزنگاری و ذخیره</span>
            </Button>
          </Card>

          <div className="flex flex-col gap-3">
            {decryptedEntries.length === 0 ? (
              <Card variant="glass" className="p-8 text-center text-xs text-muted-foreground">
                هنوز یادداشتی در دفترچه رمزنگاری‌شده نداری.
              </Card>
            ) : (
              decryptedEntries.map((entry) => (
                <Card key={entry.id} variant="glass" className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h4 className="text-sm font-extrabold">{entry.title}</h4>
                      <Badge variant="outline" className="mt-1 text-[10px]">
                        {formatJalaliDateTime(entry.createdAt)}
                      </Badge>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      aria-label="حذف یادداشت"
                      onClick={() => deleteEntry(entry.id)}
                    >
                      <Trash2 className="size-3.5 text-destructive" />
                    </Button>
                  </div>
                  <p className="mt-2.5 text-xs leading-6 whitespace-pre-wrap">{entry.content}</p>
                </Card>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
