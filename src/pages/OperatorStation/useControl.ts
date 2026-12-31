import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type RefObject,
} from "react";
import { createDriveInput } from "../../protocol/season27/driveInput";
import type { ControlSession } from "../../state/live/controlSession";
import { FRESH_FRAME_MS } from "../../platform/tauri/video/hevcDecoder";
import type { VideoController } from "./stationModel";

const idle = { status: undefined, problem: "" };
const noStore = () => () => {};
const readIdle = () => idle;
type MatchVision = "camera" | "external";
type DriveCapture = ReturnType<typeof createDriveInput>;
export type DrivePrefs = { vision: MatchVision; sensitivity: number; rawMovement: boolean };
export type ControlDesk = ReturnType<typeof useControl>;
export function useControl(
  session: ControlSession | undefined,
  element: RefObject<HTMLElement | null>,
  video: VideoController,
  /** Why these readings cannot belong to the connected robot. Empty when they do. */
  conflict: string,
  eligible: boolean,
  notify: (message: string) => void
) {
  const snapshot = useSyncExternalStore(session?.subscribe ?? noStore, session?.read ?? readIdle);
  const { status, problem } = snapshot;
  const [prefs, setPrefs] = useState<DrivePrefs>({
    vision: "camera",
    sensitivity: 1,
    rawMovement: true,
  });
  const [lock, setLock] = useState<"off" | "request" | "active">("off");
  const input = useRef<DriveCapture | null>(null);
  const camera = useRef<{ session: ControlSession; id: number; age: () => number } | null>(null);
  const armed = !!session?.hasAuthority();
  const emergency = useCallback(
    (message: string) => {
      if (session) void session.disarm(message);
      input.current?.stop(message);
    },
    [session]
  );
  const driving = armed && !!status?.driving && lock === "active";
  const cameraReady =
    video.status === "playing" && (video.stats.frameAgeMs ?? Infinity) < FRESH_FRAME_MS;
  const blocked = conflict || problem || status?.armBlock || (!status ? "等待控制通道就绪" : "");
  const driveBlock =
    blocked ||
    (!armed || !status?.keyboard
      ? "请授权自定义终端键鼠来源"
      : status.driveBlock || (prefs.vision === "camera" && !cameraReady ? "等待同源实时图传" : ""));
  // Rust has its own deadlines. This heartbeat intentionally lives on the
  // visible page, never in a worker which could outlive the operator UI.
  useLayoutEffect(() => {
    if (!session) return;
    const release = () => emergency("窗口已离开前台，接管已解除");
    const visibility = () => {
      if (document.visibilityState !== "visible") release();
    };
    const hot = (event: KeyboardEvent) => {
      if (event.code !== "F10" && event.key !== "F10") return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (!event.repeat) emergency("F10 已解除全部接管");
    };
    const pulse = () => {
      if (document.visibilityState === "visible") void session.poll();
    };
    pulse();
    const id = window.setInterval(pulse, 150);
    window.addEventListener("keydown", hot, true);
    window.addEventListener("pagehide", release);
    window.addEventListener("blur", release);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      window.clearInterval(id);
      window.removeEventListener("pagehide", release);
      window.removeEventListener("blur", release);
      window.removeEventListener("keydown", hot, true);
      document.removeEventListener("visibilitychange", visibility);
      input.current?.dispose();
      if (session.hasAuthority()) void session.disarm();
    };
  }, [session, emergency]);
  // Terminal vision is part of the operator's grant, including standby before
  // F8 and after Esc. A restarted decoder needs a new identity check even if
  // the source label is unchanged. Driving also checks every input sample.
  useLayoutEffect(() => {
    const binding = camera.current;
    if (!armed || !session || !status?.keyboard || binding?.session !== session) return;
    if (
      !video.running ||
      video.busy ||
      video.status !== "playing" ||
      video.sessionId !== binding.id
    ) {
      emergency("终端图传已停止或切换，接管已解除");
      return;
    }
    const check = () => {
      if (camera.current === binding && session.hasAuthority() && binding.age() >= FRESH_FRAME_MS)
        emergency("图传超过 350 ms 未更新，接管已解除");
    };
    check();
    const timer = window.setInterval(check, 40);
    return () => window.clearInterval(timer);
  }, [
    armed,
    session,
    status?.keyboard,
    video.running,
    video.busy,
    video.status,
    video.sessionId,
    emergency,
  ]);
  useLayoutEffect(() => {
    if (!session) return;
    if (conflict && (armed || status?.armed)) emergency("接管已解除：" + conflict);
    else if (input.current && (!eligible || (lock === "active" && !driving))) {
      input.current.stop(
        problem || (!status?.driving && status?.reason) || "已离开作战画面，键鼠已停止"
      );
    }
  }, [
    eligible,
    armed,
    driving,
    lock,
    conflict,
    status?.armed,
    status?.driving,
    status?.reason,
    problem,
    session,
    emergency,
  ]);
  const wasArmed = useRef(false);
  useLayoutEffect(() => {
    if (wasArmed.current && !armed) {
      notify(problem || (!status?.armed && status?.reason) || "已解除接管");
    }
    wasArmed.current = armed;
  }, [armed, problem, status?.armed, status?.reason, notify]);
  const arm = async (keyboard: boolean, options: DrivePrefs, epoch: number) => {
    if (!session || conflict) throw new Error("请重新检查连接");
    const requireCamera = keyboard && options.vision === "camera";
    if (requireCamera && (!cameraReady || video.currentFrameAge() >= FRESH_FRAME_MS))
      throw new Error("请先接入同源图传，或者确认使用独立画面");
    camera.current = requireCamera
      ? { session, id: video.sessionId, age: video.currentFrameAge }
      : null;
    await session.arm(keyboard, epoch);
    setPrefs(options);
    notify("");
  };
  const start = () => {
    if (!session || !element.current || !eligible || !armed || driveBlock || input.current) {
      if (driveBlock) notify(driveBlock);
      return;
    }
    if (prefs.vision === "camera" && video.currentFrameAge() >= FRESH_FRAME_MS) {
      notify("实时图传已过期");
      return;
    }
    notify("");
    let locked = false;
    const capture = createDriveInput({
      sensitivity: prefs.sensitivity,
      rawMovement: prefs.rawMovement,
      onLock: () => {
        locked = true;
        void session
          .start()
          .then(() => {
            if (input.current === capture) setLock("active");
          })
          .catch((e: unknown) => {
            if (input.current === capture) capture.stop(e instanceof Error ? e.message : String(e));
          });
      },
      onFrame: (frame) => {
        if (prefs.vision === "camera" && video.currentFrameAge() >= FRESH_FRAME_MS) {
          emergency("图传超过 350 ms 未更新，接管已解除");
          return;
        }
        session.input(frame);
      },
      onStop: (message) => {
        if (input.current !== capture) return;
        input.current = null;
        setLock("off");
        if (locked) void session.stop();
        notify(message);
      },
    });
    input.current = capture;
    setLock("request");
    capture.start(element.current);
  };
  return {
    status,
    armed,
    driving,
    block: blocked,
    driveBlock,
    problem,
    lock,
    cameraReady,
    cameraSession: video.sessionId,
    prefs,
    arm,
    start,
    disarm: () => emergency(""),
    conflict: !!conflict,
  };
}
