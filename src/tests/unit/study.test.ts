import { describe, it, expect } from "vitest";
import { scoreQuizAttempt } from "@/core/study/quizScoring";
import { scheduleFlashcardReview } from "@/core/study/srs";
import type { FlashcardItem, QuizQuestion } from "@/core/storage/types";

describe("SRS Scheduling & Quiz Scoring", () => {
  it("advances or resets Leitner/SM-2 box and calculates nextReviewAt", () => {
    const now = new Date("2026-12-06T12:00:00Z").getTime();
    const card: FlashcardItem = {
      id: "c1",
      front: "Arbitration",
      back: "داوری",
      box: 2,
      intervalHours: 24,
      easeFactor: 2.5,
      nextReviewAt: new Date(now).toISOString(),
      reps: 1,
    };

    const good = scheduleFlashcardReview(card, "good", [12, 24, 72, 168, 360], now);
    expect(good.box).toBe(3);
    expect(good.intervalHours).toBe(72);
    expect(good.reps).toBe(2);

    const again = scheduleFlashcardReview(good, "again", [12, 24, 72, 168, 360], now);
    expect(again.box).toBe(1);
    expect(again.intervalHours).toBe(12);
    expect(again.easeFactor).toBeLessThan(good.easeFactor);
  });

  it("scores quiz attempts accurately", () => {
    const questions: QuizQuestion[] = [
      { id: "q1", prompt: "Q1", options: ["A", "B"], correctIndex: 0 },
      { id: "q2", prompt: "Q2", options: ["A", "B"], correctIndex: 1 },
      { id: "q3", prompt: "Q3", options: ["A", "B"], correctIndex: 0 },
    ];
    const summary = scoreQuizAttempt(questions, { q1: 0, q2: 0, q3: 0 });
    expect(summary.correct).toBe(2);
    expect(summary.total).toBe(3);
    expect(summary.percent).toBe(67);
    expect(summary.passed).toBe(true);
  });
});
