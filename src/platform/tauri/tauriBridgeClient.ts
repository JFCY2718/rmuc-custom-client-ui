/**
 * Tauri Bridge Client — Tauri 桥接客户端接口
 *
 * 定义 Tauri bridge 的前端接口。
 * 提供 BrowserFallbackTauriBridgeClient 作为浏览器模式的 fallback。
 *
 * 不要直接 import @tauri-apps/api，避免未安装时报错。
 *
 * 这是 bridge scaffold，不是真实 Tauri backend。
 */

export interface TauriBridgeClient {
  /**
   * 检查 Tauri bridge 是否可用。
   */
  isAvailable(): boolean;

  /**
   * Dry-run ping，不连接网络。
   */
  dryRunPing(): Promise<{ ok: boolean; message: string }>;

  /**
   * 获取网络计划。
   */
  getNetworkPlan(): Promise<{ ok: boolean; transport: string; notes: string[] }>;
}

/**
 * BrowserFallbackTauriBridgeClient — 浏览器模式的 fallback 实现。
 *
 * isAvailable=false
 * dryRunPing 返回 ok=false，说明 Tauri 未初始化
 * getNetworkPlan 返回推荐使用 Tauri/Rust bridge 承载 raw TCP/UDP
 */
export class BrowserFallbackTauriBridgeClient implements TauriBridgeClient {
  isAvailable(): boolean {
    return false;
  }

  async dryRunPing(): Promise<{ ok: boolean; message: string }> {
    return {
      ok: false,
      message:
        "Tauri 未初始化。当前运行在浏览器模式，无法使用 Tauri bridge。" +
        "请先初始化 Tauri 项目并实现 Rust 后端命令。",
    };
  }

  async getNetworkPlan(): Promise<{ ok: boolean; transport: string; notes: string[] }> {
    return {
      ok: true,
      transport: "tauri-bridge",
      notes: [
        "浏览器模式不支持原生 TCP/UDP 连接",
        "推荐使用 Tauri/Rust bridge 承载 raw TCP (MQTT) 和 UDP (HEVC) 连接",
        "Tauri bridge 需要初始化 src-tauri/ 并实现 Rust 后端命令",
        "当前 Tauri 未初始化，此为规划建议",
      ],
    };
  }
}
