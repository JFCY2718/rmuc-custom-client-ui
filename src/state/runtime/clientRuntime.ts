/**
 * Client Runtime 类型定义
 *
 * 定义客户端运行时模式和状态。
 * official_locked 模式默认禁止真实连接。
 */

export type ClientDataSourceMode =
  | "mock"
  | "dev_official"
  | "official_locked";

export type ClientRuntimeState = {
  mode: ClientDataSourceMode;
  officialConnectionAllowed: boolean;
  reason: string;
};

export const DEFAULT_RUNTIME_STATE: ClientRuntimeState = {
  mode: "mock",
  officialConnectionAllowed: false,
  reason: "official topic/proto/mapper not confirmed",
};

export const MODE_LABELS: Record<ClientDataSourceMode, string> = {
  mock: "Mock 模式",
  dev_official: "DevOfficial 调试模式",
  official_locked: "Official 锁定模式",
};

export const MODE_DESCRIPTIONS: Record<ClientDataSourceMode, string> = {
  mock: "使用 Mock 数据生成器，模拟比赛动态数据。",
  dev_official: "使用 FakeMqttClient + DevJsonProtoCodec，可注入消息调试协议链路。",
  official_locked: "真实官方连接未启用：topic/proto/mapper 未确认。当前不连接任何服务器。",
};
