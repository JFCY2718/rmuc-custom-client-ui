export type LayoutMode = "commander" | "operator" | "compact";

export type UiConfig = {
  themeColor: string;
  backgroundLevel: number;
  cardRadius: number;
  fontScale: number;
  layoutMode: LayoutMode;

  showTopBar: boolean;
  showMiniMap: boolean;
  showRobotStatus: boolean;
  showEventLog: boolean;
  showVideoPanel: boolean;
  showCommandPanel: boolean;
};

export type UiProfile = {
  id: string;
  name: string;
  config: UiConfig;
  createdAt: number;
  updatedAt: number;
};

export const defaultUiConfig: UiConfig = {
  themeColor: "#3d76ff",
  backgroundLevel: 10,
  cardRadius: 18,
  fontScale: 1,
  layoutMode: "commander",

  showTopBar: true,
  showMiniMap: true,
  showRobotStatus: true,
  showEventLog: true,
  showVideoPanel: true,
  showCommandPanel: true,
};

export const layoutModeText: Record<LayoutMode, string> = {
  commander: "指挥视图",
  operator: "操作手视图",
  compact: "简洁视图",
};
