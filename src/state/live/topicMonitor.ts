import { DOWNLINK_TOPICS, type DownlinkTopic } from "../../protocol/season27/wire";

// RMUC 2027 communication protocol V1.0.0, table 2-1. A nominal rate
// describes the source. It is not a requirement that every robot publish it.
export const TOPIC_INFO = {
  GameStatus: ["比赛状态", 5],
  GlobalUnitStatus: ["全局胜负与单位", 1],
  GlobalLogisticsStatus: ["经济与后勤", 1],
  GlobalSpecialMechanism: ["全局特殊机制", 1],
  Event: ["赛事事件", null],
  RobotInjuryStat: ["本次存活受伤统计", 1],
  RobotRespawnStatus: ["复活状态", 1],
  RobotStaticStatus: ["机体配置", 1],
  RobotDynamicStatus: ["机体实时数据", 10],
  RobotModuleStatus: ["模块运行状态", 1],
  RobotPosition: ["坐标和朝向", 1],
  Buff: ["增益效果", "增益期间 1 Hz"],
  PenaltyInfo: ["判罚信息", null],
  RobotPathPlanInfo: ["哨兵规划路径", null],
  MapClickInfo: ["地图标记", null],
  RadarInfoToClient: ["雷达位置", null],
  CustomByteBlock: ["机体自定义数据", 50],
  TechCoreMotionStateSync: ["科技核心运动", 1],
  RobotPerformanceSelectionSync: ["性能体系选择", 1],
  RuneStatusSync: ["能量机关", 1],
  SentryStatusSync: ["哨兵姿态", 1],
  DartSelectTargetStatusSync: ["飞镖目标", 1],
  SentryCtrlResult: ["哨兵控制结果", null],
} as const satisfies Record<DownlinkTopic, readonly [string, number | null | string]>;

const WINDOW = 5;
type Counter = {
  count: number;
  last: number;
  buckets: Array<{ second: number; count: number } | undefined>;
};

/** Session diagnostics are separate from the replay projector. Only times and
 * counts are retained. No payloads, per-message arrays or timer are needed. */
export class TopicMonitor {
  private counts = new Map<DownlinkTopic, Counter>();
  private since: number | null = null;

  record(topic: DownlinkTopic, at: number) {
    if (!Number.isSafeInteger(at) || at < 0) return;
    this.since ??= at;
    const counter = this.counts.get(topic) ?? {
      count: 0,
      last: at,
      buckets: new Array<Counter["buckets"][number]>(WINDOW + 1),
    };
    counter.count++;
    counter.last = Math.max(at, counter.last);
    const second = Math.floor(at / 1000);
    const index = second % (WINDOW + 1);
    const bucket = counter.buckets[index];
    if (!bucket || bucket.second < second) counter.buckets[index] = { second, count: 1 };
    else if (bucket.second === second) bucket.count++;
    this.counts.set(topic, counter);
  }
  snapshot(now: number) {
    const end = Math.floor(now / 1000);
    const start = end - WINDOW;
    // Only full seconds count. An incomplete first window has no estimate.
    const ready = this.since !== null && this.since <= start * 1000;
    return DOWNLINK_TOPICS.map((topic) => {
      const counter = this.counts.get(topic);
      let recent = 0;
      if (counter)
        for (const bucket of counter.buckets) {
          if (bucket && bucket.second >= start && bucket.second < end) recent += bucket.count;
        }
      return {
        topic,
        received: counter?.count ?? 0,
        at: counter?.last ?? null,
        ageMs: counter && counter.last <= now ? now - counter.last : null,
        observedHz: ready && counter ? recent / WINDOW : null,
      };
    });
  }
}
export type TopicSummary = ReturnType<TopicMonitor["snapshot"]>[number];
