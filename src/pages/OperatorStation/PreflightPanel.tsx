import { useState } from "react";
import { CircleCheck, CircleHelp, ScanLine, TriangleAlert } from "lucide-react";
import {
  runTerminalPreflight,
  type TerminalPreflight,
  type BindCheck,
} from "../../lib/tauri/preflight";
import type { VideoController } from "./stationModel";

export type PreflightResult = TerminalPreflight & { at: string };
const mediaNames = {
  supported: "支持当前配置",
  unsupported: "不支持当前配置",
  invalid: "编码配置无效",
  unavailable: "缺少 WebCodecs",
  error: "能力查询失败",
};
const bindNames = {
  available: "可以绑定",
  address_unavailable: "本机无此地址",
  in_use: "端口被占用",
  denied: "没有权限",
  unknown: "绑定失败",
};
function Cell({ label, value, ok }: { label: string; value: string; ok?: boolean }) {
  const Icon = ok === undefined ? CircleHelp : ok ? CircleCheck : TriangleAlert;
  return (
    <li>
      <Icon data-ok={ok} />
      <span>{label}</span>
      <b>{value}</b>
    </li>
  );
}
function LocalBind({ label, check }: { label: string; check: BindCheck }) {
  return (
    <Cell
      label={label}
      value={bindNames[check.status] + (check.os_error ? " · " + check.os_error : "")}
      ok={check.status === "available"}
    />
  );
}
export function PreflightPanel({
  video,
  result,
  setResult,
}: {
  video: VideoController;
  result?: PreflightResult;
  setResult: (r: PreflightResult) => void;
}) {
  const [busy, pending] = useState(false);
  const [failure, setFailure] = useState("");
  const run = async () => {
    if (busy || video.busy) return;
    setFailure("");
    pending(true);
    try {
      const test = await runTerminalPreflight({ codec: video.codec, videoRunning: video.running });
      setResult({ ...test, at: new Date().toISOString() });
    } catch {
      setFailure("预检没有完成，请重新打开终端后重试。");
    } finally {
      pending(false);
    }
  };
  const codecChanged = !!result && result.hevc.codec !== video.codec.trim();
  const native = result?.native.status === "available" ? result.native.result : undefined;
  const canRecord =
    !!result?.recording.canvasCapture &&
    result.recording.available &&
    !!result.recording.supportedMimeTypes.length;
  const formats = [
    ...new Set(
      result?.recording.supportedMimeTypes.map((format) =>
        format.split(";")[0].slice(6).toUpperCase()
      )
    ),
  ];
  return (
    <section className="preflight" aria-label="本机环境预检">
      <div className="section-head">
        <h4>本机环境预检</h4>
        <button className="small-button" disabled={busy || video.busy} onClick={() => void run()}>
          <ScanLine />
          {busy ? "检查中…" : "运行预检"}
        </button>
      </div>
      <p>
        检查 HEVC
        解码和录像支持。桌面版会短暂绑定并立即释放本机地址，不向外发送数据。图传运行时跳过端口检查。
      </p>
      {result && (
        <>
          <ul>
            <Cell
              label={result.environment === "browser" ? "浏览器预览" : "桌面终端"}
              value={
                native
                  ? native.platform + " · " + native.arch
                  : new Date(result.at).toLocaleTimeString("zh-CN", { hour12: false })
              }
            />
            <Cell
              label="HEVC"
              value={codecChanged ? "结果已失效" : mediaNames[result.hevc.status]}
              ok={codecChanged ? undefined : result.hevc.status === "supported"}
            />
            <Cell
              label="图传录像"
              value={canRecord ? formats.join(" / ") : "缺少录制支持"}
              ok={canRecord}
            />
            {native && (
              <>
                <LocalBind label="回环 UDP 3334" check={native.checks.loopback_video} />
                <LocalBind label="网卡 192.168.12.2" check={native.checks.referee_interface} />
                <LocalBind label="裁判 UDP 3334" check={native.checks.referee_video} />
              </>
            )}
          </ul>
          <p role="status">
            检查完成 · {new Date(result.at).toLocaleTimeString("zh-CN", { hour12: false })} ·{" "}
            {result.hevc.codec}。
            {result.native.status === "skipped_video_running"
              ? "已跳过本机绑定检查。"
              : result.environment === "browser"
                ? "浏览器不提供本机绑定检查。"
                : "仅反映检查时的本机状态，实际收包、解码与录像请单独验证。"}
          </p>
          {codecChanged && <p role="alert">编码配置已变更，请重新预检。</p>}
          {native?.checks.referee_interface.status === "address_unavailable" && (
            <p>本机没有裁判专用地址，不影响离线训练。需要接收裁判数据时请核对专用有线网卡。</p>
          )}
          {result.native.status === "error" && <p role="alert">{result.native.error}</p>}
        </>
      )}
      {failure && <p role="alert">{failure}</p>}
    </section>
  );
}
