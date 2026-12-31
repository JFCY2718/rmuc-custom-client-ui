import { Bot, Box, CircleDot, Cpu } from "lucide-react";
import { DART_TARGETS, fieldPacket, numeric } from "../../state/live/season27Telemetry";
import {
  assemblyStatus,
  display,
  groundStatus,
  postureEffect,
  type StationFrame,
  type Unit,
} from "./stationModel";

function item(options: string[], n?: number) {
  return n !== undefined ? (options[n] ?? "—") : "—";
}
function posture(s: StationFrame["sentry"]) {
  const label = item(["—", "进攻", "防御", "移动"], numeric(s, "posture_id"));
  return [label, postureEffect(s)];
}
const gates = ["已关闭", "开启中", "已开启"];
function SideStrength({ frame, enemy = false }: { frame: StationFrame; enemy?: boolean }) {
  const { slots, alive } = groundStatus(frame.units, enemy);
  const title = enemy ? "对方地面" : "己方地面";
  const red = (frame.config.team === "red") !== enemy;
  return (
    <div className={"strength " + (red ? "red" : "blue")} aria-label={title + "存活"}>
      <span>
        {title} <strong>{display(alive)}</strong>
        <small>/ {slots.length}</small>
      </span>
      <ol>
        {slots.map(({ id, number, hp }) => (
          <li
            key={id}
            aria-label={number + " 号 " + display(hp) + " HP"}
            data-status={hp === undefined ? "unknown" : hp === 0 ? "down" : "up"}
          >
            {number}
          </li>
        ))}
      </ol>
    </div>
  );
}

export function AirOverview({ frame }: { frame: StationFrame }) {
  const sentry = frame.units.find((item) => item.id === "sentry");
  const [state, effect] = posture(frame.available ? frame.sentry : undefined);
  return (
    <section className="hud-vitals air-overview" aria-label="所选机器人遥测">
      <SideStrength frame={frame} />
      <div className="air-sentry">
        <span>
          <Bot />
          己方哨兵
        </span>
        <span>
          <strong>{display(sentry?.hp)}</strong>
          <small>HP</small>
        </span>
      </div>
      <div className="air-posture" data-alert={!!frame.sentry?.is_weakened}>
        <span>哨兵姿态</span>
        <span>
          {state}
          <small>{effect}</small>
        </span>
      </div>
      <SideStrength frame={frame} enemy />
      <span className="sr-only">空中系统 · 队伍经济 {display(frame.economy)} 金币</span>
    </section>
  );
}

export function RoleReadout({ frame: f, unit: u }: { frame: StationFrame; unit: Unit }) {
  if (!f.available || !f.modern) return null;
  if (u.id === "hero" && f.core) {
    const a = assemblyStatus(f.core);
    // The countdown of a step stands beside the step it belongs to.
    const next = a.progress.find(({ value }) => value !== 1);
    return (
      <aside className="role-hud" aria-label="装配状态">
        <span>
          <Box />
          <b>科技核心</b>
          {a.all ? "剩 " + a.all + " 秒" : a.position}
        </span>
        <div>
          {a.progress.map((part) => (
            <i key={part.name} data-on={part.value === 1}>
              {part.name}
              {part.value === undefined ? " —" : part.value === 1 ? " ✓" : ""}
              {part === next && !!a.step && " " + a.step + " 秒"}
            </i>
          ))}
        </div>
        {a.opponent !== "—" && <span>对方 · {a.opponent}</span>}
      </aside>
    );
  }
  if (u.id === "sentry" && f.sentry) {
    const [state, effect] = posture(f.sentry);
    return (
      <aside className="role-hud" aria-label="哨兵姿态" data-alert={!!f.sentry.is_weakened}>
        <span>
          <Bot />
          <b>{state}姿态</b>
          {effect}
        </span>
      </aside>
    );
  }
  if (u.id === "aerial" && f.dart) {
    return (
      <aside className="role-hud" aria-label="飞镖状态">
        <span>
          <CircleDot />
          <b>{DART_TARGETS[numeric(f.dart, "target_id") ?? 0] || "目标待定"}</b>
        </span>
        <span>闸门 · {item(gates, numeric(f.dart, "open"))}</span>
      </aside>
    );
  }
  return null;
}
export function RoleDetails({ frame: f, unit: u }: { frame: StationFrame; unit: Unit }) {
  if (!f.modern || !f.available) return null;
  const current = u.id === f.config.robot && f.raw.field?.identityMismatch === undefined;
  const selection = fieldPacket(f.raw, "RobotPerformanceSelectionSync", f.now);
  const modules = current ? fieldPacket(f.raw, "RobotModuleStatus", f.now) : undefined;
  const fields: [string, string][] = [];
  if (u.id === "hero") {
    const a = assemblyStatus(f.core);
    fields.push(
      ["核心状态", a.position],
      ["最高可选难度", display(a.level)],
      ["对方核心", a.opponent]
    );
    for (const { name, value } of a.progress)
      fields.push([name, item(["未完成", "已完成"], value)]);
    fields.push(
      ["四级总剩余", display(a.all)],
      ["步骤剩余", display(a.step)],
      ["42 mm 安装权限", item(["未拥有", "已拥有"], numeric(modules, "modular_42mm"))]
    );
  }
  if (u.id === "sentry") {
    const [state, effect] = posture(f.sentry);
    fields.push(
      ["姿态", state],
      ["姿态效果", effect],
      ["控制方式", item(["自动", "半自动"], numeric(selection, "sentry_control"))]
    );
  }
  if (u.id === "aerial") {
    fields.push(
      ["飞镖目标", DART_TARGETS[numeric(f.dart, "target_id") ?? 0] || "—"],
      ["闸门", item(gates, numeric(f.dart, "open"))]
    );
  }
  if (u.id.startsWith("infantry") && current) {
    const stat = fieldPacket(f.raw, "RobotStaticStatus", f.now);
    const dyn = fieldPacket(f.raw, "RobotDynamicStatus", f.now, 1500);
    fields.push(
      [
        "发射机构",
        item(
          ["—", "冷却优先", "爆发优先"],
          numeric(stat, "performance_system_shooter") ?? numeric(selection, "shooter")
        ),
      ],
      [
        "底盘",
        item(
          ["—", "血量优先", "功率优先"],
          numeric(stat, "performance_system_chassis") ?? numeric(selection, "chassis")
        ),
      ],
      [
        "战斗状态",
        dyn?.is_out_of_combat === true ? "脱战" : dyn?.is_out_of_combat === false ? "交战中" : "—",
      ]
    );
  }
  if (current && f.respawn?.is_pending_respawn) {
    fields.push(
      [
        "复活读条",
        display(numeric(f.respawn, "current_respawn_progress")) +
          " / " +
          display(numeric(f.respawn, "total_respawn_progress")),
      ],
      [
        "免费复活",
        f.respawn.can_free_respawn === true
          ? "可用"
          : f.respawn.can_free_respawn === false
            ? "不可用"
            : "—",
      ],
      ["复活金币", display(numeric(f.respawn, "gold_cost_for_respawn"))]
    );
  }
  if (!fields.length) return null;
  return (
    <>
      <h4>
        <Cpu />
        {u.name} · 专属状态
      </h4>
      <div className="data-grid">
        {fields.map(([k, v]) => (
          <div key={k}>
            <span>{k}</span>
            <b>{v}</b>
          </div>
        ))}
      </div>
    </>
  );
}
