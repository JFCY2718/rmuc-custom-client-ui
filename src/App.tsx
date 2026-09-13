import { useState } from "react";
import { UiCustomizer } from "./pages/UiCustomizer/UiCustomizer";
import { OperatorStation } from "./pages/OperatorStation/OperatorStation";
import "./App.css";

export default function App() {
  const [workspace, setWorkspace] = useState(false);
  return workspace ? (
    <div className="developer-workspace">
      <header className="developer-workspace-header">
        <strong>开发工作台</strong>
        <span>协议诊断与布局定制</span>
        <button onClick={() => setWorkspace(false)}>返回操作台 ↗</button>
      </header>
      <UiCustomizer />
    </div>
  ) : (
    <OperatorStation onDeveloper={() => setWorkspace(true)} />
  );
}
