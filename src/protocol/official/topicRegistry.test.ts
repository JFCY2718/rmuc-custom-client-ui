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

  it("SAFETY INVARIANT: allowedInOfficial is false regardless of topicStatus", () => {
    // This is the actual safety gate the whole "OfficialLocked" mode leans on.
    // As of V2.0.0 evidence (see officialProtocolStatus.ts header), 36 topics
    // are topicStatus CONFIRMED -- but knowing the topic string is not the same
    // as it being safe to publish for real: proto field correctness, mapper
    // correctness, and rate limits are separate, still-unconfirmed work. If
    // this test ever fails because a topic became allowedInOfficial, that
    // change needs to be deliberate and reviewed against real protocol
    // evidence for ALL of those, not just the topic name.
    const confirmedCount = officialProtocolItems.filter(
      (i) => i.topicStatus === "CONFIRMED"
    ).length;
    expect(confirmedCount).toBeGreaterThan(0); // documents that confirmation has happened

    for (const item of topicRegistry) {
      expect(item.allowedInOfficial, item.name).toBe(false);
    }
  });

  it("confirmed topics resolve to the message name itself; everything else stays UNKNOWN-or-dev-placeholder", () => {
    for (const item of topicRegistry) {
      if (item.topicStatus === "CONFIRMED") {
        // V2.0.0 §2 body text + Appendix III sample code: topic == message name.
        expect(item.topic, item.name).toBe(item.name);
        expect(item.evidenceStatus, item.name).toBe("CONFIRMED");
      } else {
        expect(item.evidenceStatus, item.name).toBe("UNKNOWN");
      }
    }
  });

  it("QoS is 1 for every message (official table 2-1)", () => {
    for (const item of topicRegistry) {
      expect(item.qos, item.name).toBe(1);
    }
  });

  it("ProjectileExchangeCommand_UNVERIFIED is not in the official V2.0.0 command table: stays UNVERIFIED, not allowedInDev", () => {
    const item = getTopicByName("ProjectileExchangeCommand_UNVERIFIED");
    expect(item).toBeDefined();
    expect(item?.topicStatus).toBe("UNVERIFIED");
    // Not "UNKNOWN" here: DEV_TOPIC_MAP still has a (non-empty) dev placeholder
    // string for this name, and topic falls back to that when not confirmed.
    expect(item?.topic).toBe("TODO_UNVERIFIED/ProjectileExchangeCommand");
    expect(item?.allowedInDev).toBe(false);
  });

  it("MapClickCmd is confirmed: topic is the message name, frequency matches the official table", () => {
    const item = getTopicByName("MapClickCmd");
    expect(item).toBeDefined();
    expect(item?.topicStatus).toBe("CONFIRMED");
    expect(item?.topic).toBe("MapClickCmd");
    expect(item?.allowedInDev).toBe(true);
    expect(item?.allowedInOfficial).toBe(false);
    expect(item?.frequency).toContain("1.3.1 选手端下发数据");
  });

  it("RobotDynamicStatus frequency matches the official 10Hz entry", () => {
    expect(getTopicByName("RobotDynamicStatus")?.frequency).toBe("10Hz");
  });

  it("getTopicByName returns undefined for names outside the registry", () => {
    expect(getTopicByName("NotARealCommand")).toBeUndefined();
    // UDP_HEVC_VIDEO_STREAM exists in officialProtocolItems but isn't mqtt
    // transport, so it must not surface through the mqtt-only topic registry.
    expect(getTopicByName("UDP_HEVC_VIDEO_STREAM")).toBeUndefined();
  });
});
