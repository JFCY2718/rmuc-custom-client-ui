/**
 * useVideoStreamStore — 视频流状态管理
 *
 * 使用 zustand 存储 VideoStreamState。
 * 不接真实视频，不引入新依赖。
 */

import { create } from "zustand";
import type {
  VideoStreamState,
  VideoTransportStatus,
  VideoDecodeStatus,
} from "./videoStreamState";
import { defaultVideoStreamState } from "./videoStreamState";

type VideoFrameDryRunEvent = {
  frameNumber: number;
  timestamp: number;
  sizeBytes: number;
};

type VideoStreamStore = {
  video: VideoStreamState;
  resetVideoStream: () => void;
  applyDryRunPlan: (plan: {
    transport: string;
    plannedPort: number;
    notes: string[];
  }) => void;
  markDecodeSupport: (status: VideoDecodeStatus, notes?: string[]) => void;
  recordDryRunFrameEvent: (event: VideoFrameDryRunEvent) => void;
  setVideoError: (error: string) => void;
};

export const useVideoStreamStore = create<VideoStreamStore>()((set) => ({
  video: { ...defaultVideoStreamState },

  resetVideoStream: () => {
    set({ video: { ...defaultVideoStreamState } });
  },

  applyDryRunPlan: (plan) => {
    set((state) => ({
      video: {
        ...state.video,
        transportStatus: "dry_run" as VideoTransportStatus,
        source: `tauri-${plan.transport}-dry-run`,
        plannedPort: plan.plannedPort,
        notes: plan.notes,
      },
    }));
  },

  markDecodeSupport: (status, notes) => {
    set((state) => ({
      video: {
        ...state.video,
        decodeStatus: status,
        ...(notes ? { notes } : {}),
      },
    }));
  },

  recordDryRunFrameEvent: (event) => {
    set((state) => ({
      video: {
        ...state.video,
        frameCount: event.frameNumber,
        lastFrameAt: event.timestamp,
      },
    }));
  },

  setVideoError: (error) => {
    set((state) => ({
      video: {
        ...state.video,
        transportStatus: "error" as VideoTransportStatus,
        error,
      },
    }));
  },
}));
