/**
 * Operator HUD Feedback Form — v5.4.5
 *
 * 操作手 HUD 反馈表单模型。
 * 只导出 TypeScript 类型和纯函数。
 * 不导入 mqtt / udp / tauri invoke / socket。
 * 不执行任何网络。
 *
 * 当前默认必须返回 canConnectOfficial=false。
 * 当前默认必须返回 canOpenNetworkSockets=false。
 * 当前默认必须返回 canUseInCompetition=false。
 */

export interface OperatorHudFeedbackQuestion {
  id: string;
  question: string;
  type: "single-select" | "multi-select" | "text" | "rating";
  options?: string[];
  answer?: string;
}

export interface OperatorHudFeedbackForm {
  version: "v5.4.5";
  operatorName: string;
  date: string;
  questions: OperatorHudFeedbackQuestion[];
  safety: {
    canConnectOfficial: false;
    canOpenNetworkSockets: false;
    canUseInCompetition: false;
    officialLocked: true;
    noRealNetwork: true;
  };
}

const SAFETY = {
  canConnectOfficial: false as const,
  canOpenNetworkSockets: false as const,
  canUseInCompetition: false as const,
  officialLocked: true as const,
  noRealNetwork: true as const,
};

/**
 * 创建操作手反馈表单。
 *
 * 不执行网络操作。
 */
export function createOperatorHudFeedbackForm(): OperatorHudFeedbackForm {
  return {
    version: "v5.4.5",
    operatorName: "",
    date: new Date().toISOString().split("T")[0],
    questions: [
      {
        id: "best-preset",
        question: "哪个 preset 最适合你？",
        type: "single-select",
        options: [
          "Default",
          "VideoFirst",
          "RadarFirst",
          "SentinelFocus",
          "LabDryRun",
          "DiagnosticsReplay",
        ],
      },
      {
        id: "hardest-scene",
        question: "哪个场景最难理解？",
        type: "single-select",
        options: ["赛前检查", "正常比赛", "雷达预警", "低血量/离线", "实验室 Dry-Run", "诊断回放"],
      },
      {
        id: "ignored-alert",
        question: "哪个告警最容易被忽略？",
        type: "single-select",
        options: [
          "CRITICAL（掉线）",
          "HIGH（雷达预警 / 低血量）",
          "MEDIUM（buff zone / diagnostics）",
          "LOW（mock replay note）",
          "INFO（no real network）",
        ],
      },
      {
        id: "too-much-space",
        question: "哪个信息太占空间？",
        type: "multi-select",
        options: [
          "比赛状态卡",
          "机器人状态卡",
          "小地图",
          "告警横幅",
          "视频叠加框",
          "诊断徽章",
          "事件时间线",
        ],
      },
      {
        id: "understand-3s",
        question: "是否能 3 秒内看懂关键态势？",
        type: "single-select",
        options: ["是", "否", "不确定"],
      },
      {
        id: "misunderstand-network",
        question: "是否会误以为可以真实联网？",
        type: "single-select",
        options: ["是", "否", "不确定"],
      },
      {
        id: "misunderstand-competition",
        question: "是否会误以为可以比赛使用？",
        type: "single-select",
        options: ["是", "否", "不确定"],
      },
      {
        id: "adjust-position",
        question: "建议调整的组件位置",
        type: "text",
      },
      {
        id: "hide-info",
        question: "建议隐藏的信息",
        type: "text",
      },
      {
        id: "add-info",
        question: "建议新增的信息",
        type: "text",
      },
    ],
    safety: SAFETY,
  };
}

/**
 * 总结操作手反馈。
 *
 * 不执行网络操作。
 */
export function summarizeOperatorFeedback(form: OperatorHudFeedbackForm): string {
  const lines: string[] = [];
  lines.push(`操作手反馈 (${form.version})`);
  lines.push(`操作手: ${form.operatorName || "未填写"}`);
  lines.push(`日期: ${form.date}`);
  lines.push(`问题数: ${form.questions.length}`);
  lines.push(`\n安全状态:`);
  lines.push(`  canConnectOfficial: ${form.safety.canConnectOfficial}`);
  lines.push(`  canUseInCompetition: ${form.safety.canUseInCompetition}`);
  lines.push(`  noRealNetwork: ${form.safety.noRealNetwork}`);
  return lines.join("\n");
}
