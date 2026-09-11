import { describe, it, expect } from "vitest";
import { officialV2NormalizeMessage } from "../officialV2MessageNormalizer";

interface GameStatusResult {
  phase: string;
  remainingSeconds: number;
  gameResult: string;
  endReason: string;
  isFinished: boolean;
  elapsedSeconds?: number;
  currentRound?: number;
  redScore?: number;
  blueScore?: number;
  isPaused?: boolean;
}

interface SentryStatusResult {
  level: string;
  text: string;
}

interface SentryCtrlResult {
  level: string;
  text: string;
}

interface AirSupportStatusResult {
  level: string;
  text: string;
}

interface AirSupportCommandResult {
  level: string;
  text: string;
}

interface UnchangedMessageResult {
  [key: string]: unknown;
}

describe("officialV2NormalizeMessage", () => {
  describe("GameStatus - V2.0.0 新增字段", () => {
    it("应该正确处理进行中的比赛", () => {
      const decoded = {
        current_round: 1,
        total_rounds: 3,
        red_score: 100,
        blue_score: 80,
        current_stage: 4,
        stage_countdown_sec: 180,
        stage_elapsed_sec: 120,
        is_paused: false,
        game_result: 0,
        end_reason: 0,
      };

      const result = officialV2NormalizeMessage("GameStatus", decoded) as GameStatusResult;

      expect(result.phase).toBe("running");
      expect(result.remainingSeconds).toBe(180);
      expect(result.gameResult).toBe("进行中");
      expect(result.endReason).toBe("未结束");
      expect(result.isFinished).toBe(false);
      expect(result.currentRound).toBe(1);
      expect(result.redScore).toBe(100);
      expect(result.blueScore).toBe(80);
      expect(result.isPaused).toBe(false);
    });

    it("应该正确处理红方胜利的比赛", () => {
      const decoded = {
        current_stage: 5,
        stage_countdown_sec: 0,
        game_result: 1,
        end_reason: 2,
      };

      const result = officialV2NormalizeMessage("GameStatus", decoded) as GameStatusResult;

      expect(result.phase).toBe("finished");
      expect(result.gameResult).toBe("红方胜");
      expect(result.endReason).toBe("基地被摧毁");
      expect(result.isFinished).toBe(true);
    });

    it("应该正确处理蓝方胜利的比赛", () => {
      const decoded = {
        current_stage: 5,
        game_result: 2,
        end_reason: 1,
      };

      const result = officialV2NormalizeMessage("GameStatus", decoded) as GameStatusResult;

      expect(result.gameResult).toBe("蓝方胜");
      expect(result.endReason).toBe("时间到");
    });

    it("应该正确处理平局", () => {
      const decoded = {
        current_stage: 5,
        game_result: 3,
        end_reason: 1,
      };

      const result = officialV2NormalizeMessage("GameStatus", decoded) as GameStatusResult;

      expect(result.gameResult).toBe("平局");
    });

    it("应该处理负数倒计时（int32 类型）", () => {
      const decoded = {
        current_stage: 4,
        stage_countdown_sec: -5,
        stage_elapsed_sec: 305,
        game_result: 0,
        end_reason: 0,
      };

      const result = officialV2NormalizeMessage("GameStatus", decoded) as GameStatusResult;

      expect(result.remainingSeconds).toBe(-5);
      expect(result.elapsedSeconds).toBe(305);
    });
  });

  describe("SentryStatusSync - V2.0.0 修订", () => {
    it("应该正确格式化哨兵在线状态", () => {
      const decoded = {
        sentry_id: 1,
        current_health: 450,
        max_health: 600,
        is_online: true,
      };

      const result = officialV2NormalizeMessage("SentryStatusSync", decoded) as SentryStatusResult;

      expect(result.level).toBe("info");
      expect(result.text).toContain("ID#1");
      expect(result.text).toContain("HP:450/600");
      expect(result.text).toContain("在线");
    });

    it("应该正确格式化哨兵离线状态", () => {
      const decoded = {
        sentry_id: 2,
        current_health: 0,
        max_health: 600,
        is_online: false,
      };

      const result = officialV2NormalizeMessage("SentryStatusSync", decoded) as SentryStatusResult;

      expect(result.text).toContain("离线");
    });
  });

  describe("SentryCtrlCommand - V2.0.0 修订", () => {
    it("应该正确格式化移动命令", () => {
      const decoded = {
        sentry_id: 1,
        command_type: 1,
        param: new Uint8Array([1, 2, 3, 4]),
      };

      const result = officialV2NormalizeMessage("SentryCtrlCommand", decoded) as SentryCtrlResult;

      expect(result.level).toBe("info");
      expect(result.text).toContain("ID#1");
      expect(result.text).toContain("移动");
      expect(result.text).toContain("4字节");
    });

    it("应该正确格式化射击命令", () => {
      const decoded = {
        sentry_id: 1,
        command_type: 2,
        param: new Uint8Array([]),
      };

      const result = officialV2NormalizeMessage("SentryCtrlCommand", decoded) as SentryCtrlResult;

      expect(result.text).toContain("射击");
    });

    it("应该正确格式化停止命令", () => {
      const decoded = {
        sentry_id: 1,
        command_type: 3,
        param: new Uint8Array([]),
      };

      const result = officialV2NormalizeMessage("SentryCtrlCommand", decoded) as SentryCtrlResult;

      expect(result.text).toContain("停止");
    });
  });

  describe("AirSupportStatusSync - V2.0.0 修订", () => {
    it("应该正确格式化待命状态", () => {
      const decoded = {
        aerial_status: 0,
        remaining_flight_seconds: 0,
        support_count: 0,
        max_support_count: 3,
        cooldown_seconds: 120,
      };

      const result = officialV2NormalizeMessage(
        "AirSupportStatusSync",
        decoded
      ) as AirSupportStatusResult;

      expect(result.level).toBe("info");
      expect(result.text).toContain("待命");
      expect(result.text).toContain("次数:0/3");
      expect(result.text).toContain("冷却:120s");
    });

    it("应该正确格式化飞行中状态", () => {
      const decoded = {
        aerial_status: 1,
        remaining_flight_seconds: 45,
        support_count: 1,
        max_support_count: 3,
        cooldown_seconds: 0,
      };

      const result = officialV2NormalizeMessage(
        "AirSupportStatusSync",
        decoded
      ) as AirSupportStatusResult;

      expect(result.text).toContain("飞行中");
      expect(result.text).toContain("剩余飞行:45s");
    });

    it("应该正确格式化已降落状态", () => {
      const decoded = {
        aerial_status: 2,
        remaining_flight_seconds: 0,
        support_count: 2,
        max_support_count: 3,
        cooldown_seconds: 60,
      };

      const result = officialV2NormalizeMessage(
        "AirSupportStatusSync",
        decoded
      ) as AirSupportStatusResult;

      expect(result.text).toContain("已降落");
    });
  });

  describe("AirSupportCommand - V2.0.0 修订", () => {
    it("应该正确格式化起飞命令（包含目标坐标）", () => {
      const decoded = {
        command_type: 1,
        target_x: 5000,
        target_y: 3000,
      };

      const result = officialV2NormalizeMessage(
        "AirSupportCommand",
        decoded
      ) as AirSupportCommandResult;

      expect(result.level).toBe("info");
      expect(result.text).toContain("起飞");
      expect(result.text).toContain("目标:(5000,3000)");
    });

    it("应该正确格式化降落命令（不包含目标坐标）", () => {
      const decoded = {
        command_type: 2,
        target_x: 0,
        target_y: 0,
      };

      const result = officialV2NormalizeMessage(
        "AirSupportCommand",
        decoded
      ) as AirSupportCommandResult;

      expect(result.text).toContain("降落");
      expect(result.text).not.toContain("目标:");
    });

    it("应该正确格式化紧急停止命令", () => {
      const decoded = {
        command_type: 3,
      };

      const result = officialV2NormalizeMessage(
        "AirSupportCommand",
        decoded
      ) as AirSupportCommandResult;

      expect(result.text).toContain("紧急停止");
    });
  });

  describe("回退到 candidate normalizer", () => {
    it("应该正确处理 GlobalUnitStatus（未变更消息）", () => {
      const decoded = {
        base_health: 1200,
        base_shield: 300,
        outpost_health: 600,
        robot_health: [500, 450, 480],
        robot_bullets: [100, 80, 90],
        total_damage_ally: 5000,
        total_damage_enemy: 4500,
      };

      const result = officialV2NormalizeMessage(
        "GlobalUnitStatus",
        decoded
      ) as UnchangedMessageResult;

      expect(result.baseHp).toBe(1200);
      expect(result.baseShieldHp).toBe(300);
      expect(result.outpostHp).toBe(600);
      expect(result.robotHealth).toEqual([500, 450, 480]);
    });

    it("应该正确处理 RobotDynamicStatus（未变更消息）", () => {
      const decoded = {
        robot_id: 3,
        current_health: 450,
        current_heat: 80,
        current_chassis_energy: 200,
        remaining_ammo: 85,
      };

      const result = officialV2NormalizeMessage(
        "RobotDynamicStatus",
        decoded
      ) as UnchangedMessageResult;

      expect(result.robotId).toBe("infantry1");
      expect(result.hp).toBe(450);
      expect(result.heat).toBe(80);
      expect(result.ammo).toBe(85);
    });
  });

  describe("边界情况", () => {
    it("应该处理 null 输入", () => {
      const result = officialV2NormalizeMessage("GameStatus", null);
      expect(result).toBeNull();
    });

    it("应该处理非对象输入", () => {
      const result = officialV2NormalizeMessage("GameStatus", 123);
      expect(result).toBeNull();
    });

    it("应该处理缺失字段", () => {
      const decoded = {};

      const result = officialV2NormalizeMessage("GameStatus", decoded) as GameStatusResult;

      expect(result.currentRound).toBe(0);
      expect(result.redScore).toBe(0);
      expect(result.isFinished).toBe(false);
    });

    it("应该处理未知枚举值", () => {
      const decoded = {
        current_stage: 4,
        game_result: 999,
        end_reason: 999,
      };

      const result = officialV2NormalizeMessage("GameStatus", decoded) as GameStatusResult;

      expect(result.gameResult).toBe("未知");
      expect(result.endReason).toBe("未知");
    });
  });
});
