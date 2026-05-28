/**
 * useDiagnosticsStore — 诊断状态管理
 *
 * 使用 zustand 存储诊断事件。
 * 最多保留 100 条，不引入新依赖。
 */

import { create } from "zustand";
import type {
  DiagnosticEvent,
  DiagnosticCategory,
  DiagnosticsState,
} from "./diagnosticsState";

type DiagnosticsStore = DiagnosticsState & {
  addDiagnostic: (event: Omit<DiagnosticEvent, "id" | "createdAt">) => void;
  clearDiagnostics: () => void;
  addInfo: (category: DiagnosticCategory, message: string, details?: string) => void;
  addWarning: (category: DiagnosticCategory, message: string, details?: string) => void;
  addError: (category: DiagnosticCategory, message: string, details?: string) => void;
  addSuccess: (category: DiagnosticCategory, message: string, details?: string) => void;
};

let nextId = 1;

function makeId(): string {
  return `diag-${nextId++}-${Date.now()}`;
}

export const useDiagnosticsStore = create<DiagnosticsStore>()((set) => ({
  events: [],
  maxEvents: 100,

  addDiagnostic: (event) => {
    set((state) => {
      const newEvent: DiagnosticEvent = {
        ...event,
        id: makeId(),
        createdAt: Date.now(),
      };
      const events = [newEvent, ...state.events].slice(0, state.maxEvents);
      return { events };
    });
  },

  clearDiagnostics: () => {
    set({ events: [] });
  },

  addInfo: (category, message, details) => {
    set((state) => {
      const newEvent: DiagnosticEvent = {
        id: makeId(),
        level: "info",
        category,
        message,
        details,
        createdAt: Date.now(),
      };
      const events = [newEvent, ...state.events].slice(0, state.maxEvents);
      return { events };
    });
  },

  addWarning: (category, message, details) => {
    set((state) => {
      const newEvent: DiagnosticEvent = {
        id: makeId(),
        level: "warning",
        category,
        message,
        details,
        createdAt: Date.now(),
      };
      const events = [newEvent, ...state.events].slice(0, state.maxEvents);
      return { events };
    });
  },

  addError: (category, message, details) => {
    set((state) => {
      const newEvent: DiagnosticEvent = {
        id: makeId(),
        level: "error",
        category,
        message,
        details,
        createdAt: Date.now(),
      };
      const events = [newEvent, ...state.events].slice(0, state.maxEvents);
      return { events };
    });
  },

  addSuccess: (category, message, details) => {
    set((state) => {
      const newEvent: DiagnosticEvent = {
        id: makeId(),
        level: "success",
        category,
        message,
        details,
        createdAt: Date.now(),
      };
      const events = [newEvent, ...state.events].slice(0, state.maxEvents);
      return { events };
    });
  },
}));
