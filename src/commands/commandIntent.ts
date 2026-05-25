export type CommandType =
  | "PERFORMANCE_SELECT"
  | "PROJECTILE_EXCHANGE"
  | "AIR_SUPPORT"
  | "DART_COMMAND"
  | "SENTRY_CONTROL"
  | "MAP_CLICK";

export type CommandStatus = "pending" | "success" | "failed";

export type CommandIntent = {
  id: string;
  type: CommandType;
  label: string;
  payload: Record<string, string | number | boolean>;
  status: CommandStatus;
  createdAt: number;
  updatedAt: number;
};
