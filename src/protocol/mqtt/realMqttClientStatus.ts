/**
 * 真实 MQTT Client 状态评估
 *
 * 评估当前环境对真实 MQTT client 的支持情况。
 * 当前状态：lab-disabled，不连接网络。
 *
 * 真实 MQTT client 只能处于 lab-only scaffold / disabled-by-default 状态。
 */

export type RealMqttClientSupportStatus =
  | "NOT_INSTALLED"
  | "INSTALLED_DISABLED"
  | "BROWSER_WS_ONLY"
  | "NODE_OR_TAURI_REQUIRED"
  | "LAB_READY_DISABLED";

export type RealMqttClientEvaluation = {
  libraryName: string;
  installed: boolean;
  browserSupported: boolean;
  rawTcpSupportedInBrowser: boolean;
  websocketRequiredInBrowser: boolean;
  recommendedTransport: "websocket" | "node-tcp" | "tauri-bridge" | "unknown";
  status: RealMqttClientSupportStatus;
  notes: string;
};

/**
 * 默认 MQTT client 评估。
 *
 * 当前状态：
 * - mqtt.js 未安装
 * - 浏览器不支持原生 TCP
 * - 浏览器需要 WebSocket
 * - 推荐 transport 为 tauri-bridge 或 unknown
 * - status 不得是 READY_FOR_COMPETITION
 */
export const defaultMqttClientEvaluation: RealMqttClientEvaluation = {
  libraryName: "mqtt.js",
  installed: false,
  browserSupported: true,
  rawTcpSupportedInBrowser: false,
  websocketRequiredInBrowser: true,
  recommendedTransport: "tauri-bridge",
  status: "NOT_INSTALLED",
  notes:
    "mqtt.js 未安装。浏览器端需要 WebSocket 连接，但官方 broker (192.168.12.1:3333) 是否支持 WebSocket 未确认。" +
    "当前推荐 Tauri bridge 方案，或等待确认 WebSocket 支持后直接在浏览器端使用。",
};

/**
 * 获取当前 MQTT client 评估。
 */
export function getMqttClientEvaluation(): RealMqttClientEvaluation {
  return { ...defaultMqttClientEvaluation };
}
