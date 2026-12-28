import { memo, useEffect, useState } from "react";
import { Search } from "lucide-react";
import { TOPIC_INFO, type TopicSummary } from "../../state/live/topicMonitor";
import type { Packet } from "../../state/live/season27Telemetry";
import { useSimulatorStore } from "../../state/live/useSimulatorStore";
import "./topics.css";

function snapshot() {
  const live = useSimulatorStore.getState();
  return { rows: live.topicSummary(Date.now()), packets: live.telemetry.field?.packets };
}

const age = (ms: number | null) =>
  ms === null
    ? "—"
    : ms < 1000
      ? ms + " ms"
      : ms < 60000
        ? (ms / 1000).toFixed(1) + " s"
        : Math.floor(ms / 60000) + " min";

function PacketRow({ row, packet }: { row: TopicSummary; packet?: Packet }) {
  const [open, setOpen] = useState(false);
  const [name, hz] = TOPIC_INFO[row.topic];
  const shown = typeof hz === "number" ? hz + " Hz" : hz ? "条件" : "触发";
  return (
    <details
      className="settings-fold packet"
      data-topic={row.topic}
      onToggle={(e) => setOpen(e.currentTarget.open)}
    >
      <summary>
        <span className="packet-topic">
          <b>{row.topic}</b>
          <small>{name}</small>
        </span>
        <span>{shown}</span>
        <span>{row.observedHz === null ? "—" : row.observedHz.toFixed(1) + " Hz"}</span>
        <span>{age(row.ageMs)}</span>
        <span className={row.received ? "has-data" : ""}>{row.received || "—"}</span>
      </summary>
      {open && (
        <>
          <p>
            {typeof hz === "string" ? hz + " · " : null}
            {packet
              ? "最后一包 · " + new Date(packet.at).toLocaleTimeString("zh-CN", { hour12: false })
              : row.received
                ? "本次会话已接收，当前无可用数据。"
                : "暂未收到"}
          </p>
          {packet && (
            <pre>
              {JSON.stringify(
                packet.data,
                (_key, v) =>
                  v instanceof Uint8Array
                    ? Array.from(v, (b) => b.toString(16).toUpperCase().padStart(2, "0")).join(" ")
                    : v,
                2
              )}
            </pre>
          )}
        </>
      )}
    </details>
  );
}

// The panel samples the monitor at 2 Hz. A 50 Hz datastream does not need
// 50 JSON serializations, nor does a collapsed row need any at all.
export const TopicDiagnostics = memo(function TopicDiagnostics() {
  const [{ rows, packets }, setState] = useState(snapshot);
  const [filter, setFilter] = useState("");
  useEffect(() => {
    const timer = setInterval(() => setState(snapshot()), 500);
    return () => clearInterval(timer);
  }, []);
  const search = filter.trim().toLowerCase();
  const visible = search
    ? rows.filter(
        ({ topic }) => topic.toLowerCase().includes(search) || TOPIC_INFO[topic][0].includes(search)
      )
    : rows;
  return (
    <section className="topic-diagnostics" aria-label="下行消息">
      <div className="topic-toolbar">
        <h4>
          下行消息 · 已收到 {rows.filter((r) => r.received).length} / {rows.length}
        </h4>
        <label>
          <Search />
          <input
            type="search"
            aria-label="查找下行消息"
            placeholder="筛选主题或用途"
            maxLength={64}
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          />
        </label>
      </div>
      <p>
        实收为最近 5
        个完整秒的平均频率。部分消息只在指定角色或事件触发时发送。计数从本次连接开始，导出不含报文正文。
      </p>
      <div className="topic-heading">
        <span>主题 / 用途</span>
        <span>协议</span>
        <span>实收</span>
        <span>距上包</span>
        <span>累计</span>
      </div>
      {visible.map((row) => (
        <PacketRow key={row.topic} row={row} packet={packets?.[row.topic]} />
      ))}
      {!visible.length && <p>没有匹配的主题</p>}
    </section>
  );
});
