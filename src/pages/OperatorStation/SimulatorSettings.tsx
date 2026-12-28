import { useState } from "react";
import { Cable, Download, Power, RadioTower, Server, ShieldCheck } from "lucide-react";
import { isTauri } from "@tauri-apps/api/core";
import { useSimulatorStore } from "../../state/live/useSimulatorStore";
import {
  refereeClientId,
  DEFAULT_SIMULATOR,
  TERMINAL_2027,
  validSimulatorConfig,
} from "../../state/live/liveTelemetry";
import type { RobotId } from "../../state/game/gameState";
import { SENTRY_COMMANDS } from "../../protocol/official/officialV2MessageNormalizer";
import { roleList } from "./stationModel";

export function SimulatorSettings({
  onExport,
  onControl,
}: {
  onExport: () => void;
  onControl?: () => void;
}) {
  const live = useSimulatorStore();
  const [draft, setDraft] = useState(live.config);
  const [competition, setCompetition] = useState(!!live.matchProfile);
  const selectedProfile = competition
    ? draft.source === "referee"
      ? "competition"
      : "rehearsal"
    : (draft.source ?? "simulator");
  const referee = draft.source === "referee",
    modern = draft.season === 2027;
  const locked =
    live.busy ||
    live.reconnectExhausted ||
    live.status === "connected" ||
    (live.status === "disconnected" && live.enabled);
  const host = referee ? "192.168.12.1" : "127.0.0.1";
  const port = referee || modern ? 3333 : 1883;
  const current = live.enabled ? live.config : draft;
  const defaultPort = !referee && draft.port !== port;
  const connected = live.status === "connected";
  const ready =
    validSimulatorConfig(draft) &&
    (!competition || (modern && draft.mapWidth === 28 && draft.mapHeight === 15));
  const roboId = refereeClientId(draft);
  const status = {
    idle: "未连接",
    connecting: "正在连接 MQTT",
    connected: "MQTT 已连接",
    disconnected: live.enabled
      ? "MQTT 已断开，" +
        (live.retryAttempt ? "正在重连 (" + live.retryAttempt + "/10)" : "等待重连")
      : "未连接",
    error: live.reconnectExhausted ? "MQTT 已断开，已停止重试" : "MQTT 连接失败",
  }[live.status];
  return (
    <section className="simulator-settings" aria-label="数据连接" data-profile={selectedProfile}>
      <div className="section-head">
        <h3>数据连接</h3>
        <span className={"mini-flag" + (connected ? " good" : "")}>
          {current.season === 2027 ? "2027 · V1.0.0" : "2026 · V2.0.0"}
        </span>
      </div>
      <div className="settings-grid">
        <label>
          通信协议
          <select
            aria-label="通信协议"
            value={draft.season ?? 2026}
            disabled={locked}
            onChange={(e) => {
              const opt = e.target.value === "2027" ? TERMINAL_2027 : DEFAULT_SIMULATOR;
              setCompetition(false);
              setDraft({
                ...opt,
                season: Number(e.target.value) as 2026 | 2027,
                team: draft.team,
                source: draft.source,
                port: referee ? 3333 : opt.port,
              });
            }}
          >
            <option value="2027">RMUC 2027 · V1.0.0</option>
            <option value="2026">RMUC 2026 · V2.0.0</option>
          </select>
        </label>
        <label>
          数据来源
          <select
            aria-label="数据来源"
            value={selectedProfile}
            disabled={locked}
            onChange={(e) => {
              const selected = e.target.value;
              const real = selected === "referee" || selected === "competition";
              const match = modern && (selected === "competition" || selected === "rehearsal");
              setCompetition(match);
              setDraft({
                ...draft,
                source: real ? "referee" : "simulator",
                radarSlots: undefined,
                port: real || modern ? 3333 : 1883,
                ...(match ? { mapWidth: 28, mapHeight: 15 } : {}),
              });
            }}
          >
            <option value="simulator">本机模拟器</option>
            {modern && <option value="rehearsal">本机比赛演练</option>}
            <option value="referee">裁判系统（只读）</option>
            {modern && <option value="competition">裁判系统（比赛控制）</option>}
          </select>
        </label>
        <label>
          己方颜色
          <select
            aria-label="己方颜色"
            value={draft.team}
            disabled={locked}
            onChange={(e) => setDraft({ ...draft, team: e.target.value as "red" | "blue" })}
          >
            <option value="red">红方</option>
            <option value="blue">蓝方</option>
          </select>
        </label>
        <label>
          当前连接机器人
          <select
            aria-label="当前连接机器人"
            value={draft.robot}
            disabled={locked}
            onChange={(e) => setDraft({ ...draft, robot: e.target.value as RobotId })}
          >
            {roleList(draft).map((r) => (
              <option key={r.id} value={r.id}>
                {r.number} {r.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          MQTT 地址
          <input value={host} readOnly disabled />
        </label>
        <label>
          Broker 端口
          <input
            aria-label="Broker 端口"
            type="number"
            min={1}
            max={65535}
            step={1}
            value={draft.port || ""}
            disabled={locked || referee}
            onChange={(e) => setDraft({ ...draft, port: Number(e.target.value) })}
          />
        </label>
      </div>
      <div className="connection-hint">
        {referee ? <Cable /> : <Server />}
        <div>
          {competition ? (
            <>
              <b>
                {referee ? "比赛控制 · 有线直连" : "比赛演练 · 本机回环"} {host}:{draft.port} · 机体
                ID {roboId}
              </b>
              <p>
                {referee
                  ? "专用网卡 192.168.12.2 / 24，禁用无线。核对官方选手端的阵营、机体与唯一键鼠来源。"
                  : "请使用相同阵营、机体的 2027 本机对端。也可从便携包双击“一键比赛演练”。"}
                {connected && live.matchProfile
                  ? live.control?.hasAuthority()
                    ? "已接管。按 F10 撤销全部授权。"
                    : "当前仅接收。确认画面后可前往控制接管。"
                  : "连接后仅接收。图传单独启动，操作权限需手动确认。"}
              </p>
              {!referee && (
                <code>
                  npm run simulator:2027 -- --team {draft.team} --robot {Number(roboId) % 100}{" "}
                  --port {draft.port}
                </code>
              )}
            </>
          ) : referee ? (
            <>
              <b>
                官方选手端地址：{host}:3333 · 本客户端机器人 ID：{roboId}
              </b>
              <p>
                使用专用有线网卡，设置本机 192.168.12.2 /
                24。两端身份须一致。此模式只接收数据，图传需单独启动。
              </p>
            </>
          ) : (
            <>
              <b>
                本机模拟器 · {host}:{draft.port || "—"}
              </b>
              <p>
                {modern
                  ? "双击便携包 training 目录的 on.cmd，或用以下命令启动模拟器。"
                  : "在项目根目录启动 2026 模拟器，再连接本机 MQTT。"}
              </p>
              <code>
                npm run {modern ? "simulator:2027" : "simulator"} -- --team {draft.team} --robot{" "}
                {Number(roboId) % 100}
                {defaultPort ? " --port " + draft.port : ""}
                {modern && draft.radarSlots === 10 ? " --radar-slots 10" : ""}
              </code>
            </>
          )}
        </div>
      </div>
      <details className="settings-fold">
        <summary>
          地图范围与坐标 {draft.mapWidth} × {draft.mapHeight} m
          {modern && " · 雷达 " + (draft.radarSlots ?? 8) + " 组"}
        </summary>
        <div className="settings-grid">
          <label>
            地图 X 范围（米）
            <input
              type="number"
              min="0.1"
              step="0.1"
              max="1000"
              disabled={locked || competition}
              value={draft.mapWidth || ""}
              onChange={(e) => setDraft({ ...draft, mapWidth: Number(e.target.value) })}
            />
          </label>
          <label>
            地图 Y 范围（米）
            <input
              type="number"
              min="0.1"
              step="0.1"
              max="1000"
              disabled={locked || competition}
              value={draft.mapHeight || ""}
              onChange={(e) => setDraft({ ...draft, mapHeight: Number(e.target.value) })}
            />
          </label>
        </div>
        <p>
          红方视角左下角为原点，X 轴向右，Y
          轴向上。底图为战术示意。请在「地图标定」录入实测点并检验误差。
        </p>
        {modern && (
          <>
            <label>
              雷达位置排列
              <select
                aria-label="雷达位置排列"
                disabled={locked}
                value={draft.radarSlots ?? 8}
                onChange={(e) =>
                  setDraft({ ...draft, radarSlots: e.target.value === "10" ? 10 : undefined })
                }
              >
                <option value="8">中文协议 · 每方 1、3、4、7 号</option>
                <option value="10">英文协议 · 每方 1、3、4、6、7 号</option>
              </select>
            </label>
            <p>
              中英文协议 2.2.19
              的数量不同。请按已核对的实际报文选择，排列不符时停止雷达投点。两种排列均先对方后己方。
            </p>
          </>
        )}
      </details>
      <div className="inline-actions">
        {live.matchProfile && connected && onControl ? (
          <button
            className="primary-action"
            disabled={live.busy || !live.control}
            onClick={onControl}
          >
            <ShieldCheck />
            前往控制接管
          </button>
        ) : (
          <button
            className="primary-action"
            disabled={!isTauri() || locked || !ready}
            onClick={() => void live.connect(draft, { competition })}
          >
            {referee ? <Cable /> : <RadioTower />}
            {live.busy
              ? "处理中…"
              : competition
                ? referee
                  ? "连接比赛终端"
                  : "连接比赛演练"
                : referee
                  ? "连接裁判系统"
                  : "连接本机 MQTT"}
          </button>
        )}
        <button
          className="small-button"
          disabled={live.busy || !live.enabled}
          onClick={() => void live.useDemo()}
        >
          <Power />
          断开并返回演示
        </button>
        <button className="text-action" onClick={onExport}>
          <Download />
          导出诊断
        </button>
      </div>
      {!isTauri() && <p>浏览器预览支持演练和复盘。MQTT 和 UDP 连接请使用 Windows 桌面版。</p>}
      <p className="live-status" role="status">
        <i className={connected ? "on" : ""} />
        {status}
        {live.enabled || live.received > 0 ? (
          <>
            {" "}
            · {live.enabled ? "" : "上次连接"}收包 {live.received} · 异常 {live.malformed} · 重连{" "}
            {live.reconnects} · 丢弃 {live.dropped}
          </>
        ) : null}
      </p>
      {!ready && <p role="alert">请检查端口和地图范围。</p>}
      {live.error && <p role="alert">{live.error}</p>}
    </section>
  );
}

export function SimulatorCommands() {
  const live = useSimulatorStore();
  const [command, setCommand] = useState(8);
  const [confirm, setConfirm] = useState(false);
  if (live.config.source === "referee")
    return <p>2026 兼容模式仅接收状态和视频。比赛控制请切换至 2027 赛季。</p>;
  return (
    <section className="simulator-commands" aria-label="MQTT 指令回环">
      <p>通过本机 broker 发送哨兵指令，由模拟器返回 SentryCtrlResult。回执仅证明本地协议回环。</p>
      <label>
        哨兵指令
        <select
          value={command}
          onChange={(e) => {
            setCommand(Number(e.target.value));
            setConfirm(false);
          }}
        >
          {Object.entries(SENTRY_COMMANDS).map(([id, name]) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
      </label>
      <button
        className="primary-action"
        disabled={live.status !== "connected" || live.commands.some((item) => item.pending)}
        onClick={() => {
          if (confirm) {
            void live.sendSentry(command);
            setConfirm(false);
          } else setConfirm(true);
        }}
      >
        {confirm ? "确认发送到本机模拟器" : "发送联调指令"}
      </button>
      <div className="simulator-command-log" role="log">
        {live.commands.map((item) => (
          <p key={item.id}>
            {SENTRY_COMMANDS[item.commandId]} · {item.text}
          </p>
        ))}
      </div>
      {live.error && <p role="alert">{live.error}</p>}
    </section>
  );
}
