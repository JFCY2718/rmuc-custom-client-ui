import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowDownToLine,
  ChevronRight,
  Clock3,
  Info,
  Shield,
  Siren,
  Swords,
} from "lucide-react";
import {
  BUFFS,
  DART_TARGETS,
  fieldPacket,
  numeric,
  SIDE_NAMES,
} from "../../state/live/season27Telemetry";
import type { GameEvent } from "../../state/game/gameState";
import {
  BASE_DEFENSE,
  buffLevel,
  display,
  groundCoordinates,
  groundStatus,
  postureEffect,
  type StationFrame,
  type Unit,
} from "./stationModel";
import { matchClock } from "./operatorModel";
import { downloadJsonFile, makeExportFilename } from "../../utils/fileTransfer";
import { RoleDetails } from "./RoleReadout";
import { UnitIcon } from "./MatchPanels";

export function EventList({
  events,
  origin,
  filterable = true,
  seek,
  position,
}: {
  events: GameEvent[];
  origin?: number;
  filterable?: boolean;
  seek?: (n: number) => void;
  position?: number;
}) {
  const [filter, setFilter] = useState("all");
  const filtered = events.filter((e) => filter === "all" || e.level === filter);
  const list = useRef<HTMLDivElement>(null);
  const replaying = position !== undefined;
  const active =
    seek && position !== undefined
      ? filtered.findLastIndex((e) => e.timestamp <= (origin ?? 0) + position)
      : -1;
  useEffect(() => {
    const node = list.current;
    if (!node || !replaying) return;
    const item = node.children[active] as HTMLElement | undefined;
    if (active === -1) {
      node.scrollTop = 0;
      return;
    }
    if (!item) return;
    const ensureVisible = () => {
      const bounds = node.getBoundingClientRect(),
        rect = item.getBoundingClientRect();
      if (rect.top < bounds.top || rect.bottom > bounds.bottom)
        node.scrollTop += rect.top - bounds.top - (node.clientHeight - rect.height) / 2;
    };
    ensureVisible();
    const observer = new ResizeObserver(ensureVisible);
    observer.observe(node);
    return () => observer.disconnect();
  }, [active, origin, replaying]);
  return (
    <section className="events-view">
      {filterable && (
        <div className="event-filters">
          {[
            ["all", "全部"],
            ["critical", "紧急"],
            ["warning", "注意"],
            ["info", "信息"],
          ].map(([k, label]) => (
            <button key={k} aria-pressed={filter === k} onClick={() => setFilter(k)}>
              {label}
            </button>
          ))}
          <button
            className="text-action"
            aria-label="导出事件"
            title="导出筛选后的事件"
            disabled={!filtered.length}
            onClick={() => downloadJsonFile(makeExportFilename("rmuc-events"), filtered)}
          >
            <ArrowDownToLine />
          </button>
        </div>
      )}
      <div className="events-log" ref={list}>
        {filtered.length ? (
          filtered.map((e, i) => {
            const elapsed = e.timestamp - (origin ?? 0);
            const content = (
              <>
                <time>
                  {origin !== undefined
                    ? matchClock(elapsed / 1000)
                    : new Date(e.timestamp).toLocaleTimeString("zh-CN", { hour12: false })}
                </time>
                {e.level === "critical" ? (
                  <Siren />
                ) : e.level === "warning" ? (
                  <AlertTriangle />
                ) : (
                  <Info />
                )}
                <span>{e.text}</span>
                {seek && <ChevronRight />}
              </>
            );
            const style = e.level + (active === i ? " current" : "");
            return seek ? (
              <button key={e.id + i} className={style} onClick={() => seek(elapsed)}>
                {content}
              </button>
            ) : (
              <article key={e.id + i} className={style}>
                {content}
              </article>
            );
          })
        ) : (
          <p className="empty-list">暂无对应事件</p>
        )}
      </div>
    </section>
  );
}

export function MatchInfo({ frame: f }: { frame: StationFrame }) {
  const mechanism = f.mechanism;
  const times = mechanism?.mechanism_time_sec;
  const names = [
    "",
    "己方堡垒",
    "对方堡垒",
    "R 前哨阵地",
    "B 前哨阵地",
    "R 基地阵地",
    "B 基地阵地",
  ];
  const points = [f.red, f.blue];
  return (
    <div className="detail-body">
      <div className="match-summary">
        <div>
          <Clock3 />
          {f.phase} {f.clock === undefined ? "—" : matchClock(f.clock)}
        </div>
        <span>{f.end || "RMUC " + (f.modern ? "2027" : "2026")}</span>
      </div>
      <div className="side-comparison">
        {points.map((t) => (
          <section key={t.side} className={t.side}>
            <h3>
              <Shield />
              {SIDE_NAMES[t.side]} {t.own ? " · 己方" : ""}
            </h3>
            <dl>
              <dt>基地血量</dt>
              <dd>{display(t.base)}</dd>
              <dt>前哨站血量</dt>
              <dd>{display(t.outpost)}</dd>
              {f.modern && (
                <>
                  <dt>控制度</dt>
                  <dd>{display(t.cp)}</dd>
                  <dt>累计伤害</dt>
                  <dd>{display(t.damage)}</dd>
                  <dt>基地防护</dt>
                  <dd>{BASE_DEFENSE[t.shield ?? -1] ?? "—"}</dd>
                  <dt>基地阵地</dt>
                  <dd>
                    {t.baseControl
                      ? SIDE_NAMES[t.baseControl.owner] +
                        (t.baseControl.temporary ? "临时控制" : "完全控制")
                      : "—"}
                  </dd>
                  <dt>{t.side === "red" ? "R" : "B"} 前哨阵地</dt>
                  <dd>
                    {t.outpostControl
                      ? SIDE_NAMES[t.outpostControl.owner] +
                        (t.outpostControl.temporary ? "临时控制" : "完全控制")
                      : "—"}
                  </dd>
                </>
              )}
            </dl>
          </section>
        ))}
      </div>
      {f.modern && (
        <>
          {f.teamAmmunition && (
            <>
              <h4>己方剩余累计发弹量</h4>
              <div className="mechanism-tags">
                {f.teamAmmunition.slice(0, 16).map((amount, index) => (
                  <span key={index}>
                    #{index + 1} · {amount} 发
                  </span>
                ))}
                {f.teamAmmunition.length > 16 && (
                  <span>共 {f.teamAmmunition.length} 项，仅展示前 16 项</span>
                )}
              </div>
              <p>按报文原序展示。协议未注明此数组与机体编号的对应关系。</p>
            </>
          )}
          <h4>
            <Swords />
            场地机制
          </h4>
          <div className="data-grid">
            {[
              ["科技等级", display(f.tech)],
              [
                "能量机关",
                ["—", "未激活", "正在激活", "已激活"][numeric(f.rune, "rune_status") ?? 0],
              ],
              ["已激活灯臂", display(numeric(f.rune, "activated_arms"))],
              ["哨兵姿态", ["—", "进攻", "防御", "移动"][numeric(f.sentry, "posture_id") ?? 0]],
              ["姿态效果", postureEffect(f.sentry)],
              [
                "大能量机关平均环数",
                f.rune?.rune_status === 2 && numeric(f.rune, "average_rings") !== undefined
                  ? numeric(f.rune, "average_rings")?.toFixed(2)
                  : "—",
              ],
              [
                "己方加密等级",
                display(
                  numeric(fieldPacket(f.raw, "GlobalLogisticsStatus", f.now), "encryption_level")
                ),
              ],
              ["飞镖目标", DART_TARGETS[numeric(f.dart, "target_id") ?? 0] || "—"],
              ["飞镖闸门", ["已关闭", "开启中", "已开启"][numeric(f.dart, "open") ?? -1]],
            ].map(([name, v]) => (
              <div key={name}>
                <span>{name}</span>
                <b>{v ?? "—"}</b>
              </div>
            ))}
          </div>
          {Array.isArray(mechanism?.mechanism_id) && Array.isArray(times) && (
            <div className="mechanism-tags">
              {mechanism.mechanism_id.map((id, i) => (
                <span key={i}>
                  {names[id] || "机制 #" + id}{" "}
                  {typeof times[i] === "number"
                    ? (id >= 3
                        ? times[i] < 0
                          ? "对方推进 "
                          : times[i] > 0
                            ? "己方推进 "
                            : "无变化 "
                        : "") +
                      Math.abs(times[i]) +
                      " s"
                    : "—"}
                </span>
              ))}
            </div>
          )}
          <p>
            同时控制两处前哨阵地每秒增加 1 控制度，同时控制两处基地阵地每秒增加 3
            控制度。比赛结束时先判基地，再依次比较控制度、总伤害与总剩余血量。
          </p>
        </>
      )}
    </div>
  );
}
const modules: Record<string, string> = {
  power_manager: "电源管理",
  rfid: "场地交互",
  light_strip: "灯条",
  small_shooter: "17 mm 测速",
  big_shooter: "42 mm 测速",
  uwb: "定位",
  armor: "装甲",
  video_transmission: "图传",
  capacitor: "电容",
  main_controller: "主控",
};
export function UnitInfo({
  frame: f,
  unit: u,
  enemy = false,
}: {
  frame: StationFrame;
  unit: Unit;
  enemy?: boolean;
}) {
  const owned =
    u.id === f.config.robot && !enemy && f.raw.field?.identityMismatch === undefined && f.available;
  const stat = owned ? fieldPacket(f.raw, "RobotStaticStatus", f.now) : undefined;
  const dyn = owned ? fieldPacket(f.raw, "RobotDynamicStatus", f.now, 1500) : undefined;
  const devices = owned ? fieldPacket(f.raw, "RobotModuleStatus", f.now) : undefined;
  const injury = owned ? fieldPacket(f.raw, "RobotInjuryStat", f.now) : undefined;
  const buffs = Object.entries(f.raw.field?.buffs[u.id] ?? {}).filter(
    ([, b]) => f.now >= b.at && f.now - b.at < 2500 && b.data.buff_left_time !== 0
  );
  const loc = enemy ? u.target : u.position;
  const coords = groundCoordinates(loc, f.config);
  const air = f.modern && u.id === "aerial";
  const posture = numeric(f.sentry, "posture_id");
  const ground = (opponent: boolean) => display(groundStatus(f.units, opponent).alive) + " / 4";
  return (
    <div className="detail-body">
      <h3 className="unit-title">
        <UnitIcon kind={u.icon} />
        {enemy ? "对方" : "己方"} {u.number} · {u.name}
        <span>{enemy ? "对方态势" : owned ? "当前机体" : "观察机体"}</span>
      </h3>
      <div className="data-grid">
        {(enemy
          ? [
              ...(!air ? [["血量", display(u.enemyHp)]] : []),
              ["位置", coords],
              [
                "定位状态",
                !loc
                  ? "未知"
                  : u.highlight === 2
                    ? "定位离线"
                    : u.highlight === 1
                      ? "特殊标识"
                      : "正常",
              ],
            ]
          : air
            ? [
                ["己方地面存活", ground(false)],
                ["对方地面存活", ground(true)],
                ["己方哨兵血量", display(f.units.find((item) => item.id === "sentry")?.hp)],
                ["己方哨兵姿态", ["—", "进攻", "防御", "移动"][posture ?? 0] ?? "—"],
                ...(f.config.radarSlots === 10 ? [["位置", coords]] : []),
              ]
            : !owned && f.modern
              ? [
                  ["血量", display(u.hp)],
                  ["位置", coords],
                ]
              : [
                  ["血量", display(u.hp) + " / " + display(u.maxHp)],
                  ["射击热量", display(u.heat) + " / " + display(u.limit)],
                  ["允许发弹量", display(u.ammo)],
                  ["位置", coords],
                  ["朝向", u.yaw === undefined ? "—" : Math.round(u.yaw) + "°"],
                  ["等级", display(u.level)],
                  ["功率上限 (W)", display(numeric(stat, "max_power"))],
                  ["上次射速 (m/s)", numeric(dyn, "last_projectile_fire_rate")?.toFixed(1) ?? "—"],
                  ["累计受伤", display(numeric(injury, "total_damage"))],
                  ["冷却速率", display(numeric(stat, "heat_cooldown_rate"))],
                  [
                    "远程补血",
                    dyn?.can_remote_heal === true
                      ? "可用"
                      : dyn?.can_remote_heal === false
                        ? "不可用"
                        : "—",
                  ],
                  [
                    "远程补弹",
                    dyn?.can_remote_ammo === true
                      ? "可用"
                      : dyn?.can_remote_ammo === false
                        ? "不可用"
                        : "—",
                  ],
                ]
        ).map(([name, v]) => (
          <div key={name}>
            <span>{name}</span>
            <b>{v}</b>
          </div>
        ))}
      </div>
      {air && !enemy && <p>空中系统没有地面血量与弹量槽位。地面存活按最新血量大于零的机体计数。</p>}
      {!enemy && <RoleDetails frame={f} unit={u} />}
      {!enemy && buffs.length > 0 && (
        <div className="mechanism-tags">
          {buffs.map(([id, b]) => (
            <span key={id}>
              {BUFFS[Number(id)]} {buffLevel(Number(id), numeric(b.data, "buff_level"))}
            </span>
          ))}
        </div>
      )}
      {devices && (
        <>
          <h4>设备状态</h4>
          <div className="device-list">
            {Object.entries(modules).map(
              ([k, name]) =>
                devices[k] !== undefined && (
                  <div key={k}>
                    <i className={devices[k] === 1 ? "on" : "off"} />
                    {name}
                    <b>{devices[k] === 1 ? "在线" : devices[k] === 2 ? "安装异常" : "离线"}</b>
                  </div>
                )
            )}
          </div>
        </>
      )}
      {!owned && <p>未收到或已经过期的数据以横线显示。切换观察机体不会改变当前连接身份。</p>}
    </div>
  );
}
