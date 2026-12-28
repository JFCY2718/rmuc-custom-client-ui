import test from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { listenForTest } from "../scripts/test/loopback.mjs";

function scriptedServer(ports) {
  const server = new EventEmitter();
  let port;
  server.listen = (number, host) => {
    assert.equal(host, "127.0.0.1");
    assert.equal(number, 0);
    assert.equal(port, undefined);
    port = ports.shift();
    assert.ok(port);
    queueMicrotask(() => server.emit("listening"));
  };
  server.address = () => ({ port });
  server.close = (done) => {
    port = undefined;
    done();
  };
  return server;
}

test("loopback allocation releases Fetch-blocked, reserved and sibling ports before retrying", async () => {
  const server = scriptedServer([80, 2049, 6000, 6667, 10080, 3333, 20012, 21072]);
  assert.equal(await listenForTest(server, 20012), 21072);
  assert.equal(server.address().port, 21072);
});

test("loopback allocation fails boundedly and releases the last unusable port", async () => {
  const server = scriptedServer(Array(32).fill(6000));
  await assert.rejects(listenForTest(server), /No available loopback/);
  assert.equal(server.address().port, undefined);
});
