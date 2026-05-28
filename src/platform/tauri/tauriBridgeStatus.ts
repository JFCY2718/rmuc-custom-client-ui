/**
 * Tauri Bridge 状态评估
 *
 * 评估当前项目对 Tauri bridge 的支持情况。
 * 在前端运行时不能依赖 Node fs。
 * 如果需要 fs 检测，放到 scripts 中做。
 *
 * 当前状态：SCAFFOLD_ONLY，Tauri 未初始化。
 */

export type TauriBridgeStatus =
  | "NOT_INITIALIZED"
  | "SCAFFOLD_ONLY"
  | "API_AVAILABLE"
  | "DRY_RUN_READY"
  | "LAB_READY_DISABLED";

export type TauriBridgeEvaluation = {
  hasSrcTauri: boolean;
  hasTauriApiDependency: boolean;
  frontendInvokeAvailable: boolean;
  rustBackendAvailable: boolean;
  recommendedNextStep: "manual-init" | "install-api" | "implement-rust-commands" | "none";
  status: TauriBridgeStatus;
  notes: string[];
};

/**
 * 评估 Tauri bridge 状态。
 *
 * 当前项目没有 Tauri，返回 SCAFFOLD_ONLY。
 * 前端运行时不能依赖 Node fs，所以 hasSrcTauri 和 hasTauriApiDependency
 * 由外部（scripts 或 build 时）注入。
 */
export function evaluateTauriBridgeStatus(options?: {
  hasSrcTauri?: boolean;
  hasTauriApiDependency?: boolean;
}): TauriBridgeEvaluation {
  const hasSrcTauri = options?.hasSrcTauri ?? false;
  const hasTauriApiDependency = options?.hasTauriApiDependency ?? false;

  const notes: string[] = [];

  if (!hasSrcTauri) {
    notes.push("src-tauri/ 目录不存在，Tauri 未初始化");
  }

  if (!hasTauriApiDependency) {
    notes.push("@tauri-apps/api 未安装");
  }

  // 确定状态
  let status: TauriBridgeStatus;
  let recommendedNextStep: TauriBridgeEvaluation["recommendedNextStep"];

  if (!hasSrcTauri) {
    status = "NOT_INITIALIZED";
    recommendedNextStep = "manual-init";
  } else if (!hasTauriApiDependency) {
    status = "SCAFFOLD_ONLY";
    recommendedNextStep = "install-api";
  } else {
    status = "API_AVAILABLE";
    recommendedNextStep = "implement-rust-commands";
  }

  return {
    hasSrcTauri,
    hasTauriApiDependency,
    frontendInvokeAvailable: hasTauriApiDependency,
    rustBackendAvailable: hasSrcTauri,
    recommendedNextStep,
    status,
    notes,
  };
}
