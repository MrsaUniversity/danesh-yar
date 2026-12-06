"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Layers, Play, Plus, RotateCw, Trash2 } from "lucide-react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { SectionHeader } from "@/components/shared/SectionHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useNotice } from "@/core/notices/NoticeContext";
import { usePanelStore } from "@/core/storage/store";
import type { FlashcardDeck, FlashcardItem } from "@/core/storage/types";
import { scheduleFlashcardReview, type ReviewRating } from "@/core/study/srs";
import { toPersianDigits } from "@/core/utils/digits";
import type { PanelType } from "@/themes/types";
import { useExport } from "./useExportHelper";

const deckSchema = z.object({
  title: z.string().trim().min(1, "عنوان بسته الزامی است"),
  description: z.string().optional(),
});

const cardSchema = z.object({
  front: z.string().trim().min(1, "روی کارت الزامی است"),
  back: z.string().trim().min(1, "پشت کارت الزامی است"),
});

export function FlashcardsSection({ panel }: { panel: PanelType }) {
  const { notify, confirmDestructive } = useNotice();
  const { exportSection } = useExport();
  const state = usePanelStore((s) => s.state);
  const decks = useMemo(() => state?.flashcardDecks ?? [], [state?.flashcardDecks]);
  const updateState = usePanelStore((s) => s.updateState);

  const [deckDialogOpen, setDeckDialogOpen] = useState(false);
  const [addCardDeckId, setAddCardDeckId] = useState<string | null>(null);
  const [reviewDeckId, setReviewDeckId] = useState<string | null>(null);
  const [flipped, setFlipped] = useState(false);

  const deckForm = useForm<z.infer<typeof deckSchema>>({
    resolver: zodResolver(deckSchema),
    defaultValues: { title: "", description: "" },
  });

  const cardForm = useForm<z.infer<typeof cardSchema>>({
    resolver: zodResolver(cardSchema),
    defaultValues: { front: "", back: "" },
  });

  const reviewQueue = useMemo(() => {
    if (!reviewDeckId) return [];
    const deck = decks.find((d) => d.id === reviewDeckId);
    if (!deck) return [];
    const now = Date.now();
    const due = deck.cards.filter((c) => new Date(c.nextReviewAt).getTime() <= now);
    return due.length > 0 ? due : deck.cards;
  }, [decks, reviewDeckId]);

  const activeCard = reviewQueue[0] ?? null;

  function createDeck(values: z.infer<typeof deckSchema>) {
    const nowIso = new Date().toISOString();
    const deck: FlashcardDeck = {
      id: crypto.randomUUID(),
      title: values.title,
      description: values.description,
      cards: [],
      updatedAt: nowIso,
    };
    updateState((prev) => ({
      ...prev,
      flashcardDecks: [deck, ...prev.flashcardDecks],
    }));
    notify.success("بسته فلش‌کارت ساخته شد");
    setDeckDialogOpen(false);
    deckForm.reset();
  }

  function addCard(values: z.infer<typeof cardSchema>) {
    if (!addCardDeckId) return;
    const nowIso = new Date().toISOString();
    const card: FlashcardItem = {
      id: crypto.randomUUID(),
      front: values.front,
      back: values.back,
      box: 1,
      intervalHours: state?.settings.srsIntervalsHours[0] ?? 12,
      easeFactor: 2.5,
      nextReviewAt: nowIso,
      reps: 0,
    };
    updateState((prev) => ({
      ...prev,
      flashcardDecks: prev.flashcardDecks.map((d) =>
        d.id === addCardDeckId ? { ...d, cards: [...d.cards, card], updatedAt: nowIso } : d
      ),
    }));
    notify.success("کارت اضافه شد");
    cardForm.reset();
    setAddCardDeckId(null);
  }

  function rateCard(rating: ReviewRating) {
    if (!reviewDeckId || !activeCard) return;
    const intervals = state?.settings.srsIntervalsHours ?? [12, 24, 72, 168, 360];
    const nextCard = scheduleFlashcardReview(activeCard, rating, intervals);
    const nowIso = new Date().toISOString();
    updateState((prev) => ({
      ...prev,
      flashcardDecks: prev.flashcardDecks.map((d) =>
        d.id === reviewDeckId
          ? {
              ...d,
              cards: d.cards.map((c) => (c.id === activeCard.id ? nextCard : c)),
              updatedAt: nowIso,
            }
          : d
      ),
      activityLog: [
        {
          id: crypto.randomUUID(),
          type: "flashcard_review",
          timestamp: nowIso,
          payload: { deckId: reviewDeckId, cardId: activeCard.id, rating },
        },
        ...prev.activityLog,
      ],
    }));
    setFlipped(false);
  }

  function deleteDeck(deck: FlashcardDeck) {
    confirmDestructive({
      title: `حذف بسته «${deck.title}»`,
      description: `تمام ${toPersianDigits(deck.cards.length)} کارت داخل این بسته حذف خواهند شد.`,
      onConfirm: () => {
        updateState((prev) => ({
          ...prev,
          flashcardDecks: prev.flashcardDecks.filter((d) => d.id !== deck.id),
        }));
        if (reviewDeckId === deck.id) setReviewDeckId(null);
        notify.info("بسته حذف شد");
      },
    });
  }

  const tradeLawSrsCount =
    panel === "girl" ? Object.keys(state?.girlLegacyModules?.tradeLaw.srs ?? {}).length : 0;

  return (
    <div>
      <SectionHeader
        panel={panel}
        sectionId="flashcards"
        title="فلش‌کارت و مرور فاصله‌دار"
        description="مرور هوشمند با الگوریتم لایتنر / SM-2 بر اساس بازه‌های قابل تنظیم"
        onExport={(fmt) => void exportSection("flashcards", fmt)}
        actions={
          <Button variant="gradient" size="sm" onClick={() => setDeckDialogOpen(true)}>
            <Plus className="size-4" />
            <span>بسته جدید</span>
          </Button>
        }
      />

      {panel === "girl" && (
        <Card
          variant="glass"
          className="mb-4 flex flex-wrap items-center justify-between gap-3 p-4"
        >
          <div>
            <p className="text-sm font-extrabold">مرور شبانه واژگان حقوق تجارت بین‌الملل</p>
            <p className="text-xs text-muted-foreground">
              تعداد واژگان در حافظه SRS تجارت بین‌الملل: {toPersianDigits(tradeLawSrsCount)}
            </p>
          </div>
          <Button asChild variant="gradient" size="sm">
            <Link href="/girl/courses?module=trade-law&tab=nightly">باز کردن مرور شبانه ←</Link>
          </Button>
        </Card>
      )}

      {reviewDeckId && activeCard ? (
        <Card variant="glass" className="mx-auto max-w-xl p-6 text-center">
          <div className="mb-4 flex items-center justify-between">
            <Badge variant="secondary">جعبه {toPersianDigits(activeCard.box)}</Badge>
            <Button variant="ghost" size="xs" onClick={() => setReviewDeckId(null)}>
              پایان جلسه مرور
            </Button>
          </div>

          <div className="my-6 min-h-[160px] rounded-2xl border border-border/70 bg-background/40 p-6 flex flex-col items-center justify-center">
            <p className="text-lg font-extrabold">{activeCard.front}</p>
            {flipped && (
              <div className="mt-4 border-t border-border/50 pt-4 text-base font-semibold text-primary">
                {activeCard.back}
              </div>
            )}
          </div>

          {!flipped ? (
            <Button variant="gradient" onClick={() => setFlipped(true)} className="gap-2">
              <RotateCw className="size-4" />
              نمایش پاسخ
            </Button>
          ) : (
            <div className="flex flex-wrap justify-center gap-2">
              <Button variant="destructive" size="sm" onClick={() => rateCard("again")}>
                دوباره
              </Button>
              <Button variant="outline" size="sm" onClick={() => rateCard("hard")}>
                سخت
              </Button>
              <Button variant="default" size="sm" onClick={() => rateCard("good")}>
                خوب
              </Button>
              <Button variant="gradient" size="sm" onClick={() => rateCard("easy")}>
                آسان
              </Button>
            </div>
          )}
        </Card>
      ) : decks.length === 0 ? (
        <Card variant="glass" className="p-8 text-center">
          <Layers className="mx-auto mb-2 size-10 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">هنوز بسته‌ای نداری. اولین بسته را بساز!</p>
          <Button
            variant="gradient"
            size="sm"
            className="mt-3"
            onClick={() => setDeckDialogOpen(true)}
          >
            ساخت بسته
          </Button>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {decks.map((deck) => {
            const now = Date.now();
            const due = deck.cards.filter((c) => new Date(c.nextReviewAt).getTime() <= now).length;
            return (
              <Card
                key={deck.id}
                variant="glass"
                className="flex flex-col justify-between gap-4 p-5"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-base font-extrabold">{deck.title}</h3>
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      aria-label="حذف بسته"
                      onClick={() => deleteDeck(deck)}
                    >
                      <Trash2 className="size-4 text-destructive" />
                    </Button>
                  </div>
                  {deck.description && (
                    <p className="mt-1 text-xs text-muted-foreground">{deck.description}</p>
                  )}
                  <div className="mt-3 flex gap-2">
                    <Badge variant="secondary">{toPersianDigits(deck.cards.length)} کارت</Badge>
                    <Badge variant={due > 0 ? "default" : "outline"}>
                      {toPersianDigits(due)} آماده مرور
                    </Badge>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <Button variant="outline" size="xs" onClick={() => setAddCardDeckId(deck.id)}>
                    <Plus className="size-3.5" />
                    افزودن کارت
                  </Button>
                  <Button
                    variant="gradient"
                    size="xs"
                    disabled={deck.cards.length === 0}
                    onClick={() => {
                      setFlipped(false);
                      setReviewDeckId(deck.id);
                    }}
                  >
                    <Play className="size-3.5" />
                    شروع مرور
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Dialog open={deckDialogOpen} onOpenChange={setDeckDialogOpen}>
        <DialogContent dir="rtl" className="sm:max-w-sm">
          <DialogHeader className="text-right">
            <DialogTitle>ساخت بسته فلش‌کارت</DialogTitle>
          </DialogHeader>
          <form onSubmit={deckForm.handleSubmit(createDeck)} className="flex flex-col gap-3">
            <Controller
              control={deckForm.control}
              name="title"
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="d-title">عنوان بسته</FieldLabel>
                  <Input id="d-title" {...field} />
                  {fieldState.error && <FieldError>{fieldState.error.message}</FieldError>}
                </Field>
              )}
            />
            <Controller
              control={deckForm.control}
              name="description"
              render={({ field }) => (
                <Field>
                  <FieldLabel htmlFor="d-desc">توضیحات</FieldLabel>
                  <Input id="d-desc" {...field} />
                </Field>
              )}
            />
            <DialogFooter className="gap-2 sm:justify-start">
              <Button type="submit" variant="gradient">
                ساخت
              </Button>
              <Button type="button" variant="outline" onClick={() => setDeckDialogOpen(false)}>
                انصراف
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(addCardDeckId)} onOpenChange={(o) => !o && setAddCardDeckId(null)}>
        <DialogContent dir="rtl" className="sm:max-w-sm">
          <DialogHeader className="text-right">
            <DialogTitle>افزودن کارت جدید</DialogTitle>
          </DialogHeader>
          <form onSubmit={cardForm.handleSubmit(addCard)} className="flex flex-col gap-3">
            <Controller
              control={cardForm.control}
              name="front"
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="fc-front">روی کارت (سؤال / واژه)</FieldLabel>
                  <Textarea id="fc-front" rows={2} {...field} />
                  {fieldState.error && <FieldError>{fieldState.error.message}</FieldError>}
                </Field>
              )}
            />
            <Controller
              control={cardForm.control}
              name="back"
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="fc-back">پشت کارت (پاسخ / معنی)</FieldLabel>
                  <Textarea id="fc-back" rows={2} {...field} />
                  {fieldState.error && <FieldError>{fieldState.error.message}</FieldError>}
                </Field>
              )}
            />
            <DialogFooter className="gap-2 sm:justify-start">
              <Button type="submit" variant="gradient">
                افزودن
              </Button>
              <Button type="button" variant="outline" onClick={() => setAddCardDeckId(null)}>
                انصراف
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
