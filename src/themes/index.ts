import { boyThemeConfig } from "./boy";
import { girlThemeConfig } from "./girl";
import type { PanelThemeConfig, PanelType } from "./types";

export * from "./types";
export { boyThemeConfig, girlThemeConfig };

export function getThemeConfig(panel: PanelType): PanelThemeConfig {
  return panel === "girl" ? girlThemeConfig : boyThemeConfig;
}
