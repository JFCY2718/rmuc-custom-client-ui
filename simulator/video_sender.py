#!/usr/bin/env python3
"""Send real HEVC access units to the local client, without an MQTT dependency."""
import argparse
import socket
import time
from pathlib import Path
from video_packets import access_units, packetize


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("file", nargs="?", type=Path, default=Path(__file__).parent / "fixtures/color-bars.hevc")
    parser.add_argument("--fps", type=float, default=60)
    parser.add_argument("--loops", type=int, default=1)
    args = parser.parse_args()
    if not 0 < args.fps <= 60 or not 1 <= args.loops <= 10000:
        parser.error("fps must be in (0, 60]; loops must be in [1, 10000]")
    if args.file.stat().st_size > 64 * 1024 * 1024:
        parser.error("local fixture is limited to 64 MiB")
    units = list(access_units(args.file.read_bytes()))
    sequence = 0
    deadline = time.monotonic()
    with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as sock:
        for _ in range(args.loops):
            for unit in units:
                time.sleep(max(0, deadline - time.monotonic()))
                for packet in packetize(sequence, unit):
                    sock.sendto(packet, ("127.0.0.1", 3334))
                sequence += 1
                deadline = max(deadline + 1 / args.fps, time.monotonic())
    print(f"Sent {sequence} HEVC access units to 127.0.0.1:3334")


if __name__ == "__main__":
    main()
