import { useEffect, useRef, useState } from "react";
import { isTauri } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { Clapperboard, Download } from "lucide-react";
import {
  cancelReplayExport,
  saveCurrentClip,
  saveReplayArchive,
  useClipLibrary,
} from "./useMatchVideo";
import "./videoExit.css";

/** Protect explicit local recordings without delaying routine exit from a drill. */
export function VideoExitGuard() {
  const { clip, finish, sessionId, packing, archiveMessage } = useClipLibrary();
  const armed = !!clip || !!finish;
  const dialog = useRef<HTMLDialogElement>(null);
  const [message, setMessage] = useState("");
  const [exporting, setSaving] = useState(false);
  const saving = exporting || packing !== undefined;
  useEffect(() => {
    if (!armed || !isTauri()) return;
    let disposed = false;
    const unlisten = getCurrentWindow().onCloseRequested((event) => {
      if (disposed) return;
      event.preventDefault();
      if (dialog.current && !dialog.current.open) {
        setMessage("");
        dialog.current.showModal();
      }
    });
    return () => {
      disposed = true;
      void unlisten.then((off) => off());
    };
  }, [armed]);
  const save = async () => {
    setSaving(true);
    try {
      await saveCurrentClip();
      setMessage("已发起导出，请确认文件保存成功再退出。");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "导出失败，请返回后重试。");
    } finally {
      setSaving(false);
    }
  };
  const exit = async () => {
    try {
      await getCurrentWindow().destroy();
    } catch {
      setMessage("退出失败，请返回操作台后重试。");
    }
  };
  return (
    <dialog
      className="video-exit"
      aria-labelledby="video-exit-title"
      ref={dialog}
      onCancel={(e) => {
        if (saving) e.preventDefault();
      }}
    >
      <h2 id="video-exit-title">
        <Clapperboard />
        {finish ? "图传正在录制" : "录像仍保存在内存中"}
      </h2>
      <p>
        {finish ? "退出会中止本段录制。" : "请核对已导出的文件。"}未保存的录像和遥测将在退出后丢失。
      </p>
      {message && <p role="status">{message}</p>}
      {archiveMessage && !message && <p role="status">{archiveMessage}</p>}
      {sessionId !== undefined && <p>可将录像与同一连接的遥测打包，稍后用“导入记录”一起打开。</p>}
      <div>
        <button disabled={saving} type="button" onClick={() => dialog.current?.close()}>
          继续使用
        </button>
        <button disabled={saving} type="button" className="discard-and-quit" onClick={exit}>
          直接退出
        </button>
        <button
          disabled={saving || !armed}
          type="button"
          className={sessionId === undefined ? "export-before-close" : ""}
          onClick={save}
        >
          <Download />
          {saving ? "正在导出…" : finish ? "停止并导出录像" : "导出录像"}
        </button>
        {sessionId !== undefined && (
          <button
            type="button"
            className="export-before-close"
            disabled={exporting}
            onClick={() => {
              setMessage("");
              if (packing !== undefined) cancelReplayExport();
              else void saveReplayArchive();
            }}
          >
            <Download />
            {packing !== undefined
              ? "取消打包 · " + packing + "%"
              : finish
                ? "停止并导出复盘包"
                : "导出复盘包"}
          </button>
        )}
      </div>
    </dialog>
  );
}
