"use client";

import React from "react";
import Image from "next/image";
import Link from "next/link";
import { BookOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getThemeConfig, type PanelType } from "@/themes";

export function MyCoursesWidget({ panel }: { panel: PanelType }) {
  const theme = getThemeConfig(panel);

  return (
    <Card
      variant="glass"
      className="flex flex-col justify-between p-4"
      data-testid="widget-my-courses"
    >
      <div className="mb-2 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="h-4 w-1 rounded-full bg-primary" aria-hidden="true" />
          <h3 className="text-base font-extrabold">درس‌های من</h3>
        </div>
        <Link
          href={`/${panel}/courses`}
          className="text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          مشاهده همه ←
        </Link>
      </div>

      <div className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-2">
        {theme.courseCards.map((course) => (
          <div
            key={course.id}
            className="relative flex min-h-[140px] flex-col justify-between overflow-hidden rounded-2xl border border-border/70 bg-background/40 p-3.5"
          >
            <div
              aria-hidden="true"
              className="dy-course-feather-mask pointer-events-none absolute top-0 left-0 h-full w-[66%]"
            >
              <Image
                src={course.image}
                alt={course.imageAlt}
                fill
                sizes="200px"
                className="object-cover object-left"
              />
            </div>

            <div className="relative z-10 flex max-w-[165px] flex-col items-start gap-1">
              <h4 className="text-sm leading-snug font-extrabold">{course.title}</h4>
              <BookOpen className="size-4 text-primary" aria-hidden="true" />
            </div>

            <div className="relative z-10 mt-3 flex justify-start">
              <Button asChild variant="gradient" size="xs" className="px-3.5 py-1.5 text-xs">
                <Link href={`/${panel}/${course.hrefSlug}`}>شروع مطالعه ←</Link>
              </Button>
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}
