import { ChartNoAxesCombined, Shield, ShieldCheck, ShieldOff } from "lucide-react";
import { useState } from "react";
import type { Alerts } from "./preferences";
import { Trends } from "./Trends";
import type { Replay } from "../../state/live/recording";
import type { PlayControl } from "./usePlayback";
import { otherSide, SIDE_NAMES } from "../../state/live/season27Telemetry";
import type { GameEvent, RobotId } from "../../state/game/gameState";
import { TeamText } from "./Artwork";
import { eventClock, matchClock, ratio } from "./operatorModel";
import {
  BASE_DEFENSE,
  display,
  unitAlerts,
  type StationFrame,
  type TeamInfo,
  type Unit,
} from "./stationModel";

function Meter({ value, total }: { value: number | undefined; total: number }) {
  const width = ratio(value ?? 0, total) + "%";
  return (
    <i>
      <s style={{ width }} />
      <em style={{ width }} />
    </i>
  );
}
const SHIELDS = [ShieldCheck, Shield, ShieldOff];
/** One half of the score bug. Values run from the clock outwards in order of weight. */
function ScoreSide({ team, modern }: { team: TeamInfo; modern: boolean }) {
  const total = modern ? 10000 : 1500,
    post = modern ? 1000 : 750;
  const defense = BASE_DEFENSE[team.shield ?? -1];
  const Defense = SHIELDS[team.shield ?? -1];
  return (
    <div className={"score-team " + team.side}>
      <div className="team-plate">
        <b>{SIDE_NAMES[team.side]}</b>
        <small className={team.own ? "own" : undefined}>{team.own ? "己方" : "对方"}</small>
      </div>
      <div className="hp-gauge base-gauge">
        <Meter value={team.base} total={total} />
        <span title={defense} aria-label={"基地 · " + (defense ?? "防护未知")}>
          基地
          {Defense && <Defense />}
        </span>
        <b>{display(team.base)}</b>
      </div>
      {modern && (
        <strong className="round-score" title="已胜局数">
          {display(team.score)}
        </strong>
      )}
      <div className="score-second">
        <div className="hp-gauge outpost-gauge">
          <span>前哨站</span>
          <Meter value={team.outpost} total={post} />
          <b>{display(team.outpost)}</b>
        </div>
        {modern && (
          <div className="team-points">
            <span>控制度</span>
            <b>{display(team.cp)}</b>
          </div>
        )}
      </div>
    </div>
  );
}
/** Who holds the four positions, in field order from the red base to the blue base. The map names
 * them, this is the same colour code at a glance. */
function Positions({ frame }: { frame: StationFrame }) {
  const list = [
    ["红方基地", frame.red.baseControl],
    ["红方前哨", frame.red.outpostControl],
    ["蓝方前哨", frame.blue.outpostControl],
    ["蓝方基地", frame.blue.baseControl],
  ] as const;
  return (
    <span className="positions">
      {list.map(([name, c]) => {
        const state = c
          ? SIDE_NAMES[c.owner] + (c.temporary ? "临时控制" : "完全控制")
          : "控制方未知";
        return (
          <span
            key={name}
            className={(c?.owner ?? "unknown") + (c?.temporary ? " temporary" : "")}
            title={name + "阵地 · " + state}
            aria-label={name + "阵地 " + state}
          />
        );
      })}
    </span>
  );
}
/** The last minute turns the digits yellow, the last half minute the whole block. */
function clockState({ phase, clock }: StationFrame) {
  if (phase === "比赛暂停") return " paused";
  if (phase !== "比赛进行中" || clock === undefined || clock > 60) return "";
  return clock > 30 ? " closing" : " final";
}
const clockText = (clock?: number) => (clock !== undefined ? matchClock(clock) : "—:—");
/** Focus mode hides the score bug, so the time gets a place of its own. */
export function FocusClock({ frame }: { frame: StationFrame }) {
  return (
    <div className={"focus-clock" + clockState(frame)} role="timer" aria-label="比赛计时">
      <strong>{clockText(frame.clock)}</strong>
      <span>{frame.phase}</span>
    </div>
  );
}
export function MatchStrip({
  frame,
  reviewing,
  onClick,
}: {
  frame: StationFrame;
  reviewing: boolean;
  onClick: () => void;
}) {
  const points = (frame.red.cp ?? 0) + (frame.blue.cp ?? 0);
  return (
    <section className="match-strip" aria-label="比赛状态">
      <ScoreSide team={frame.red} modern={frame.modern} />
      <button
        type="button"
        className={"clock-block" + clockState(frame)}
        onClick={onClick}
        aria-label="查看比赛详情"
        title="查看比赛详情"
      >
        <span className="phase">
          {frame.round !== undefined && frame.rounds !== undefined ? (
            <b>
              第 {frame.round}/{frame.rounds} 局
            </b>
          ) : null}
          {reviewing ? "复盘" : frame.phase}
        </span>
        <span className="score-clock">
          <strong>{clockText(frame.clock)}</strong>
        </span>
        {frame.modern && <Positions frame={frame} />}
      </button>
      <ScoreSide team={frame.blue} modern={frame.modern} />
      {frame.modern && (
        <i className={"points-share" + (points ? "" : " even")} aria-hidden="true">
          <em style={{ width: (points ? ((frame.red.cp ?? 0) / points) * 100 : 50) + "%" }} />
        </i>
      )}
    </section>
  );
}

/** Recent events in the side rail, the newest one brightest. */
export function EventFeed({ events, onOpen }: { events: GameEvent[]; onOpen: () => void }) {
  return (
    <section className="station-panel event-feed" aria-label="近期事件">
      <header className="rail-title">
        <h2>近期事件</h2>
        <button className="text-action" aria-label="全部事件" title="全部事件 (E)" onClick={onOpen}>
          全部
        </button>
      </header>
      {events.length ? (
        <ol>
          {events.slice(0, 16).map((e) => (
            <li key={e.id} className={e.level}>
              <time>{eventClock(e)}</time>
              <span>
                <TeamText text={e.text} />
              </span>
            </li>
          ))}
        </ol>
      ) : (
        <p>还没有收到事件</p>
      )}
    </section>
  );
}

/** The one word worth reading beside a name: what is wrong, else whether radar sees it. */
function rowNote(item: Unit, enemy: boolean, down: boolean, frame: StationFrame) {
  if (down) return (enemy ? item.enemyHp : item.hp) === 0 ? "已阵亡" : "离线";
  if (enemy) return item.target ? "已定位" : "未定位";
  if (item.id === "aerial" && frame.modern) {
    if (frame.config.robot === "aerial") return "指挥端";
    return item.position ? "已定位" : "未定位";
  }
  // Said only while others are on the map, where a missing one could pass for being elsewhere.
  if (frame.modern && !item.position && frame.units.some((u) => u.position)) return "未定位";
  return item.level !== undefined && item.id.startsWith("infantry") ? "LV." + item.level : "";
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
        <h2>机体状态</h2>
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
                key={side + item.id}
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
                <span className="squad-number">{Number(item.number)}</span>
                <span className="squad-info">
                  <span className="squad-head">
                    <span className="squad-name">{item.name}</span>
                    <small>{rowNote(item, enemy, down, frame)}</small>
                    {!air && (
                      <span className="hp-value">
                        {display(hp)}
                        {max ? <small>/ {max}</small> : hp !== undefined && <small>HP</small>}
                      </span>
                    )}
                  </span>
                  {/* The protocol gives a maximum for the connected robot only. */}
                  {!air && !!max && (
                    <i className="squad-track">
                      <s style={{ width: ratio(hp ?? 0, max) + "%" }} />
                      <span style={{ width: ratio(hp ?? 0, max) + "%" }} />
                    </i>
                  )}
                </span>
              </button>
            );
          })}
      </div>
    </section>
  );
}
