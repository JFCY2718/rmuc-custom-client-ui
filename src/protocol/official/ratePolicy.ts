/**
 * Rate Policy — 命令频率策略
 *
 * 定义每条 C->S 命令的最小发送间隔。
 * 当前所有频率均为 TODO_VERIFY，使用保守默认值 300ms。
 * 不要假装官方频率已确认。
 */

export type RatePolicyStatus = "CONFIRMED" | "TODO_VERIFY";

export type RatePolicyItem = {
  name: string;
  minIntervalMs: number;
  source: string;
  status: RatePolicyStatus;
};

// 保守默认间隔
const DEFAULT_MIN_INTERVAL_MS = 300;

/**
 * 命令频率策略表。
 * 当前全部为 TODO_VERIFY，使用保守默认值。
 */
const RATE_POLICIES: RatePolicyItem[] = [
  {
    name: "MapClickCmd",
    minIntervalMs: DEFAULT_MIN_INTERVAL_MS,
    source: "conservative default",
    status: "TODO_VERIFY",
  },
  {
    name: "RobotPerformanceSelectionCommand",
    minIntervalMs: DEFAULT_MIN_INTERVAL_MS,
    source: "conservative default",
    status: "TODO_VERIFY",
  },
  {
    name: "DartCommand",
    minIntervalMs: DEFAULT_MIN_INTERVAL_MS,
    source: "conservative default",
    status: "TODO_VERIFY",
  },
  {
    name: "SentryCtrlCommand",
    minIntervalMs: DEFAULT_MIN_INTERVAL_MS,
    source: "conservative default",
    status: "TODO_VERIFY",
  },
  {
    name: "AirSupportCommand",
    minIntervalMs: DEFAULT_MIN_INTERVAL_MS,
    source: "conservative default",
    status: "TODO_VERIFY",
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
