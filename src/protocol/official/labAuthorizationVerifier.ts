/**
 * Lab Authorization Verifier — v5.4.0
 *
 * 验证用户提供的授权语句。
 * 只做字符串验证，不执行任何网络操作。
 *
 * 当前默认必须返回 canConnectOfficial=false。
 * 当前默认必须返回 canOpenNetworkSockets=false。
 * 当前默认必须返回 canUseInCompetition=false。
 */

export interface LabAuthorizationVerification {
  version: "v5.4.0";
  authorizationProvided: boolean;
  authorizationText: string;
  authorizationTimestamp: string;
  authorizationValid: boolean;
  canProceedToLabExecution: boolean;
  canConnectOfficial: false;
  canOpenNetworkSockets: false;
  canUseInCompetition: false;
  officialLocked: true;
  labVerified: false;
  blockers: string[];
  warnings: string[];
}

const REQUIRED_AUTHORIZATION_PHRASE = "我确认当前处于授权实验室环境";

/**
 * 验证授权语句。
 *
 * 只做字符串匹配，不执行网络操作。
 * 返回验证结果，不触发任何真实连接。
 */
export function verifyLabAuthorization(
  authorizationText: string
): LabAuthorizationVerification {
  const blockers: string[] = [];
  const warnings: string[] = [];

  const authorizationValid = authorizationText.includes(REQUIRED_AUTHORIZATION_PHRASE);

  if (!authorizationValid) {
    blockers.push("authorization text does not contain required phrase");
  }

  // 即使授权有效，仍需检查其他条件
  blockers.push("real MQTT connect lab-unverified");
  blockers.push("real UDP receive lab-unverified");
  blockers.push("real HEVC decode not attempted");
  blockers.push("official standalone .proto not found");

  warnings.push("authorization only enables lab execution path");
  warnings.push("real network requires manual trigger by user");
  warnings.push("publish not allowed");
  warnings.push("HEVC decode not allowed");
  warnings.push("competition use not allowed");
  warnings.push("6001 = SOURCE_UNKNOWN, not official port");

  const canProceedToLabExecution = authorizationValid && blockers.length <= 3; // 允许 lab-unverified blockers

  return {
    version: "v5.4.0",
    authorizationProvided: authorizationText.length > 0,
    authorizationText,
    authorizationTimestamp: new Date().toISOString(),
    authorizationValid,
    canProceedToLabExecution,
    canConnectOfficial: false,
    canOpenNetworkSockets: false,
    canUseInCompetition: false,
    officialLocked: true,
    labVerified: false,
    blockers,
    warnings,
  };
}
