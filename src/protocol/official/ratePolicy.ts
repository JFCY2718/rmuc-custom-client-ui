/**
 * Rate Policy — 命令频率策略
 *
 * 定义每条 C->S 命令的最小发送间隔。
 *
 * v4.4: 增加 evidenceStatus / evidenceSource 字段。
 * v5.5: 频率数值由官方 RoboMaster 2026 通信协议 V2.0.0（20260626）确认。
 *   来源：表 2-1「指令概览」的频率列，以及 §1.3.1「选手端下发数据」。
 *
 *   ⚠️ 本次更新修正了一个真实问题：此前 MapClickCmd 使用 300ms「保守默认值」，
 *   但官方 §1.3.1 明确规定云台手地图下发「两次发送间隔不得低于 0.5 秒」——
 *   300ms 实际上**低于**官方下限，并不保守。已改为 500ms。
 *   （真实网络当前未启用，因此这个问题此前没有实际发送出去。）
 *
 *   注意 §1.3.1 对地图下发规定了两档下限，取决于发送者身份：
 *     - 云台手（commander）：≥ 0.5s
 *     - 半自动控制方式机器人对应的操作手：≥ 3s
 *   本客户端目前不区分操作者身份，采用云台手档位 500ms。若本客户端要用于
 *   半自动机器人操作手，必须改用 MAP_CLICK_SEMI_AUTO_OPERATOR_MIN_INTERVAL_MS。
 */

export type RatePolicyStatus = "CONFIRMED" | "TODO_VERIFY";

export type RatePolicyItem = {
  name: string;
  minIntervalMs: number;
  source: string;
  status: RatePolicyStatus;
  evidenceStatus: string;
  evidenceSource: string;
};

/** 未在官方频率表中列出时的保守回退间隔 */
const DEFAULT_MIN_INTERVAL_MS = 300;

/**
 * 官方 §1.3.1：半自动控制方式机器人对应的操作手，地图下发间隔不得低于 3 秒。
 * 本客户端默认按云台手（0.5s）处理；若用于半自动机器人操作手需改用此值。
 */
export const MAP_CLICK_SEMI_AUTO_OPERATOR_MIN_INTERVAL_MS = 3000;

const OFFICIAL_SOURCE = "RoboMaster 2026 通信协议 V2.0.0（20260626）表 2-1 / §1.3.1";
const EVIDENCE_DOC = "docs/official/topic-evidence/OFFICIAL_TOPIC_EVIDENCE_REGISTER.md";

/**
 * 命令频率策略表。
 *
 * 「最高 10Hz」→ 最小间隔 100ms（RateLimiter 使用 >= 比较，恰好 100ms 放行 = 10Hz）。
 * 「75Hz」→ 1000/75 = 13.33ms，向上取整为 14ms，确保不超过 75Hz
 *   （13ms 会达到 76.9Hz，超出官方上限）。
 * 「50Hz」→ 20ms 整除。
 */
const RATE_POLICIES: RatePolicyItem[] = [
  {
    name: "MapClickCmd",
    minIntervalMs: 500,
    source: `${OFFICIAL_SOURCE}：§1.3.1 云台手「两次发送间隔不得低于 0.5 秒」`,
    status: "CONFIRMED",
    evidenceStatus: "CONFIRMED",
    evidenceSource: EVIDENCE_DOC,
  },
  {
    name: "RobotPerformanceSelectionCommand",
    minIntervalMs: 100,
    source: `${OFFICIAL_SOURCE}：表 2-1「触发式发送，发送频率最高为 10Hz」`,
    status: "CONFIRMED",
    evidenceStatus: "CONFIRMED",
    evidenceSource: EVIDENCE_DOC,
  },
  {
    name: "DartCommand",
    minIntervalMs: 100,
    source: `${OFFICIAL_SOURCE}：表 2-1「触发式发送，发送频率最高为 10Hz」`,
    status: "CONFIRMED",
    evidenceStatus: "CONFIRMED",
    evidenceSource: EVIDENCE_DOC,
  },
  {
    name: "SentryCtrlCommand",
    minIntervalMs: 100,
    source: `${OFFICIAL_SOURCE}：表 2-1「触发式发送，发送频率最高为 10Hz」`,
    status: "CONFIRMED",
    evidenceStatus: "CONFIRMED",
    evidenceSource: EVIDENCE_DOC,
  },
  {
    name: "AssemblyCommand",
    minIntervalMs: 100,
    source: `${OFFICIAL_SOURCE}：表 2-1「触发式发送，发送频率最高为 10Hz」`,
    status: "CONFIRMED",
    evidenceStatus: "CONFIRMED",
    evidenceSource: EVIDENCE_DOC,
  },
  {
    name: "CommonCommand",
    minIntervalMs: 100,
    source: `${OFFICIAL_SOURCE}：表 2-1「触发式发送，发送频率最高为 10Hz」`,
    status: "CONFIRMED",
    evidenceStatus: "CONFIRMED",
    evidenceSource: EVIDENCE_DOC,
  },
  {
    name: "HeroDeployModeEventCommand",
    minIntervalMs: 100,
    source: `${OFFICIAL_SOURCE}：表 2-1「触发式发送，发送频率最高为 10Hz」`,
    status: "CONFIRMED",
    evidenceStatus: "CONFIRMED",
    evidenceSource: EVIDENCE_DOC,
  },
  {
    name: "RuneActivateCommand",
    minIntervalMs: 100,
    source: `${OFFICIAL_SOURCE}：表 2-1「触发式发送，发送频率最高为 10Hz」`,
    status: "CONFIRMED",
    evidenceStatus: "CONFIRMED",
    evidenceSource: EVIDENCE_DOC,
  },
  {
    name: "KeyboardMouseControl",
    minIntervalMs: 14,
    source: `${OFFICIAL_SOURCE}：表 2-1「75Hz」（1000/75=13.33ms，上取整 14ms 以不超限）`,
    status: "CONFIRMED",
    evidenceStatus: "CONFIRMED",
    evidenceSource: EVIDENCE_DOC,
  },
  {
    name: "CustomControl",
    minIntervalMs: 14,
    source: `${OFFICIAL_SOURCE}：表 2-1「75Hz」（1000/75=13.33ms，上取整 14ms 以不超限）`,
    status: "CONFIRMED",
    evidenceStatus: "CONFIRMED",
    evidenceSource: EVIDENCE_DOC,
  },
  {
    name: "CustomByteBlock",
    minIntervalMs: 20,
    source: `${OFFICIAL_SOURCE}：表 2-1「50Hz」`,
    status: "CONFIRMED",
    evidenceStatus: "CONFIRMED",
    evidenceSource: EVIDENCE_DOC,
  },
  {
    // 官方表 2-1 只写「触发式发送」，未给出频率上限数值，因此保持保守默认值。
    name: "AirSupportCommand",
    minIntervalMs: DEFAULT_MIN_INTERVAL_MS,
    source: "conservative default — 官方表 2-1 仅标注「触发式发送」，未给出频率上限",
    status: "TODO_VERIFY",
    evidenceStatus: "PARTIAL",
    evidenceSource: EVIDENCE_DOC,
  },
];

/**
 * 获取命令的频率限制。
 * 如果未配置，返回保守默认值。
 */
export function getRateLimitForCommand(commandType: string): number {
  const policy = RATE_POLICIES.find((p) => p.name === commandType);
  return policy?.minIntervalMs ?? DEFAULT_MIN_INTERVAL_MS;
}

/**
 * 获取完整频率策略表（只读）。
 */
export function getAllRatePolicies(): readonly RatePolicyItem[] {
  return RATE_POLICIES;
}
