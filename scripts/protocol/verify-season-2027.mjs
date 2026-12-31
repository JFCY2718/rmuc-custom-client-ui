#!/usr/bin/env node
/** Offline 2027 contract gate. No broker, HTTP, GUI, or PDF download.
 * Optional: node scripts/protocol/verify-season-2027.mjs --pdf-dir .tmp
 * Baseline: official V1.0.0 communication protocol, §2.1–2.2 (20261029).
 * Update this independent baseline deliberately when adopting a new official revision.
 */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { dirname, resolve, basename } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import protobuf from "protobufjs";
import ts from "typescript";
import { createSeason27Simulation, UPLINK_2027 } from "../../simulator/season27-state.mjs";

const rootDir = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const read = (path) => readFileSync(resolve(rootDir, path), "utf8");
const { values } = parseArgs({
  options: { "pdf-dir": { type: "string" }, help: { type: "boolean" } },
});
if (values["pdf-dir"] !== undefined && !values["pdf-dir"].trim())
  throw new Error("--pdf-dir 不能为空");
if (values.help) {
  console.log(
    "离线校验2027官方资料清单、主题方向、Protobuf契约及纯内存模拟器覆盖。\n--pdf-dir <目录> 另核验 protocol27/protocol-en27/rules27/building27/participant27.pdf 的实际大小及SHA-256。"
  );
  process.exit(0);
}
const equalSet = (actual, expected, label) => {
  assert.equal(new Set(actual).size, actual.length, `${label}: 重复条目`);
  assert.deepEqual([...actual].sort(), [...expected].sort(), label);
};

// SHA-256 and byte lengths are pinned separately from the manifest being audited.
const documents = {
  protocol: [
    "RoboMaster 2027 机甲大师高校系列赛通信协议 V1.0.0（20261029）.pdf",
    "109a5e2a82afd3f253a5ac15aef7bb5e0aa354c6b41e3a6ceca7fed889e619e1",
    3435583,
  ],
  "protocol-en": [
    "RoboMaster 2027 University Series Communication Protocol V1.0.0（20261102）.pdf",
    "321e51f715a05ee1e1abc05b9caedb5fa6c06b05280428f5ef9e77c2c291f319",
    3412081,
  ],
  rules: [
    "RoboMaster 2027 机甲大师超级对抗赛比赛规则手册V1.1.0（20261230）.pdf",
    "26a7a7e45f324f680b781f5fc54a01257df4d9d6ba47cb48f54efdfa48cfc424",
    22720084,
  ],
  building: [
    "RoboMaster 2027 机甲大师高校系列赛机器人制作规范手册V1.1.0（20261230）.pdf",
    "95b3d3c5d426871b8d48a32109ddae11df0bf7279a14ebbc2064606afbaccb0b",
    19808615,
  ],
  participant: [
    "RoboMaster 2027 机甲大师超级对抗赛参赛手册V1.1.0（20261217）.pdf",
    "78968783f0413f0a92dd8566625254b568bc6af1fe25c03d6d017161a822c8bd",
    1184303,
  ],
};
function officialUrl(raw, host) {
  const url = new URL(raw);
  assert.equal(url.protocol, "https:", "资料链接必须为HTTPS");
  assert.equal(url.hostname, host, "资料链接域名漂移");
  assert.equal(
    url.port + url.username + url.password + url.search + url.hash,
    "",
    "资料链接不应含端口、凭据或查询参数"
  );
  return url;
}
function checkDocuments() {
  const manifest = JSON.parse(read("docs/reference/official-resources-2027.json"));
  assert.equal(manifest.season, 2027);
  assert.match(manifest.checkedAt, /^\d{4}-\d{2}-\d{2}$/);
  equalSet(
    manifest.documents.map((document) => document.id),
    Object.keys(documents),
    "必须恰为五份已审核原件"
  );
  for (const document of manifest.documents) {
    const [filename, sha256, bytes] = documents[document.id];
    assert.deepEqual(
      [document.filename, document.sha256, document.bytes],
      [filename, sha256, bytes],
      `${document.id}: 版本、日期、SHA-256或大小漂移`
    );
    const url = officialUrl(document.url, "bbs-web-static.robomaster.com");
    assert.equal(
      decodeURIComponent(basename(url.pathname)),
      filename,
      `${document.id}: 链接文件名与资料不符`
    );
    if (values["pdf-dir"]) {
      const path = resolve(values["pdf-dir"], `${document.id}27.pdf`);
      const data = readFileSync(path);
      assert.equal(data.subarray(0, 5).toString("ascii"), "%PDF-", `${path}: 非PDF`);
      assert.equal(data.length, bytes, `${path}: 大小不符`);
      assert.equal(
        createHash("sha256").update(data).digest("hex"),
        sha256,
        `${path}: 原件SHA-256不符`
      );
    }
  }
  equalSet(
    manifest.indexUrls,
    [
      "https://bbs.robomaster.com/wiki/20204847/1969149",
      "https://bbs.robomaster.com/wiki/20204847/1969151",
    ],
    "官方资料索引链接"
  );
  for (const url of manifest.indexUrls) officialUrl(url, "bbs.robomaster.com");
  console.log(
    `PASS 官方五份资料版本/日期、域名和固定摘要${values["pdf-dir"] ? "，及本地PDF实际SHA-256" : "（未读取PDF字节；用--pdf-dir另验原件）"}`
  );
}

const uplinks = [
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
const downlinks = [
  "GameStatus",
  "GlobalUnitStatus",
  "GlobalLogisticsStatus",
  "GlobalSpecialMechanism",
  "Event",
  "RobotInjuryStat",
  "RobotRespawnStatus",
  "RobotStaticStatus",
  "RobotDynamicStatus",
  "RobotModuleStatus",
  "RobotPosition",
  "Buff",
  "PenaltyInfo",
  "RobotPathPlanInfo",
  "MapClickInfo",
  "RadarInfoToClient",
  "CustomByteBlock",
  "TechCoreMotionStateSync",
  "RobotPerformanceSelectionSync",
  "RuneStatusSync",
  "SentryStatusSync",
  "DartSelectTargetStatusSync",
  "SentryCtrlResult",
];

// Each slot's position is the official field number (starting at 1).
// '*' denotes repeated, all other official fields retain explicit proto3 optional presence.
const fields = {
  KeyboardMouseControl:
    "mouse_x:int32 mouse_y:int32 mouse_z:int32 left_button_down:bool right_button_down:bool keyboard_value:uint32 mid_button_down:bool",
  CustomControl: "data:bytes",
  GameStatus:
    "current_round:uint32 total_rounds:uint32 red_score:uint32 blue_score:uint32 current_stage:uint32 stage_countdown_sec:int32 stage_elapsed_sec:int32 is_paused:bool game_result:uint32 end_reason:uint32",
  GlobalUnitStatus:
    "base_health:uint32 base_status:uint32 base_shield:uint32 outpost_R_health:uint32 outpost_R_status:uint32 enemy_base_health:uint32 enemy_base_status:uint32 enemy_base_shield:uint32 outpost_B_health:uint32 outpost_B_status:uint32 robot_health:uint32* robot_bullets:int32* total_damage_ally:uint32 total_damage_enemy:uint32 total_CP_ally:uint32 total_CP_enemy:uint32",
  GlobalLogisticsStatus:
    "remaining_economy:uint32 total_economy_obtained:uint64 tech_level:uint32 encryption_level:uint32",
  GlobalSpecialMechanism: "mechanism_id:uint32* mechanism_time_sec:int32*",
  Event: "event_id:int32 param:string",
  RobotInjuryStat:
    "total_damage:uint32 collision_damage:uint32 small_projectile_damage:uint32 large_projectile_damage:uint32 dart_splash_damage:uint32 module_offline_damage:uint32 offline_damage:uint32 penalty_damage:uint32 server_kill_damage:uint32 killer_id:uint32",
  RobotRespawnStatus:
    "is_pending_respawn:bool total_respawn_progress:uint32 current_respawn_progress:uint32 can_free_respawn:bool gold_cost_for_respawn:uint32 can_pay_for_respawn:bool",
  RobotStaticStatus:
    "connection_state:uint32 field_state:uint32 alive_state:uint32 robot_id:uint32 robot_type:uint32 performance_system_shooter:uint32 performance_system_chassis:uint32 level:uint32 max_health:uint32 max_heat:uint32 heat_cooldown_rate:float max_power:uint32 max_buffer_energy:uint32 max_chassis_energy:uint32",
  RobotDynamicStatus:
    "current_health:uint32 current_heat:float last_projectile_fire_rate:float reserved:uint32 current_buffer_energy:uint32 current_experience:uint32 experience_for_upgrade:uint32 total_projectiles_fired:uint32 remaining_ammo:uint32 is_out_of_combat:bool out_of_combat_countdown:uint32 can_remote_heal:bool can_remote_ammo:bool",
  RobotModuleStatus:
    "power_manager:uint32 rfid:uint32 light_strip:uint32 small_shooter:uint32 big_shooter:uint32 uwb:uint32 armor:uint32 video_transmission:uint32 capacitor:uint32 main_controller:uint32 modular_42mm:uint32",
  RobotPosition: "x:float y:float z:float yaw:float robot_id:uint32",
  Buff: "robot_id:uint32 buff_type:uint32 buff_level:int32 buff_max_time:uint32 buff_left_time:uint32",
  PenaltyInfo: "penalty_type:uint32 penalty_effect_sec:uint32 total_penalty_num:uint32",
  RobotPathPlanInfo:
    "intention:uint32 start_pos_x:uint32 start_pos_y:uint32 offset_x:int32* offset_y:int32* sender_id:uint32",
  MapClickInfo:
    "is_send_all:uint32 robot_id:bytes mode:uint32 enemy_id:uint32 ascii:uint32 type:uint32 map_x:float map_y:float",
  MapClickCmd:
    "is_send_all:uint32 robot_id:bytes mode:uint32 enemy_id:uint32 ascii:uint32 type:uint32 map_x:float map_y:float",
  // ONLY exception: PDF §2.2.19 is syntactically invalid (uint32 + missing field tag).
  // This explicit nested field-1 form is an interoperability hypothesis, NOT official certainty.
  RadarInfoToClient: "RadarSingleRobotInfo:RadarSingleRobotInfo*",
  RadarSingleRobotInfo: "target_pos_x:uint32 target_pos_y:uint32 is_high_light:uint32",
  CustomByteBlock: "data:bytes",
  AssemblyCommand: "operation:uint32 difficulty:uint32",
  TechCoreMotionStateSync:
    "maximum_difficulty_level:uint32 basic_state:uint32 putin_state:uint32 move_state:uint32 rotate_state:uint32 enemy_core_status:uint32 remain_time_all:uint32 remain_time_step:uint32",
  RobotPerformanceSelectionCommand: "shooter:uint32 chassis:uint32 sentry_control:uint32",
  RobotPerformanceSelectionSync: "shooter:uint32 chassis:uint32 sentry_control:uint32",
  CommonCommand: "cmd_type:uint32 param:uint32",
  RuneActivateCommand: "activate:uint32",
  RuneStatusSync: "rune_status:uint32 activated_arms:uint32 average_rings:float",
  SentryStatusSync: "posture_id:uint32 is_weakened:bool is_powered:bool",
  DartCommand: "target_id:uint32 open:bool launch_confirm:bool",
  DartSelectTargetStatusSync: "target_id:uint32 open:uint32",
  SentryCtrlCommand: "command_id:uint32",
  SentryCtrlResult: "command_id:uint32 result_code:uint32",
};

function literalTopicArray(source, name) {
  const file = ts.createSourceFile(
    "wire.ts",
    source,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TS
  );
  const declarations = file.statements
    .filter(ts.isVariableStatement)
    .flatMap((statement) => statement.declarationList.declarations);
  const declaration = declarations.find(
    (declaration) => ts.isIdentifier(declaration.name) && declaration.name.text === name
  );
  assert.ok(declaration, `${name}: 未找到主题声明`);
  let initializer = declaration.initializer;
  while (
    initializer &&
    (ts.isAsExpression(initializer) ||
      ts.isSatisfiesExpression(initializer) ||
      ts.isParenthesizedExpression(initializer))
  )
    initializer = initializer.expression;
  assert.ok(
    initializer && ts.isArrayLiteralExpression(initializer),
    `${name}: 需要可独立审计的字面量主题数组`
  );
  return initializer.elements.map((element) => {
    assert.ok(ts.isStringLiteral(element), `${name}: 主题必须为字符串字面量`);
    return element.text;
  });
}

function checkSchema() {
  const wire = read("src/protocol/season27/wire.ts");
  equalSet(literalTopicArray(wire, "UPLINK_TOPICS"), uplinks, "wire.ts 9个上行方向");
  equalSet(literalTopicArray(wire, "DOWNLINK_TOPICS"), downlinks, "wire.ts 23个下行方向");
  assert.equal(
    uplinks.some((topic) => downlinks.includes(topic)),
    false,
    "上下行不得重叠"
  );
  const schema = read("src/protocol/season27/rmuc_2027.proto");
  const tokens = protobuf.tokenize(schema);
  assert.deepEqual(
    Array.from({ length: 6 }, () => tokens.next()),
    ["syntax", "=", '"', "proto3", '"', ";"],
    "需要显式proto3语法声明"
  );
  const parsed = protobuf.parse(schema, { keepCase: true });
  assert.equal(parsed.package, "rmuc.season27");
  const root = parsed.root.resolveAll();
  const types = root.lookup("rmuc.season27").nestedArray;
  equalSet(
    types.map((type) => type.name),
    Object.keys(fields),
    "32个主题及唯一雷达子消息定义"
  );
  for (const [topic, signature] of Object.entries(fields)) {
    const type = root.lookupType(`rmuc.season27.${topic}`);
    const expected = signature.split(" ").map((part, index) => {
      const [name, type] = part.split(":");
      return { name, id: index + 1, type: type.replace("*", ""), repeated: type.endsWith("*") };
    });
    const actual = type.fieldsArray.map((field) => ({
      name: field.name,
      id: field.id,
      type: field.type,
      repeated: field.repeated,
    }));
    assert.deepEqual(
      actual.sort((a, b) => a.id - b.id),
      expected,
      `${topic}: 字段名称/大小写/编号/类型/重复属性漂移`
    );
    for (const field of type.fieldsArray) {
      if (!field.repeated)
        assert.equal(
          field.options?.proto3_optional,
          true,
          `${topic}.${field.name}: optional存在性丢失`
        );
    }
  }
  console.log("PASS 23/9主题方向、33条消息全部字段类型/号码/大小写/optional契约");
  console.log(
    "NOTE 雷达仅锁定已声明的嵌套field-1互操作假设；原文缺字段号，不能据此确认官方唯一编码。raw uint32兼容路径由wire单测负责。"
  );
  return root;
}

function checkSimulation(root) {
  equalSet(UPLINK_2027, uplinks, "模拟器9个上行入口");
  const observed = new Set();
  const inspect = (packets) => {
    for (const { topic, data } of packets) {
      assert.ok(downlinks.includes(topic), `模拟器输出了非下行主题 ${topic}`);
      const type = root.lookupType(`rmuc.season27.${topic}`);
      // verify() alone ignores unknown keys; reject fields that encoding would silently lose.
      const declared = (messageType, value, path) => {
        for (const [name, item] of Object.entries(value)) {
          const field = messageType.fields[name];
          assert.ok(field, `${path}: 未声明字段 ${name}`);
          if (field.resolvedType instanceof protobuf.Type)
            for (const child of field.repeated ? item : [item])
              declared(field.resolvedType, child, `${path}.${name}`);
        }
      };
      declared(type, data, topic);
      assert.equal(type.verify(data), null, `${topic}: 模拟器负载不符合协议`);
      const encoded = type.encode(type.create(data)).finish();
      assert.ok(encoded.length > 0, `${topic}: 空负载不能证明覆盖`);
      type.decode(encoded);
      observed.add(topic);
    }
  };
  // Pure deterministic peer only. Never import mqtt-2027.mjs (which opens a broker).
  for (const team of ["red", "blue"]) {
    const sim = createSeason27Simulation({ team, robot: 7, scenario: "lifecycle", speed: 30 });
    for (let tick = 0; tick < 220; tick++) {
      inspect(sim.step());
      // Five independent 20 ms robot packets for every 100 ms game step.
      inspect(Array.from({ length: 5 }, () => sim.sampleBytes()));
    }
  }
  const inputs = {
    KeyboardMouseControl: {
      mouse_x: -1,
      mouse_y: 1,
      keyboard_value: 65535,
      left_button_down: false,
    },
    CustomControl: { data: Buffer.from([0, 255]) },
    MapClickCmd: {
      is_send_all: 0,
      robot_id: Buffer.from([7, 0, 0, 0, 0, 0, 0]),
      mode: 1,
      type: 1,
      map_x: 14,
      map_y: 7,
    },
    AssemblyCommand: { operation: 0, difficulty: 1 },
    RobotPerformanceSelectionCommand: { shooter: 2, chassis: 1, sentry_control: 1 },
    CommonCommand: { cmd_type: 1, param: 10 },
    RuneActivateCommand: { activate: 1 },
    DartCommand: { target_id: 2, open: true, launch_confirm: false },
    SentryCtrlCommand: { command_id: 8 },
  };
  const responseTopics = {
    MapClickCmd: "MapClickInfo",
    AssemblyCommand: "TechCoreMotionStateSync",
    RobotPerformanceSelectionCommand: "RobotPerformanceSelectionSync",
    RuneActivateCommand: "RuneStatusSync",
    DartCommand: "DartSelectTargetStatusSync",
    SentryCtrlCommand: "SentryCtrlResult",
  };
  equalSet(Object.keys(inputs), uplinks, "独立覆盖样本应包含每个上行入口");
  for (const [topic, data] of Object.entries(inputs)) {
    const sim = createSeason27Simulation({ robot: 7 });
    const before = sim.control.snapshot();
    const type = root.lookupType(`rmuc.season27.${topic}`);
    assert.equal(type.verify(data), null, `${topic}: 校验样本无效`);
    const results = sim.handle(
      topic,
      type.toObject(type.decode(type.encode(data).finish()), { defaults: false })
    );
    inspect(results);
    if (topic === "CommonCommand")
      assert.equal(
        sim.control.snapshot().economy,
        before.economy - 10,
        "CommonCommand: 不能把无处理分支的静默返回算作覆盖"
      );
    if (responseTopics[topic])
      assert.ok(
        results.some((packet) => packet.topic === responseTopics[topic]),
        `${topic}: 处理分支未产生预期同步或结果`
      );
  }
  equalSet([...observed], downlinks, "纯内存模拟器必须实际产生全部23个下行主题");
  console.log("PASS 纯内存模拟器：9个上行入口及全部23个实际下行覆盖，无网络");
}

try {
  checkDocuments();
  checkSimulation(checkSchema());
  console.log("PASS 2027离线契约校验完成");
} catch (error) {
  console.error("FAIL 2027契约：", error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
