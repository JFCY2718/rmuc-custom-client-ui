import { useState, useMemo } from "react";
import type { RobotId } from "../../state/game/gameState";
import type { CommandIntent, CommandType } from "../../commands/commandIntent";
import { useCommandStore } from "../../state/useCommandStore";
import { CommandDispatcher } from "../../protocol/commands/commandDispatcher";
import { useClientRuntimeStore } from "../../state/runtime/useClientRuntimeStore";
import { getDevOfficialRuntime } from "../../state/runtime/devOfficialRuntime";

type CommandButton = {
  type: CommandType;
  label: string;
  description: string;
  payload: Record<string, string | number | boolean>;
  highRisk: boolean;
};

const commandButtons: CommandButton[] = [
  {
    type: "PERFORMANCE_SELECT",
    label: "性能选择",
    description: "模拟赛前/赛中机器人性能体系选择入口",
    payload: { robot: "hero", mode: "balanced" },
    highRisk: true,
  },
  {
    type: "PROJECTILE_EXCHANGE",
    label: "兑换弹量",
    description: "模拟兑换允许发弹量",
    payload: { robot: "infantry1", amount: 50 },
    highRisk: true,
  },
  {
    type: "AIR_SUPPORT",
    label: "空中支援",
    description: "模拟发起空中支援指令",
    payload: { action: "request" },
    highRisk: true,
  },
  {
    type: "DART_COMMAND",
    label: "飞镖目标",
    description: "模拟选择飞镖攻击目标",
    payload: { target: "outpost" },
    highRisk: true,
  },
  {
    type: "SENTRY_CONTROL",
    label: "哨兵控制",
    description: "模拟哨兵控制指令",
    payload: { mode: "defense" },
    highRisk: true,
  },
  {
    type: "MAP_CLICK",
    label: "地图点击",
    description: "模拟小地图点击交互",
    payload: { x: 42, y: 58, source: "button" },
    highRisk: false,
  },
];

function statusText(status: string) {
  if (status === "pending") return "发送中";
  if (status === "success") return "成功";
  return "失败";
}

function typeText(type: CommandType) {
  const map: Record<CommandType, string> = {
    PERFORMANCE_SELECT: "性能选择",
    PROJECTILE_EXCHANGE: "兑换弹量",
    AIR_SUPPORT: "空中支援",
    DART_COMMAND: "飞镖目标",
    SENTRY_CONTROL: "哨兵控制",
    MAP_CLICK: "地图点击",
  };

  return map[type];
}

function formatTime(time: number) {
  return new Date(time).toLocaleTimeString("zh-CN", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

async function copyCommand(command: CommandIntent) {
  const text = JSON.stringify(command, null, 2);

  try {
    await navigator.clipboard.writeText(text);
    alert("单条指令 JSON 已复制");
  } catch {
    alert(text);
  }
}

export function CommandArea({
  operator = false,
  robotId,
}: { operator?: boolean; robotId?: RobotId } = {}) {
  const [confirmCommand, setConfirmCommand] = useState<CommandButton | null>(null);
  const mode = useClientRuntimeStore((store) => store.runtime.mode);

  // 根据 runtime mode 创建 dispatcher
  const dispatcher = useMemo(() => {
    if (mode === "dev_official") {
      const { fakeMqttClient, codec } = getDevOfficialRuntime();
      return new CommandDispatcher({
        publish: (topic, payload) => fakeMqttClient.publish(topic, payload),
        encode: (messageName, value) => codec.encode(messageName as never, value),
      });
    }
    // mock 模式使用本地模拟
    return new CommandDispatcher();
  }, [mode]);

  const commands = useCommandStore((store) => store.commands);
  const addCommand = useCommandStore((store) => store.addCommand);
  const updateCommandStatus = useCommandStore((store) => store.updateCommandStatus);
  const clearCommands = useCommandStore((store) => store.clearCommands);

  const submitCommand = async (command: CommandButton) => {
    // addCommand 已构造好完整的 CommandIntent（含时间戳），直接复用，
    // 避免在组件内重复调用 Date.now() 造成渲染期不纯。
    const intent = addCommand({
      type: command.type,
      label: command.label,
      payload:
        robotId && "robot" in command.payload
          ? { ...command.payload, robot: robotId }
          : command.payload,
    });
    const id = intent.id;

    // official_locked 模式：不发送，直接返回 failed
    if (mode === "official_locked") {
      updateCommandStatus(id, "failed");
      console.debug("[CommandArea] official_locked 模式，命令未发送");
      setConfirmCommand(null);
      return;
    }

    const result = await dispatcher.dispatch(intent, mode);

    if (result.ok) {
      updateCommandStatus(id, "success");
    } else {
      updateCommandStatus(id, "failed");
      console.debug("[CommandArea] dispatch failed:", result.reason);
    }

    setConfirmCommand(null);
  };

  const handleClick = (command: CommandButton) => {
    if (command.highRisk) {
      setConfirmCommand(command);
      return;
    }

    submitCommand(command);
  };

  return (
    <>
      <section className="preview-card command-card">
        <div className="card-title">
          <h2>指令面板</h2>
          <span>{operator ? "本地演练" : "CommandIntent v1.0"}</span>
        </div>

        <div className="command-grid">
          {commandButtons.map((command) => (
            <button
              key={command.type}
              disabled={operator && command.type === "PROJECTILE_EXCHANGE"}
              onClick={() => handleClick(command)}
            >
              {command.label}
            </button>
          ))}
        </div>

        <div className="command-log-header">
          <strong>指令日志</strong>
          <button onClick={clearCommands}>清空</button>
        </div>

        <div className="command-log">
          {commands.length === 0 && <p className="empty-command">暂无指令记录</p>}

          {commands.slice(0, 6).map((command) => (
            <article className={`command-log-item ${command.status}`} key={command.id}>
              <div className="command-main-row">
                <div>
                  <strong>{command.label}</strong>
                  <span>
                    {formatTime(command.createdAt)} · {typeText(command.type)}
                  </span>
                </div>
                <em>
                  {operator
                    ? { pending: "本地处理中", success: "本地处理完成", failed: "已拒绝" }[
                        command.status
                      ]
                    : statusText(command.status)}
                </em>
              </div>

              {!operator && (
                <details className="command-detail">
                  <summary>查看 payload</summary>
                  <pre>{JSON.stringify(command.payload, null, 2)}</pre>
                </details>
              )}

              {!operator && (
                <button className="copy-command-button" onClick={() => copyCommand(command)}>
                  复制此指令 JSON
                </button>
              )}
            </article>
          ))}
        </div>

        <p className="hint">
          {operator
            ? "弹量兑换暂不可用。所有结果仅表示本地演练处理，不代表机器人执行回执。"
            : "v1.0：本地 CommandIntent 调试完成；后续接入 MQTT publish。"}
        </p>
      </section>

      {confirmCommand && (
        <div className="confirm-mask">
          <div className="confirm-dialog">
            <h3>{operator ? "确认本地演练操作" : "确认发送高风险指令？"}</h3>
            <p>{confirmCommand.description}</p>
            {!operator && <pre>{JSON.stringify(confirmCommand.payload, null, 2)}</pre>}

            <div className="confirm-actions">
              <button onClick={() => setConfirmCommand(null)}>取消</button>
              <button className="danger-confirm" onClick={() => submitCommand(confirmCommand)}>
                {operator ? "确认演练" : "确认发送"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
