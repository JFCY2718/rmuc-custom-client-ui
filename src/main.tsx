import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.tsx";
import { prepareTerminalDocument } from "./platform/tauri/terminalDocument";

// Run exactly once per document, before React effects can start a new session.
void prepareTerminalDocument().then(() => {
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <App />
    </StrictMode>
  );
});
