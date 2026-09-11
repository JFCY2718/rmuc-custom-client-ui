/**
 * 命令调度器
 *
 * 接收 CommandIntent，经映射和频率限制后返回 OfficialCommandEnvelope。
 * 当前只做本地模拟，不发送真实 MQTT。
 * 可选注入 publish/encode 依赖用于 dev 本地 publish 模拟。
 *
 * v2.8 扩展：
 * - 支持 dev protobuf binary publish（通过 devCommandPayloadNormalizer）
 * - ProjectileExchangeCommand_UNVERIFIED 禁止 publish
 *
 * v2.9 扩展：
 * - 使用 ratePolicy 获取默认间隔
 * - 检查 topic allowedInOfficial
 */

import type { CommandIntent } from "../../commands/commandIntent";
import { mapIntentToEnvelope } from "./commandMapping";
import type { OfficialCommandEnvelope } from "./officialCommandTypes";
import { devNormalizeCommandPayload } from "./devCommandPayloadNormalizer";
import { RateLimiter } from "./rateLimiter";
import { getRateLimitForCommand } from "../official/ratePolicy";
import { getTopicByName } from "../official/topicRegistry";

export type DispatchResult = {
  ok: boolean;
  reason?: string;
  envelope?: OfficialCommandEnvelope;
};

export class CommandDispatcher {
  private limiter = new RateLimiter();
  private publish?: (topic: string, payload: Uint8Array) => Promise<void>;
  private encode?: (messageName: string, value: unknown) => Uint8Array;

  /**
   * 可选注入 publish/encode 依赖。
   * 如果提供，dispatch 成功后会调用 publish(envelope.topic, encodedPayload)。
   * 如果未提供，保持本地模拟行为。
   */
  constructor(params?: {
    publish?: (topic: string, payload: Uint8Array) => Promise<void>;
    encode?: (messageName: string, value: unknown) => Uint8Array;
  }) {
    this.publish = params?.publish;
    this.encode = params?.encode;
  }

  async dispatch(
    intent: CommandIntent,
    mode: "mock" | "dev_official" | "official_locked" = "mock"
  ): Promise<DispatchResult> {
    const mapping = mapIntentToEnvelope(intent);
    if (!mapping.ok) {
      return { ok: false, reason: mapping.reason };
    }

    const { envelope } = mapping;

    // ProjectileExchangeCommand_UNVERIFIED 禁止 publish
    if (envelope.type === "ProjectileExchangeCommand_UNVERIFIED") {
      return { ok: false, reason: "ProjectileExchangeCommand_UNVERIFIED 未核对，禁止 publish" };
    }

    // official_locked 模式下不得发送
    if (mode === "official_locked") {
      return { ok: false, reason: "official_locked 模式下不得发送命令" };
    }

    // 使用 ratePolicy 获取频率限制
    const rateLimitMs = getRateLimitForCommand(envelope.type);
    if (!this.limiter.canSend(envelope.type, rateLimitMs)) {
      return { ok: false, reason: `命令 ${envelope.type} 频率限制，请稍后再试` };
    }

    this.limiter.markSent(envelope.type);

    // 检查 topic 是否允许 official (dev_official 模式下跳过此检查)
    const topicItem = getTopicByName(envelope.type);
    if (topicItem && !topicItem.allowedInOfficial && mode !== "dev_official") {
      return {
        ok: false,
        reason: `命令 ${envelope.type} 的 topic 未确认，不允许 official publish`,
      };
    }

    // 如果注入了 publish/encode，尝试发送
    if (this.publish && this.encode) {
      try {
        const normalizedPayload = devNormalizeCommandPayload(envelope);
        if (!normalizedPayload) {
          return { ok: false, reason: `命令 ${envelope.type} payload 无法 normalize` };
        }
        const payload = this.encode(envelope.type, normalizedPayload);
        await this.publish(envelope.topic, payload);
        console.debug(
          "[CommandDispatcher] 已 publish 到 topic",
          envelope.topic,
          "bytes:",
          payload.length
        );
      } catch (err) {
        console.debug("[CommandDispatcher] publish 失败，降级为本地模拟", err);
      }
    } else {
      console.debug("[CommandDispatcher] 本地模拟调度", envelope);
    }

    return { ok: true, envelope };
  }
}
