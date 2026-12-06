import React from "react";
import { PanelShell } from "@/components/layout/PanelShell";

export default function BoyLayout({ children }: { children: React.ReactNode }) {
  return <PanelShell panel="boy">{children}</PanelShell>;
}
