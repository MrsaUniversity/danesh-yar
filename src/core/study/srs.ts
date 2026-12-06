import type { FlashcardItem } from "@/core/storage/types";

export type ReviewRating = "again" | "hard" | "good" | "easy";

export function scheduleFlashcardReview(
  card: FlashcardItem,
  rating: ReviewRating,
  intervalsHours: number[] = [12, 24, 72, 168, 360],
  nowMs: number = Date.now()
): FlashcardItem {
  const maxBox = intervalsHours.length;
  let nextBox = card.box;
  let ease = card.easeFactor || 2.5;

  if (rating === "again") {
    nextBox = 1;
    ease = Math.max(1.3, ease - 0.2);
  } else if (rating === "hard") {
    nextBox = Math.max(1, card.box);
    ease = Math.max(1.3, ease - 0.1);
  } else if (rating === "good") {
    nextBox = Math.min(maxBox, card.box + 1);
  } else {
    nextBox = Math.min(maxBox, card.box + 2);
    ease = Math.min(3.0, ease + 0.15);
  }

  const baseHours = intervalsHours[nextBox - 1] ?? 24;
  const intervalHours =
    rating === "easy"
      ? Math.round(baseHours * 1.3)
      : rating === "hard"
        ? Math.round(baseHours * 0.7)
        : baseHours;

  const nextReviewAt = new Date(nowMs + intervalHours * 3600_000).toISOString();

  return {
    ...card,
    box: nextBox,
    intervalHours,
    easeFactor: Number(ease.toFixed(2)),
    nextReviewAt,
    lastReviewedAt: new Date(nowMs).toISOString(),
    reps: card.reps + 1,
  };
}
