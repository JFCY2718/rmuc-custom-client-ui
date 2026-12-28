import { useState } from "react";
import { Download, History, Play, Trash2 } from "lucide-react";
import { useSimulatorStore } from "../../state/live/useSimulatorStore";
import { SIDE_NAMES } from "../../state/live/season27Telemetry";
import { matchClock } from "./operatorModel";
import { roleList } from "./stationModel";
import { downloadJsonFile, makeExportFilename } from "../../utils/fileTransfer";

export function SessionHistoryPanel({ onLoad }: { onLoad?: (sessionId: number) => void }) {
  const { pastSessions, forgetSession, recording } = useSimulatorStore();
  const [selected, ask] = useState<number>();
  const save = (id: number) => {
    const record = recording(id);
    if (record) downloadJsonFile(makeExportFilename("rmuc-telemetry-" + id), record);
  };
  return (
    <div className="detail-body">
      <p>
        保留最近 3 次有数据的历史连接，共用 60,000 条、12 MiB
        载荷上限。达到上限会从最早的会话开始移除。只保存在本机内存，退出程序前请导出。
      </p>
      {!onLoad && <p>当前链路运行中。请先进入赛事复盘，再切换历史会话。</p>}
      {!pastSessions.length && <p className="empty-list">没有历史会话</p>}
      {pastSessions.map(({ id, start, config, count, duration }) => {
        const role = roleList(config).find((r) => r.id === config.robot);
        return (
          <article key={id} className="session-summary">
            <h4>
              <History />
              {new Date(start).toLocaleString("zh-CN", { hour12: false })} ·{" "}
              {matchClock(duration / 1000)}
            </h4>
            <p>
              {config.season} · {config.source === "referee" ? "裁判系统" : "本机模拟器"} ·{" "}
              {SIDE_NAMES[config.team]} {role?.number} {role?.name} · {count} 条
            </p>
            <div className="inline-actions">
              {onLoad && (
                <button className="small-button" onClick={() => onLoad(id)}>
                  <Play />
                  打开复盘
                </button>
              )}
              <button className="small-button" onClick={() => save(id)}>
                <Download />
                导出遥测
              </button>
              <button
                className="text-action"
                onClick={() => {
                  if (selected === id) {
                    forgetSession(id);
                    ask(undefined);
                  } else ask(id);
                }}
              >
                <Trash2 />
                {selected === id ? "确认移除" : "移除"}
              </button>
              {selected === id && (
                <button className="text-action" onClick={() => ask(undefined)}>
                  取消
                </button>
              )}
            </div>
          </article>
        );
      })}
    </div>
  );
}
