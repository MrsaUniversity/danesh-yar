import type { PanelState } from "@/core/storage/types";
import { toPersianDigits } from "@/core/utils/digits";
import { formatJalaliDateTime, formatJalaliShort } from "@/core/utils/jalali";

export const EXPORTABLE_SECTIONS = [
  "calendar",
  "tasks",
  "courses",
  "notes",
  "flashcards",
  "exams",
  "research",
  "projects",
  "timer",
  "goals",
  "reports",
  "preview",
] as const;

export type ExportableSection = (typeof EXPORTABLE_SECTIONS)[number];

export interface ExportColumn {
  header: string;
  key: string;
  width?: number;
}

export interface ExportSheetData {
  name: string;
  columns: ExportColumn[];
  rows: Array<Record<string, string | number>>;
}

export interface ExportDocumentData {
  section: ExportableSection;
  title: string;
  sheets: ExportSheetData[];
}

const MAX_ROWS = 2000;

export function sanitizeCell(value: unknown): string {
  const s = value === null || value === undefined ? "" : String(value);
  const trimmed = s.replace(/\r/g, " ");
  // Prevent Excel formula injection
  if (/^[=+\-@\t]/.test(trimmed)) {
    return `'${trimmed}`;
  }
  return trimmed;
}

export function mapSectionToExportData(
  section: ExportableSection,
  state: PanelState
): ExportDocumentData {
  switch (section) {
    case "calendar":
      return {
        section,
        title: "برنامه‌ریزی و تقویم",
        sheets: [
          {
            name: "رویدادهای تقویم",
            columns: [
              { header: "عنوان", key: "title", width: 30 },
              { header: "تاریخ شمسی", key: "jalaliDate", width: 16 },
              { header: "تاریخ میلادی", key: "isoDate", width: 14 },
              { header: "ساعت", key: "time", width: 12 },
              { header: "دسته‌بندی", key: "category", width: 16 },
              { header: "توضیحات", key: "notes", width: 32 },
            ],
            rows: state.calendarEvents.slice(0, MAX_ROWS).map((e) => ({
              title: sanitizeCell(e.title),
              jalaliDate: formatJalaliShort(e.date),
              isoDate: sanitizeCell(e.date),
              time: sanitizeCell(e.time || "—"),
              category: sanitizeCell(e.category),
              notes: sanitizeCell(e.notes || ""),
            })),
          },
        ],
      };

    case "tasks":
      return {
        section,
        title: "کارها و تکالیف",
        sheets: [
          {
            name: "لیست کارها",
            columns: [
              { header: "عنوان", key: "title", width: 32 },
              { header: "وضعیت", key: "status", width: 14 },
              { header: "اولویت", key: "priority", width: 12 },
              { header: "ستاره‌دار", key: "starred", width: 10 },
              { header: "سررسید شمسی", key: "dueJalali", width: 16 },
              { header: "سررسید میلادی", key: "dueIso", width: 14 },
              { header: "برچسب‌ها", key: "tags", width: 22 },
            ],
            rows: state.tasks.slice(0, MAX_ROWS).map((t) => ({
              title: sanitizeCell(t.title),
              status:
                t.status === "done"
                  ? "تکمیل‌شده"
                  : t.status === "in_progress"
                    ? "در حال انجام"
                    : "در انتظار",
              priority: t.priority === "high" ? "فوری" : t.priority === "medium" ? "متوسط" : "عادی",
              starred: t.starred ? "بله" : "خیر",
              dueJalali: t.dueDate ? formatJalaliShort(t.dueDate) : "—",
              dueIso: sanitizeCell(t.dueDate || "—"),
              tags: sanitizeCell(t.tags.join("، ")),
            })),
          },
        ],
      };

    case "courses":
      return {
        section,
        title: "درس‌ها و منابع من",
        sheets: [
          {
            name: "درس‌ها",
            columns: [
              { header: "عنوان درس", key: "title", width: 32 },
              { header: "کد", key: "code", width: 14 },
              { header: "پیشرفت (٪)", key: "progress", width: 14 },
              { header: "تعداد منابع", key: "resourceCount", width: 14 },
            ],
            rows: state.courses.slice(0, MAX_ROWS).map((c) => ({
              title: sanitizeCell(c.title),
              code: sanitizeCell(c.code || "—"),
              progress: toPersianDigits(c.progress),
              resourceCount: toPersianDigits(c.resources.length),
            })),
          },
          {
            name: "منابع درسی",
            columns: [
              { header: "درس", key: "course", width: 28 },
              { header: "عنوان منبع", key: "title", width: 28 },
              { header: "آدرس", key: "url", width: 36 },
            ],
            rows: state.courses.flatMap((c) =>
              c.resources.map((r) => ({
                course: sanitizeCell(c.title),
                title: sanitizeCell(r.title),
                url: sanitizeCell(r.url),
              }))
            ),
          },
        ],
      };

    case "notes":
      return {
        section,
        title: "جزوه و یادداشت‌ها",
        sheets: [
          {
            name: "یادداشت‌ها",
            columns: [
              { header: "عنوان", key: "title", width: 30 },
              { header: "سنجاق", key: "pinned", width: 10 },
              { header: "برچسب‌ها", key: "tags", width: 22 },
              { header: "محتوا", key: "content", width: 60 },
              { header: "به‌روزرسانی", key: "updated", width: 22 },
            ],
            rows: state.notes.slice(0, MAX_ROWS).map((n) => ({
              title: sanitizeCell(n.title),
              pinned: n.pinned ? "بله" : "خیر",
              tags: sanitizeCell(n.tags.join("، ")),
              content: sanitizeCell(n.content),
              updated: formatJalaliDateTime(n.updatedAt),
            })),
          },
        ],
      };

    case "flashcards":
      return {
        section,
        title: "فلش‌کارت و مرور",
        sheets: [
          {
            name: "کارت‌ها",
            columns: [
              { header: "بسته", key: "deck", width: 24 },
              { header: "روی کارت", key: "front", width: 32 },
              { header: "پشت کارت", key: "back", width: 32 },
              { header: "جعبه", key: "box", width: 10 },
              { header: "تعداد مرور", key: "reps", width: 12 },
            ],
            rows: state.flashcardDecks
              .flatMap((d) =>
                d.cards.map((c) => ({
                  deck: sanitizeCell(d.title),
                  front: sanitizeCell(c.front),
                  back: sanitizeCell(c.back),
                  box: toPersianDigits(c.box),
                  reps: toPersianDigits(c.reps),
                }))
              )
              .slice(0, MAX_ROWS),
          },
        ],
      };

    case "exams":
      return {
        section,
        title: "آزمون و تمرین",
        sheets: [
          {
            name: "نتایج آزمون‌ها",
            columns: [
              { header: "عنوان آزمون", key: "title", width: 30 },
              { header: "موضوع", key: "subject", width: 20 },
              { header: "نمره", key: "score", width: 14 },
              { header: "تاریخ", key: "date", width: 22 },
            ],
            rows: state.quizzes.flatMap((q) =>
              q.attempts.length > 0
                ? q.attempts.map((a) => ({
                    title: sanitizeCell(q.title),
                    subject: sanitizeCell(q.subject),
                    score: `${toPersianDigits(a.score)} از ${toPersianDigits(a.total)}`,
                    date: formatJalaliDateTime(a.date),
                  }))
                : [
                    {
                      title: sanitizeCell(q.title),
                      subject: sanitizeCell(q.subject),
                      score: `${toPersianDigits(q.questions.length)} سؤال (بدون آزمون)`,
                      date: formatJalaliDateTime(q.updatedAt),
                    },
                  ]
            ),
          },
        ],
      };

    case "research":
      return {
        section,
        title: "مدیریت تحقیقات",
        sheets: [
          {
            name: "مقالات و منابع",
            columns: [
              { header: "عنوان", key: "title", width: 36 },
              { header: "نویسنده", key: "authors", width: 22 },
              { header: "سال", key: "year", width: 10 },
              { header: "منبع", key: "source", width: 24 },
              { header: "وضعیت", key: "status", width: 16 },
              { header: "استناد", key: "citation", width: 42 },
            ],
            rows: state.researchItems.slice(0, MAX_ROWS).map((r) => ({
              title: sanitizeCell(r.title),
              authors: sanitizeCell(r.authors),
              year: sanitizeCell(r.year),
              source: sanitizeCell(r.source),
              status: sanitizeCell(r.status),
              citation: sanitizeCell(r.citation),
            })),
          },
        ],
      };

    case "projects":
      return {
        section,
        title: "پروژه‌های برنامه‌نویسی",
        sheets: [
          {
            name: "پروژه‌ها",
            columns: [
              { header: "عنوان پروژه", key: "title", width: 30 },
              { header: "وضعیت", key: "status", width: 14 },
              { header: "تکنولوژی‌ها", key: "stack", width: 26 },
              { header: "مخزن", key: "repo", width: 36 },
              { header: "مایلستون‌ها", key: "milestones", width: 18 },
              { header: "باگ‌های باز", key: "openBugs", width: 14 },
            ],
            rows: state.codingProjects.slice(0, MAX_ROWS).map((p) => ({
              title: sanitizeCell(p.title),
              status: sanitizeCell(p.status),
              stack: sanitizeCell(p.stack.join(", ")),
              repo: sanitizeCell(p.repoUrl || "—"),
              milestones: `${toPersianDigits(p.milestones.filter((m) => m.done).length)}/${toPersianDigits(p.milestones.length)}`,
              openBugs: toPersianDigits(p.bugs.filter((b) => !b.resolved).length),
            })),
          },
        ],
      };

    case "timer":
      return {
        section,
        title: "تمرکز و تایمر",
        sheets: [
          {
            name: "جلسات تمرکز",
            columns: [
              { header: "موضوع", key: "label", width: 28 },
              { header: "مدت (دقیقه)", key: "minutes", width: 14 },
              { header: "حالت", key: "mode", width: 14 },
              { header: "تاریخ شمسی", key: "jalali", width: 22 },
              { header: "تاریخ میلادی", key: "iso", width: 22 },
            ],
            rows: state.focusSessions.slice(0, MAX_ROWS).map((s) => ({
              label: sanitizeCell(s.label || "جلسه مطالعه"),
              minutes: toPersianDigits(s.minutes),
              mode: sanitizeCell(s.mode),
              jalali: formatJalaliDateTime(s.completedAt),
              iso: sanitizeCell(s.completedAt),
            })),
          },
        ],
      };

    case "goals":
      return {
        section,
        title: "اهداف و عادت‌ها",
        sheets: [
          {
            name: "اهداف",
            columns: [
              { header: "عنوان هدف", key: "title", width: 30 },
              { header: "پیشرفت", key: "progress", width: 20 },
              { header: "واحد", key: "unit", width: 14 },
            ],
            rows: state.goals.map((g) => ({
              title: sanitizeCell(g.title),
              progress: `${toPersianDigits(g.current)} از ${toPersianDigits(g.target)}`,
              unit: sanitizeCell(g.unit),
            })),
          },
          {
            name: "عادت‌ها",
            columns: [
              { header: "عنوان عادت", key: "title", width: 30 },
              { header: "تعداد روزهای انجام", key: "days", width: 20 },
            ],
            rows: state.habits.map((h) => ({
              title: sanitizeCell(h.title),
              days: toPersianDigits(h.completedDates.length),
            })),
          },
        ],
      };

    case "reports":
      return {
        section,
        title: "گزارش پیشرفت",
        sheets: [
          {
            name: "خلاصه عملکرد",
            columns: [
              { header: "شاخص", key: "metric", width: 30 },
              { header: "مقدار", key: "value", width: 24 },
            ],
            rows: [
              {
                metric: "مجموع دقایق مطالعه",
                value: toPersianDigits(state.focusSessions.reduce((a, b) => a + b.minutes, 0)),
              },
              {
                metric: "کارهای تکمیل‌شده",
                value: `${toPersianDigits(state.tasks.filter((t) => t.status === "done").length)} از ${toPersianDigits(state.tasks.length)}`,
              },
              {
                metric: "تعداد یادداشت‌ها",
                value: toPersianDigits(state.notes.length),
              },
              {
                metric: "تعداد بسته‌های فلش‌کارت",
                value: toPersianDigits(state.flashcardDecks.length),
              },
            ],
          },
        ],
      };

    case "preview":
      return {
        section,
        title: "گزارش فعالیت‌های اخیر",
        sheets: [
          {
            name: "تایم‌لاین رویدادها",
            columns: [
              { header: "نوع رویداد", key: "type", width: 24 },
              { header: "زمان شمسی", key: "jalali", width: 24 },
              { header: "زمان میلادی", key: "iso", width: 24 },
              { header: "جزئیات", key: "detail", width: 36 },
            ],
            rows: state.activityLog.slice(0, MAX_ROWS).map((ev) => ({
              type: sanitizeCell(ev.type),
              jalali: formatJalaliDateTime(ev.timestamp),
              iso: sanitizeCell(ev.timestamp),
              detail: sanitizeCell(JSON.stringify(ev.payload)),
            })),
          },
        ],
      };
  }
}

export function hasAnyExportRows(doc: ExportDocumentData): boolean {
  return doc.sheets.some((s) => s.rows.length > 0);
}
