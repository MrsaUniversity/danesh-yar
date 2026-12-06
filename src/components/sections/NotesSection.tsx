"use client";

import React, { useEffect, useMemo, useState } from "react";
import { FileText, Pin, Plus, Trash2 } from "lucide-react";
import { SectionHeader } from "@/components/shared/SectionHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SafeHtml } from "@/components/ui/safe-html";
import { Textarea } from "@/components/ui/textarea";
import { useNotice } from "@/core/notices/NoticeContext";
import { usePanelStore } from "@/core/storage/store";
import type { StudyNote } from "@/core/storage/types";
import { formatRelativeTimeFa } from "@/core/utils/jalali";
import type { PanelType } from "@/themes/types";
import { useExport } from "./useExportHelper";

function renderSimpleMarkdownToSafeHtml(md: string): string {
  const escaped = md.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const withBlocks = escaped
    .replace(
      /```([\s\S]*?)```/g,
      '<pre dir="ltr" class="rounded-lg bg-black/25 p-3 font-mono text-xs overflow-x-auto my-2"><code>$1</code></pre>'
    )
    .replace(/^### (.*)$/gm, '<h4 class="font-bold text-sm mt-2">$1</h4>')
    .replace(/^## (.*)$/gm, '<h3 class="font-extrabold text-base mt-3">$1</h3>')
    .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")
    .replace(
      /`([^`]+)`/g,
      '<code dir="ltr" class="rounded bg-black/15 px-1 font-mono text-xs">$1</code>'
    )
    .replace(/^- (.*)$/gm, '<li class="ms-4 list-disc">$1</li>')
    .replace(/\n/g, "<br />");
  return withBlocks;
}

export function NotesSection({ panel }: { panel: PanelType }) {
  const { notify } = useNotice();
  const { exportSection } = useExport();
  const notes = usePanelStore((s) => s.state?.notes ?? []);
  const updateState = usePanelStore((s) => s.updateState);

  const [selectedId, setSelectedId] = useState<string | null>(notes[0]?.id ?? null);
  const [search, setSearch] = useState("");
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [tagsText, setTagsText] = useState("");
  const [previewMode, setPreviewMode] = useState(false);
  const [dirty, setDirty] = useState(false);

  const selectedNote = useMemo(
    () => notes.find((n) => n.id === selectedId) ?? null,
    [notes, selectedId]
  );

  useEffect(() => {
    if (selectedNote) {
      setTitle(selectedNote.title);
      setContent(selectedNote.content);
      setTagsText(selectedNote.tags.join("، "));
      setDirty(false);
    }
  }, [selectedNote?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Unsaved changes guard (Addendum §E.5)
  useEffect(() => {
    function onBeforeUnload(e: BeforeUnloadEvent) {
      if (dirty) {
        e.preventDefault();
        e.returnValue = "";
      }
    }
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);

  const filteredNotes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...notes]
      .filter(
        (n) =>
          !q ||
          n.title.toLowerCase().includes(q) ||
          n.content.toLowerCase().includes(q) ||
          n.tags.some((t) => t.toLowerCase().includes(q))
      )
      .sort(
        (a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt.localeCompare(a.updatedAt)
      );
  }, [notes, search]);

  function createNote() {
    const nowIso = new Date().toISOString();
    const newNote: StudyNote = {
      id: crypto.randomUUID(),
      title: "جزوه جدید",
      content: "",
      tags: [],
      pinned: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    updateState((prev) => ({
      ...prev,
      notes: [newNote, ...prev.notes],
      activityLog: [
        {
          id: crypto.randomUUID(),
          type: "note_create",
          timestamp: nowIso,
          payload: { title: newNote.title },
        },
        ...prev.activityLog,
      ],
    }));
    setSelectedId(newNote.id);
    setPreviewMode(false);
  }

  function saveCurrent() {
    if (!selectedNote) return;
    if (!title.trim()) {
      notify.error("عنوان یادداشت نمی‌تواند خالی باشد");
      return;
    }
    const nowIso = new Date().toISOString();
    const tags = tagsText
      .split(/[،,]/)
      .map((t) => t.trim())
      .filter(Boolean);
    updateState((prev) => ({
      ...prev,
      notes: prev.notes.map((n) =>
        n.id === selectedNote.id
          ? { ...n, title: title.trim(), content, tags, updatedAt: nowIso }
          : n
      ),
      lastStudyContext: {
        label: `جزوه: ${title.trim()}`,
        route: `/${panel}/notes`,
        timestamp: nowIso,
      },
      activityLog: [
        {
          id: crypto.randomUUID(),
          type: "note_save",
          timestamp: nowIso,
          payload: { noteId: selectedNote.id, title: title.trim() },
        },
        ...prev.activityLog,
      ],
    }));
    setDirty(false);
    notify.success("جزوه ذخیره شد");
  }

  function togglePin(id: string) {
    updateState((prev) => ({
      ...prev,
      notes: prev.notes.map((n) =>
        n.id === id ? { ...n, pinned: !n.pinned, updatedAt: new Date().toISOString() } : n
      ),
    }));
  }

  function deleteNote(id: string) {
    updateState((prev) => ({
      ...prev,
      notes: prev.notes.filter((n) => n.id !== id),
    }));
    if (selectedId === id) {
      setSelectedId(null);
      setDirty(false);
    }
    notify.info("یادداشت حذف شد");
  }

  return (
    <div>
      <SectionHeader
        panel={panel}
        sectionId="notes"
        title="جزوه و یادداشت‌ها"
        description={
          panel === "boy"
            ? "یادداشت‌های مارک‌داون، اسنیپت کد و نکات درسی با پیش‌نمایش امن"
            : "جزوه‌نویسی، برچسب‌گذاری، سنجاق یادداشت‌های مهم و جستجوی سریع"
        }
        onExport={(fmt) => void exportSection("notes", fmt)}
        actions={
          <Button variant="gradient" size="sm" onClick={createNote}>
            <Plus className="size-4" />
            <span>یادداشت جدید</span>
          </Button>
        }
      />

      <div className="grid gap-5 lg:grid-cols-[300px_1fr]">
        <Card variant="glass" className="flex flex-col gap-3 p-4">
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="جستجو در جزوه‌ها..."
          />
          {filteredNotes.length === 0 ? (
            <p className="py-6 text-center text-xs text-muted-foreground">یادداشتی یافت نشد.</p>
          ) : (
            <div className="flex flex-col gap-2">
              {filteredNotes.map((n) => (
                <Button
                  key={n.id}
                  type="button"
                  variant={selectedId === n.id ? "gradient" : "glass"}
                  onClick={() => setSelectedId(n.id)}
                  className="h-auto flex-col items-start gap-1 rounded-xl p-3 text-right"
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="truncate text-sm font-bold">{n.title}</span>
                    {n.pinned && <Pin className="size-3.5 shrink-0" />}
                  </div>
                  <span className="text-[11px] opacity-80">
                    {formatRelativeTimeFa(n.updatedAt)}
                  </span>
                </Button>
              ))}
            </div>
          )}
        </Card>

        <Card variant="glass" className="flex flex-col gap-4 p-5">
          {!selectedNote ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <FileText className="mb-2 size-10 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">یک یادداشت انتخاب کن یا جدید بساز.</p>
              <Button variant="gradient" size="sm" className="mt-3" onClick={createNote}>
                ساخت یادداشت
              </Button>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant={previewMode ? "outline" : "default"}
                    size="xs"
                    onClick={() => setPreviewMode(false)}
                  >
                    ویرایش
                  </Button>
                  <Button
                    type="button"
                    variant={previewMode ? "default" : "outline"}
                    size="xs"
                    onClick={() => setPreviewMode(true)}
                  >
                    پیش‌نمایش
                  </Button>
                  {dirty && <Badge variant="destructive">ذخیره‌نشده</Badge>}
                </div>

                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    onClick={() => togglePin(selectedNote.id)}
                  >
                    <Pin className="size-3.5" />
                    {selectedNote.pinned ? "برداشتن سنجاق" : "سنجاق"}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    onClick={() => deleteNote(selectedNote.id)}
                    className="text-destructive"
                  >
                    <Trash2 className="size-3.5" />
                    حذف
                  </Button>
                  <Button type="button" variant="gradient" size="xs" onClick={saveCurrent}>
                    ذخیره
                  </Button>
                </div>
              </div>

              <div className="flex flex-col gap-3">
                <div>
                  <Label htmlFor="note-title" className="mb-1 block text-xs font-bold">
                    عنوان یادداشت
                  </Label>
                  <Input
                    id="note-title"
                    value={title}
                    onChange={(e) => {
                      setTitle(e.target.value);
                      setDirty(true);
                    }}
                  />
                </div>

                <div>
                  <Label htmlFor="note-tags" className="mb-1 block text-xs font-bold">
                    برچسب‌ها (با کاما جدا کن)
                  </Label>
                  <Input
                    id="note-tags"
                    value={tagsText}
                    onChange={(e) => {
                      setTagsText(e.target.value);
                      setDirty(true);
                    }}
                    placeholder="فصل اول، خلاصه..."
                  />
                </div>

                {previewMode ? (
                  <SafeHtml
                    html={renderSimpleMarkdownToSafeHtml(content)}
                    className="min-h-[240px] rounded-xl border border-border/60 bg-background/40 p-4 text-sm leading-7"
                  />
                ) : (
                  <div>
                    <Label htmlFor="note-content" className="mb-1 block text-xs font-bold">
                      متن جزوه (پشتیبانی از Markdown و کد)
                    </Label>
                    <Textarea
                      id="note-content"
                      rows={12}
                      value={content}
                      onChange={(e) => {
                        setContent(e.target.value);
                        setDirty(true);
                      }}
                    />
                  </div>
                )}
              </div>
            </>
          )}
        </Card>
      </div>
    </div>
  );
}
