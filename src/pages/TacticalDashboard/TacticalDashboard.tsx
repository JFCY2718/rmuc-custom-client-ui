import { useGameStore } from "../../state/useGameStore";

function formatTime(seconds: number) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

function phaseText(phase: string) {
  const map: Record<string, string> = {
    preparing: "准备阶段",
    self_check: "自检阶段",
    countdown: "倒计时",
    running: "比赛中",
    finished: "已结束",
  };

  return map[phase] ?? phase;
}

export function TacticalDashboard() {
  const game = useGameStore((store) => store.state);
  const robots = Object.values(game.robots);

  return (
    <main className="dashboard">
      <section className="topbar">
        <div className="top-card">
          <div className="label">比赛阶段</div>
          <div className="value">{phaseText(game.match.phase)}</div>
        </div>

        <div className="top-card main-time-card">
          <div className="label">剩余时间</div>
          <div className="time">{formatTime(game.match.remainingSeconds)}</div>
        </div>

        <div className="top-card">
          <div className="label">己方经济</div>
          <div className="value">{game.match.economy}</div>
        </div>

        <div className="top-card">
          <div className="label">连接状态</div>
          <div className="value small">
            MQTT {game.connection.mqtt} · Video {game.connection.video} ·{" "}
            {game.connection.latencyMs}ms
          </div>
        </div>
      </section>

      <section className="layout">
        <section className="panel map-panel">
          <div className="panel-header">
            <h2>战场小地图</h2>
            <span>Mock 10Hz</span>
          </div>

          <div className="map">
            <div className="base red-base">
              红方基地 {game.match.redBaseHp}
            </div>
            <div className="base blue-base">
              蓝方基地 {game.match.blueBaseHp}
            </div>

            {robots.map((robot) => (
              <div
                key={robot.id}
                className={`robot-dot ${robot.connected ? "" : "offline"}`}
                style={{
                  left: `${robot.x}%`,
                  top: `${robot.y}%`,
                }}
                title={robot.name}
              >
                <span style={{ transform: `rotate(${robot.yaw}deg)` }}>▲</span>
                <em>{robot.name}</em>
              </div>
            ))}
          </div>
        </section>

        <section className="panel">
          <div className="panel-header">
            <h2>机器人状态</h2>
            <span>{robots.filter((r) => r.connected).length}/{robots.length} 在线</span>
          </div>

          <div className="robot-list">
            {robots.map((robot) => {
              const hpRatio = Math.max(0, Math.min(100, (robot.hp / robot.maxHp) * 100));
              const heatRatio = Math.max(0, Math.min(100, (robot.heat / robot.heatLimit) * 100));

              return (
                <article className="robot-card" key={robot.id}>
                  <div className="robot-card-header">
                    <strong>{robot.name}</strong>
                    <span className={robot.connected ? "online" : "offline-text"}>
                      {robot.connected ? "在线" : "离线"}
                    </span>
                  </div>

                  <div className="bar hp-bar">
                    <div className="bar-fill" style={{ width: `${hpRatio}%` }} />
                  </div>

                  <div className="bar heat-bar">
                    <div className="bar-fill heat" style={{ width: `${heatRatio}%` }} />
                  </div>

                  <div className="robot-meta">
                    HP {robot.hp}/{robot.maxHp} · 热量 {robot.heat}/{robot.heatLimit}
                  </div>

                  <div className="robot-meta">
                    能量 {robot.chassisEnergy} · 弹量 {robot.projectileAllowance}
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        <section className="panel">
          <div className="panel-header">
            <h2>事件流</h2>
            <span>实时</span>
          </div>

          <div className="event-list">
            {game.events.map((event) => (
              <div className={`event ${event.level}`} key={event.id}>
                {event.message}
              </div>
            ))}
          </div>

          <div className="summary-card">
            <div className="label">前哨站</div>
            <div>红方：{game.match.redOutpostHp}</div>
            <div>蓝方：{game.match.blueOutpostHp}</div>
          </div>
        </section>
      </section>
    </main>
  );
}
