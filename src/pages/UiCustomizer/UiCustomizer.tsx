import { useEffect, useRef, useState } from "react";
import { ConfigPanel } from "../../components/ConfigPanel/ConfigPanel";
import { PreviewShell } from "../../components/PreviewShell/PreviewShell";
import { useCommandStore } from "../../state/useCommandStore";
import { useUiConfigStore } from "../../state/useUiConfigStore";

function isTypingTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;

  const tagName = target.tagName.toLowerCase();

  return (
    tagName === "input" ||
    tagName === "textarea" ||
    tagName === "select" ||
    target.isContentEditable
  );
}

export function UiCustomizer() {
  const [previewMode, setPreviewMode] = useState(false);
  const previewRef = useRef<HTMLDivElement | null>(null);

  const applyPreset = useUiConfigStore((store) => store.applyPreset);
  const clearCommands = useCommandStore((store) => store.clearCommands);

  const enterPreviewMode = async () => {
    setPreviewMode(true);

    window.setTimeout(async () => {
      try {
        const target = previewRef.current ?? document.documentElement;

        if (!document.fullscreenElement && target.requestFullscreen) {
          await target.requestFullscreen();
        }
      } catch {
        // 浏览器可能因为权限或环境限制拒绝全屏；不影响预览模式使用。
      }
    }, 0);
  };

  const exitPreviewMode = async () => {
    setPreviewMode(false);

    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {
      // 忽略退出全屏失败。
    }
  };

  useEffect(() => {
    const handleFullscreenChange = () => {
      if (previewMode && !document.fullscreenElement) {
        setPreviewMode(false);
      }
    };

    document.addEventListener("fullscreenchange", handleFullscreenChange);

    return () => {
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
    };
  }, [previewMode]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (isTypingTarget(event.target)) return;

      const key = event.key.toLowerCase();

      if (key === "f") {
        event.preventDefault();
        enterPreviewMode();
        return;
      }

      if (event.key === "Escape") {
        event.preventDefault();
        exitPreviewMode();
        return;
      }

      if (key === "1") {
        event.preventDefault();
        applyPreset("commander");
        return;
      }

      if (key === "2") {
        event.preventDefault();
        applyPreset("operator");
        return;
      }

      if (key === "3") {
        event.preventDefault();
        applyPreset("compact");
        return;
      }

      if (key === "c") {
        event.preventDefault();
        clearCommands();
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [applyPreset, clearCommands]);

  if (previewMode) {
    return (
      <main className="battle-preview-page" ref={previewRef}>
        <div className="battle-shortcut-hint">
          <strong>实战预览模式</strong>
          <span>Esc 退出 · 1/2/3 切换布局 · C 清空指令</span>
        </div>

        <button className="exit-preview-button" onClick={exitPreviewMode}>
          退出预览
        </button>

        <PreviewShell />
      </main>
    );
  }

  return (
    <main className="customizer-page">
      <PreviewShell />
      <ConfigPanel onEnterPreviewMode={enterPreviewMode} />
    </main>
  );
}
