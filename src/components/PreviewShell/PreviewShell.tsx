import type { CSSProperties, MouseEvent } from "react";
import { CommandArea } from "../CommandArea/CommandArea";
import { useGameState } from "../../state/game/useGameState";
import { useCommandStore } from "../../state/useCommandStore";
import { useUiConfigStore } from "../../state/useUiConfigStore";

function percent(value: number, max: number) {
  return `${Math.max(0, Math.min(100, (value / max) * 100))}%`;
}

function formatTime(seconds: number) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

function connectionText(value: string) {
  if (value === "online") return "在线";
  if (value === "unstable") return "波动";
  return "离线";
}

export function PreviewShell() {
  const config = useUiConfigStore((store) => store.config);
  const gameState = useGameState();

  const addCommand = useCommandStore((store) => store.addCommand);
  const updateCommandStatus = useCommandStore((store) => store.updateCommandStatus);

  const hero = gameState.robots.hero;

  const robotsArray = Object.values(gameState.robots);

  const style = {
    "--theme": config.themeColor,
    "--radius": `${config.cardRadius}px`,
    "--fontScale": String(config.fontScale),
    "--bgLevel": String(config.backgroundLevel),
  } as CSSProperties;

  const handleMiniMapClick = (event: MouseEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();

    const x = Number((((event.clientX - rect.left) / rect.width) * 100).toFixed(1));
    const y = Number((((event.clientY - rect.top) / rect.height) * 100).toFixed(1));

    const command = addCommand({
      type: "MAP_CLICK",
      label: "地图点击",
      payload: {
        x,
        y,
        source: "minimap",
      },
    });

    window.setTimeout(() => {
      updateCommandStatus(command.id, "success");
    }, 350);
  };

  const phaseText =
    gameState.match.phase === "running"
      ? "比赛中"
      : gameState.match.phase === "preparing"
        ? "准备中"
        : "结算中";
  const mqttStatus =
    gameState.link.mqtt === "online"
      ? "online"
      : gameState.link.mqtt === "connecting"
        ? "unstable"
        : "offline";
  const videoStatus =
    gameState.link.video === "online"
      ? "online"
      : gameState.link.video === "connecting"
        ? "unstable"
        : "offline";

  return (
    <section className={`preview-shell ${config.layoutMode}`} style={style}>
      {config.showTopBar && (
        <header className="preview-topbar">
          <div className="metric-card">
            <span>比赛阶段</span>
            <strong>{phaseText}</strong>
          </div>
          <div className="metric-card time-card">
            <span>剩余时间</span>
            <strong>{formatTime(gameState.match.remainingSeconds)}</strong>
          </div>
          <div className="metric-card">
            <span>己方经济</span>
            <strong>{gameState.match.economy}</strong>
          </div>
          <div className={`metric-card link-card ${mqttStatus}`}>
            <span>链路状态</span>
            <strong>
              MQTT {connectionText(mqttStatus)} · Video {connectionText(videoStatus)}
            </strong>
            <em>{gameState.link.latencyMs ?? 0}ms</em>
          </div>
        </header>
      )}

      <div className="preview-grid">
        {config.showMiniMap && (
          <section className="preview-card minimap-card">
            <div className="card-title">
              <h2>战场小地图</h2>
              <span>点击地图生成 MAP_CLICK</span>
            </div>

            <div className="minimap clickable-map" onClick={handleMiniMapClick}>
              <div className="map-click-hint">点击任意位置生成地图指令</div>

              <div className="map-base red">红方基地</div>
              <div className="map-base blue">蓝方基地</div>

              {robotsArray.map((robot) => (
                <div
                  className={`map-robot ${robot.online ? "" : "offline"}`}
                  key={robot.id}
                  style={{
                    left: `${robot.x}%`,
                    top: `${robot.y}%`,
                  }}
                >
                  <span style={{ transform: `rotate(${robot.yaw}deg)` }}>
                    {robot.name.slice(0, 2)}
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}

        {config.showVideoPanel && (
          <section className="preview-card video-card">
            <div className="card-title">
              <h2>图传 HUD</h2>
              <span>Mock UDP Video</span>
            </div>

            <div className={`video-placeholder ${videoStatus}`}>
              <div className="crosshair" />
              <div className="video-hud top-left">
                HP {hero.hp} / {hero.maxHp}
              </div>
              <div className="video-hud top-right">
                HEAT {hero.heat} / {hero.heatLimit}
              </div>
              <div className="video-hud bottom-left">
                {videoStatus === "unstable" ? "VIDEO 波动" : "BUFF 补给区"}
              </div>
              <div className="video-hud bottom-right">AMMO {hero.ammo}</div>
              <strong>VIDEO PLACEHOLDER</strong>
              <span>后续接入 UDP 图传</span>
            </div>
          </section>
        )}

        {config.showRobotStatus && (
          <section className="preview-card robot-status-card">
            <div className="card-title">
              <h2>机器人状态</h2>
              <span>Mock RobotDynamicStatus</span>
            </div>

            <div className="robot-list">
              {robotsArray.map((robot) => (
                <article className="robot-card" key={robot.id}>
                  <div className="robot-head">
                    <strong>{robot.name}</strong>
                    <span className={robot.online ? "online" : "offline-text"}>
                      {robot.online ? "在线" : "离线"}
                    </span>
                  </div>

                  <div className="bar">
                    <i style={{ width: percent(robot.hp, robot.maxHp) }} />
                  </div>

                  <div className="bar heat">
                    <i style={{ width: percent(robot.heat, robot.heatLimit) }} />
                  </div>

                  <p>
                    HP {robot.hp}/{robot.maxHp} · 热量 {robot.heat}/{robot.heatLimit}
                  </p>
                  <p>
                    能量 {robot.energy} · 弹量 {robot.ammo}
                  </p>
                </article>
              ))}
            </div>
          </section>
        )}

        {config.showCommandPanel && <CommandArea />}

        {config.showEventLog && (
          <section className="preview-card event-card">
            <div className="card-title">
              <h2>事件流</h2>
              <span>Mock Event / PenaltyInfo</span>
            </div>

            <div className="event-list">
              {gameState.events.map((event) => (
                <div className={`event-item ${event.level}`} key={event.id}>
                  {event.text}
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </section>
  );
}
