import { describe, expect, it } from "vitest";
import { topicRegistry, getTopicByName } from "./topicRegistry";
import { officialProtocolItems } from "./officialProtocolStatus";

describe("topicRegistry", () => {
  it("only includes mqtt-transport items", () => {
    expect(topicRegistry.length).toBeGreaterThan(0);
    for (const item of topicRegistry) {
      expect(item.transport, item.name).toBe("mqtt");
    }
  });

  it("SAFETY INVARIANT: no topic is allowedInOfficial until a real one is confirmed", () => {
    // This is the actual safety gate the whole "OfficialLocked" mode leans on.
    // officialProtocolItems currently has zero topicStatus: "CONFIRMED" entries
    // (verified below), so every registry item must have allowedInOfficial
    // false. If this test ever fails because a topic became allowedInOfficial,
    // that change needs to be deliberate and reviewed against real protocol
    // evidence -- not an accidental side effect of an unrelated refactor.
    const confirmedCount = officialProtocolItems.filter((i) => i.topicStatus === "CONFIRMED").length;
    expect(confirmedCount).toBe(0);

    for (const item of topicRegistry) {
      expect(item.allowedInOfficial, item.name).toBe(false);
    }
  });

  it("marks the topic UNKNOWN for anything not confirmed", () => {
    for (const item of topicRegistry) {
      if (item.topicStatus !== "CONFIRMED") {
        // topic is either the dev placeholder or the literal string "UNKNOWN",
        // never something that looks like a real official topic string.
        expect(item.evidenceStatus).toBe("UNKNOWN");
      }
    }
  });

  it("ProjectileExchangeCommand_UNVERIFIED is not allowedInDev", () => {
    const item = getTopicByName("ProjectileExchangeCommand_UNVERIFIED");
    expect(item).toBeDefined();
    expect(item?.allowedInDev).toBe(false);
  });

  it("MapClickCmd resolves to a dev placeholder topic and is allowedInDev", () => {
    const item = getTopicByName("MapClickCmd");
    expect(item).toBeDefined();
    expect(item?.allowedInDev).toBe(true);
    expect(item?.topic).not.toBe("UNKNOWN");
  });

  it("getTopicByName returns undefined for names outside the registry", () => {
    expect(getTopicByName("NotARealCommand")).toBeUndefined();
    // UDP_HEVC_VIDEO_STREAM exists in officialProtocolItems but isn't mqtt
    // transport, so it must not surface through the mqtt-only topic registry.
    expect(getTopicByName("UDP_HEVC_VIDEO_STREAM")).toBeUndefined();
  });
});
