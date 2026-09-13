import protobufjs from "protobufjs";
import protoText from "../schema-draft/official-v2/rmuc_official_v2.proto?raw";
import { ProtobufJsOfficialCandidateCodec } from "../official-candidate/protobufJsOfficialCandidateCodec";

let codec: ProtobufJsOfficialCandidateCodec | undefined;
/** PDF V2 wire schema for localhost integration; radar's incomplete PDF declaration is excluded. */
export function createOfficialV2Codec() {
  codec ??= new ProtobufJsOfficialCandidateCodec(
    protobufjs.parse(protoText, { keepCase: true }).root,
    "rmuc.official_v2"
  );
  return codec;
}
