import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import dgram from "node:dgram";
import { createHash } from "node:crypto";
import { once } from "node:events";
import {
  accessUnits,
  packetize,
  sendVideo,
  VIDEO_TARGET,
  MAX_FRAME_BYTES,
} from "./video-sender.mjs";
const fixture = readFileSync(new URL("fixtures/color-bars.hevc", import.meta.url));
test("AUD parsing matches the twelve-frame Python fixture and retains original bytes", () => {
  const units = accessUnits(fixture);
  assert.equal(units.length, 12);
  assert.deepEqual(Buffer.concat(units), fixture);
  assert.equal(units[0].buffer, fixture.buffer);
  for (const bad of [Buffer.alloc(0), Buffer.from("not hevc"), Buffer.from([1, 0, 0, 1, 70, 1])])
    assert.throws(() => accessUnits(bad));
});
test("bundled arena stream is the decoded 1080p60 reference and each access unit survives packetization", () => {
  const data = readFileSync(new URL("fixtures/arena27.hevc", import.meta.url));
  const record = JSON.parse(
    readFileSync(new URL("fixtures/arena27.json", import.meta.url), "utf8")
  );
  assert.equal(createHash("sha256").update(data).digest("hex"), record.sha256);
  assert.equal(data.length, record.bytes);
  assert.equal(record.fullDecodePassed, true);
  assert.deepEqual(
    [record.frames, record.fps, record.width, record.height, record.bFrames],
    [600, 60, 1920, 1080, 0]
  );
  const units = accessUnits(data);
  assert.equal(units.length, record.frames);
  assert.equal(Math.max(...units.map((u) => u.length)), record.maxAccessUnitBytes);
  assert.deepEqual(Buffer.concat(units), data);
  for (const [index, unit] of units.entries()) {
    const bytes = Buffer.concat([...packetize(index, unit)].map((p) => p.subarray(8)));
    assert.deepEqual(bytes, unit);
  }
});
test("UDP packets use the official BE header, exact 1392-byte shards and wrapped sequence", () => {
  const unit = Buffer.from(Array.from({ length: 3072 }, (_, i) => i & 255));
  const packets = [...packetize(65536, unit)];
  assert.deepEqual(Buffer.concat(packets.map((p) => p.subarray(8))), unit);
  packets.forEach((p, i) => {
    assert.equal(p.readUInt16BE(0), 0);
    assert.equal(p.readUInt16BE(2), i);
    assert.equal(p.readUInt32BE(4), unit.length);
    assert.ok(p.length <= 1400);
  });
  assert.throws(() => [...packetize(0, Buffer.alloc(0))]);
  assert.throws(() => [...packetize(0, Buffer.alloc(MAX_FRAME_BYTES + 1))]);
});
test("monotonic 60fps pacing never bursts to catch up after a stall", async () => {
  let clock = 0;
  const times = [],
    targets = [];
  const result = await sendVideo([Buffer.from([1])], {
    loops: 5,
    fps: 60,
    now: () => clock,
    wait: async (ms) => {
      clock += ms;
    },
    send: async (_packet, target) => {
      times.push(clock);
      targets.push(target);
      if (times.length === 2) clock += 100;
    },
  });
  assert.equal(result.frames, 5);
  assert.deepEqual(times, [
    0,
    1000 / 60,
    1000 / 60 + 100,
    1000 / 60 + 100 + 1000 / 60,
    1000 / 60 + 100 + 2000 / 60,
  ]);
  assert.ok(targets.every((target) => target === VIDEO_TARGET));
  assert.deepEqual(VIDEO_TARGET, { host: "127.0.0.1", port: 3334 });
});
test("duration and abort stop transmission without sending to a real video receiver", async () => {
  let clock = 0;
  const result = await sendVideo([Buffer.from([1])], {
    loops: 100,
    fps: 10,
    duration: 0.25,
    now: () => clock,
    wait: async (ms) => {
      clock += ms;
    },
    send: async () => {},
  });
  assert.equal(result.frames, 3);
  const controller = new AbortController();
  let count = 0;
  const aborted = await sendVideo([Buffer.from([1])], {
    loops: 100,
    signal: controller.signal,
    send: async () => {
      count++;
      controller.abort();
    },
  });
  assert.equal(count, 1);
  assert.equal(aborted.packets, 1);
  for (const options of [{ fps: 0 }, { fps: 61 }, { loops: 0 }, { duration: -1 }])
    await assert.rejects(sendVideo([Buffer.from([1])], { ...options, send: async () => {} }));
});
test(
  "production packetizer sends and reconstructs real UDP on an ephemeral loopback test port",
  { timeout: 3000 },
  async () => {
    const receiver = dgram.createSocket("udp4"),
      sender = dgram.createSocket("udp4");
    const packets = [];
    receiver.on("message", (packet) => packets.push(packet));
    receiver.bind(0, "127.0.0.1");
    await once(receiver, "listening");
    assert.notEqual(receiver.address().port, 3334);
    const unit = accessUnits(fixture)[0],
      expected = Math.ceil(unit.length / 1392);
    const received = new Promise((resolve) =>
      receiver.on("message", () => {
        if (packets.length === expected) resolve();
      })
    );
    try {
      await sendVideo([unit], {
        send: (packet) =>
          new Promise((resolve, reject) =>
            sender.send(packet, receiver.address().port, "127.0.0.1", (error) =>
              error ? reject(error) : resolve()
            )
          ),
      });
      await received;
      packets.sort((a, b) => a.readUInt16BE(2) - b.readUInt16BE(2));
      assert.deepEqual(Buffer.concat(packets.map((packet) => packet.subarray(8))), unit);
    } finally {
      sender.close();
      receiver.close();
    }
  }
);
