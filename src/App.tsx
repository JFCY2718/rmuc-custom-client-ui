import { lazy, Suspense, useState } from "react";
import { OperatorStation } from "./pages/OperatorStation/OperatorStation";
import { VideoExitGuard } from "./pages/OperatorStation/VideoExitGuard";
import "./App.css";

const UiCustomizer = lazy(async () => ({
  default: (await import("./pages/UiCustomizer/UiCustomizer")).UiCustomizer,
}));

export default function App() {
  const [workspace, setWorkspace] = useState(false);
  return (
    <>
      <VideoExitGuard />
      {workspace ? (
        <div className="developer-workspace">
          <header className="developer-workspace-header">
            <strong>开发工作台</strong>
            <span>协议诊断与布局定制</span>
            <button onClick={() => setWorkspace(false)}>返回操作台 ↗</button>
          </header>
          <Suspense fallback={<p role="status">正在加载开发工作台…</p>}>
            <UiCustomizer />
          </Suspense>
        </div>
      ) : (
        <OperatorStation onDeveloper={() => setWorkspace(true)} />
      )}
    </>
  );
}
