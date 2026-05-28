/**
 * createProtobufJsOfficialCandidateCodec — official-candidate protobuf codec 工厂
 *
 * 使用 Vite raw import 加载 official-candidate proto 文件，
 * 通过 protobufjs.parse() 创建 Root 实例。
 *
 * ⚠️ OFFICIAL-CANDIDATE ONLY：不是官方 codec，不可用于比赛。
 * 不可放入 protobuf/official/ 目录。
 */

import protobufjs from "protobufjs";
import { ProtobufJsOfficialCandidateCodec } from "./protobufJsOfficialCandidateCodec";

import protoText from "../schema-draft/official-candidate/rmuc_official_candidate.proto?raw";

let cachedCodec: ProtobufJsOfficialCandidateCodec | null = null;

export function createProtobufJsOfficialCandidateCodec(): ProtobufJsOfficialCandidateCodec {
  if (!cachedCodec) {
    const parsed = protobufjs.parse(protoText, { keepCase: true });
    cachedCodec = new ProtobufJsOfficialCandidateCodec(parsed.root);
  }
  return cachedCodec;
}
