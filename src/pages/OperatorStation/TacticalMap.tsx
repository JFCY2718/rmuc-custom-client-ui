import { useRef, useState, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";
import {
  Flag,
  MapPinned,
  Maximize2,
  Minimize2,
  RotateCw,
  Route,
  ScanEye,
  Trash2,
} from "lucide-react";
import type { RobotId } from "../../state/game/gameState";
import { otherSide, SIDE_NAMES, type MapPoint } from "../../state/live/season27Telemetry";
import { display, type StationFrame } from "./stationModel";
import { projectCalibration, type CalibrationFit } from "./calibration";
import { mapPoint, objectiveCaption, ratio } from "./operatorModel";
import field from "../../assets/season27/field.webp";
import legacyField from "../../assets/official-2026/field-v2.2.0.png";

// Figure 5-23 of the rule manual, in map units of 40 per metre. An outpost position is the
// highland strip plus the outpost point, its outer edge right on the line painted by
// scripts/art/field.py. A base position is its base point only.
const HOLDINGS = [
  { name: "红方基地阵地", d: "M32 252 88 222l54 31.500h72v95h-72L88 381l-56-31z" },
  {
    name: "红方前哨阵地",
    d: "M504 100v59l-58 77v147l26 70v17l-24 22h-25l5-20 2-48-14-34V227z",
  },
  {
    name: "蓝方前哨阵地",
    d: "M616 500v-59l58-77V217l-26-70v-17l24-22h25l-5 20-2 48 14 34v163z",
  },
  { name: "蓝方基地阵地", d: "M1088 348l-56 30-54-31.500h-72v-95h72l54-32.500 56 31z" },
];
const PINS = [
  { x: 8.61, y: 50, label: "基地" },
  { x: 39.2, y: 76, label: "前哨站" },
  { x: 60.8, y: 24, label: "前哨站" },
  { x: 91.39, y: 50, label: "基地" },
];
const PLACES: [string, number, number][] = [
  ["梯形高地", 19.5, 13.5],
  ["制高点", 4.7, 19],
  ["堡垒", 23.6, 50.1],
  ["公路", 22.9, 93],
  ["补给区", 7.2, 87],
  ["中央高地", 50, 78.5],
];

export function TacticalMap({
  frame,
  calibration,
  selected,
  onSelect,
  expanded,
  full,
  notice,
  toggle,
  mirrored,
  onMirror,
  waypoint,
  onMark,
  onCommand,
  showOpponents,
  setShowOpponents,
}: {
  frame: StationFrame;
  calibration: CalibrationFit | null;
  selected: RobotId;
  onSelect: (id: RobotId) => void;
  /** The map holds the main area, either on request or because no picture is available. */
  expanded: boolean;
  /** The operator chose the map view, so the toggle leads back to the battle view. */
  full: boolean;
  notice?: ReactNode;
  toggle: () => void;
  mirrored: boolean;
  onMirror: () => void;
  waypoint: MapPoint | null;
  onMark: (p: MapPoint | null) => void;
  onCommand?: () => void;
  showOpponents: boolean;
  setShowOpponents: (value: boolean) => void;
}) {
  const [marking, setMarking] = useState(false);
  const [outside, setOutside] = useState(false);
  const [cursor, setCursor] = useState<MapPoint>({ x: 50, y: 50 });
  const [path, setPath] = useState(true);
  const [target, setTarget] = useState<RobotId | null>(null);
  const area = useRef<HTMLDivElement>(null);
  const { config, modern, route, units } = frame;
  const canMark = frame.available && frame.raw.field?.identityMismatch === undefined;
  const side = config.team;
  const foe = otherSide(side);
  const showTarget = showOpponents ? units.find((u) => u.id === target && u.target) : undefined;
  const project = (p: MapPoint) => (calibration ? projectCalibration(calibration, p) : p);
  const position = (world: MapPoint, fixed = false) => {
    const p = fixed ? world : project(world);
    if (!p) return { display: "none" };
    const v = mapPoint(p.x, p.y, mirrored);
    return { left: v.x + "%", top: v.y + "%" };
  };
  const projectedRoute = route.map(project);
  const rotate = (yaw: number) => {
    const angle = (yaw * Math.PI) / 180;
    const [a, b, , d, e] = calibration?.forward ?? [1, 0, 0, 0, 1];
    const dx = Math.sin(angle) / config.mapWidth,
      dy = -Math.cos(angle) / config.mapHeight;
    return (
      (Math.atan2((a * dx + b * dy) * 28, -(d * dx + e * dy) * 15) * 180) / Math.PI +
      (mirrored ? 180 : 0)
    );
  };
  const coords = (p: MapPoint) =>
    ((p.x / 100) * config.mapWidth).toFixed(1) +
    " , " +
    ((1 - p.y / 100) * config.mapHeight).toFixed(1) +
    " m";
  const at = (e: MouseEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const pixel = mapPoint(
      ((e.clientX - r.left) / r.width) * 100,
      ((e.clientY - r.top) / r.height) * 100,
      mirrored
    );
    return calibration ? projectCalibration(calibration, pixel, "inverse") : pixel;
  };
  const place = (point?: MapPoint) => {
    if (!point || !project(point)) {
      setOutside(true);
      return;
    }
    onMark(point);
    setMarking(false);
    setOutside(false);
    setTarget(null);
  };
  const keys = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!marking) return;
    if (e.key === "Escape") {
      setMarking(false);
      e.stopPropagation();
      return;
    }
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      if (canMark && !outside) place(cursor);
      return;
    }
    const delta: Record<string, [number, number]> = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
    };
    if (delta[e.key]) {
      e.preventDefault();
      const [x, y] = delta[e.key],
        step = (mirrored ? -1 : 1) * (e.shiftKey ? 5 : 1);
      const current = project(cursor) ?? { x: 50, y: 50 };
      const pixel = mapPoint(current.x + x * step, current.y + y * step, false);
      const point = calibration ? projectCalibration(calibration, pixel, "inverse") : pixel;
      setOutside(!point);
      if (point) setCursor(point);
    }
  };
  const startMark = () => {
    if (!marking) {
      setOutside(false);
      setCursor(waypoint ?? { x: 50, y: 50 });
      area.current?.focus();
      setTarget(null);
    }
    setMarking(!marking);
  };
  const visiblePoints = expanded
    ? [
        ...units.flatMap((u) => [u.position, showOpponents ? u.target : undefined]),
        frame.serverMark,
        waypoint,
      ].flatMap((p) => {
        const pos = p && project(p);
        return pos ? [mapPoint(pos.x, pos.y, mirrored)] : [];
      })
    : [];
  const teamControls = [
    frame.red.baseControl,
    frame.red.outpostControl,
    frame.blue.outpostControl,
    frame.blue.baseControl,
  ];
  const labels = expanded && modern;
  // Before a match every health reads zero, which does not mean destroyed.
  const started = ["比赛进行中", "比赛暂停", "比赛结束"].includes(frame.phase);
  const fallen = PINS.flatMap(({ x, y }, i) => {
    const team = i < 2 ? frame.red : frame.blue;
    const base = i === 0 || i === 3;
    return modern && started && (base ? team.base : team.outpost) === 0
      ? [[x, y, base ? 4.4 : 2.9]]
      : [];
  });
  const alive = units.filter((u) => u.id !== "aerial" && u.hp !== 0 && u.online !== false);
  const located = alive.filter((u) => u.position).length;
  return (
    <section
      className={"tactical-panel station-panel" + (expanded ? " expanded" : "")}
      aria-label="战术地图"
    >
      <header className="rail-title">
        <h2>战术地图</h2>
        <div className="row-actions">
          <button
            className="orientation"
            aria-label="切换地图视角"
            title="旋转地图，阵营不变"
            onClick={onMirror}
          >
            <RotateCw />
            {expanded && <span>{mirrored ? "蓝方" : "红方"}视角</span>}
          </button>
          <button
            className="icon-btn"
            title={full ? "返回作战视图 (V)" : "放大地图 (V)"}
            aria-label={full ? "缩小地图" : "放大战术地图"}
            onClick={toggle}
          >
            {full ? <Minimize2 /> : <Maximize2 />}
          </button>
        </div>
      </header>
      <div className="map-space">
        {notice}
        <div
          ref={area}
          className={"battle-map" + (marking ? " marking" : "") + (mirrored ? " mirrored" : "")}
          tabIndex={0}
          role="group"
          aria-label={marking ? "地图标记：方向键移动，Enter 放置" : "赛场地图"}
          onClick={(e) => {
            if (marking && canMark) place(at(e));
            else setTarget(null);
          }}
          onMouseMove={(e) => {
            if (marking) {
              const p = at(e);
              setOutside(!p);
              if (p) setCursor(p);
            }
          }}
          onKeyDown={keys}
        >
          <img
            className="field-art"
            src={modern ? field : legacyField}
            style={{ transform: mirrored ? "rotate(180deg)" : undefined }}
            draggable={false}
            alt={modern ? "RMUC 2027 战场俯视示意图" : "2026 赛季场地示意图"}
          />
          {/* The rendered field shows every tower lit. A destroyed one gets a dark copy on top. */}
          {fallen.map(([x, y, size]) => (
            <img
              key={x}
              className="field-art fallen"
              src={field}
              style={{
                clipPath: `circle(${size}% at ${x}% ${y}%)`,
                transform: mirrored ? "rotate(180deg)" : undefined,
              }}
              draggable={false}
              alt=""
            />
          ))}
          {modern && (
            <svg
              className="holdings"
              viewBox="0 0 1120 600"
              style={{ transform: mirrored ? "rotate(180deg)" : undefined }}
              aria-hidden="true"
            >
              <defs>
                {(["red", "blue"] as const).map((color) => (
                  <pattern
                    key={color}
                    id={"contested-" + color}
                    className={color}
                    width="14"
                    height="14"
                    patternUnits="userSpaceOnUse"
                    patternTransform="rotate(45)"
                  >
                    <path d="M0 0v14" />
                  </pattern>
                ))}
                {/* The towers keep their own colours whoever holds the ground around them. */}
                <mask id="around-towers">
                  <path d="M0 0h1120v600H0z" fill="#fff" />
                  {PINS.map(({ x, y }) => (
                    <circle key={x} cx={x * 11.2} cy={y * 6} r="22" />
                  ))}
                </mask>
              </defs>
              <g mask="url(#around-towers)">
                {HOLDINGS.map(({ name, d }, i) => {
                  const c = teamControls[i];
                  return (
                    <path
                      key={name}
                      d={d}
                      className={c?.owner ?? "unknown"}
                      fill={c?.temporary ? "url(#contested-" + c.owner + ")" : undefined}
                    />
                  );
                })}
              </g>
            </svg>
          )}
          {labels &&
            PLACES.flatMap(([name, x, y]) =>
              (x === 50
                ? [[x, y]]
                : [
                    [x, y],
                    [100 - x, 100 - y],
                  ]
              ).map(([px, py]) => (
                <span
                  key={name + px}
                  className="place-name"
                  style={position({ x: px, y: py }, true)}
                  aria-hidden="true"
                >
                  {name}
                </span>
              ))
            )}
          {path && route.length > 1 && projectedRoute.every((p) => p !== undefined) && (
            <svg
              className="map-route"
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              aria-label="哨兵规划路径"
            >
              <polyline
                vectorEffect="non-scaling-stroke"
                points={projectedRoute
                  .map((p) => {
                    const v = mapPoint(p.x, p.y, mirrored);
                    return v.x + "," + v.y;
                  })
                  .join(" ")}
              />
            </svg>
          )}
          {modern &&
            PINS.map(({ label, ...pin }, i) => {
              const c = teamControls[i];
              const team = i < 2 ? frame.red : frame.blue;
              const caption = objectiveCaption(mapPoint(pin.x, pin.y, mirrored), visiblePoints);
              const base = i === 0 || i === 3;
              const hp = base ? team.base : team.outpost;
              const down = started && hp === 0;
              return (
                <div
                  key={HOLDINGS[i].name}
                  className={"objective " + (down ? "down" : team.side)}
                  style={position(pin, true)}
                  title={
                    HOLDINGS[i].name +
                    " · " +
                    (c ? SIDE_NAMES[c.owner] + (c.temporary ? "临时控制" : "完全控制") : "待同步")
                  }
                >
                  <svg viewBox="0 0 24 24">
                    <path
                      d={
                        base
                          ? "M3 19h18v3H3zM5 16V5h3V2h2v3h4V2h2v3h3v11h-5v-5h-4v5z"
                          : "M5 6h14l-3 4H8zM10 11h4v6l4 2v2H6v-2l4-2zM11 1h2v4h-2z"
                      }
                    />
                  </svg>
                  {expanded && caption !== "hidden" && (
                    <small className={caption}>
                      <span>{label} </span>
                      {down ? (
                        "已击毁"
                      ) : (
                        <>
                          <b>{display(hp)}</b>
                          <i>
                            <em style={{ width: ratio(hp ?? 0, base ? 10000 : 1000) + "%" }} />
                          </i>
                        </>
                      )}
                    </small>
                  )}
                </div>
              );
            })}
          {showOpponents &&
            units.map(
              (u) =>
                u.target && (
                  <button
                    key={u.id}
                    style={position(u.target)}
                    className={
                      "enemy-unit " +
                      foe +
                      (target === u.id ? " target" : "") +
                      (u.highlight === 2 ? " offline" : "")
                    }
                    aria-label={"查看对方" + u.name}
                    title={"对方" + u.name + " · " + display(u.enemyHp) + " HP"}
                    onClick={(e) => {
                      e.stopPropagation();
                      setTarget(target === u.id ? null : u.id);
                    }}
                  >
                    <span>{Number(u.number)}</span>
                  </button>
                )
            )}
          {units.map(
            (u) =>
              u.position && (
                <button
                  key={u.id}
                  className={
                    "map-unit " +
                    side +
                    (selected === u.id ? " selected" : "") +
                    (u.hp === 0 || u.online === false ? " offline" : "")
                  }
                  aria-label={"选择" + u.name}
                  style={position(u.position)}
                  aria-pressed={selected === u.id}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelect(u.id);
                    setTarget(null);
                  }}
                >
                  {u.yaw !== undefined && (
                    <i style={{ transform: "rotate(" + rotate(u.yaw) + "deg)" }} />
                  )}
                  <span>{Number(u.number)}</span>
                </button>
              )
          )}
          {frame.serverMark && (
            <span
              className="server-point"
              title="收到的地图标记"
              style={position(frame.serverMark)}
            >
              <Flag />
            </span>
          )}
          {((marking && !outside) || (!marking && waypoint)) && (
            <span
              className="map-waypoint"
              style={position(marking ? cursor : waypoint!)}
              aria-label="本地标记"
            >
              <MapPinned />
            </span>
          )}
          {(!frame.available || !units.some((u) => u.position || u.target)) && (
            <span className="map-unavailable">{frame.stale ? "位置已过期" : "等待定位"}</span>
          )}
        </div>
      </div>
      <div className="map-options">
        <div className="map-legend">
          <span className={side}>
            <i />
            己方{located < alive.length && ` · ${located}/${alive.length} 有定位`}
          </span>
          {modern && (
            <button
              aria-label={showOpponents ? "隐藏对方位置" : "显示对方位置"}
              title="显示或隐藏对方位置"
              aria-pressed={showOpponents}
              className={foe}
              onClick={() => setShowOpponents(!showOpponents)}
            >
              <i />
              对方
            </button>
          )}
          <span className="tracked">
            <i />
            当前
          </span>
        </div>
        <div className="row-actions">
          {expanded && modern && (
            <>
              <button
                className="icon-btn"
                aria-pressed={showOpponents}
                title="对方位置"
                aria-label="对方图层"
                onClick={() => setShowOpponents(!showOpponents)}
              >
                <ScanEye />
              </button>
              <button
                className="icon-btn"
                aria-pressed={path}
                aria-label="哨兵路径"
                title="哨兵路径"
                onClick={() => setPath(!path)}
              >
                <Route />
              </button>
            </>
          )}
          <button
            className="place-mark"
            aria-pressed={marking}
            disabled={!canMark && !marking}
            aria-label={marking ? "取消标记" : "本地标记"}
            onClick={startMark}
          >
            <Flag />
            {marking ? "取消" : "标记"}
          </button>
          {waypoint && !marking && (
            <button
              className="icon-btn"
              title="清除标记"
              aria-label="清除标记"
              onClick={() => onMark(null)}
            >
              <Trash2 />
            </button>
          )}
        </div>
      </div>
      {(marking || waypoint || expanded || showTarget) && (
        <div className="map-hint" role="status">
          <span>
            {marking && outside
              ? "超出标定范围，请重新选择"
              : marking
                ? coords(cursor) + " · 点击或按 Enter 放置"
                : showTarget
                  ? "对方 " +
                    showTarget.number +
                    " · " +
                    display(showTarget.enemyHp) +
                    " HP" +
                    (showTarget.highlight === 2 ? " · 定位离线" : "")
                  : waypoint
                    ? "本地标记 " +
                      coords(waypoint) +
                      (frame.sourceLive ? " · 仅选点" : " · 未发送")
                    : frame.raw.field?.radarUnsupported
                      ? "雷达排列不符，已停止雷达投点 · 当前 " + (config.radarSlots ?? 8) + " 组"
                      : (modern ? "2027 战场示意图" : "2026 官方底图") +
                        " · " +
                        config.mapWidth +
                        " × " +
                        config.mapHeight +
                        (calibration ? " m · 已应用本机标定" : " m · 未实地标定")}
          </span>
          {waypoint &&
            expanded &&
            !marking &&
            !showTarget &&
            modern &&
            frame.source !== "replay" &&
            canMark &&
            onCommand && <button onClick={onCommand}>标记指令</button>}
        </div>
      )}
    </section>
  );
}
