/**
 * createProtobufJsDevCodec — dev-only protobuf codec 工厂
 *
 * 使用 Vite raw import 加载 dev proto 文件，
 * 通过 protobufjs.parse() 创建 Root 实例。
 *
 * ⚠️ DEV ONLY：不是官方 codec，不可用于比赛。
 */

import protobufjs from "protobufjs";
import { ProtobufJsDevCodec } from "./protobufJsDevCodec";

// Vite raw import：将 .proto 文件作为纯文本字符串导入
import protoText from "../schema-draft/dev/rmuc_dev_candidate.proto?raw";

let cachedCodec: ProtobufJsDevCodec | null = null;

/**
 * 获取 ProtobufJsDevCodec 单例。
 * 首次调用时解析 proto 并创建实例，后续返回缓存。
 */
export function createProtobufJsDevCodec(): ProtobufJsDevCodec {
  if (!cachedCodec) {
    const parsed = protobufjs.parse(protoText, { keepCase: true });
    cachedCodec = new ProtobufJsDevCodec(parsed.root);
  }
  return cachedCodec;
}
