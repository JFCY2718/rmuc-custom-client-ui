import { invoke, isTauri } from "@tauri-apps/api/core";

function preventReload(event: KeyboardEvent) {
  const refresh = event.key === "F5" || event.code === "F5";
  const shortcut =
    (event.ctrlKey || event.metaKey) && (event.code === "KeyR" || event.key.toLowerCase() === "r");
  if (refresh || shortcut) event.preventDefault();
}

function preventPageMenu(event: MouseEvent) {
  const target = event.target;
  if (
    target instanceof HTMLElement &&
    (target.isContentEditable || target.closest("input, textarea"))
  )
    return;
  // Keep the native editing menu, but remove the page-level Reload action.
  event.preventDefault();
}

async function releasePrevious(command: "udp_video_stop" | "mqtt_disconnect") {
  try {
    await invoke<void>(command);
  } catch (error) {
    // A missing bridge must not prevent access to offline training or local files.
    console.warn("桌面会话清理失败", command, error);
  }
}

/** One main WebView owns the app's native receivers. A reload replaces its JS
 * context without unmounting React. Await both releases here so a delayed stop
 * from a dying document cannot disconnect an already-started training session.
 */
export async function prepareTerminalDocument(production = import.meta.env.PROD) {
  if (!isTauri() || window !== window.top) return;
  if (production) {
    window.addEventListener("keydown", preventReload, true);
    window.addEventListener("contextmenu", preventPageMenu, true);
  }
  await Promise.all([releasePrevious("udp_video_stop"), releasePrevious("mqtt_disconnect")]);
  if (production)
    return () => {
      window.removeEventListener("keydown", preventReload, true);
      window.removeEventListener("contextmenu", preventPageMenu, true);
    };
}
