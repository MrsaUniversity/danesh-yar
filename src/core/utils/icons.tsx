import React from "react";
import {
  BarChart3,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Code2,
  FileText,
  Heart,
  Home,
  Layers,
  Scale,
  Settings,
  Sparkles,
  Target,
  Terminal,
  Timer,
  Trophy,
} from "lucide-react";

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  home: Home,
  calendar: CalendarDays,
  "check-circle": CheckCircle2,
  "book-open": BookOpen,
  "file-text": FileText,
  layers: Layers,
  trophy: Trophy,
  scale: Scale,
  code: Code2,
  timer: Timer,
  target: Target,
  heart: Heart,
  terminal: Terminal,
  "bar-chart": BarChart3,
  sparkles: Sparkles,
  settings: Settings,
};

export function SectionIcon({ name, className }: { name: string; className?: string }) {
  const Icon = ICON_MAP[name] ?? Sparkles;
  return <Icon className={className} aria-hidden="true" />;
}
