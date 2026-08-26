import { describe, expect, it } from "vitest";
import { applyOfficialMessageToGameState } from "./officialMessageMapper";
import { defaultGameState } from "../../state/game/defaultGameState";
import type { GameState } from "../../state/game/gameState";

function freshState(): GameState {
  return structuredClone(defaultGameState);
}

describe("applyOfficialMessageToGameState — GameStatus", () => {
  it("映射合法的阶段 / 剩余时间 / 经济", () => {
    const next = applyOfficialMessageToGameState({
      current: freshState(),
      messageName: "GameStatus",
      decoded: { phase: "running", remainingSeconds: 254, economy: 1200 },
    });

    expect(next.match.phase).toBe("running");
    expect(next.match.remainingSeconds).toBe(254);
    expect(next.match.economy).toBe(1200);
  });

  it("忽略非法阶段，保留原值", () => {
    const state = freshState();
    const next = applyOfficialMessageToGameState({
      current: state,
      messageName: "GameStatus",
      decoded: { phase: "not_a_phase", remainingSeconds: 10 },
    });

    expect(next.match.phase).toBe(state.match.phase);
    expect(next.match.remainingSeconds).toBe(10);
  });

  it("decoded 为 null 时原样返回", () => {
    const state = freshState();
    expect(
      applyOfficialMessageToGameState({
        current: state,
        messageName: "GameStatus",
        decoded: null,
      })
    ).toBe(state);
  });
});

describe("applyOfficialMessageToGameState — GlobalUnitStatus", () => {
  it("基地血量按阈值推导状态：normal / warning / destroyed", () => {
    const cases: { baseHp: number; expected: string }[] = [
      { baseHp: 1500, expected: "normal" }, // > 33%
      { baseHp: 400, expected: "warning" }, // 0 < hp <= 33%
      { baseHp: 0, expected: "destroyed" },
    ];

    for (const { baseHp, expected } of cases) {
      const next = applyOfficialMessageToGameState({
        current: freshState(),
        messageName: "GlobalUnitStatus",
        decoded: { baseHp, baseMaxHp: 1500 },
      });
      expect(next.global.base.status, `baseHp=${baseHp}`).toBe(expected);
    }
  });

  it("前哨站阈值为 40%", () => {
    const normal = applyOfficialMessageToGameState({
      current: freshState(),
      messageName: "GlobalUnitStatus",
      decoded: { outpostHp: 301, outpostMaxHp: 750 },
    });
    const warning = applyOfficialMessageToGameState({
      current: freshState(),
      messageName: "GlobalUnitStatus",
      decoded: { outpostHp: 300, outpostMaxHp: 750 },
    });

    expect(normal.global.outpost.status).toBe("normal");
    expect(warning.global.outpost.status).toBe("warning");
  });

  it("经济同时写入 match 与 global，保持两处一致", () => {
    const next = applyOfficialMessageToGameState({
      current: freshState(),
      messageName: "GlobalUnitStatus",
      decoded: { economy: 888 },
    });

    expect(next.match.economy).toBe(888);
    expect(next.global.economy).toBe(888);
  });

  it("aerialStatus 为 unavailable 时 available=false", () => {
    const next = applyOfficialMessageToGameState({
      current: freshState(),
      messageName: "GlobalUnitStatus",
      decoded: { aerialStatus: "unavailable" },
    });

    expect(next.global.aerial.status).toBe("unavailable");
    expect(next.global.aerial.available).toBe(false);
  });

  it("非法 teamSide 保留原值", () => {
    const state = freshState();
    const next = applyOfficialMessageToGameState({
      current: state,
      messageName: "GlobalUnitStatus",
      decoded: { teamSide: "green" },
    });

    expect(next.global.teamSide).toBe(state.global.teamSide);
  });
});

describe("applyOfficialMessageToGameState — 机器人消息", () => {
  it("映射 RobotDynamicStatus 的血量与热量", () => {
    const next = applyOfficialMessageToGameState({
      current: freshState(),
      messageName: "RobotDynamicStatus",
      decoded: { robotId: "hero", hp: 420, maxHp: 600, heat: 30 },
    });

    expect(next.robots.hero.hp).toBe(420);
    expect(next.robots.hero.maxHp).toBe(600);
    expect(next.robots.hero.heat).toBe(30);
  });

  it("online 同时写入 connected", () => {
    const next = applyOfficialMessageToGameState({
      current: freshState(),
      messageName: "RobotDynamicStatus",
      decoded: { robotId: "sentry", online: true },
    });

    expect(next.robots.sentry.online).toBe(true);
    expect(next.robots.sentry.connected).toBe(true);
  });

  it("未知 robotId 原样返回，不新增机器人", () => {
    const state = freshState();
    const next = applyOfficialMessageToGameState({
      current: state,
      messageName: "RobotDynamicStatus",
      decoded: { robotId: "dart_launcher", hp: 100 },
    });

    expect(next).toBe(state);
    expect(Object.keys(next.robots)).toHaveLength(7);
  });

  it("映射 RobotPosition 坐标与朝向", () => {
    const next = applyOfficialMessageToGameState({
      current: freshState(),
      messageName: "RobotPosition",
      decoded: { robotId: "infantry1", x: 12.5, y: 7.25, yaw: 90 },
    });

    expect(next.robots.infantry1.x).toBe(12.5);
    expect(next.robots.infantry1.y).toBe(7.25);
    expect(next.robots.infantry1.yaw).toBe(90);
  });

  it("RobotStaticStatus 的 aliveState=0 表示阵亡且离线", () => {
    const next = applyOfficialMessageToGameState({
      current: freshState(),
      messageName: "RobotStaticStatus",
      decoded: { robotId: "aerial", aliveState: 0, level: 3, maxHealth: 100 },
    });

    expect(next.robots.aerial.alive).toBe(false);
    expect(next.robots.aerial.online).toBe(false);
    expect(next.robots.aerial.level).toBe(3);
    expect(next.robots.aerial.maxHp).toBe(100);
  });
});

describe("applyOfficialMessageToGameState — 事件", () => {
  it("Event 追加到事件列表头部", () => {
    const next = applyOfficialMessageToGameState({
      current: freshState(),
      messageName: "Event",
      decoded: { text: "英雄被击杀", level: "critical" },
    });

    expect(next.events).toHaveLength(1);
    expect(next.events[0].text).toBe("英雄被击杀");
    expect(next.events[0].level).toBe("critical");
  });

  it("未知 level 回落到 info", () => {
    const next = applyOfficialMessageToGameState({
      current: freshState(),
      messageName: "Event",
      decoded: { text: "x", level: "fatal" },
    });

    expect(next.events[0].level).toBe("info");
  });

  it("缺少 text 时原样返回", () => {
    const state = freshState();
    expect(
      applyOfficialMessageToGameState({
        current: state,
        messageName: "Event",
        decoded: { level: "info" },
      })
    ).toBe(state);
  });

  it("事件列表上限 20 条，保留最新的", () => {
    let state = freshState();
    for (let i = 0; i < 25; i++) {
      state = applyOfficialMessageToGameState({
        current: state,
        messageName: "Event",
        decoded: { text: `事件 ${i}` },
      });
    }

    expect(state.events).toHaveLength(20);
    expect(state.events[0].text).toBe("事件 24");
    expect(state.events[19].text).toBe("事件 5");
  });

  it("PenaltyInfo 等消息也走事件追加", () => {
    const next = applyOfficialMessageToGameState({
      current: freshState(),
      messageName: "PenaltyInfo",
      decoded: { text: "判罚：超功率" },
    });

    expect(next.events[0].text).toBe("判罚：超功率");
  });
});

describe("applyOfficialMessageToGameState — 未实现映射的消息", () => {
  it("指令类消息原样返回状态", () => {
    const state = freshState();

    for (const messageName of [
      "MapClickCmd",
      "DartCommand",
      "SentryCtrlCommand",
      "AirSupportCommand",
      "ProjectileExchangeCommand_UNVERIFIED",
    ] as const) {
      expect(
        applyOfficialMessageToGameState({
          current: state,
          messageName,
          decoded: { anything: true },
        }),
        messageName
      ).toBe(state);
    }
  });
});
