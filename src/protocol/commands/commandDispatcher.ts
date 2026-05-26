/**
 * 命令调度器（本地模拟）
 *
 * 接收 CommandIntent，经映射和频率限制后返回 OfficialCommandEnvelope。
 * 当前只做本地模拟，不发送真实 MQTT。
 */

import type { CommandIntent } from "../../commands/commandIntent";
import { mapIntentToEnvelope } from "./commandMapping";
import type { OfficialCommandEnvelope } from "./officialCommandTypes";
import { RateLimiter } from "./rateLimiter";

const DEFAULT_RATE_LIMIT_MS = 300;

export type DispatchResult = {
  ok: boolean;
  reason?: string;
  envelope?: OfficialCommandEnvelope;
};

export class CommandDispatcher {
  private limiter = new RateLimiter();

  async dispatch(intent: CommandIntent): Promise<DispatchResult> {
    const mapping = mapIntentToEnvelope(intent);
    if (!mapping.ok) {
      return { ok: false, reason: mapping.reason };
    }

    const { envelope } = mapping;

    // 同一 type 频率限制
    if (!this.limiter.canSend(envelope.type, DEFAULT_RATE_LIMIT_MS)) {
      return { ok: false, reason: `命令 ${envelope.type} 频率限制，请稍后再试` };
    }

    this.limiter.markSent(envelope.type);

    // 本地模拟，不发 MQTT
    console.debug("[CommandDispatcher] 本地模拟调度", envelope);

    return { ok: true, envelope };
  }
}
