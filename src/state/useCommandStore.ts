import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { CommandIntent, CommandStatus, CommandType } from "../commands/commandIntent";

function makeId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }

  return `cmd-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

type AddCommandInput = {
  type: CommandType;
  label: string;
  payload?: Record<string, string | number | boolean>;
};

type CommandStore = {
  commands: CommandIntent[];
  addCommand: (input: AddCommandInput) => CommandIntent;
  updateCommandStatus: (id: string, status: CommandStatus) => void;
  clearCommands: () => void;
};

export const useCommandStore = create<CommandStore>()(
  persist(
    (set) => ({
      commands: [],

      addCommand: (input) => {
        const now = Date.now();
        const id = makeId();

        const command: CommandIntent = {
          id,
          type: input.type,
          label: input.label,
          payload: input.payload ?? {},
          status: "pending",
          createdAt: now,
          updatedAt: now,
        };

        set((state) => ({
          commands: [command, ...state.commands].slice(0, 30),
        }));

        return command;
      },

      updateCommandStatus: (id, status) =>
        set((state) => ({
          commands: state.commands.map((command) =>
            command.id === id
              ? {
                  ...command,
                  status,
                  updatedAt: Date.now(),
                }
              : command
          ),
        })),

      clearCommands: () =>
        set({
          commands: [],
        }),
    }),
    {
      name: "rmuc-command-log-v0.5",
    }
  )
);
