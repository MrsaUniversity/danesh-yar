"use client";

import React, { createContext, useCallback, useContext, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export interface DestructiveConfirmOptions {
  title: string;
  description: string;
  confirmWord?: string;
  confirmButtonLabel?: string;
  onConfirm: () => void | Promise<void>;
}

interface NoticeContextValue {
  notify: {
    success: (title: string, description?: string) => void;
    info: (title: string, description?: string) => void;
    warning: (title: string, description?: string) => void;
    error: (title: string, description?: string) => void;
  };
  confirmDestructive: (opts: DestructiveConfirmOptions) => void;
}

const NoticeContext = createContext<NoticeContextValue | null>(null);

export function NoticeProvider({ children }: { children: React.ReactNode }) {
  const [confirmState, setConfirmState] = useState<DestructiveConfirmOptions | null>(null);
  const [typedWord, setTypedWord] = useState("");
  const [busy, setBusy] = useState(false);

  const confirmDestructive = useCallback((opts: DestructiveConfirmOptions) => {
    setTypedWord("");
    setConfirmState(opts);
  }, []);

  const notify = useMemo(
    () => ({
      success: (title: string, description?: string) => toast.success(title, { description }),
      info: (title: string, description?: string) => toast.info(title, { description }),
      warning: (title: string, description?: string) => toast.warning(title, { description }),
      error: (title: string, description?: string) => toast.error(title, { description }),
    }),
    []
  );

  const requiredWord = confirmState?.confirmWord ?? "حذف";
  const canConfirm = typedWord.trim() === requiredWord;

  async function handleConfirm() {
    if (!confirmState || !canConfirm) return;
    setBusy(true);
    try {
      await confirmState.onConfirm();
      setConfirmState(null);
      setTypedWord("");
    } finally {
      setBusy(false);
    }
  }

  return (
    <NoticeContext.Provider value={{ notify, confirmDestructive }}>
      {children}
      <AlertDialog
        open={Boolean(confirmState)}
        onOpenChange={(open) => {
          if (!open && !busy) {
            setConfirmState(null);
            setTypedWord("");
          }
        }}
      >
        <AlertDialogContent dir="rtl">
          <AlertDialogHeader className="text-right">
            <AlertDialogTitle>{confirmState?.title}</AlertDialogTitle>
            <AlertDialogDescription className="leading-7">
              {confirmState?.description}
            </AlertDialogDescription>
          </AlertDialogHeader>

          <div className="my-2 flex flex-col gap-2">
            <Label htmlFor="destructive-confirm-input" className="text-xs font-bold">
              برای تأیید، کلمه «{requiredWord}» را بنویس:
            </Label>
            <Input
              id="destructive-confirm-input"
              value={typedWord}
              onChange={(e) => setTypedWord(e.target.value)}
              placeholder={requiredWord}
              autoFocus
            />
          </div>

          <AlertDialogFooter className="gap-2 sm:justify-start">
            <AlertDialogAction
              disabled={!canConfirm || busy}
              onClick={(e) => {
                e.preventDefault();
                void handleConfirm();
              }}
              className="bg-destructive text-white hover:bg-destructive/90 disabled:opacity-40"
            >
              {confirmState?.confirmButtonLabel ?? "تأیید و ادامه"}
            </AlertDialogAction>
            <AlertDialogCancel disabled={busy}>انصراف</AlertDialogCancel>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </NoticeContext.Provider>
  );
}

export function useNotice(): NoticeContextValue {
  const ctx = useContext(NoticeContext);
  if (!ctx) {
    throw new Error("useNotice must be used inside NoticeProvider");
  }
  return ctx;
}
