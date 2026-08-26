/**
 * DevJsonProtoCodec — 开发调试用 JSON 编解码器
 *
 * ⚠️ DEV ONLY：这是开发调试用 JSON codec，不是真实 ProtoBuf。
 * encode 将 JS 对象序列化为 JSON UTF-8 字节；
 * decode 将 JSON UTF-8 字节反序列化为 JS 对象。
 * 真实比赛必须使用官方 .proto 定义的 ProtoBuf 编解码。
 */

import type { ProtoCodec, ProtoMessageName } from "../protoCodec";

const encoder = new TextEncoder();
const decoder = new TextDecoder();

export class DevJsonProtoCodec implements ProtoCodec {
  encode(_messageName: ProtoMessageName, value: unknown): Uint8Array {
    return encoder.encode(JSON.stringify(value));
  }

  decode(_messageName: ProtoMessageName, payload: Uint8Array): unknown {
    const text = decoder.decode(payload);
    try {
      return JSON.parse(text);
    } catch (err) {
      throw new Error(
        `[DevJsonProtoCodec] JSON 解析失败: ${err instanceof Error ? err.message : String(err)}`,
        { cause: err }
      );
    }
  }
}
