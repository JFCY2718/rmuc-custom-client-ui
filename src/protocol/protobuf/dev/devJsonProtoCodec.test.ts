import { describe, expect, it } from "vitest";
import { DevJsonProtoCodec } from "./devJsonProtoCodec";

describe("DevJsonProtoCodec", () => {
  const codec = new DevJsonProtoCodec();

  it("encode/decode 往返保持结构", () => {
    const value = {
      phase: "running",
      remainingSeconds: 254,
      economy: 1200,
      nested: { list: [1, 2, 3], flag: true },
    };

    const bytes = codec.encode("GameStatus", value);
    expect(bytes).toBeInstanceOf(Uint8Array);
    expect(codec.decode("GameStatus", bytes)).toEqual(value);
  });

  it("能编码非 ASCII 文本", () => {
    const value = { text: "英雄机器人离线" };
    expect(codec.decode("Event", codec.encode("Event", value))).toEqual(value);
  });

  it("decode 非法字节抛错，并保留原始错误作为 cause", () => {
    const garbage = new TextEncoder().encode("{ not json");

    try {
      codec.decode("GameStatus", garbage);
      expect.unreachable("decode 应当抛错");
    } catch (err) {
      expect(err).toBeInstanceOf(Error);
      expect((err as Error).message).toContain("JSON 解析失败");
      // cause 必须挂上，否则原始 SyntaxError 的位置信息会丢失
      expect((err as Error).cause).toBeInstanceOf(SyntaxError);
    }
  });
});
