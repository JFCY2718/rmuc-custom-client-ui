"""Shared UDP3334 packetization and AUD-delimited local HEVC fixtures."""
import re
import struct

MAX_FRAME_BYTES = 5 * 1024 * 1024


def packetize(frame_number, data):
    if not 0 < len(data) <= MAX_FRAME_BYTES:
        raise ValueError("Frame must contain 1..5 MiB bytes")
    for shard, offset in enumerate(range(0, len(data), 1392)):
        yield struct.pack(">HHI", frame_number & 0xFFFF, shard, len(data)) + data[offset:offset + 1392]


def access_units(data):
    """Require AUDs so arbitrary file chunks are never treated as pictures."""
    starts = [m.start() for m in re.finditer(b"\x00\x00(?:\x00)?\x01", data)
              if m.end() < len(data) and ((data[m.end()] >> 1) & 63) == 35]
    if not starts or any(data[:starts[0]]):
        raise ValueError("Expected Annex B with AUD before every access unit (x265 aud=1)")
    for begin, end in zip(starts, starts[1:] + [len(data)]):
        unit = data[begin:end]
        if not 0 < len(unit) <= MAX_FRAME_BYTES:
            raise ValueError("Invalid access-unit size")
        yield unit
