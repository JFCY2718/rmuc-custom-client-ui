/**
 * 官方 MQTT 连接配置占位
 *
 * 具体 host/port 以后以 2026 通信协议 V1.3.1 和现场配置为准核对。
 */

export type OfficialMqttConfig = {
  host: string;
  port: number;
  clientId: string;
  username?: string;
  password?: string;
  useTls: boolean;
};

export const defaultOfficialMqttConfig: OfficialMqttConfig = {
  host: "192.168.12.1",
  port: 3333,
  clientId: "rmuc-custom-client-ui-dev",
  useTls: false,
};
