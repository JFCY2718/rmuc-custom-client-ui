import { afterEach, describe, expect, it, vi } from "vitest";
import { deriveMockHudAlerts, summarizeActiveAlerts } from "./operatorHudAlerts";
import { createDefaultMockMatchState } from "./operatorHudMockState";

describe("deriveMockHudAlerts", () => {
  afterEach(() => vi.restoreAllMocks());
  it("默认 Mock 状态下只有 no-real-network 安全告警", () => {
    const alerts = deriveMockHudAlerts(createDefaultMockMatchState());

    expect(alerts).toHaveLength(1);
    expect(alerts[0].category).toBe("safety");
    expect(alerts[0].message).toContain("No real network");
  });

  it("离线机器人产生 error 级告警，id 由机器人 id 决定", () => {
    const state = createDefaultMockMatchState();
    state.ownRobots[0].online = false;

    const alerts = deriveMockHudAlerts(state);
    const offline = alerts.find((a) => a.id === `offline-${state.ownRobots[0].id}`);

    expect(offline).toBeDefined();
    expect(offline?.level).toBe("error");
  });

  it("同一状态重复派生得到相同的 id 集合（可直接作为 React key）", () => {
    const state = createDefaultMockMatchState();
    state.ownRobots[0].online = false;
    state.ownRobots[1].hp = 1;

    const clock = vi.spyOn(Date, "now").mockReturnValue(1000);
    const first = deriveMockHudAlerts(state).map((a) => a.id);
    clock.mockReturnValue(2000);
    const second = deriveMockHudAlerts(state).map((a) => a.id);

    expect(second).toEqual(first);
  });

  it("血量低于 30% 且存活时告警", () => {
    const state = createDefaultMockMatchState();
    const robot = state.ownRobots[0];
    robot.maxHp = 600;
    robot.hp = 179; // < 180 = 30%
    robot.alive = true;

    const alerts = deriveMockHudAlerts(state);
    const lowHp = alerts.find((a) => a.id === `lowhp-${robot.id}`);

    expect(lowHp).toBeDefined();
    expect(lowHp?.level).toBe("warning");
    expect(lowHp?.message).toContain("179/600");
  });

  it("血量恰好等于 30% 时不告警（阈值为严格小于）", () => {
    const state = createDefaultMockMatchState();
    const robot = state.ownRobots[0];
    robot.maxHp = 600;
    robot.hp = 180;

    expect(deriveMockHudAlerts(state).some((a) => a.id === `lowhp-${robot.id}`)).toBe(false);
  });

  it("阵亡机器人不产生低血量告警", () => {
    const state = createDefaultMockMatchState();
    const robot = state.ownRobots[0];
    robot.hp = 0;
    robot.alive = false;

    expect(deriveMockHudAlerts(state).some((a) => a.id === `lowhp-${robot.id}`)).toBe(false);
  });

  it("雷达预警激活时带上敌方数量与等级", () => {
    const state = createDefaultMockMatchState();
    state.radarWarning.active = true;
    state.radarWarning.warningLevel = "high";
    state.radarWarning.enemyPositions = [
      { x: 1, y: 2, robotId: "enemy-hero-1" },
      { x: 3, y: 4, robotId: "enemy-infantry-1" },
    ];

    const radar = deriveMockHudAlerts(state).find((a) => a.id === "radar-warn");

    expect(radar).toBeDefined();
    expect(radar?.message).toContain("2 敌方");
    expect(radar?.message).toContain("high");
  });

  it("整批告警共用同一个时间戳", () => {
    const state = createDefaultMockMatchState();
    state.ownRobots[0].online = false;
    state.ownRobots[1].online = false;
    state.radarWarning.active = true;

    let tick = 1000;
    const clock = vi.spyOn(Date, "now").mockImplementation(() => tick++);
    const alerts = deriveMockHudAlerts(state);
    const stamps = new Set(alerts.map((a) => a.timestamp));

    expect(clock).toHaveBeenCalledTimes(1);
    expect(alerts[0].timestamp).toBe(1000);

    expect(alerts.length).toBeGreaterThan(1);
    expect(stamps.size).toBe(1);
  });
});

describe("summarizeActiveAlerts", () => {
  it("没有活跃告警时给出提示文本", () => {
    expect(summarizeActiveAlerts([])).toBe("无活跃告警");
    expect(
      summarizeActiveAlerts([
        {
          id: "x",
          level: "info",
          category: "safety",
          message: "m",
          timestamp: 0,
          active: false,
        },
      ])
    ).toBe("无活跃告警");
  });

  it("列出活跃告警的等级与分类", () => {
    const text = summarizeActiveAlerts([
      {
        id: "offline-hero-1",
        level: "error",
        category: "robot",
        message: "英雄 离线",
        timestamp: 0,
        active: true,
      },
    ]);

    expect(text).toContain("活跃告警: 1");
    expect(text).toContain("[ERROR] robot: 英雄 离线");
  });
});
