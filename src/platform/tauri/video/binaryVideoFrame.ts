import { MAX_ACCESS_UNIT_BYTES, type CompressedVideoFrame } from "./hevcDecoder";

/** RMV1 matches CompletedFrame::into_binary. Payload is a view, not a copy. */
export function parseBinaryVideoFrame(buffer: ArrayBuffer): CompressedVideoFrame | null {
  if (buffer.byteLength === 0) return null;
  if (buffer.byteLength < 32 || buffer.byteLength > 32 + MAX_ACCESS_UNIT_BYTES)
    throw new Error("Invalid binary video frame size");
  const header = new DataView(buffer);
  if (
    header.getUint32(0, false) !== 0x524d5631 ||
    header.getUint16(6, true) ||
    header.getUint32(28, true)
  )
    throw new Error("Unsupported binary video header");
  const timestamp = Number(header.getBigInt64(8, true));
  const backendAge = header.getFloat64(16, true);
  const size = header.getUint32(24, true);
  if (
    !size ||
    size !== buffer.byteLength - 32 ||
    !Number.isSafeInteger(timestamp) ||
    timestamp <= 0 ||
    !Number.isFinite(backendAge) ||
    backendAge < 0
  )
    throw new Error("Invalid binary video metadata");
  return {
    frame_number: header.getUint16(4, true),
    timestamp,
    backend_age_ms: backendAge,
    received_age_ms: Math.max(backendAge, Date.now() - timestamp),
    received_performance_ms: performance.now(),
    data: new Uint8Array(buffer, 32, size),
  };
}
