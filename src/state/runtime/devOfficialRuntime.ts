/**
 * Dev Official Runtime — 开发态单例
 *
 * ⚠️ DEV ONLY：缓存 createDevOfficialAdapter 的结果，
 * 供 useGameState、ProtocolDebugPanel、CommandDispatcher 共享使用。
 * 不可用于比赛。
 *
 * 支持 codecMode 切换：json / protobuf-dev。
 * 切换 codecMode 时会 reset runtime 并重建 adapter。
 */

import {
  createDevOfficialAdapter,
  type DevCodecMode,
} from "../../adapters/official/dev/createDevOfficialAdapter";
import type { OfficialMqttProtoAdapter } from "../../adapters/official/officialMqttProtoAdapter";
import type { FakeMqttClient } from "../../protocol/mqtt/dev/fakeMqttClient";
import type { ProtoCodec } from "../../protocol/protobuf/protoCodec";

type DevOfficialRuntime = {
  adapter: OfficialMqttProtoAdapter;
  fakeMqttClient: FakeMqttClient;
  codec: ProtoCodec;
  codecMode: DevCodecMode;
};

let cached: DevOfficialRuntime | null = null;
let currentCodecMode: DevCodecMode = "json";

/**
 * 获取 dev official runtime 单例。
 * 如果 codecMode 与当前缓存的不同，会 reset 并重建。
 */
export function getDevOfficialRuntime(
  options?: { codecMode?: DevCodecMode }
): DevOfficialRuntime {
  const requestedMode = options?.codecMode ?? currentCodecMode;

  if (cached && cached.codecMode !== requestedMode) {
    resetDevOfficialRuntime();
  }

  if (!cached) {
    currentCodecMode = requestedMode;
    cached = createDevOfficialAdapter(requestedMode);
  }
  return cached;
}

/**
 * 获取当前 codec mode。
 */
export function getDevOfficialCodecMode(): DevCodecMode {
  return currentCodecMode;
}

/**
 * 设置 codec mode。下次 getDevOfficialRuntime() 调用时会使用新模式。
 * 如果 runtime 已缓存且模式不同，会自动 reset。
 */
export function setDevOfficialCodecMode(mode: DevCodecMode): void {
  if (mode !== currentCodecMode) {
    currentCodecMode = mode;
    if (cached) {
      resetDevOfficialRuntime();
    }
  }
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
