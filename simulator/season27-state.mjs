import { createControlState } from "./control-state.mjs";

export const UPLINK_2027 = [
  "KeyboardMouseControl",
  "CustomControl",
  "MapClickCmd",
  "AssemblyCommand",
  "RobotPerformanceSelectionCommand",
  "CommonCommand",
  "RuneActivateCommand",
  "DartCommand",
  "SentryCtrlCommand",
];

// This observes arrivals at the loopback broker, independently of the sender,
// the game clock and the simulated acknowledgement policy. Keep no payloads.
const axes = ["mouse_x", "mouse_y", "mouse_z"];
const buttons = ["left_button_down", "right_button_down", "mid_button_down"];
const inputFields = ["keyboard_value", ...axes, ...buttons];
const inputTimeoutMs = 120; // Match INPUT_TIMEOUT in the native control gate.
function neutralFrame(frame) {
  // A partial optional-field message is legal to decode, but cannot demonstrate
  // release of all keys, buttons and axes. Never infer a zero from absence.
  if (
    !frame ||
    !inputFields.every((key) => Object.hasOwn(frame, key)) ||
    !Number.isInteger(frame.keyboard_value) ||
    frame.keyboard_value < 0 ||
    frame.keyboard_value > 65535 ||
    !axes.every(
      (key) => Number.isInteger(frame[key]) && frame[key] >= -2147483648 && frame[key] <= 2147483647
    ) ||
    !buttons.every((key) => typeof frame[key] === "boolean")
  )
    return null;
  return (
    frame.keyboard_value === 0 &&
    axes.every((key) => frame[key] === 0) &&
    buttons.every((key) => !frame[key])
  );
}

export function createKeyboardReceiver(now = () => performance.now()) {
  // At most one count per millisecond in the last second, even on bursts.
  const buckets = [];
  let last,
    frames = 0,
    hz = 0,
    interruptions = 0,
    invalid = 0;
  function advance(at) {
    const cutoff = Math.floor(at) - 1000;
    while (buckets.length && buckets[0].at <= cutoff) hz -= buckets.shift().count;
    const stale = !!last && at - last.at >= inputTimeoutMs;
    if (stale && last.neutral === false && !last.counted) {
      interruptions++;
      last.counted = true;
    }
    return stale;
  }
  return {
    observe(frame) {
      const at = now();
      advance(at);
      const neutral = neutralFrame(frame);
      last = { at, neutral, counted: false };
      if (neutral === null) {
        invalid++;
        return null;
      }
      const ms = Math.floor(at);
      const tail = buckets.at(-1);
      if (tail?.at === ms) tail.count++;
      else buckets.push({ at: ms, count: 1 });
      frames++;
      hz++;
      return neutral;
    },
    snapshot() {
      const at = now();
      const stale = advance(at);
      let state = "waiting";
      if (last) {
        if (last.neutral === null) state = "interrupted";
        else if (!stale) state = "receiving";
        else state = last.neutral ? "stopped" : "interrupted";
      }
      return {
        state,
        frames,
        hz,
        ageMs: last ? Math.floor(at - last.at) : null,
        neutral: last?.neutral ?? null,
        stale,
        interruptions,
        invalid,
      };
    },
    reset() {
      buckets.length = 0;
      last = undefined;
      frames = hz = interruptions = invalid = 0;
    },
  };
}

// Deterministic protocol peer for UI development; this is not a referee rules engine.
export function createSeason27Simulation({
  team = "red",
  robot = 3,
  ack = "success",
  malformedEvery = 0,
  scenario = "live",
  speed = 1,
  radarSlots = 8,
  sentryHealth = 400,
  sentryAmmo = 300,
} = {}) {
  if (
    ![1, 3, 4, 6, 7].includes(robot) ||
    ![8, 10].includes(radarSlots) ||
    !["red", "blue"].includes(team) ||
    !Number.isInteger(sentryHealth) ||
    sentryHealth < 0 ||
    sentryHealth > 400 ||
    !Number.isInteger(sentryAmmo) ||
    sentryAmmo < 0 ||
    sentryAmmo > 10000
  )
    throw new Error("Invalid simulator identity or sentry fixture");
  const id = robot + (team === "blue" ? 100 : 0);
  const ground = [1, 3, 4, 7];
  let tech, fleet, pendingActions, lastPostureAt, poweredUsed, postureUsed, assemblyDifficulty;
  const spec = (target) => {
    if (target === 1)
      return {
        health: [400, 450, 500, 600, 600][tech],
        power: 50,
        heat: tech >= 3 ? 300 : 0,
        cooling: tech >= 3 ? 100 : 0,
      };
    if (target === 7)
      return performance.sentry_control === 1
        ? { health: 200, power: 60, heat: 100, cooling: 10 }
        : { health: 400, power: 100, heat: 260, cooling: 30 };
    const selected = fleet[target]?.performance ?? { shooter: 1, chassis: 1 };
    return {
      health: selected.chassis === 2 ? 150 : 200,
      power: selected.chassis === 2 ? 60 : 45,
      heat: selected.shooter === 2 ? 170 : 40,
      cooling: selected.shooter === 2 ? 5 : 12,
    };
  };
  const base = createControlState({ ack, malformedEvery });
  let tick = 0,
    byteSequence = 0,
    activeSlots = 0,
    suspended = false,
    elapsed = 0,
    fired = new Set(),
    lastStage;
  let performance, sentry, dart, core, rune;
  const battleSeconds = () => (scenario === "lifecycle" ? Math.max(0, elapsed - 203) : elapsed);
  const level = (target) => (target === 1 ? [1, 5, 7, 10, 10][tech] : 1);
  const unlocked = () => Math.min(4, tech + 1, 1 + Math.floor(battleSeconds() / 60));
  const resetMechanisms = () => {
    performance = { shooter: 1, chassis: 1, sentry_control: 0 };
    sentry = { posture_id: 3, is_weakened: false, is_powered: false };
    dart = { target_id: 1, open: 0 };
    core = {
      maximum_difficulty_level: 1,
      basic_state: 1,
      putin_state: 0,
      move_state: 0,
      rotate_state: 0,
      enemy_core_status: 0,
      remain_time_all: 0,
      remain_time_step: 0,
    };
    rune = { rune_status: 1, activated_arms: 0, average_rings: 0 };
    tech = 0;
    fleet = Object.fromEntries(
      ground.map((target) => [
        target,
        {
          health: target === 1 ? 400 : target === 7 ? sentryHealth : 200,
          ammo: target === 7 ? sentryAmmo : 0,
          deathAt: target === 7 && sentryHealth === 0 ? 0 : undefined,
          revives: 0,
          performance: { shooter: 1, chassis: 1 },
        },
      ])
    );
    pendingActions = [];
    lastPostureAt = -Infinity;
    poweredUsed = [0, 0, 0];
    postureUsed = [0, 0, 0];
    assemblyDifficulty = undefined;
    base.update({
      heat: null,
      ammo: robot === 7 ? sentryAmmo : 0,
      stage: scenario === "lifecycle" ? 0 : 4,
    });
  };
  resetMechanisms();
  const control = {
    snapshot: () => ({
      ...base.snapshot(),
      health: fleet[robot]?.health ?? 0,
      ammo: fleet[robot]?.ammo ?? 0,
    }),
    update(patch) {
      if (!patch || typeof patch !== "object" || Array.isArray(patch))
        throw new Error("Expected a JSON object");
      const { health, ...rest } = patch;
      if (
        Object.hasOwn(patch, "health") &&
        (!Number.isInteger(health) || health < 0 || health > 10000)
      )
        throw new Error("Invalid health");
      base.update(rest);
      if (fleet[robot]) {
        if (Object.hasOwn(patch, "health")) {
          const alive = fleet[robot].health > 0;
          fleet[robot].health = Math.min(health, spec(robot).health);
          if (alive && health === 0) fleet[robot].deathAt = battleSeconds();
        }
        if (Object.hasOwn(patch, "ammo")) fleet[robot].ammo = patch.ammo;
      }
      return this.snapshot();
    },
    reset() {
      base.reset();
      tick = 0;
      byteSequence = 0;
      activeSlots = 0;
      suspended = false;
      elapsed = 0;
      fired = new Set();
      lastStage = undefined;
      resetMechanisms();
      return this.snapshot();
    },
  };
  const packet = (topic, data) => ({ topic, data });
  const pending = [];
  const respawnRequired = (target) =>
    Math.round(10 + (fleet[target]?.deathAt ?? battleSeconds()) / 10) +
    20 * (fleet[target]?.revives ?? 0);
  const respawnProgress = (target) =>
    fleet[target]?.health === 0
      ? Math.min(
          respawnRequired(target),
          Math.floor(battleSeconds() - (fleet[target].deathAt ?? battleSeconds()))
        )
      : 0;
  const coreSnapshot = () => ({
    ...core,
    maximum_difficulty_level: unlocked(),
    remain_time_all: Math.ceil(core.remain_time_all),
    ...(core.remain_time_step === undefined
      ? {}
      : { remain_time_step: Math.ceil(core.remain_time_step) }),
  });
  const globalSnapshot = () => ({
    base_health: 10000,
    base_status: 0,
    base_shield: 1,
    enemy_base_health: 10000,
    enemy_base_status: 0,
    enemy_base_shield: 1,
    outpost_R_health: 1000,
    outpost_R_status: team === "red" ? 1 : 4,
    outpost_B_health: 1000,
    outpost_B_status: team === "blue" ? 1 : 4,
    robot_health: [...ground.map((target) => fleet[target].health), 400, 200, 200, 400],
    robot_bullets: ground.map((target) => fleet[target].ammo),
    total_damage_ally: Math.floor(elapsed * 12),
    total_damage_enemy: Math.floor(elapsed * 9),
    total_CP_ally: Math.floor(elapsed / 10),
    total_CP_enemy: 0,
  });
  const staticSnapshot = () =>
    robot === 6
      ? { connection_state: 1, field_state: 0, robot_id: id }
      : {
          connection_state: 1,
          field_state: 0,
          alive_state: fleet[robot].health > 0 ? 1 : 2,
          robot_id: id,
          robot_type: robot,
          level: level(robot),
          max_health: spec(robot).health,
          max_heat: spec(robot).heat,
          max_power: spec(robot).power,
          heat_cooldown_rate: spec(robot).cooling,
          max_buffer_energy: 60,
          ...([3, 4].includes(robot)
            ? {
                performance_system_shooter: fleet[robot].performance.shooter,
                performance_system_chassis: fleet[robot].performance.chassis,
              }
            : {}),
        };
  const lifecycle = () => {
    // Official stage durations, optionally accelerated with --speed.
    const phases = [
      [0, 3],
      [1, 180],
      [2, 15],
      [3, 5],
      [4, 420],
      [5, Infinity],
    ];
    let start = 0;
    for (const [stage, duration] of phases) {
      if (elapsed < start + duration)
        return {
          stage,
          age: elapsed - start,
          remaining: Number.isFinite(duration)
            ? Math.max(0, Math.ceil(start + duration - elapsed))
            : 0,
        };
      start += duration;
    }
  };
  function step(slots = 1) {
    if (!Number.isSafeInteger(slots) || slots < 1) throw new Error("Invalid clock advance");
    tick++;
    if (control.snapshot().paused) {
      suspended = true;
      return [];
    }
    // Keep 2027's pause and reset semantics. Advance match time, cooldowns and
    // scheduled actions together, even when the next timer callback is late.
    const advance = activeSlots && !suspended ? slots : 1;
    const resync = advance > 1 || suspended;
    suspended = false;
    activeSlots += advance - 1;
    elapsed = (activeSlots * speed) / 10;
    const delta = (advance * speed) / 10;
    const due = pendingActions.filter((action) => action.at <= elapsed);
    for (const action of due) action.apply();
    pendingActions = pendingActions.filter((action) => action.at > elapsed);
    if (due.length) pending.push(packet("GlobalUnitStatus", globalSnapshot()));
    const state = control.snapshot();
    const maxHealth = fleet[robot] ? spec(robot).health : 0;
    const ownSpec = fleet[robot] ? spec(robot) : undefined;
    const phase =
      scenario === "lifecycle"
        ? lifecycle()
        : { stage: state.stage, age: elapsed, remaining: Math.max(0, 420 - Math.floor(elapsed)) };
    const { stage, age, remaining } = phase;
    const stageChanged = lastStage !== stage;
    if (stageChanged) {
      fired.clear();
      lastStage = stage;
    }
    const output = pending.splice(0);
    const emit = (topic, data) => output.push(packet(topic, data));
    if (tick % 2 === 1 || stageChanged || resync)
      emit("GameStatus", {
        current_round: 1,
        total_rounds: 3,
        red_score: stage === 5 ? 1 : 0,
        blue_score: 0,
        current_stage: stage,
        stage_countdown_sec: remaining,
        stage_elapsed_sec: Math.floor(age),
        is_paused: false,
        game_result: stage === 5 ? 1 : 255,
        end_reason: stage === 5 ? 2 : 255,
      });
    if (stage === 4) {
      const index = sentry.posture_id - 1;
      postureUsed[index] += delta;
      if (sentry.is_powered) {
        poweredUsed[index] += delta;
        if (poweredUsed[index] >= 15) {
          sentry.is_powered = false;
          emit("SentryStatusSync", { ...sentry });
        }
      }
      sentry.is_weakened = postureUsed[index] > 180;
    }
    if (assemblyDifficulty === 4 && core.remain_time_all > 0) {
      core.remain_time_all = Math.max(0, core.remain_time_all - delta);
      if (core.remain_time_all === 0) {
        assemblyDifficulty = undefined;
        core.basic_state = 1;
        core.putin_state = 0;
        core.move_state = 0;
        core.rotate_state = 0;
        syncCoreTimeout();
      }
    }
    function syncCoreTimeout() {
      emit("Event", { event_id: 15, param: "2" });
      emit("TechCoreMotionStateSync", coreSnapshot());
    }
    emit(
      "RobotDynamicStatus",
      robot === 6
        ? {}
        : {
            current_health: Math.min(state.health, maxHealth),
            current_heat:
              state.health === 0
                ? 0
                : (state.heat ?? Math.round((Math.sin(age) + 1) * Math.min(15, ownSpec.heat / 4))),
            last_projectile_fire_rate: robot === 1 ? 0 : 23.5,
            reserved: 0,
            current_buffer_energy: 60,
            current_experience: 200,
            experience_for_upgrade: 350,
            total_projectiles_fired: Math.floor(age),
            remaining_ammo: state.ammo,
            is_out_of_combat: state.health > 0,
            out_of_combat_countdown: 0,
            can_remote_heal: state.health > 0 && state.health < maxHealth,
            can_remote_ammo: state.health > 0 && ownSpec.heat > 0,
          }
    );
    if (tick % 10 === 1 || resync) {
      const health = [...ground.map((target) => fleet[target].health), 400, 200, 200, 400];
      const index = [1, 3, 4, 7].indexOf(robot);
      if (index >= 0) health[index] = Math.min(state.health, maxHealth);
      const bullets = ground.map((target) => fleet[target].ammo);
      if (index >= 0) bullets[index] = state.ammo;
      emit(
        "RobotStaticStatus",
        robot === 6
          ? { connection_state: 1, field_state: 0, robot_id: id }
          : {
              connection_state: 1,
              field_state: 0,
              alive_state: state.health > 0 ? 1 : 2,
              robot_id: id,
              robot_type: robot,
              ...([3, 4].includes(robot)
                ? {
                    performance_system_shooter: fleet[robot].performance.shooter,
                    performance_system_chassis: fleet[robot].performance.chassis,
                  }
                : {}),
              level: level(robot),
              max_health: maxHealth,
              max_heat: ownSpec.heat,
              heat_cooldown_rate: ownSpec.cooling,
              max_power: ownSpec.power,
              max_buffer_energy: 60,
              max_chassis_energy: 100,
            }
      );
      emit("GlobalUnitStatus", {
        base_health: 10000,
        base_status: 0,
        base_shield: 1,
        outpost_R_health: 1000,
        outpost_R_status: team === "red" ? 1 : 4,
        enemy_base_health: 10000,
        enemy_base_status: 0,
        enemy_base_shield: 1,
        outpost_B_health: 1000,
        outpost_B_status: team === "blue" ? 1 : 4,
        robot_health: health,
        robot_bullets: bullets,
        total_damage_ally: Math.floor(age * 12),
        total_damage_enemy: Math.floor(age * 9),
        total_CP_ally: Math.floor(age / 10),
        total_CP_enemy: 0,
      });
      emit("GlobalLogisticsStatus", {
        remaining_economy: state.economy,
        total_economy_obtained: Math.max(500, state.economy),
        tech_level: tech,
        encryption_level: 1,
      });
      emit("GlobalSpecialMechanism", { mechanism_id: [3, 4], mechanism_time_sec: [10, -5] });
      if (robot !== 6)
        emit("RobotInjuryStat", {
          total_damage: maxHealth - Math.min(state.health, maxHealth),
          collision_damage: 0,
          small_projectile_damage: maxHealth - Math.min(state.health, maxHealth),
          large_projectile_damage: 0,
          dart_splash_damage: 0,
          module_offline_damage: 0,
          offline_damage: 0,
          penalty_damage: 0,
          server_kill_damage: 0,
          killer_id: 0,
        });
      if (robot !== 6)
        emit("RobotRespawnStatus", {
          is_pending_respawn: state.health === 0,
          total_respawn_progress: respawnRequired(robot),
          current_respawn_progress: respawnProgress(robot),
          can_free_respawn: state.health === 0 && respawnProgress(robot) >= respawnRequired(robot),
          gold_cost_for_respawn: Math.ceil(age / 60) * 80 + 20 * level(robot),
          can_pay_for_respawn:
            state.health === 0 && state.economy >= Math.ceil(age / 60) * 80 + 20 * level(robot),
        });
      if (robot !== 6)
        emit("RobotModuleStatus", {
          power_manager: 1,
          rfid: 1,
          light_strip: 1,
          small_shooter: robot === 1 ? 0 : 1,
          big_shooter: 0,
          uwb: 1,
          armor: 1,
          video_transmission: 1,
          capacitor: 1,
          main_controller: 1,
          ...(robot === 1 ? { modular_42mm: tech >= 3 ? 1 : 0 } : {}),
        });
      emit("RobotPosition", {
        x: 10 + Math.sin(age / 5) * 3,
        y: 7 + Math.cos(age / 5) * 2,
        z: 0,
        yaw: (age * 12) % 360,
        robot_id: robot === 6 ? (team === "blue" ? 107 : 7) : id,
      });
      emit("RadarInfoToClient", {
        RadarSingleRobotInfo: Array.from({ length: radarSlots }, (_, i) => ({
          target_pos_x: 300 + i * 250,
          target_pos_y: 200 + i * 100,
          is_high_light: i < radarSlots / 2 ? 1 : 0,
        })),
      });
      emit("TechCoreMotionStateSync", coreSnapshot());
      emit("RobotPerformanceSelectionSync", {
        ...([3, 4].includes(robot) ? fleet[robot].performance : {}),
        sentry_control: performance.sentry_control,
      });
      emit("RuneStatusSync", { ...rune });
      emit("SentryStatusSync", { ...sentry });
      emit("DartSelectTargetStatusSync", { ...dart });
      if (stage === 4 && age >= 10 && age < 30)
        emit("Buff", {
          robot_id: id,
          buff_type: 1,
          buff_level: 50,
          buff_max_time: 20,
          buff_left_time: Math.ceil(30 - age),
        });
    }
    if (stage === 4) {
      for (const [at, topic, data] of [
        [10, "Event", { event_id: 5, param: "1" }],
        [
          10,
          "Buff",
          { robot_id: id, buff_type: 1, buff_level: 50, buff_max_time: 20, buff_left_time: 20 },
        ],
        [20, "PenaltyInfo", { penalty_type: 1, penalty_effect_sec: 30, total_penalty_num: 1 }],
        [
          30,
          "RobotPathPlanInfo",
          {
            intention: 3,
            start_pos_x: 100,
            start_pos_y: 70,
            offset_x: Array(49).fill(1),
            offset_y: Array(49).fill(0),
            sender_id: team === "red" ? 7 : 107,
          },
        ],
        [
          40,
          "MapClickInfo",
          {
            is_send_all: 2,
            robot_id: Buffer.from([id, 0, 0, 0, 0, 0, 0]),
            mode: 1,
            enemy_id: 0,
            ascii: 0,
            type: 1,
            map_x: 14,
            map_y: 7,
          },
        ],
        [50, "Event", { event_id: 9, param: `${team === "red" ? 1 : 2},1` }],
      ])
        if (age >= at && !fired.has(`${at}:${topic}`)) {
          fired.add(`${at}:${topic}`);
          emit(topic, data);
        }
    }
    activeSlots++;
    elapsed = (activeSlots * speed) / 10;
    return output;
  }

  function handle(topic, data) {
    if (!UPLINK_2027.includes(topic)) throw new Error("Unknown 2027 uplink: " + topic);
    const state = control.snapshot();
    const response = [];
    const sync = (name, value) => response.push(packet(name, { ...value }));
    const fleetSync = (target) => {
      sync("GlobalUnitStatus", globalSnapshot());
      if (target === robot && fleet[target])
        sync("RobotDynamicStatus", {
          current_health: fleet[target].health,
          remaining_ammo: fleet[target].ammo,
        });
    };
    if (topic === "SentryCtrlCommand") {
      const valid = [1, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].includes(data.command_id);
      if (state.ack === "drop") return [];
      const command = data.command_id,
        target = fleet[7],
        fee = performance.sentry_control === 1 ? 0 : 50;
      const posture = command >= 7 ? ((command - 7) % 3) + 1 : undefined;
      const failed = () => [
        packet("SentryCtrlResult", { command_id: command ?? 0, result_code: 1 }),
      ];
      if (state.ack !== "success" || !valid || state.economy < fee) return failed();
      if (
        (command >= 7 &&
          (elapsed - lastPostureAt < 5 || (command >= 10 && poweredUsed[posture - 1] >= 15))) ||
        ([1, 3, 4].includes(command) && target.health === 0) ||
        (command === 4 &&
          (target.health >= spec(7).health ||
            pendingActions.some((action) => action.kind === "sentry-heal"))) ||
        ([5, 6].includes(command) && target.health > 0) ||
        (command === 5 && respawnProgress(7) < respawnRequired(7))
      )
        return failed();
      base.update({ economy: state.economy - fee });
      sync("SentryCtrlResult", { command_id: command, result_code: 0 });
      if (command >= 7) {
        sentry = {
          posture_id: posture,
          is_weakened: postureUsed[posture - 1] > 180,
          is_powered: command >= 10,
        };
        lastPostureAt = elapsed;
        sync("SentryStatusSync", sentry);
      } else if (command === 1) {
        target.ammo += 10;
        fleetSync(7);
      } else if (command === 3) {
        const death = target.deathAt;
        pendingActions.push({
          at: elapsed + 6,
          kind: "sentry-ammo",
          apply: () => {
            if (target.health > 0 && target.deathAt === death) target.ammo += 100;
          },
        });
      } else if (command === 4) {
        const death = target.deathAt;
        pendingActions.push({
          at: elapsed + 6,
          kind: "sentry-heal",
          apply: () => {
            if (target.health > 0 && target.deathAt === death)
              target.health = Math.min(
                spec(7).health,
                target.health + Math.round(spec(7).health * 0.6)
              );
          },
        });
      } else if ([5, 6].includes(command)) {
        target.health = command === 5 ? Math.round(spec(7).health * 0.1) : spec(7).health;
        if (command === 6) target.revives++;
        fleetSync(7);
      }
      return response;
    }
    if (state.ack !== "success") return []; // Inject local command rejection/silence.
    switch (topic) {
      case "KeyboardMouseControl":
        if ((data.keyboard_value ?? 0) > 65535) throw new Error("keyboard_value is 16-bit");
        break; // Accepted and logged by the broker; no official response topic.
      case "CustomControl":
        if ((data.data?.length ?? 0) > 60) throw new Error("CustomControl exceeds 60 bytes");
        break;
      case "MapClickCmd":
        if (data.robot_id?.length !== 7) throw new Error("MapClickCmd.robot_id must be 7 bytes");
        sync("MapClickInfo", data);
        break;
      case "AssemblyCommand":
        if (
          ![0, 1, 2].includes(data.operation) ||
          (data.operation !== 2 && ![1, 2, 3, 4].includes(data.difficulty))
        )
          throw new Error("Invalid assembly operation/difficulty");
        if (data.operation === 0) {
          if (data.difficulty > unlocked()) throw new Error("Assembly difficulty is not unlocked");
          assemblyDifficulty = data.difficulty;
          core.basic_state = 2;
          core.putin_state = 0;
          core.move_state = 0;
          core.rotate_state = 0;
          core.remain_time_all = data.difficulty === 4 ? 45 : 0;
          if (data.difficulty === 4) {
            core.basic_state = 3;
            delete core.remain_time_step;
          } else core.remain_time_step = 0;
        } else if (data.operation === 1) {
          if (assemblyDifficulty === undefined || data.difficulty !== assemblyDifficulty)
            throw new Error("Start this assembly difficulty first");
          const old = spec(1).health;
          tech = Math.max(tech, assemblyDifficulty);
          if (fleet[1].health > 0)
            fleet[1].health = Math.min(
              spec(1).health,
              fleet[1].health + Math.max(0, spec(1).health - old)
            );
          core.basic_state = 3;
          core.putin_state = 1;
          core.move_state = 1;
          core.rotate_state = 1;
          core.remain_time_all = 0;
          core.remain_time_step = 0;
          core.maximum_difficulty_level = Math.min(4, tech + 1);
          assemblyDifficulty = undefined;
          sync("Event", { event_id: 15, param: "0" });
          fleetSync(1);
        } else {
          assemblyDifficulty = undefined;
          core.basic_state = 1;
          core.putin_state = 0;
          core.move_state = 0;
          core.rotate_state = 0;
          core.remain_time_all = 0;
          core.remain_time_step = 0;
        }
        sync("TechCoreMotionStateSync", coreSnapshot());
        sync("RobotStaticStatus", staticSnapshot());
        break;
      case "RobotPerformanceSelectionCommand":
        for (const name of ["shooter", "chassis"])
          if (data[name] !== undefined && ![1, 2].includes(data[name]))
            throw new Error("Invalid " + name);
        if (data.sentry_control !== undefined && ![0, 1].includes(data.sentry_control))
          throw new Error("Invalid sentry_control");
        {
          const oldSentry = spec(7).health,
            oldOwn = fleet[robot] ? spec(robot).health : 0;
          if (data.sentry_control !== undefined) performance.sentry_control = data.sentry_control;
          if ([3, 4].includes(robot))
            for (const key of ["shooter", "chassis"])
              if (data[key] !== undefined) fleet[robot].performance[key] = data[key];
          for (const [target, old] of [
            [7, oldSentry],
            ...([3, 4].includes(robot) ? [[robot, oldOwn]] : []),
          ])
            if (fleet[target].health > 0)
              fleet[target].health = Math.min(
                spec(target).health,
                fleet[target].health + Math.max(0, spec(target).health - old)
              );
          sync("RobotPerformanceSelectionSync", {
            ...([3, 4].includes(robot) ? fleet[robot].performance : {}),
            sentry_control: performance.sentry_control,
          });
          sync("RobotStaticStatus", staticSnapshot());
          fleetSync(robot);
        }
        break;
      case "CommonCommand": {
        if (!fleet[robot])
          throw new Error(
            "The commander identity has no ground health/ammo; use SentryCtrlCommand for sentry control"
          );
        const amount = data.param ?? 0;
        if (![1, 2, 3, 4, 5, 6].includes(data.cmd_type)) throw new Error("Invalid cmd_type");
        if (data.cmd_type === 1 && (!amount || amount % 10))
          throw new Error("17mm quantity must be a positive multiple of 10");
        if ([1, 2].includes(data.cmd_type)) {
          if (state.health === 0) throw new Error("Robot is dead");
          if (!Number.isInteger(amount) || amount < 1)
            throw new Error("Projectile quantity must be positive");
          if ((data.cmd_type === 1 && robot === 1) || (data.cmd_type === 2 && robot !== 1))
            throw new Error("Projectile type does not match the connected robot");
          const cost = amount * (data.cmd_type === 1 ? 1 : 10);
          if (cost > state.economy) throw new Error("Insufficient economy");
          control.update({
            economy: state.economy - cost,
            ammo: Math.min(10000, state.ammo + amount),
          });
        } else if ([3, 4].includes(data.cmd_type)) {
          if (state.health > 0) throw new Error("Robot is already alive");
          if (data.cmd_type === 3 && respawnProgress(robot) < respawnRequired(robot))
            throw new Error("Respawn progress is not ready");
          const cost =
            data.cmd_type === 4 ? Math.ceil(battleSeconds() / 60) * 80 + 20 * level(robot) : 0;
          if (state.economy < cost) throw new Error("Insufficient economy");
          control.update({
            economy: state.economy - cost,
            health: data.cmd_type === 4 ? spec(robot).health : Math.round(spec(robot).health * 0.1),
          });
          if (data.cmd_type === 4) fleet[robot].revives++;
        } else if ([5, 6].includes(data.cmd_type)) {
          if (state.health === 0) throw new Error("Robot is dead");
          const cost = data.cmd_type === 5 ? 150 : 50 + Math.ceil(battleSeconds() / 3);
          if (state.economy < cost) throw new Error("Insufficient economy");
          const target = fleet[robot],
            death = target.deathAt;
          control.update({ economy: state.economy - cost });
          pendingActions.push({
            at: elapsed + 6,
            kind: "common-supply",
            apply: () => {
              if (target.health > 0 && target.deathAt === death) {
                if (data.cmd_type === 5) target.ammo += robot === 1 ? 10 : 100;
                else
                  target.health = Math.min(
                    spec(robot).health,
                    target.health + Math.round(spec(robot).health * 0.6)
                  );
              }
            },
          });
        }
        fleetSync(robot);
        break;
      }
      case "RuneActivateCommand":
        if (data.activate !== 1) throw new Error("activate must be 1");
        rune = { rune_status: 3, activated_arms: 5, average_rings: 0 };
        sync("RuneStatusSync", rune);
        sync("Event", { event_id: 4, param: "1" });
        break;
      case "DartCommand":
        if (data.target_id !== undefined && ![1, 2, 3, 4, 5].includes(data.target_id))
          throw new Error("Invalid dart target");
        if (data.target_id !== undefined) dart.target_id = data.target_id;
        if (data.open !== undefined) dart.open = data.open ? 2 : 0;
        sync("DartSelectTargetStatusSync", dart);
        if (data.launch_confirm && dart.open === 2)
          sync("Event", { event_id: 9, param: `${team === "red" ? 1 : 2},${dart.target_id}` });
        break;
    }
    return response;
  }
  return {
    control,
    id,
    step,
    sampleBytes() {
      if (control.snapshot().paused) return;
      return packet("CustomByteBlock", { data: Buffer.from([0x27, byteSequence++ & 255, 0, 255]) });
    },
    handle,
    // Values used only by the local control page. No additional messages on the wire.
    get overview() {
      const own = fleet[robot] ? spec(robot) : null;
      const phase =
        scenario === "lifecycle"
          ? lifecycle()
          : { stage: base.snapshot().stage, remaining: Math.max(0, 420 - Math.floor(elapsed)) };
      return {
        scenario,
        speed,
        stage: phase.stage,
        remaining: phase.remaining,
        maxHealth: own?.health ?? null,
        maxHeat: own?.heat ?? null,
        tech,
        sentryPosture: sentry.posture_id,
        sentryPowered: sentry.is_powered,
      };
    },
    get tick() {
      return tick;
    },
  };
}
