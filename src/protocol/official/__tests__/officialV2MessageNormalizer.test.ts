import { describe, it, expect } from "vitest";
import { officialV2NormalizeMessage } from "../officialV2MessageNormalizer";
// Expectations grounded in V2.0.0 PDF printed pp.51-52,70-74.
describe("V2 PDF message semantics", () => {
  it("255 result during a running match is not a finished match", () => {
    expect(
      officialV2NormalizeMessage("GameStatus", {
        current_stage: 4,
        game_result: 255,
        end_reason: 255,
        stage_countdown_sec: 60,
      })
    ).toMatchObject({
      phase: "running",
      isFinished: false,
      gameResult: "进行中",
      remainingSeconds: 60,
    });
  });
  it.each([
    [0, "平局"],
    [1, "红方胜"],
    [2, "蓝方胜"],
  ])("settlement result %i means %s", (value, label) => {
    expect(
      officialV2NormalizeMessage("GameStatus", {
        current_stage: 5,
        game_result: value,
        end_reason: 1,
      })
    ).toMatchObject({
      phase: "finished",
      gameResult: label,
      endReason: "基地被摧毁",
      isFinished: true,
    });
  });
  it("does not manufacture a stage or countdown for an optional-field update", () => {
    const result = officialV2NormalizeMessage("GameStatus", { red_score: 2 });
    expect(result).not.toHaveProperty("phase");
    expect(result).not.toHaveProperty("remainingSeconds");
    expect(result).not.toHaveProperty("economy");
  });
  it("distinguishes preparation and self-check, preserving signed countdown", () => {
    expect(officialV2NormalizeMessage("GameStatus", { current_stage: 1 })).toMatchObject({
      phase: "preparing",
    });
    expect(
      officialV2NormalizeMessage("GameStatus", { current_stage: 2, stage_countdown_sec: -5 })
    ).toMatchObject({ phase: "self_check", remainingSeconds: -5 });
  });
  it("uses posture and power fields, not nonexistent sentry HP fields", () => {
    expect(
      officialV2NormalizeMessage("SentryStatusSync", { posture_id: 2, is_powered: true })
    ).toMatchObject({ text: expect.stringMatching(/防御.*强化/) });
  });
  it("uses the single command_id wire field for sentry and air commands", () => {
    expect(officialV2NormalizeMessage("SentryCtrlCommand", { command_id: 12 })).toMatchObject({
      text: expect.stringContaining("强化移动"),
    });
    expect(officialV2NormalizeMessage("AirSupportCommand", { command_id: 3 })).toMatchObject({
      text: expect.stringContaining("解除反制"),
    });
    expect(officialV2NormalizeMessage("AirSupportCommand", { command_id: 0 })).toMatchObject({
      text: expect.stringContaining("取消"),
    });
  });
  it("shows air support free time and cost rather than invented cooldown fields", () => {
    expect(
      officialV2NormalizeMessage("AirSupportStatusSync", {
        airsupport_status: 1,
        left_time: 25,
        cost_coins: 50,
        shooter_status: 2,
      })
    ).toMatchObject({ text: expect.stringMatching(/进行中.*25s.*50.*状态 2/) });
  });
  it.each([null, undefined, 123, []])("ignores invalid message %s", (value) =>
    expect(officialV2NormalizeMessage("GameStatus", value)).toBeNull()
  );
});
