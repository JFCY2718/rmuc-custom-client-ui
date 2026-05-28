/**
 * Dev-only normalized message types
 *
 * ⚠️ DEV ONLY：这些类型定义了 dev-only protobuf 链路中
 * normalizer 输出的标准化结构，供 officialMessageMapper 使用。
 *
 * 这不是官方协议 schema，不代表真实的 RoboMaster 通信协议字段定义。
 * 字段名称和结构仅用于本地开发验证。
 */

/** GameStatus normalized 输出 */
export type DevGameStatusMsg = {
  phase?: string;
  remainingSeconds?: number;
  economy?: number;
};

/** GlobalUnitStatus normalized 输出 */
export type DevGlobalUnitStatusMsg = {
  teamSide?: string;
  economy?: number;
  baseHp?: number;
  baseMaxHp?: number;
  baseShieldHp?: number;
  outpostHp?: number;
  outpostMaxHp?: number;
  aerialStatus?: string;
  remainingFlightSeconds?: number;
  supportCount?: number;
  maxSupportCount?: number;
  robotHealth?: number[];
  robotBullets?: number[];
  totalDamageAlly?: number;
  totalDamageEnemy?: number;
};

/** RobotDynamicStatus normalized 输出 */
export type DevRobotDynamicStatusMsg = {
  robotId?: string;
  hp?: number;
  maxHp?: number;
  heat?: number;
  heatLimit?: number;
  energy?: number;
  ammo?: number;
  online?: boolean;
};

/** RobotPosition normalized 输出 */
export type DevRobotPositionMsg = {
  robotId?: string;
  x?: number;
  y?: number;
  yaw?: number;
};

/** Event normalized 输出 */
export type DevEventMsg = {
  level?: string;
  text?: string;
};

/** PenaltyInfo normalized 输出 */
export type DevPenaltyInfoMsg = {
  level?: string;
  text?: string;
};

/** MapClickInfo normalized 输出 */
export type DevMapClickInfoMsg = {
  level?: string;
  text?: string;
};

/** RobotStaticStatus normalized 输出 */
export type DevRobotStaticStatusMsg = {
  robotId?: string;
  connectionState?: number;
  fieldState?: number;
  aliveState?: number;
  robotType?: number;
  level?: number;
  maxHealth?: number;
  maxHeat?: number;
  heatCooldownRate?: number;
};

/** RobotModuleStatus normalized 输出 */
export type DevRobotModuleStatusMsg = {
  level?: string;
  text?: string;
};

/** RobotInjuryStat normalized 输出 */
export type DevRobotInjuryStatMsg = {
  level?: string;
  text?: string;
};

/** RobotRespawnStatus normalized 输出 */
export type DevRobotRespawnStatusMsg = {
  level?: string;
  text?: string;
};

/** GlobalLogisticsStatus normalized 输出 */
export type DevGlobalLogisticsStatusMsg = {
  economy?: number;
  techLevel?: number;
  encryptionLevel?: number;
};

/** GlobalSpecialMechanism normalized 输出 */
export type DevGlobalSpecialMechanismMsg = {
  level?: string;
  text?: string;
};
