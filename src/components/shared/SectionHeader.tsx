"use client";

import React from "react";
import Link from "next/link";
import { Download, FileSpreadsheet, FileText } from "lucide-react";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { PanelType, SectionId } from "@/themes/types";

interface SectionHeaderProps {
  panel: PanelType;
  sectionId: SectionId;
  title: string;
  description?: string;
  onExport?: (format: "pdf" | "xlsx") => void;
  actions?: React.ReactNode;
}

export function SectionHeader({
  panel,
  title,
  description,
  onExport,
  actions,
}: SectionHeaderProps) {
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <div>
        <Breadcrumb className="mb-1">
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink asChild>
                <Link href={`/${panel}`}>داشبورد</Link>
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator className="rtl:rotate-180" />
            <BreadcrumbItem>
              <BreadcrumbPage>{title}</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
        <h2 className="text-xl font-extrabold md:text-2xl">{title}</h2>
        {description && (
          <p className="mt-0.5 text-xs text-muted-foreground md:text-sm">{description}</p>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {actions}
        {onExport && (
          <DropdownMenu dir="rtl">
            <DropdownMenuTrigger asChild>
              <Button variant="glass" size="sm" className="min-h-[40px] gap-1.5 px-3.5">
                <Download className="size-4" />
                <span>خروجی</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => onExport("pdf")} className="gap-2">
                <FileText className="size-4" />
                <span>خروجی PDF (فارسی / A4)</span>
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => onExport("xlsx")} className="gap-2">
                <FileSpreadsheet className="size-4" />
                <span>خروجی Excel (.xlsx)</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
    </div>
  );
}
