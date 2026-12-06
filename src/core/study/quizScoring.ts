import type { QuizQuestion } from "@/core/storage/types";

export interface QuizScoreSummary {
  correct: number;
  total: number;
  percent: number;
  passed: boolean;
}

export function scoreQuizAttempt(
  questions: QuizQuestion[],
  answers: Record<string, number>,
  passThresholdPercent = 60
): QuizScoreSummary {
  const total = questions.length;
  if (total === 0) {
    return { correct: 0, total: 0, percent: 0, passed: false };
  }
  let correct = 0;
  for (const q of questions) {
    if (answers[q.id] === q.correctIndex) {
      correct += 1;
    }
  }
  const percent = Math.round((correct / total) * 100);
  return {
    correct,
    total,
    percent,
    passed: percent >= passThresholdPercent,
  };
}
