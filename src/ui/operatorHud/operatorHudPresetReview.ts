/**
 * Operator HUD Preset Review — v5.4.4
 *
 * 操作手 HUD 预设评审模型。
 * 只导出 TypeScript 类型和纯函数。
 * 不导入 mqtt / udp / tauri invoke / socket。
 * 不执行任何网络。
 *
 * 当前默认必须返回 canConnectOfficial=false。
 * 当前默认必须返回 canOpenNetworkSockets=false。
 * 当前默认必须返回 canUseInCompetition=false。
 */

export interface OperatorHudPresetReviewItem {
  presetId: string;
  presetName: string;
  bestFor: string[];
  strengths: string[];
  risks: string[];
  recommendedScene: string;
}

/**
 * 创建预设评审列表。
 *
 * 不执行网络操作。
 */
export function createOperatorHudPresetReview(): OperatorHudPresetReviewItem[] {
  return [
    {
      presetId: "default",
      presetName: "默认布局",
      bestFor: ["通用比赛", "初次使用"],
      strengths: ["组件均匀分布", "易于理解", "适合大多数场景"],
      risks: ["信息密度不高", "可能错过关键告警"],
      recommendedScene: "NORMAL_MATCH",
    },
    {
      presetId: "video-first",
      presetName: "视频优先",
      bestFor: ["需要关注视频流", "图传调试"],
      strengths: ["视频区域最大化", "关键状态仍在视野内"],
      risks: ["地图信息被压缩", "告警区域较小"],
      recommendedScene: "NORMAL_MATCH",
    },
    {
      presetId: "radar-first",
      presetName: "雷达优先",
      bestFor: ["需要全局视野", "雷达预警场景", "多机器人协调"],
      strengths: ["地图区域最大化", "机器人卡围绕地图", "敌方位置一目了然"],
      risks: ["视频区域被压缩", "诊断信息较少"],
      recommendedScene: "RADAR_WARNING",
    },
    {
      presetId: "sentinel-focus",
      presetName: "哨兵聚焦",
      bestFor: ["哨兵操作手", "哨兵调试", "哨兵控制命令"],
      strengths: ["哨兵状态突出显示", "哨兵血量单独显示", "哨兵视角视频"],
      risks: ["其他机器人信息被压缩", "不适合全局指挥"],
      recommendedScene: "NORMAL_MATCH",
    },
    {
      presetId: "lab-dry-run",
      presetName: "实验室 Dry-Run",
      bestFor: ["实验室测试", "UI 评审", "安全验证"],
      strengths: ["LabSafetyBadge 突出显示", "诊断信息全显", "无真实网络标记"],
      risks: ["不适合真实比赛", "信息密度较低"],
      recommendedScene: "LAB_DRY_RUN",
    },
    {
      presetId: "diagnostics-replay",
      presetName: "诊断回放",
      bestFor: ["赛后分析", "故障排查", "回放历史数据"],
      strengths: ["事件时间线突出显示", "历史数据回放", "诊断信息全显"],
      risks: ["不适合实时比赛", "信息密度较低"],
      recommendedScene: "DIAGNOSTICS_REPLAY",
    },
  ];
}

/**
 * 比较两个预设。
 *
 * 不执行网络操作。
 */
export function compareOperatorHudPresets(
  presetA: OperatorHudPresetReviewItem,
  presetB: OperatorHudPresetReviewItem
): { comparison: string; winner: string } {
  const lines: string[] = [];
  lines.push(`比较: ${presetA.presetName} vs ${presetB.presetName}`);
  lines.push(`\n${presetA.presetName}:`);
  lines.push(`  适用: ${presetA.bestFor.join(", ")}`);
  lines.push(`  优势: ${presetA.strengths.join(", ")}`);
  lines.push(`  风险: ${presetA.risks.join(", ")}`);
  lines.push(`\n${presetB.presetName}:`);
  lines.push(`  适用: ${presetB.bestFor.join(", ")}`);
  lines.push(`  优势: ${presetB.strengths.join(", ")}`);
  lines.push(`  风险: ${presetB.risks.join(", ")}`);

  const winner =
    presetA.strengths.length >= presetB.strengths.length ? presetA.presetName : presetB.presetName;
  lines.push(`\n推荐: ${winner}（优势更多）`);

  return { comparison: lines.join("\n"), winner };
}

/**
 * 总结预设用例。
 *
 * 不执行网络操作。
 */
export function summarizePresetUseCase(item: OperatorHudPresetReviewItem): string {
  const lines: string[] = [];
  lines.push(`${item.presetName} — ${item.recommendedScene}`);
  lines.push(`适用: ${item.bestFor.join(", ")}`);
  lines.push(`优势: ${item.strengths.join(", ")}`);
  lines.push(`风险: ${item.risks.join(", ")}`);
  return lines.join("\n");
}
