import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  defaultUiConfig,
  type LayoutMode,
  type UiConfig,
  type UiProfile,
} from "./uiConfig";

function makeId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }

  return `profile-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

type UiConfigStore = {
  config: UiConfig;
  profiles: UiProfile[];

  updateConfig: (patch: Partial<UiConfig>) => void;
  replaceConfig: (config: UiConfig) => void;
  resetConfig: () => void;
  applyPreset: (mode: LayoutMode) => void;

  saveProfile: (name: string) => void;
  loadProfile: (id: string) => void;
  deleteProfile: (id: string) => void;
  clearProfiles: () => void;
  importProfiles: (profiles: UiProfile[]) => void;
};

export const useUiConfigStore = create<UiConfigStore>()(
  persist(
    (set) => ({
      config: defaultUiConfig,
      profiles: [],

      updateConfig: (patch) =>
        set((state) => ({
          config: {
            ...state.config,
            ...patch,
          },
        })),

      replaceConfig: (config) =>
        set({
          config,
        }),

      resetConfig: () =>
        set({
          config: defaultUiConfig,
        }),

      applyPreset: (mode) =>
        set((state) => {
          if (mode === "commander") {
            return {
              config: {
                ...state.config,
                layoutMode: "commander",
                showTopBar: true,
                showMiniMap: true,
                showRobotStatus: true,
                showEventLog: true,
                showVideoPanel: true,
                showCommandPanel: true,
              },
            };
          }

          if (mode === "operator") {
            return {
              config: {
                ...state.config,
                layoutMode: "operator",
                showTopBar: true,
                showMiniMap: true,
                showRobotStatus: true,
                showEventLog: false,
                showVideoPanel: true,
                showCommandPanel: true,
              },
            };
          }

          return {
            config: {
              ...state.config,
              layoutMode: "compact",
              showTopBar: true,
              showMiniMap: true,
              showRobotStatus: true,
              showEventLog: false,
              showVideoPanel: false,
              showCommandPanel: false,
            },
          };
        }),

      saveProfile: (name) =>
        set((state) => {
          const trimmedName = name.trim() || "未命名方案";
          const now = Date.now();
          const existing = state.profiles.find(
            (profile) => profile.name === trimmedName
          );

          if (existing) {
            return {
              profiles: state.profiles.map((profile) =>
                profile.id === existing.id
                  ? {
                      ...profile,
                      config: state.config,
                      updatedAt: now,
                    }
                  : profile
              ),
            };
          }

          return {
            profiles: [
              {
                id: makeId(),
                name: trimmedName,
                config: state.config,
                createdAt: now,
                updatedAt: now,
              },
              ...state.profiles,
            ],
          };
        }),

      loadProfile: (id) =>
        set((state) => {
          const profile = state.profiles.find((item) => item.id === id);

          if (!profile) {
            return state;
          }

          return {
            config: profile.config,
          };
        }),

      deleteProfile: (id) =>
        set((state) => ({
          profiles: state.profiles.filter((item) => item.id !== id),
        })),

      clearProfiles: () =>
        set({
          profiles: [],
        }),

      importProfiles: (incomingProfiles) =>
        set((state) => {
          const existingIds = new Set(state.profiles.map((profile) => profile.id));
          const imported = incomingProfiles.filter(
            (profile) => !existingIds.has(profile.id)
          );

          return {
            profiles: [...imported, ...state.profiles],
          };
        }),
    }),
    {
      name: "rmuc-ui-customizer-v0.3",
    }
  )
);
