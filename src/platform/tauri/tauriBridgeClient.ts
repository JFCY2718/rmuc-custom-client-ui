/**
 * Tauri Bridge Client — Tauri 桥接客户端接口
 *
 * 定义 Tauri bridge 的前端接口。
 * 提供 BrowserFallbackTauriBridgeClient 作为浏览器模式的 fallback。
 *
 * 使用安全检测，避免浏览器模式构建失败。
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

/**
 * TauriApiBridgeClient — 使用 Tauri API 的实现。
 *
 * 通过安全检测和动态 import 调用 Tauri invoke。
 * 如果 Tauri API 不可用，fallback 到 BrowserFallbackTauriBridgeClient。
 */
export class TauriApiBridgeClient implements TauriBridgeClient {
  private invoke: ((cmd: string, args?: Record<string, unknown>) => Promise<unknown>) | null = null;
  private initialized = false;

  async init(): Promise<void> {
    if (this.initialized) return;

    try {
      // 安全检测：检查是否在 Tauri 环境
      if (typeof window !== "undefined" && "__TAURI_INTERNALS__" in window) {
        const { invoke } = await import("@tauri-apps/api/core");
        this.invoke = invoke;
      }
    } catch {
      // Tauri API 不可用，保持 null
    }

    this.initialized = true;
  }

  isAvailable(): boolean {
    return this.invoke !== null;
  }

  async dryRunPing(): Promise<{ ok: boolean; message: string }> {
    await this.init();

    if (!this.invoke) {
      return {
        ok: false,
        message: "Tauri API 不可用。当前运行在浏览器模式。",
      };
    }

    try {
      const result = await this.invoke("tauri_bridge_ping");
      return result as { ok: boolean; message: string };
    } catch (err) {
      return {
        ok: false,
        message: `Tauri bridge ping 失败: ${err}`,
      };
    }
  }

  async getNetworkPlan(): Promise<{ ok: boolean; transport: string; notes: string[] }> {
    await this.init();

    if (!this.invoke) {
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

    try {
      const result = await this.invoke("get_bridge_network_plan");
      return result as { ok: boolean; transport: string; notes: string[] };
    } catch (err) {
      return {
        ok: false,
        transport: "unknown",
        notes: [`获取网络计划失败: ${err}`],
      };
    }
  }
}

/**
 * 创建 Tauri bridge 客户端。
 *
 * 自动检测环境，选择合适的实现。
 */
export function createTauriBridgeClient(): TauriBridgeClient {
  // 安全检测：检查是否在 Tauri 环境
  if (typeof window !== "undefined" && "__TAURI_INTERNALS__" in window) {
    return new TauriApiBridgeClient();
  }

  return new BrowserFallbackTauriBridgeClient();
}
