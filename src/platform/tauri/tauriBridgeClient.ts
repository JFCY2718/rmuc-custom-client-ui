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

import type { NetworkBridgeStatus, NetworkBridgePlan } from "./networkBridgeTypes";
import type {
  NetworkLabGuardState,
  UdpVideoLabPlan,
  UdpPacketStats,
  MqttTcpLabPlan,
  MqttTcpLabStatus,
  LabEnvSummary,
  GatedUdpBindResult,
  GatedTcpConnectResult,
} from "./labNetworkTypes";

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

  /**
   * 获取网络桥接状态。
   */
  getNetworkBridgeStatus(): Promise<NetworkBridgeStatus>;

  /**
   * MQTT TCP 计划。
   */
  dryRunMqttTcpPlan(): Promise<NetworkBridgePlan>;

  /**
   * UDP 视频计划。
   */
  dryRunUdpVideoPlan(): Promise<NetworkBridgePlan>;

  /**
   * HEVC 解码计划。
   */
  dryRunHevcDecodePlan(): Promise<NetworkBridgePlan>;

  /**
   * 桥接事件计划。
   */
  dryRunBridgeEventPlan(): Promise<NetworkBridgePlan>;

  /**
   * 获取网络实验室门禁状态。
   */
  getNetworkLabGuardStatus(): Promise<NetworkLabGuardState>;

  /**
   * 获取 UDP 视频实验室计划。
   */
  getUdpVideoLabPlan(): Promise<UdpVideoLabPlan>;

  /**
   * 模拟 UDP 视频状态。
   */
  simulateUdpVideoStatus(): Promise<{
    socket_opened: boolean;
    dry_run_only: boolean;
    notes: string[];
  }>;

  /**
   * 模拟 UDP 数据包统计。
   */
  simulateUdpPacketStats(): Promise<UdpPacketStats>;

  /**
   * 获取 MQTT TCP 实验室计划。
   */
  getMqttTcpLabPlan(): Promise<MqttTcpLabPlan>;

  /**
   * 模拟 MQTT TCP 状态。
   */
  simulateMqttTcpStatus(): Promise<MqttTcpLabStatus>;

  /**
   * 获取实验室环境摘要。
   */
  getLabEnvSummary(): Promise<LabEnvSummary>;

  /**
   * 评估 gated UDP bind 请求。
   */
  evaluateGatedUdpBindRequest(host: string, port: number): Promise<GatedUdpBindResult>;

  /**
   * 评估 gated MQTT TCP connect 请求。
   */
  evaluateGatedMqttTcpConnectRequest(host: string, port: number): Promise<GatedTcpConnectResult>;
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

  async getNetworkBridgeStatus(): Promise<NetworkBridgeStatus> {
    return {
      ok: true,
      dry_run_only: true,
      no_network: true,
      mqtt_tcp: { transport: "mqtt-tcp", planned_port: 3333, status: "planned", dry_run: true },
      udp_video: { transport: "udp-video", planned_port: 3334, status: "planned", dry_run: true },
      hevc_decode: { transport: "hevc-decode", planned_port: 0, status: "planned", dry_run: true },
      event_channel: {
        transport: "event-channel",
        planned_port: 0,
        status: "planned",
        dry_run: true,
      },
      blocking_reasons: ["Tauri 未初始化，浏览器模式"],
      notes: ["浏览器模式不支持原生 TCP/UDP，需要 Tauri/Rust bridge"],
    };
  }

  async dryRunMqttTcpPlan(): Promise<NetworkBridgePlan> {
    return {
      ok: true,
      dry_run_only: true,
      no_network: true,
      transport: "mqtt-tcp",
      planned_port: 3333,
      blocking_reasons: ["Tauri 未初始化，浏览器模式不支持 raw TCP"],
      notes: ["需要 Tauri/Rust bridge 承载 MQTT TCP 连接"],
    };
  }

  async dryRunUdpVideoPlan(): Promise<NetworkBridgePlan> {
    return {
      ok: true,
      dry_run_only: true,
      no_network: true,
      transport: "udp-video",
      planned_port: 3334,
      blocking_reasons: ["Tauri 未初始化，浏览器模式不支持 raw UDP"],
      notes: ["需要 Tauri/Rust bridge 承载 UDP 视频流"],
    };
  }

  async dryRunHevcDecodePlan(): Promise<NetworkBridgePlan> {
    return {
      ok: true,
      dry_run_only: true,
      no_network: true,
      transport: "hevc-decode",
      planned_port: 0,
      blocking_reasons: ["HEVC 解码器未实现"],
      notes: ["当前只做规划，不执行真实解码"],
    };
  }

  async dryRunBridgeEventPlan(): Promise<NetworkBridgePlan> {
    return {
      ok: true,
      dry_run_only: true,
      no_network: true,
      transport: "event-channel",
      planned_port: 0,
      blocking_reasons: ["Tauri event channel 未实现"],
      notes: ["规划用于视频帧/状态事件传输"],
    };
  }

  async getNetworkLabGuardStatus(): Promise<NetworkLabGuardState> {
    return {
      enabled: false,
      dry_run_only: true,
      allow_udp_bind: false,
      allow_mqtt_tcp_connect: false,
      allow_hevc_decode: false,
      reason: "浏览器模式，Tauri 未初始化",
    };
  }

  async getUdpVideoLabPlan(): Promise<UdpVideoLabPlan> {
    return {
      ok: true,
      dry_run_only: true,
      socket_opened: false,
      bind_allowed: false,
      receive_allowed: false,
      planned_port: 3334,
      blocking_reasons: ["Tauri 未初始化，浏览器模式不支持 raw UDP"],
      notes: ["浏览器模式不支持 raw UDP，需要 Tauri/Rust bridge"],
    };
  }

  async simulateUdpVideoStatus() {
    return {
      socket_opened: false,
      dry_run_only: true,
      notes: ["浏览器模式，模拟状态"],
    };
  }

  async simulateUdpPacketStats(): Promise<UdpPacketStats> {
    return {
      dry_run: true,
      packets_received: 0,
      bytes_received: 0,
      packets_dropped: 0,
      avg_packet_size: 0,
      notes: ["浏览器模式，模拟统计，无真实数据"],
    };
  }

  async getMqttTcpLabPlan(): Promise<MqttTcpLabPlan> {
    return {
      ok: true,
      dry_run_only: true,
      tcp_connected: false,
      connect_allowed: false,
      planned_host: "192.168.12.1",
      planned_port: 3333,
      blocking_reasons: ["Tauri 未初始化，浏览器模式不支持 raw TCP"],
      notes: ["浏览器模式不支持 raw TCP，需要 Tauri/Rust bridge"],
    };
  }

  async simulateMqttTcpStatus(): Promise<MqttTcpLabStatus> {
    return {
      tcp_connected: false,
      connect_allowed: false,
      dry_run_only: true,
      planned_host: "192.168.12.1",
      planned_port: 3333,
      notes: ["浏览器模式，模拟状态"],
    };
  }

  async getLabEnvSummary(): Promise<LabEnvSummary> {
    return {
      env_token_present: false,
      env_token_valid: false,
      env_key: "RMUC_ALLOW_LAB_NETWORK",
      checked_at: "0",
    };
  }

  async evaluateGatedUdpBindRequest(host: string, port: number): Promise<GatedUdpBindResult> {
    return {
      ok: false,
      socket_opened: false,
      host,
      port,
      reason: "浏览器模式，Tauri 未初始化",
      blocking_reasons: ["Tauri API 不可用", "浏览器模式不支持 raw UDP"],
      warnings: ["Lab-only gate, not competition unlock"],
    };
  }

  async evaluateGatedMqttTcpConnectRequest(
    host: string,
    port: number
  ): Promise<GatedTcpConnectResult> {
    return {
      ok: false,
      tcp_connected: false,
      host,
      port,
      reason: "浏览器模式，Tauri 未初始化",
      blocking_reasons: ["Tauri API 不可用", "浏览器模式不支持 raw TCP"],
      warnings: ["Lab-only gate, not competition unlock"],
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

  async getNetworkBridgeStatus(): Promise<NetworkBridgeStatus> {
    await this.init();

    if (!this.invoke) {
      return {
        ok: true,
        dry_run_only: true,
        no_network: true,
        mqtt_tcp: { transport: "mqtt-tcp", planned_port: 3333, status: "planned", dry_run: true },
        udp_video: { transport: "udp-video", planned_port: 3334, status: "planned", dry_run: true },
        hevc_decode: {
          transport: "hevc-decode",
          planned_port: 0,
          status: "planned",
          dry_run: true,
        },
        event_channel: {
          transport: "event-channel",
          planned_port: 0,
          status: "planned",
          dry_run: true,
        },
        blocking_reasons: ["Tauri API 不可用"],
        notes: ["浏览器模式，需要 Tauri/Rust bridge"],
      };
    }

    try {
      const result = await this.invoke("get_network_bridge_status");
      return result as NetworkBridgeStatus;
    } catch (err) {
      return {
        ok: false,
        dry_run_only: true,
        no_network: true,
        mqtt_tcp: { transport: "mqtt-tcp", planned_port: 0, status: "error", dry_run: true },
        udp_video: { transport: "udp-video", planned_port: 0, status: "error", dry_run: true },
        hevc_decode: { transport: "hevc-decode", planned_port: 0, status: "error", dry_run: true },
        event_channel: {
          transport: "event-channel",
          planned_port: 0,
          status: "error",
          dry_run: true,
        },
        blocking_reasons: [`获取状态失败: ${err}`],
        notes: [],
      };
    }
  }

  async dryRunMqttTcpPlan(): Promise<NetworkBridgePlan> {
    await this.init();

    if (!this.invoke) {
      return {
        ok: true,
        dry_run_only: true,
        no_network: true,
        transport: "mqtt-tcp",
        planned_port: 3333,
        blocking_reasons: ["Tauri API 不可用"],
        notes: ["浏览器模式不支持 raw TCP"],
      };
    }

    try {
      const result = await this.invoke("dry_run_mqtt_tcp_plan");
      return result as NetworkBridgePlan;
    } catch (err) {
      return {
        ok: false,
        dry_run_only: true,
        no_network: true,
        transport: "mqtt-tcp",
        planned_port: 0,
        blocking_reasons: [`获取计划失败: ${err}`],
        notes: [],
      };
    }
  }

  async dryRunUdpVideoPlan(): Promise<NetworkBridgePlan> {
    await this.init();

    if (!this.invoke) {
      return {
        ok: true,
        dry_run_only: true,
        no_network: true,
        transport: "udp-video",
        planned_port: 3334,
        blocking_reasons: ["Tauri API 不可用"],
        notes: ["浏览器模式不支持 raw UDP"],
      };
    }

    try {
      const result = await this.invoke("dry_run_udp_video_plan");
      return result as NetworkBridgePlan;
    } catch (err) {
      return {
        ok: false,
        dry_run_only: true,
        no_network: true,
        transport: "udp-video",
        planned_port: 0,
        blocking_reasons: [`获取计划失败: ${err}`],
        notes: [],
      };
    }
  }

  async dryRunHevcDecodePlan(): Promise<NetworkBridgePlan> {
    await this.init();

    if (!this.invoke) {
      return {
        ok: true,
        dry_run_only: true,
        no_network: true,
        transport: "hevc-decode",
        planned_port: 0,
        blocking_reasons: ["HEVC 解码器未实现"],
        notes: ["当前只做规划"],
      };
    }

    try {
      const result = await this.invoke("dry_run_hevc_decode_plan");
      return result as NetworkBridgePlan;
    } catch (err) {
      return {
        ok: false,
        dry_run_only: true,
        no_network: true,
        transport: "hevc-decode",
        planned_port: 0,
        blocking_reasons: [`获取计划失败: ${err}`],
        notes: [],
      };
    }
  }

  async dryRunBridgeEventPlan(): Promise<NetworkBridgePlan> {
    await this.init();

    if (!this.invoke) {
      return {
        ok: true,
        dry_run_only: true,
        no_network: true,
        transport: "event-channel",
        planned_port: 0,
        blocking_reasons: ["Tauri event channel 未实现"],
        notes: ["规划用于视频帧/状态事件"],
      };
    }

    try {
      const result = await this.invoke("dry_run_bridge_event_plan");
      return result as NetworkBridgePlan;
    } catch (err) {
      return {
        ok: false,
        dry_run_only: true,
        no_network: true,
        transport: "event-channel",
        planned_port: 0,
        blocking_reasons: [`获取计划失败: ${err}`],
        notes: [],
      };
    }
  }

  async getNetworkLabGuardStatus(): Promise<NetworkLabGuardState> {
    await this.init();

    if (!this.invoke) {
      return {
        enabled: false,
        dry_run_only: true,
        allow_udp_bind: false,
        allow_mqtt_tcp_connect: false,
        allow_hevc_decode: false,
        reason: "Tauri API 不可用",
      };
    }

    try {
      const result = await this.invoke("get_network_lab_guard_status");
      return result as NetworkLabGuardState;
    } catch {
      return {
        enabled: false,
        dry_run_only: true,
        allow_udp_bind: false,
        allow_mqtt_tcp_connect: false,
        allow_hevc_decode: false,
        reason: "获取门禁状态失败",
      };
    }
  }

  async getUdpVideoLabPlan(): Promise<UdpVideoLabPlan> {
    await this.init();

    if (!this.invoke) {
      return {
        ok: true,
        dry_run_only: true,
        socket_opened: false,
        bind_allowed: false,
        receive_allowed: false,
        planned_port: 3334,
        blocking_reasons: ["Tauri API 不可用"],
        notes: ["浏览器模式不支持 raw UDP"],
      };
    }

    try {
      const result = await this.invoke("get_udp_video_lab_plan");
      return result as UdpVideoLabPlan;
    } catch {
      return {
        ok: false,
        dry_run_only: true,
        socket_opened: false,
        bind_allowed: false,
        receive_allowed: false,
        planned_port: 3334,
        blocking_reasons: ["获取 UDP 计划失败"],
        notes: [],
      };
    }
  }

  async simulateUdpVideoStatus() {
    await this.init();

    if (!this.invoke) {
      return {
        socket_opened: false,
        dry_run_only: true,
        notes: ["Tauri API 不可用，浏览器模式"],
      };
    }

    try {
      const result = await this.invoke("simulate_udp_video_status");
      return result as { socket_opened: boolean; dry_run_only: boolean; notes: string[] };
    } catch {
      return {
        socket_opened: false,
        dry_run_only: true,
        notes: ["模拟状态获取失败"],
      };
    }
  }

  async simulateUdpPacketStats(): Promise<UdpPacketStats> {
    await this.init();

    if (!this.invoke) {
      return {
        dry_run: true,
        packets_received: 0,
        bytes_received: 0,
        packets_dropped: 0,
        avg_packet_size: 0,
        notes: ["Tauri API 不可用，浏览器模式"],
      };
    }

    try {
      const result = await this.invoke("simulate_udp_packet_stats");
      return result as UdpPacketStats;
    } catch {
      return {
        dry_run: true,
        packets_received: 0,
        bytes_received: 0,
        packets_dropped: 0,
        avg_packet_size: 0,
        notes: ["模拟统计获取失败"],
      };
    }
  }

  async getMqttTcpLabPlan(): Promise<MqttTcpLabPlan> {
    await this.init();

    if (!this.invoke) {
      return {
        ok: true,
        dry_run_only: true,
        tcp_connected: false,
        connect_allowed: false,
        planned_host: "192.168.12.1",
        planned_port: 3333,
        blocking_reasons: ["Tauri API 不可用"],
        notes: ["浏览器模式不支持 raw TCP"],
      };
    }

    try {
      const result = await this.invoke("get_mqtt_tcp_lab_plan");
      return result as MqttTcpLabPlan;
    } catch {
      return {
        ok: false,
        dry_run_only: true,
        tcp_connected: false,
        connect_allowed: false,
        planned_host: "192.168.12.1",
        planned_port: 3333,
        blocking_reasons: ["获取 MQTT 计划失败"],
        notes: [],
      };
    }
  }

  async simulateMqttTcpStatus(): Promise<MqttTcpLabStatus> {
    await this.init();

    if (!this.invoke) {
      return {
        tcp_connected: false,
        connect_allowed: false,
        dry_run_only: true,
        planned_host: "192.168.12.1",
        planned_port: 3333,
        notes: ["Tauri API 不可用，浏览器模式"],
      };
    }

    try {
      const result = await this.invoke("simulate_mqtt_tcp_status");
      return result as MqttTcpLabStatus;
    } catch {
      return {
        tcp_connected: false,
        connect_allowed: false,
        dry_run_only: true,
        planned_host: "192.168.12.1",
        planned_port: 3333,
        notes: ["模拟状态获取失败"],
      };
    }
  }

  async getLabEnvSummary(): Promise<LabEnvSummary> {
    await this.init();

    if (!this.invoke) {
      return {
        env_token_present: false,
        env_token_valid: false,
        env_key: "RMUC_ALLOW_LAB_NETWORK",
        checked_at: "0",
      };
    }

    try {
      const result = await this.invoke("get_lab_env_summary");
      return result as LabEnvSummary;
    } catch {
      return {
        env_token_present: false,
        env_token_valid: false,
        env_key: "RMUC_ALLOW_LAB_NETWORK",
        checked_at: "0",
      };
    }
  }

  async evaluateGatedUdpBindRequest(host: string, port: number): Promise<GatedUdpBindResult> {
    await this.init();

    if (!this.invoke) {
      return {
        ok: false,
        socket_opened: false,
        host,
        port,
        reason: "Tauri API 不可用",
        blocking_reasons: ["Tauri API 不可用"],
        warnings: ["Lab-only gate"],
      };
    }

    try {
      const result = await this.invoke("evaluate_gated_udp_bind_request", {
        host,
        port,
        dryRunOnly: true, // UI 始终传 dryRunOnly=true
        operatorNote: "UI evaluation, dry-run only",
      });
      return result as GatedUdpBindResult;
    } catch {
      return {
        ok: false,
        socket_opened: false,
        host,
        port,
        reason: "评估失败",
        blocking_reasons: ["Tauri invoke 失败"],
        warnings: [],
      };
    }
  }

  async evaluateGatedMqttTcpConnectRequest(
    host: string,
    port: number
  ): Promise<GatedTcpConnectResult> {
    await this.init();

    if (!this.invoke) {
      return {
        ok: false,
        tcp_connected: false,
        host,
        port,
        reason: "Tauri API 不可用",
        blocking_reasons: ["Tauri API 不可用"],
        warnings: ["Lab-only gate"],
      };
    }

    try {
      const result = await this.invoke("evaluate_gated_mqtt_tcp_connect_request", {
        host,
        port,
        dryRunOnly: true, // UI 始终传 dryRunOnly=true
        operatorNote: "UI evaluation, dry-run only",
      });
      return result as GatedTcpConnectResult;
    } catch {
      return {
        ok: false,
        tcp_connected: false,
        host,
        port,
        reason: "评估失败",
        blocking_reasons: ["Tauri invoke 失败"],
        warnings: [],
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
