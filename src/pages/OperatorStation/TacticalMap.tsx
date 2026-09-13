import { useState, type KeyboardEvent, type MouseEvent } from "react";
import type { RobotId, RobotState } from "../../state/game/gameState";
import mapImage from "../../assets/official-2026/field-v2.2.0.png";
import { mapPoint, ROBOT_ROLES } from "./operatorModel";

export function TacticalMap({
  robots,
  selected,
  onSelect,
  mirrored,
  onMirror,
  stale,
  enabled,
  visibleIds,
  sourceLabel = "演示位置",
}: {
  robots: Record<RobotId, RobotState>;
  selected: RobotId;
  onSelect: (id: RobotId) => void;
  mirrored: boolean;
  onMirror: () => void;
  stale: boolean;
  enabled: boolean;
  visibleIds?: RobotId[];
  sourceLabel?: string;
}) {
  const [marking, setMarking] = useState(false);
  const [waypoint, setWaypoint] = useState<{ x: number; y: number } | null>(null);
  const [cursor, setCursor] = useState({ x: 50, y: 50 });
  const displayed = mapPoint(
    (marking ? cursor : waypoint)?.x ?? 50,
    (marking ? cursor : waypoint)?.y ?? 50,
    mirrored
  );
  const place = (event: MouseEvent<HTMLDivElement>) => {
    if (!marking || !enabled) return;
    const box = event.currentTarget.getBoundingClientRect();
    setWaypoint(
      mapPoint(
        ((event.clientX - box.left) / box.width) * 100,
        ((event.clientY - box.top) / box.height) * 100,
        mirrored
      )
    );
    setMarking(false);
  };
  const keys = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!marking) return;
    if (event.key === "Escape") {
      setMarking(false);
      return;
    }
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      setWaypoint(cursor);
      setMarking(false);
      return;
    }
    const delta: Record<string, [number, number]> = {
      ArrowLeft: [-2, 0],
      ArrowRight: [2, 0],
      ArrowUp: [0, -2],
      ArrowDown: [0, 2],
    };
    if (delta[event.key]) {
      event.preventDefault();
      const [x, y] = delta[event.key];
      setCursor(
        mapPoint(cursor.x + x * (mirrored ? -1 : 1), cursor.y + y * (mirrored ? -1 : 1), false)
      );
    }
  };
  return (
    <section className="station-panel tactical-panel" aria-label="战术地图">
      <header className="panel-heading">
        <div>
          <span className="section-index">02</span>
          <h2>战术地图</h2>
          <span className="panel-note">TACTICAL MAP</span>
        </div>
        <button className="quiet-button" onClick={onMirror} aria-label="切换地图视角">
          {mirrored ? "蓝方视角" : "红方视角"} ↻
        </button>
      </header>
      <div className="map-space">
        <div
          className={`battle-map ${marking ? "marking" : ""}`}
          onClick={place}
          onKeyDown={keys}
          tabIndex={0}
          role="group"
          aria-label={marking ? "地图标记：方向键移动，Enter 放置" : "赛场地图"}
        >
          <img
            className="map-background"
            src={mapImage}
            alt="RMUC 2026 规则 V2.2.0 图 4-1 场地示意图，坐标未标定"
            style={{ transform: mirrored ? "rotate(180deg)" : undefined }}
            draggable={false}
          />
          <div className="map-grid" aria-hidden="true" />
          {enabled &&
            ROBOT_ROLES.filter((role) => !visibleIds || visibleIds.includes(role.id)).map(
              (role) => {
                const robot = robots[role.id];
                const point = mapPoint(robot.x, robot.y, mirrored);
                return (
                  <button
                    key={role.id}
                    className={`map-unit ${selected === role.id ? "selected" : ""} ${!robot.online || stale ? "stale" : ""}`}
                    style={{ left: `${point.x}%`, top: `${point.y}%` }}
                    aria-label={`选择${role.name}`}
                    aria-pressed={selected === role.id}
                    onClick={(event) => {
                      event.stopPropagation();
                      onSelect(role.id);
                    }}
                  >
                    <span
                      className="unit-direction"
                      style={{ transform: `rotate(${robot.yaw + (mirrored ? 180 : 0)}deg)` }}
                    />
                    <span>{role.number}</span>
                  </button>
                );
              }
            )}
          {(waypoint || marking) && (
            <span
              className="map-waypoint"
              style={{ left: `${displayed.x}%`, top: `${displayed.y}%` }}
              aria-label="本地标记"
            >
              ＋
            </span>
          )}
          {!enabled && <span className="map-unavailable">暂无位置数据</span>}
        </div>
      </div>
      <footer className="map-toolbar">
        <span className="map-legend">
          <i />
          所选机器人 <span>·</span> {stale ? "位置已过期" : sourceLabel}
        </span>
        <button
          className={marking ? "small-button active" : "small-button"}
          disabled={!enabled}
          onClick={() => setMarking(!marking)}
          aria-pressed={marking}
        >
          {marking ? "取消标记" : "本地标记"}
        </button>
        {waypoint && (
          <button className="quiet-button" onClick={() => setWaypoint(null)}>
            清除
          </button>
        )}
      </footer>
      <div className="map-caption" role="status">
        {marking
          ? "点击地图，或用方向键和 Enter 放置；不发送指令"
          : waypoint
            ? `本地标记 ${waypoint.x.toFixed(1)}, ${waypoint.y.toFixed(1)} · 未发送`
            : "官方 V2.2.0 底图 · 坐标未标定 · 点击编号查看机器人"}
      </div>
    </section>
  );
}
