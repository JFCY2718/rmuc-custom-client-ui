import { AlertTriangle, BatteryCharging, Cpu, Thermometer } from "lucide-react";
import type { ReactNode } from "react";
import { fieldPacket, numeric, type Alliance } from "../../state/live/season27Telemetry";
import { FigureText, Portrait } from "./Artwork";
import { ratio } from "./operatorModel";
import type { DisplayOptions } from "./preferences";
import { AirOverview, RoleReadout } from "./RoleReadout";
import {
  display,
  groundCoordinates,
  unitAlerts,
  urgent,
  type Notice,
  type StationFrame,
  type Unit,
} from "./stationModel";

function Vitals({
  unit,
  frame,
  options,
}: {
  unit: Unit;
  frame: StationFrame;
  options: DisplayOptions;
}) {
  if (frame.modern && unit.id === "aerial") return <AirOverview frame={frame} />;
  const warnings = unitAlerts(unit, options);
  const heat = ratio(unit.heat ?? 0, unit.limit ?? 0);
  const current = frame.config.robot === unit.id;
  const active = frame.raw.field?.identityMismatch === undefined && current;
  const reviving = current && unit.hp === 0 && frame.respawn?.is_pending_respawn === true;
  // A destroyed robot has nothing to read but the way back, so that takes the first place.
  const life = reviving
    ? {
        label: "复活读条",
        value: numeric(frame.respawn, "current_respawn_progress"),
        total: numeric(frame.respawn, "total_respawn_progress"),
      }
    : { label: "血量", value: unit.hp, total: unit.maxHp };
  const filled = ratio(life.value ?? 0, life.total ?? 0) + "%";
  const observe = frame.modern && !current && frame.source !== "demo";
  const lockedModule =
    frame.available &&
    frame.modern &&
    active &&
    unit.id === "hero" &&
    numeric(fieldPacket(frame.raw, "RobotModuleStatus", frame.now), "modular_42mm") === 0;
  const rate = active
    ? numeric(
        fieldPacket(frame.raw, "RobotDynamicStatus", frame.now, 1500),
        "last_projectile_fire_rate"
      )
    : undefined;
  return (
    <section className="hud-vitals" aria-label="所选机器人遥测">
      <div
        className={"hud-life" + (warnings.hp || unit.hp === 0 ? " low" : "")}
        title={reviving ? "复活读条 / 所需读条" : "当前血量 / 血量上限"}
      >
        <div>
          <span>{life.label}</span>
          <strong>{display(life.value)}</strong>
          {(!observe || life.total !== undefined) && <small>/ {display(life.total)}</small>}
        </div>
        <div className={"track" + (life.total === undefined ? " unknown" : "")}>
          <s style={{ width: filled }} />
          <i style={{ width: filled }} />
        </div>
      </div>
      {observe ? (
        <>
          <div className="hud-observation">
            <span>地图坐标 · 米</span>
            <b>{groundCoordinates(unit.position, frame.config)}</b>
          </div>
          <div className="hud-observation">
            <span>当前观察</span>
            <b>
              {unit.number} · {unit.name}
            </b>
          </div>
        </>
      ) : (
        <>
          <div className="hud-energy">
            <div>
              <BatteryCharging />
              <span>
                {frame.modern
                  ? "缓冲能量"
                  : frame.source === "development"
                    ? "底盘功率"
                    : "底盘能量"}
              </span>
              <b>{display(unit.energy)}</b>
              <small>{frame.modern ? "J" : frame.source === "development" ? "W" : ""}</small>
            </div>
            {unit.maxEnergy && (
              <div className="track">
                <i style={{ width: ratio(unit.energy ?? 0, unit.maxEnergy) + "%" }} />
              </div>
            )}
          </div>
          {lockedModule ? (
            <div className="hud-module">
              <span>
                <Cpu />
                42 mm 模块
              </span>
              <b>未获安装权限</b>
            </div>
          ) : (
            <div className={"hud-heat" + (warnings.heat ? " low" : "")}>
              <div>
                <Thermometer />
                <span>热量</span>
                <b>{display(unit.heat)}</b>
                <small>/ {display(unit.limit)}</small>
              </div>
              <div className="track">
                <i style={{ width: heat + "%" }} />
              </div>
            </div>
          )}
          <div
            className={"hud-ammo" + (warnings.ammo ? " low" : "")}
            title={
              rate !== undefined && unit.ammo !== undefined
                ? "上次射速 " + rate.toFixed(1) + " m/s"
                : "剩余允许发弹量"
            }
          >
            <span>弹量</span>
            <strong>{display(unit.ammo)}</strong>
            <small>发</small>
          </div>
        </>
      )}
      <span className="sr-only">
        {unit.name} · 队伍经济 {display(frame.economy)} 金币
      </span>
    </section>
  );
}
function UnitBadge({ unit, team, onClick }: { unit: Unit; team: Alliance; onClick: () => void }) {
  return (
    <button className="pilot-badge" aria-label="机体详情" title="机体详情" onClick={onClick}>
      <b>{Number(unit.number)}</b>
      <Portrait id={unit.id} team={team} icon={unit.icon} />
      <span>{unit.name}</span>
      {unit.level !== undefined && unit.id.startsWith("infantry") && <small>LV.{unit.level}</small>}
    </button>
  );
}

/** Banners over whichever surface holds the main area. */
export function StageNotices({
  frame,
  unit,
  options,
  mismatch,
  children,
}: {
  frame: StationFrame;
  unit: Unit;
  options: DisplayOptions;
  mismatch: boolean;
  children?: ReactNode;
}) {
  const notice: Notice | undefined = mismatch ? undefined : urgent(frame, unit, options);
  return (
    <div className="camera-notices">
      {!!frame.end && <span className="round-end">{frame.end}</span>}
      {mismatch && (
        <span className="warning">
          <AlertTriangle />
          图传与遥测来源不同
        </span>
      )}
      {children}
      {notice && (
        <span className={notice.level}>
          <AlertTriangle />
          <span>
            <FigureText text={notice.text} />
          </span>
        </span>
      )}
    </div>
  );
}

/** The row of own readings. It looks the same and stands in the same place in every view, and its
 * right block has a fixed width, so taking control never moves a number. Focus mode lays the row
 * over the lower edge of the picture. */
export function UnitConsole({
  frame,
  unit,
  options,
  mismatch,
  onDetails,
  children,
}: {
  frame: StationFrame;
  unit: Unit;
  options: DisplayOptions;
  mismatch: boolean;
  onDetails: () => void;
  children: ReactNode;
}) {
  const readings = options.vitals && !mismatch && frame.source !== "camera";
  return (
    <section
      className={"operator-deck " + frame.config.team + (unit.hp === 0 ? " down" : "")}
      aria-label="当前机体"
    >
      {frame.source !== "camera" && (
        <UnitBadge unit={unit} team={frame.config.team} onClick={onDetails} />
      )}
      {frame.source === "camera" || mismatch ? (
        <p className="deck-note">
          {mismatch ? "图传与遥测来源不同，本机读数已隐藏" : "只接了图传，连接遥测后显示本机读数"}
        </p>
      ) : options.vitals ? (
        <Vitals frame={frame} unit={unit} options={options} />
      ) : (
        <p className="deck-note" />
      )}
      <div className="deck-side">
        {readings && <RoleReadout frame={frame} unit={unit} />}
        {children}
      </div>
    </section>
  );
}
