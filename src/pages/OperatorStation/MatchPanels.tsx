import {
  ChartNoAxesCombined,
  Bot,
  ChevronRight,
  ChevronsUp,
  Ellipsis,
  Shield,
  ShieldCheck,
  ShieldOff,
  UsersRound,
  X,
} from "lucide-react";
import { useState } from "react";
import type { Alerts } from "./preferences";
import { Trends } from "./Trends";
import type { Replay } from "../../state/live/recording";
import type { PlayControl } from "./usePlayback";
import { otherSide, SIDE_NAMES } from "../../state/live/season27Telemetry";
import type { RobotId } from "../../state/game/gameState";
import { matchClock, ratio } from "./operatorModel";
import {
  BASE_DEFENSE,
  display,
  unitAlerts,
  type StationFrame,
  type TeamInfo,
  type Unit,
} from "./stationModel";

export function UnitIcon({ kind }: { kind: string }) {
  return (
    <svg className="unit-icon" viewBox="0 0 42 32" fill="currentColor" aria-hidden="true">
      {kind === "drone" ? (
        <path d="M3 5h14v3h-6v4l10 3 10-3V8h-6V5h14v3h-5v7l-8 4-1 5h-8l-1-5-8-4V8H3zm14 21h8v2h-8z" />
      ) : kind === "sentry" ? (
        <path
          fillRule="evenodd"
          d="M9 3h24l4 5v6l-4 3H9l-4-3V8zm3 5v5h7V8zm11 0v5h7V8zm-5 11h6v3h5l5 4v3H8v-3l5-4h5zm-9 3-5 4H1V14h2l6 6zm24 0 5 4h3V14h-2l-6 6z"
        />
      ) : kind === "heavy" || kind === "hero" || kind === "engineer" ? (
        <path
          fillRule="evenodd"
          d="M17 1h8v7h6l3 6-4 4H12l-4-4 3-6h6zm-5 11 2 3h14l2-3zM5 16l5 4h22l5-4v9l-6 5H11l-6-5zm9 7 2 4h10l2-4zM0 12h4v15H0zm38 0h4v15h-4z"
        />
      ) : (
        <path
          fillRule="evenodd"
          d="M16 4h4V1h3v3h4l4 6-2 6H13l-2-6zm1 4v4h8V8zM7 16l6 3h16l6-3-2 9-5 4H14l-5-4zm8 6 2 4h8l2-4zM2 14l4 2 2 10-2 4H2zm38 0-4 2-2 10 2 4h4z"
        />
      )}
    </svg>
  );
}
function Crest({ side }: { side: "red" | "blue" }) {
  return (
    <svg className="crest" viewBox="0 0 44 46" fill="currentColor" aria-hidden="true">
      <path d="M22 1 42 8v17L22 45 2 25V8z" opacity=".13" />
      <path d="M22 2 41 8v16L22 43 3 24V8z" fill="none" stroke="currentColor" strokeWidth="2" />
      {side === "red" ? (
        <path d="m8 13 14-5 14 5v6L22 14 8 19zm0 9 6-2 8 8 8-8 6 2-14 14z" />
      ) : (
        <path d="m9 12 13-4 13 4v7L22 33 9 19zm6 4v2l7 7 7-7v-2l-7-2z" fillRule="evenodd" />
      )}
    </svg>
  );
}
function ScoreSide({ team, modern }: { team: TeamInfo; modern: boolean }) {
  const total = modern ? 10000 : 1500,
    post = modern ? 1000 : 750;
  return (
    <div className={"score-team " + team.side}>
      <div className="team-insignia">
        <Crest side={team.side} />
        <div>
          <b>{SIDE_NAMES[team.side]}</b>
          <small>{team.own ? "己方" : "对方"}</small>
        </div>
      </div>
      <div className="score-gauges">
        <div className="hp-gauge base-gauge">
          <div>
            <span
              title={BASE_DEFENSE[team.shield ?? -1]}
              aria-label={"基地 · " + (BASE_DEFENSE[team.shield ?? -1] ?? "防护未知")}
            >
              {team.shield === 0 ? (
                <ShieldCheck size={14} />
              ) : team.shield === 1 ? (
                <Shield size={14} />
              ) : team.shield === 2 ? (
                <ShieldOff size={14} />
              ) : null}
              基地
            </span>
            <b>{display(team.base)}</b>
          </div>
          <i>
            <em style={{ width: ratio(team.base ?? 0, total) + "%" }} />
          </i>
        </div>
        <div className="hp-gauge outpost-gauge">
          <div>
            <span>前哨站</span>
            <b>{display(team.outpost)}</b>
          </div>
          <i>
            <em style={{ width: ratio(team.outpost ?? 0, post) + "%" }} />
          </i>
        </div>
      </div>
      {modern && (
        <div className="team-points">
          <span>控制度</span>
          <b>{display(team.cp)}</b>
        </div>
      )}
    </div>
  );
}
export function MatchStrip({ frame, onClick }: { frame: StationFrame; onClick: () => void }) {
  const paused = frame.phase === "比赛暂停";
  return (
    <section className="match-strip" aria-label="比赛状态">
      <ScoreSide team={frame.red} modern={frame.modern} />
      <button
        type="button"
        className={
          "clock-block" +
          (paused ? " paused" : "") +
          (frame.clock !== undefined && frame.clock < 30 ? " last-seconds" : "")
        }
        onClick={onClick}
        aria-label="查看比赛详情"
        title="查看比赛详情"
      >
        <div className="score-clock">
          {frame.modern && <span className="red">{display(frame.red.score)}</span>}
          <strong>{frame.clock !== undefined ? matchClock(frame.clock) : "—:—"}</strong>
          {frame.modern && <span className="blue">{display(frame.blue.score)}</span>}
        </div>
        <div className="phase">
          {frame.round !== undefined && frame.rounds !== undefined ? (
            <>
              <b>
                第 {frame.round}/{frame.rounds} 局
              </b>
              <i />
            </>
          ) : null}
          {frame.phase}
        </div>
      </button>
      <ScoreSide team={frame.blue} modern={frame.modern} />
    </section>
  );
}

export function Roster({
  frame,
  unit,
  onSelect,
  onDetails,
  review,
  limits,
}: {
  limits: Alerts;
  review?: { run: Replay | null; control: PlayControl };
  frame: StationFrame;
  unit: Unit;
  onSelect: (id: RobotId) => void;
  onDetails: (enemy?: RobotId) => void;
}) {
  const [opponent, setOpponent] = useState(false);
  const [trend, showTrend] = useState(false);
  if (review && trend)
    return (
      <Trends
        frame={frame}
        unit={unit}
        {...review}
        onSelect={onSelect}
        onClose={() => showTrend(false)}
      />
    );
  const enemy = opponent && frame.modern;
  const side = enemy ? otherSide(frame.config.team) : frame.config.team;
  return (
    <section
      className={"squad-panel station-panel " + (frame.modern ? "" : "legacy")}
      aria-label="机器人列表"
    >
      <header className="rail-title">
        <h2>
          <UsersRound />
          机体状态
        </h2>
        {review && (
          <button
            className="trend-toggle"
            onClick={() => showTrend(true)}
            aria-label="查看数据趋势"
          >
            <ChartNoAxesCombined />
            趋势
          </button>
        )}
        {frame.modern && (
          <div className="roster-toggle">
            <button aria-pressed={!enemy} onClick={() => setOpponent(false)}>
              己方
            </button>
            <button aria-pressed={enemy} onClick={() => setOpponent(true)}>
              对方
            </button>
          </div>
        )}
      </header>
      <div className={"squad-list " + side}>
        {frame.units
          .filter((item) => !enemy || item.id !== "aerial" || frame.config.radarSlots === 10)
          .map((item) => {
            const selected = !enemy && item.id === unit.id,
              hp = enemy ? item.enemyHp : item.hp;
            const max = enemy ? undefined : item.maxHp;
            const air = frame.modern && item.id === "aerial";
            const down = hp === 0 || (!enemy && item.online === false);
            const low = !enemy && unitAlerts(item, limits).hp;
            const label = enemy ? "对方" + item.name : "查看" + item.name + "状态";
            return (
              <button
                key={item.id}
                className={
                  "squad-row" +
                  (selected ? " selected" : "") +
                  (down ? " down" : "") +
                  (low ? " low" : "")
                }
                onClick={() => {
                  if (enemy || selected) onDetails(enemy ? item.id : undefined);
                  else onSelect(item.id);
                }}
                aria-label={label}
                aria-pressed={selected}
              >
                <span className="squad-number">{item.number}</span>
                <UnitIcon kind={item.icon} />
                <span className="squad-info">
                  <span className="squad-head">
                    <span className="squad-name">{item.name}</span>
                    {!enemy && item.level !== undefined && item.id.startsWith("infantry") && (
                      <small>LV.{item.level}</small>
                    )}
                    {air ? (
                      <span className="air-label">
                        {enemy
                          ? item.target
                            ? "已定位"
                            : "未定位"
                          : frame.config.robot === "aerial"
                            ? "指挥端"
                            : item.position
                              ? "已定位"
                              : "未定位"}
                      </span>
                    ) : (
                      <span className="hp-value">
                        {down ? <X size={13} /> : null}
                        {display(hp)}
                        {max ? (
                          <small> / {max}</small>
                        ) : hp !== undefined ? (
                          <small> HP</small>
                        ) : null}
                      </span>
                    )}
                  </span>
                  {!air && (
                    <i className={"squad-track" + (max ? "" : " no-limit")}>
                      <span style={{ width: ratio(hp ?? 0, max ?? 0) + "%" }} />
                    </i>
                  )}
                </span>
                <span className="squad-status">
                  {down ? (
                    <X />
                  ) : selected ? (
                    <ChevronRight />
                  ) : enemy ? (
                    item.target ? (
                      <Bot />
                    ) : (
                      <Ellipsis />
                    )
                  ) : item.online === undefined ? (
                    item.position ? (
                      <ChevronsUp />
                    ) : (
                      <Ellipsis />
                    )
                  ) : (
                    <i />
                  )}
                </span>
              </button>
            );
          })}
      </div>
    </section>
  );
}
