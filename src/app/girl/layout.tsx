import React from "react";
import { PanelShell } from "@/components/layout/PanelShell";

export default function GirlLayout({ children }: { children: React.ReactNode }) {
  return <PanelShell panel="girl">{children}</PanelShell>;
}
