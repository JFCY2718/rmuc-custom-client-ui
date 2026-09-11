#!/usr/bin/env python3
"""
RMUC Simulator - Independent MQTT/UDP protocol simulator
Generates realistic game state over MQTT and video packets over UDP

Supports:
- Deterministic mode for integration testing
- Random mode for demo/development
"""

import argparse
import json
import random
import socket
import struct
import sys
import time
from pathlib import Path
from typing import Optional

try:
    import paho.mqtt.client as mqtt
except ImportError:
    print("ERROR: paho-mqtt not installed. Run: pip install paho-mqtt")
    sys.exit(1)


class GameStateSimulator:
    """Simulates RoboMaster game state progression"""

    def __init__(self, deterministic: bool = False):
        self.deterministic = deterministic
        self.game_stage = 1  # 准备阶段
        self.remaining_time = 420  # 7分钟
        self.red_hp = [200, 200, 200, 200, 200, 600]  # 5robots + 1base
        self.blue_hp = [200, 200, 200, 200, 200, 600]
        self.red_base_shield = 2000
        self.blue_base_shield = 2000
        self.start_time = time.time()
        self.tick_count = 0

        if deterministic:
            random.seed(42)

    def tick(self):
        """Update simulation state"""
        self.tick_count += 1
        elapsed = time.time() - self.start_time

        # Stage progression
        if elapsed < 5:
            self.game_stage = 1  # 准备
        elif elapsed < 300:
            self.game_stage = 4  # 对抗中
            self.remaining_time = max(0, 420 - int(elapsed - 5))
        else:
            self.game_stage = 5  # 结算
            self.remaining_time = 0

        # Simulate damage (deterministic or random)
        if self.game_stage == 4:
            if self.deterministic:
                # Deterministic damage pattern for testing
                if self.tick_count % 50 == 0:  # Every 5 seconds at 10Hz
                    self.red_hp[0] = max(0, self.red_hp[0] - 10)
                if self.tick_count % 70 == 0:
                    self.blue_hp[1] = max(0, self.blue_hp[1] - 15)
            else:
                # Random damage for demo
                if random.random() < 0.1:
                    team = random.choice(['red', 'blue'])
                    robot_idx = random.randint(0, 4)
                    damage = random.randint(10, 50)

                    if team == 'red':
                        self.red_hp[robot_idx] = max(0, self.red_hp[robot_idx] - damage)
                    else:
                        self.blue_hp[robot_idx] = max(0, self.blue_hp[robot_idx] - damage)

    def get_game_status_payload(self) -> bytes:
        """
        Generate GameStatus binary payload

        ⚠️ Simplified binary format for testing
        Real implementation should use protobuf codegen from canonical .proto

        V2.0.0 GameStatus structure (simplified):
        - game_stage: uint8
        - remaining_time: uint16
        - last_3s_countdown_status: uint16
        - red_hp[6]: uint16 * 6
        - blue_hp[6]: uint16 * 6
        - red_base_shield: int32
        - blue_base_shield: int32
        - red_revival_countdown: uint32
        - blue_revival_countdown: uint32
        """
        payload = struct.pack(
            '<BHHHHHHHHHHHHHHHII',
            self.game_stage,
            self.remaining_time,
            0,  # last_3s_countdown_status
            self.red_hp[0], self.red_hp[1], self.red_hp[2],
            self.red_hp[3], self.red_hp[4], self.red_hp[5],
            self.blue_hp[0], self.blue_hp[1], self.blue_hp[2],
            self.blue_hp[3], self.blue_hp[4], self.blue_hp[5],
            self.red_base_shield,
            self.blue_base_shield,
            0,  # red_revival_countdown
            0   # blue_revival_countdown
        )
        return payload


class VideoSimulator:
    """Simulates video stream over UDP port 3334"""

    def __init__(self, target_host: str, target_port: int = 3334, deterministic: bool = False):
        self.sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        self.target = (target_host, target_port)
        self.frame_number = 0
        self.deterministic = deterministic

        if deterministic:
            random.seed(42)

    def send_frame(self):
        """
        Send a simulated video frame in fragments

        UDP3334 official packet header (8 bytes, big-endian):
        - frame_number: u16
        - shard_number: u16
        - total_frame_bytes: u32

        Max packet: 1400 bytes
        Max payload per packet: 1392 bytes
        """
        if self.deterministic:
            # Fixed frame size for deterministic testing
            frame_size = 2048
            frame_data = bytes([i % 256 for i in range(frame_size)])
        else:
            # Random frame size for demo
            frame_size = random.randint(1024, 5120)
            frame_data = bytes([random.randint(0, 255) for _ in range(frame_size)])

        # Fragment size: 1392 bytes (1400 - 8 byte header)
        max_payload_size = 1392
        total_shards = (frame_size + max_payload_size - 1) // max_payload_size

        for shard_idx in range(total_shards):
            start = shard_idx * max_payload_size
            end = min(start + max_payload_size, frame_size)
            payload = frame_data[start:end]

            # Pack header: frame_number(u16) + shard_number(u16) + total_frame_bytes(u32)
            # Big-endian as per UDP3334 spec
            header = struct.pack(
                '>HHI',
                self.frame_number % 65536,  # u16 frame_number
                shard_idx,                   # u16 shard_number
                frame_size                   # u32 total_frame_bytes
            )

            packet = header + payload
            try:
                self.sock.sendto(packet, self.target)
            except Exception as e:
                print(f"UDP send error: {e}")

        self.frame_number += 1


class RMUCSimulator:
    """Main simulator orchestrator"""

    def __init__(self, broker_host: str, broker_port: int, udp_target_host: str, deterministic: bool = False):
        self.broker_host = broker_host
        self.broker_port = broker_port
        self.udp_target_host = udp_target_host
        self.deterministic = deterministic

        # Validate localhost only
        if not self._is_localhost(broker_host):
            raise ValueError(f"MQTT broker must be localhost, got: {broker_host}")
        if not self._is_localhost(udp_target_host):
            raise ValueError(f"UDP target must be localhost, got: {udp_target_host}")

        self.mqtt_client = mqtt.Client(client_id="rmuc_simulator")
        self.mqtt_client.on_connect = self.on_mqtt_connect
        self.mqtt_client.on_message = self.on_mqtt_message

        self.game_sim = GameStateSimulator(deterministic=deterministic)
        self.video_sim = VideoSimulator(udp_target_host, deterministic=deterministic)

        self.running = False

    def _is_localhost(self, host: str) -> bool:
        """Validate that host is localhost"""
        return host in ["127.0.0.1", "localhost", "::1"]

    def on_mqtt_connect(self, client, userdata, flags, rc, properties=None):
        if rc == 0:
            print(f"✓ Connected to MQTT broker {self.broker_host}:{self.broker_port}")
            # Subscribe to commands from client
            client.subscribe("robot_cmd/#")
            client.subscribe("map_robot_data")
        else:
            print(f"✗ MQTT connection failed: {rc}")

    def on_mqtt_message(self, client, userdata, msg):
        """Handle inbound commands from client"""
        print(f"← Received: {msg.topic} ({len(msg.payload)} bytes)")

    def start(self):
        """Start simulator"""
        print("=" * 60)
        print("RMUC Simulator Starting")
        print("=" * 60)
        print(f"MQTT Broker: {self.broker_host}:{self.broker_port}")
        print(f"UDP Target: {self.udp_target_host}:3334")
        print(f"Mode: {'Deterministic (test)' if self.deterministic else 'Random (demo)'}")
        print("=" * 60)

        try:
            self.mqtt_client.connect(self.broker_host, self.broker_port, 60)
            self.mqtt_client.loop_start()
        except Exception as e:
            print(f"✗ Failed to connect to MQTT broker: {e}")
            print("\nMake sure an MQTT broker is running:")
            print("  Docker: docker run -d -p 1883:1883 eclipse-mosquitto mosquitto -c /mosquitto-no-auth.conf")
            print("  Or install mosquitto locally")
            sys.exit(1)

        self.running = True
        self.run_loop()

    def run_loop(self):
        """Main simulation loop"""
        print("\n▶ Simulation running (Ctrl+C to stop)\n")

        frame_count = 0
        last_game_status = 0

        try:
            while self.running:
                now = time.time()

                # Update game state
                self.game_sim.tick()

                # Publish GameStatus every 100ms
                if now - last_game_status >= 0.1:
                    payload = self.game_sim.get_game_status_payload()
                    self.mqtt_client.publish("game_state", payload, qos=1)
                    if frame_count % 10 == 0:  # Log every 1s
                        print(f"→ GameStatus: stage={self.game_sim.game_stage} time={self.game_sim.remaining_time}s")
                    last_game_status = now

                # Send video frame every 33ms (~30fps)
                if frame_count % 3 == 0:
                    self.video_sim.send_frame()
                    if frame_count % 30 == 0:  # Log every 1s
                        print(f"→ Video frame {self.video_sim.frame_number}")

                frame_count += 1
                time.sleep(0.01)  # 100Hz tick

        except KeyboardInterrupt:
            print("\n\n✓ Simulator stopped by user")
        finally:
            self.stop()

    def stop(self):
        """Clean shutdown"""
        self.running = False
        self.mqtt_client.loop_stop()
        self.mqtt_client.disconnect()
        self.video_sim.sock.close()
        print("✓ Cleanup complete")


def main():
    parser = argparse.ArgumentParser(
        description="RMUC Simulator - Standalone protocol simulator"
    )
    parser.add_argument(
        "--broker-host",
        default="127.0.0.1",
        help="MQTT broker host (default: 127.0.0.1, must be localhost)"
    )
    parser.add_argument(
        "--broker-port",
        type=int,
        default=1883,
        help="MQTT broker port (default: 1883)"
    )
    parser.add_argument(
        "--udp-target",
        default="127.0.0.1",
        help="UDP video target host (default: 127.0.0.1, must be localhost)"
    )
    parser.add_argument(
        "--deterministic",
        action="store_true",
        help="Use deterministic mode for integration testing"
    )

    args = parser.parse_args()

    simulator = RMUCSimulator(
        broker_host=args.broker_host,
        broker_port=args.broker_port,
        udp_target_host=args.udp_target,
        deterministic=args.deterministic
    )

    simulator.start()


if __name__ == "__main__":
    main()
