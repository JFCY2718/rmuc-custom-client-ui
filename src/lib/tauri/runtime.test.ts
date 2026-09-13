import { afterEach, expect, it, vi } from "vitest";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { TauriMqttClient, PRESET_CONFIGS } from "./runtime";
vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));
vi.mock("@tauri-apps/api/event", () => ({ listen: vi.fn() }));
afterEach(() => {
  vi.useRealTimers();
  vi.resetAllMocks();
});
it("awaits actual CONNACK state and releases event listener on disconnect", async () => {
  vi.useFakeTimers();
  const release = vi.fn();
  vi.mocked(listen).mockResolvedValue(release);
  let ready = false;
  vi.mocked(invoke).mockImplementation(
    async (cmd) =>
      (cmd === "mqtt_get_state"
        ? { connected: ready, reconnect_count: 0, dropped_inbound: 0 }
        : undefined) as never
  );
  const client = new TauriMqttClient(PRESET_CONFIGS.Simulator);
  const promise = client.connect();
  await vi.advanceTimersByTimeAsync(300);
  expect(client.getStatus()).toBe("connecting");
  ready = true;
  await vi.advanceTimersByTimeAsync(100);
  await promise;
  expect(client.getStatus()).toBe("connected");
  await client.disconnect();
  expect(release).toHaveBeenCalledOnce();
});
it("removes listener after rejected native connect without disconnecting another owner's runtime", async () => {
  const release = vi.fn();
  vi.mocked(listen).mockResolvedValue(release);
  vi.mocked(invoke).mockRejectedValue(new Error("session exists"));
  const client = new TauriMqttClient(PRESET_CONFIGS.Simulator);
  await expect(client.connect()).rejects.toThrow("session exists");
  expect(release).toHaveBeenCalledOnce();
  expect(invoke).not.toHaveBeenCalledWith("mqtt_disconnect");
});
