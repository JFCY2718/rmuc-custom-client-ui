"""Optional independent protobuf verification of synthetic desktop test vectors.

Run with grpcio-tools and protobuf in a separate test environment. Does not
connect, import code from a peer, or emit generated Python modules.
"""

import argparse
import hashlib
import json
import re
import tempfile
from collections import Counter
from pathlib import Path

from google.protobuf import descriptor_pb2, descriptor_pool, message_factory
from grpc_tools import protoc


ROOT = Path(__file__).resolve().parents[2]
LOCAL = ROOT / "src/protocol/season27/rmuc_2027.proto"
FIXTURE = ROOT / "scripts/protocol/fixtures/season27-uplink-packets.json"
KEYBOARD = "KeyboardMouseControl"
TOPICS = {
    KEYBOARD, "CustomControl", "MapClickCmd", "AssemblyCommand",
    "RobotPerformanceSelectionCommand", "CommonCommand", "RuneActivateCommand",
    "DartCommand", "SentryCtrlCommand",
}


def require(condition, reason):
    if not condition:
        raise ValueError(reason)


def compile_types(path):
    data = path.read_bytes()
    require(len(data) < 1024 * 1024, "Expected a single small schema")
    require(not re.search(rb"\bimport\s", data), "Flat schemas only")
    print(f"{path.name} SHA-256 {hashlib.sha256(data).hexdigest()}")
    with tempfile.TemporaryDirectory() as temp:
        source = Path(temp, "schema.proto")
        source.write_bytes(data)
        output = Path(temp, "schema.pb")
        status = protoc.main([
            "protoc", "--proto_path=" + temp,
            "--descriptor_set_out=" + str(output), source.name,
        ])
        require(status == 0, "protoc rejected schema")
        descriptors = descriptor_pb2.FileDescriptorSet.FromString(output.read_bytes())
    require(len(descriptors.file) == 1, "Expected exactly one definition file")
    definition = descriptor_pool.DescriptorPool().Add(descriptors.file[0])
    return {
        name: message_factory.GetMessageClass(message)
        for name, message in definition.message_types_by_name.items() if name in TOPICS
    }


def values(message):
    return {
        field.name: value.hex() if isinstance(value, bytes) else value
        for field, value in message.ListFields()
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--peer", type=Path, help="Optional independent flat proto3 file")
    args = parser.parse_args()
    reference = compile_types(LOCAL)
    require(set(reference) == TOPICS, "Missing local topic")
    other = compile_types(args.peer) if args.peer else reference
    fixtures = json.loads(FIXTURE.read_text(encoding="utf-8"))
    require(fixtures["format"] == "rmuc-synthetic-uplinks/1", "Unexpected fixture")
    require(re.fullmatch("[a-f0-9]{64}", fixtures["exeSha256"]), "Missing EXE hash")
    packets = fixtures["packets"]
    require(len(packets) == 35, "Incomplete desktop corpus")
    require({p["topic"] for p in packets} == TOPICS, "Incomplete topic coverage")
    require(len({(p["topic"], p["hex"]) for p in packets}) == len(packets), "Duplicate")
    keys = [p["values"] for p in packets if p["topic"] == KEYBOARD]
    require(all(len(k) == 7 for k in keys), "Incomplete keyboard message")
    require(any(not any(k.values()) for k in keys), "No explicit neutral frame")
    masks = {k["keyboard_value"] for k in keys}
    require({1 << i for i in range(16)} | {65535} <= masks, "Incomplete key masks")
    for axis in ["mouse_x", "mouse_y", "mouse_z"]:
        require(min(k[axis] for k in keys) < 0 < max(k[axis] for k in keys), axis)

    missing = sorted(TOPICS - set(other))
    implicit = set()
    different = Counter()
    parsed = exact = 0
    for topic, cls in other.items():
        theirs = cls.DESCRIPTOR.fields_by_number
        ours = reference[topic].DESCRIPTOR.fields_by_number
        require(set(theirs) == set(ours), f"{topic} field numbers")
        for number, field in theirs.items():
            require(field.type == ours[number].type and not field.is_repeated, f"{topic}.{number}")
            if not field.has_presence:
                implicit.add(topic)

    for sample in packets:
        topic = sample["topic"]
        wire = bytes.fromhex(sample["hex"])
        own = reference[topic].FromString(wire)
        require(values(own) == sample["values"], f"{topic} value mismatch")
        require(own.SerializeToString(deterministic=True) == wire, f"{topic} payload mismatch")
        if topic not in other:
            continue
        remote = other[topic].FromString(wire)
        for field in own.DESCRIPTOR.fields:
            peer = remote.DESCRIPTOR.fields_by_number[field.number]
            require(getattr(remote, peer.name) == getattr(own, field.name), f"{topic}.{field.name}")
            if peer.has_presence:
                require(remote.HasField(peer.name) == own.HasField(field.name), f"{topic} presence")
        parsed += 1
        if remote.SerializeToString(deterministic=True) == wire:
            exact += 1
        else:
            different[topic] += 1

    print(f"Decoded {parsed}/{len(packets)}. Exact deterministic round trips {exact}/{len(packets)}.")
    if missing or implicit or different:
        print("Missing topics", missing)
        print("Topics with implicit fields", sorted(implicit))
        print("Changed payloads after re-encoding", dict(different))
        raise SystemExit(1)
    print("PASS all nine uplinks including explicit zeroes")


if __name__ == "__main__":
    main()
