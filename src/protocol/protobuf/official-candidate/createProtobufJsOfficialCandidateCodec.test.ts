import { describe, expect, it } from "vitest";
import { createProtobufJsOfficialCandidateCodec } from "./createProtobufJsOfficialCandidateCodec";

// Same known-good payloads ProtocolDebugPanel.tsx injects through this exact
// codec at runtime (OFFICIAL_CANDIDATE_PAYLOADS) -- field names come from the
// official-candidate schema draft, not a guess.
const GAME_STATUS = {
  current_round: 1,
  total_rounds: 3,
  red_score: 100,
  blue_score: 50,
  current_stage: 4,
  stage_countdown_sec: 300,
  stage_elapsed_sec: 60,
  is_paused: false,
};

const ROBOT_DYNAMIC_STATUS = {
  current_health: 550,
  current_heat: 30,
  last_projectile_fire_rate: 10,
  current_chassis_energy: 250,
  current_buffer_energy: 50,
  current_experience: 1000,
  experience_for_upgrade: 2000,
  total_projectiles_fired: 100,
  remaining_ammo: 50,
  is_out_of_combat: false,
  out_of_combat_countdown: 0,
  can_remote_heal: true,
  can_remote_ammo: false,
};

const ROBOT_POSITION = { x: 50, y: 50, z: 0, yaw: 90, robot_id: 1 };
const EVENT = { event_id: 1, param: "1,101" };

describe("ProtobufJsOfficialCandidateCodec (via createProtobufJsOfficialCandidateCodec)", () => {
  it("parses the official-candidate proto schema and returns a singleton", () => {
    const codec = createProtobufJsOfficialCandidateCodec();
    expect(createProtobufJsOfficialCandidateCodec()).toBe(codec);
  });

  it.each([
    ["GameStatus", GAME_STATUS],
    ["RobotDynamicStatus", ROBOT_DYNAMIC_STATUS],
    ["RobotPosition", ROBOT_POSITION],
    ["Event", EVENT],
  ] as const)("round-trips %s through encode/decode", (messageName, payload) => {
    const codec = createProtobufJsOfficialCandidateCodec();
    const bytes = codec.encode(messageName, payload);

    expect(bytes).toBeInstanceOf(Uint8Array);
    expect(bytes.length).toBeGreaterThan(0);
    expect(codec.decode(messageName, bytes)).toEqual(payload);
  });

  it("rejects an unknown message name", () => {
    const codec = createProtobufJsOfficialCandidateCodec();
    expect(() => codec.encode("NotARealMessage" as never, {})).toThrow(/Unknown message name/);
  });

  it("rejects a payload that fails the proto schema's verify()", () => {
    const codec = createProtobufJsOfficialCandidateCodec();
    expect(() => codec.encode("GameStatus", { current_round: "not-a-number" })).toThrow();
  });

  it("dev and official-candidate codecs are separate instances (not accidentally shared)", async () => {
    const { createProtobufJsDevCodec } = await import("../dev/createProtobufJsDevCodec");
    expect(createProtobufJsOfficialCandidateCodec()).not.toBe(createProtobufJsDevCodec());
  });
});
