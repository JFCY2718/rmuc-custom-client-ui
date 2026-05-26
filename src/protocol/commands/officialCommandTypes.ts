/**
 * 官方命令类型占位
 *
 * 命令名称来源于 RMUC 2026 通信协议 V1.3.1 及自定义客户端资料推测。
 * 其中 ProjectileExchangeCommand_UNVERIFIED 需要后续根据 2026 通信协议 V1.3.1 核对，
 * 不得直接用于正式发送。
 */

export type OfficialCommandType =
  | "RobotPerformanceSelectionCommand"
  | "ProjectileExchangeCommand_UNVERIFIED"
  | "AirSupportCommand"
  | "DartCommand"
  | "SentryCtrlCommand"
  | "MapClickCmd";

export type OfficialCommandEnvelope = {
  id: string;
  type: OfficialCommandType;
  topic: string;
  payload: Record<string, unknown>;
  createdAt: number;
};
