/**
 * Dev Official Runtime — 开发态单例
 *
 * ⚠️ DEV ONLY：缓存 createDevOfficialAdapter 的结果，
 * 供 useGameState、ProtocolDebugPanel、CommandDispatcher 共享使用。
 * 不可用于比赛。
 */

import { createDevOfficialAdapter } from "../../adapters/official/dev/createDevOfficialAdapter";
import type { OfficialMqttProtoAdapter } from "../../adapters/official/officialMqttProtoAdapter";
import type { FakeMqttClient } from "../../protocol/mqtt/dev/fakeMqttClient";
import type { DevJsonProtoCodec } from "../../protocol/protobuf/dev/devJsonProtoCodec";

type DevOfficialRuntime = {
  adapter: OfficialMqttProtoAdapter;
  fakeMqttClient: FakeMqttClient;
  codec: DevJsonProtoCodec;
};

let cached: DevOfficialRuntime | null = null;

/**
 * 获取 dev official runtime 单例。
 * 首次调用时创建，后续返回缓存实例。
 */
export function getDevOfficialRuntime(): DevOfficialRuntime {
  if (!cached) {
    cached = createDevOfficialAdapter();
  }
  return cached;
}

/**
 * 重置 dev official runtime。
 * 断开连接并清除缓存，下次 getDevOfficialRuntime() 会创建新实例。
 */
export function resetDevOfficialRuntime(): void {
  if (cached) {
    cached.adapter.disconnect().catch(() => {});
    cached = null;
  }
}
