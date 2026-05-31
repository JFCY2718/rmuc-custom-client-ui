/**
 * ProtoBuf 编解码占位接口
 *
 * 后续接入官方 .proto 生成物或 protobufjs 时实现真实编解码。
 */

export type ProtoMessageName =
  | "GameStatus"
  | "GlobalUnitStatus"
  | "RobotDynamicStatus"
  | "RobotPosition"
  | "Event"
  | "PenaltyInfo"
  | "MapClickInfo"
  | "MapClickCmd"
  | "RobotPerformanceSelectionCommand"
  | "DartCommand"
  | "SentryCtrlCommand"
  | "AirSupportCommand"
  | "ProjectileExchangeCommand_UNVERIFIED"
  | "RobotStaticStatus"
  | "RobotModuleStatus"
  | "RobotInjuryStat"
  | "RobotRespawnStatus"
  | "GlobalLogisticsStatus"
  | "GlobalSpecialMechanism"
  | "Buff"
  | "RadarInfoToClient"
  | "SentryStatusSync"
  | "DartSelectTargetStatusSync"
  | "SentryCtrlResult"
  | "AirSupportStatusSync"
  | "KeyboardMouseControl"
  | "CustomControl"
  | "CustomByteBlock"
  | "AssemblyCommand"
  | "TechCoreMotionStateSync"
  | "CommonCommand"
  | "HeroDeployModeEventCommand"
  | "DeployModeStatusSync"
  | "RuneActivateCommand"
  | "RuneStatusSync";

export interface ProtoCodec {
  encode(messageName: ProtoMessageName, value: unknown): Uint8Array;
  decode(messageName: ProtoMessageName, payload: Uint8Array): unknown;
}

/**
 * 占位 ProtoBuf codec
 *
 * encode / decode 均抛出错误，提示真实 codec 尚未实现。
 */
export class PlaceholderProtoCodec implements ProtoCodec {
  encode(messageName: ProtoMessageName): Uint8Array {
    throw new Error(
      `[PlaceholderProtoCodec] 真实 ProtoBuf codec 尚未实现，无法 encode: ${messageName}`
    );
  }

  decode(messageName: ProtoMessageName): unknown {
    throw new Error(
      `[PlaceholderProtoCodec] 真实 ProtoBuf codec 尚未实现，无法 decode: ${messageName}`
    );
  }
}
