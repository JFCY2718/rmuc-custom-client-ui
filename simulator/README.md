# 当前推荐入口

在项目根目录执行 npm ci，然后 npm run simulator。
该入口包含本机 MQTT broker、V2 Protobuf 发送、哨兵回执及故障注入。
完整步骤见 [根 README](../README.md)。
视频使用 py -3 simulator/video_sender.py --loops 100。

> 下方 simulator.py 是历史传输演示：简化 struct GameStatus 和随机视频字节
> 均不能用来验证当前 V2 Protobuf/HEVC 链路。

---

# RMUC Simulator

Independent MQTT/UDP protocol simulator for local development and testing.

## Requirements

```bash
pip install paho-mqtt
```

## Quick Start

### 1. Start MQTT Broker

**Docker (recommended):**
```bash
docker run -d -p 1883:1883 eclipse-mosquitto mosquitto -c /mosquitto-no-auth.conf
```

**Or install locally:**
```bash
# Ubuntu/Debian
sudo apt-get install mosquitto

# macOS
brew install mosquitto
brew services start mosquitto

# Windows
# Download from https://mosquitto.org/download/
```

### 2. Run Simulator

```bash
cd simulator
python simulator.py
```

**With custom settings:**
```bash
python simulator.py --broker-host 127.0.0.1 --broker-port 1883 --udp-target 127.0.0.1
```

### 3. Run Client

In another terminal:
```bash
cd ..
npm run dev
```

The client will connect to:
- MQTT: `localhost:1883`
- UDP Video: `127.0.0.1:3334`

## What It Does

The simulator generates realistic RoboMaster protocol traffic:

**MQTT (localhost:1883)**
- `game_state` topic: GameStatus messages (100ms interval)
- Subscribes to `robot_cmd/#` and `map_robot_data` from client

**UDP (port 3334)**
- Simulated video frames (~30fps)
- Fragmented packets with proper headers
- Frame reassembly testing

**Game State Progression**
1. Preparation phase (5s)
2. Combat phase (7 minutes)
3. Settlement phase
4. Random damage events
5. HP/shield updates

## Protocol Compliance

Implements V2.0.0 protocol subset:
- GameStatus with revised int32 fields (6/7) and new fields (9/10)
- UDP video packet header: frame_number (u16) + shard_number (u16) + total_frame_bytes (u32), big-endian
- MQTT QoS 1 for reliable delivery

## Architecture

```
Simulator (Python)
    ↓ MQTT
localhost:1883 (Mosquitto)
    ↓ MQTT
Tauri MQTT Runtime (Rust)
    ↓ Protobuf decode
GameState (TypeScript)
    ↓
React UI
```

```
Simulator (Python)
    ↓ UDP
127.0.0.1:3334
    ↓ UDP
Tauri UDP Runtime (Rust)
    ↓ Frame reassembly
Video Decoder (future)
    ↓
React UI
```

## Development Profiles

The simulator only supports `Simulator` profile (localhost).

To test other profiles:
- `Mock`: no network, local fixtures only
- `Lab`: requires lab environment configuration
- `Official`: **BLOCKED** - requires explicit authorization and real competition environment

## Limitations

Current implementation:
- ✓ GameStatus
- ✓ UDP video fragments
- ✗ GlobalUnitStatus
- ✗ RobotPosition
- ✗ RobotDynamicStatus
- ✗ Event
- ✗ MapClick flow
- ✗ Sentry/AirSupport messages

Expand as needed for specific testing scenarios.

## Troubleshooting

**MQTT connection refused:**
```bash
# Check broker is running
netstat -an | grep 1883
# Or
lsof -i :1883
```

**UDP packets not received:**
```bash
# Check firewall
# Windows: allow UDP 3334 inbound
# Linux: sudo ufw allow 3334/udp
```

**Client won't connect:**
- Verify `ConnectionProfile::Simulator` in client config
- Check `broker_host: "127.0.0.1"`
- Ensure no other process on port 1883 or 3334


## Real local HEVC video

`python video_sender.py --loops 50` sends the included synthetic HEVC fixture to
127.0.0.1:3334, using the shared UDP packetizer. Start the local video panel in the
Tauri client first. This command needs only Python's standard library, no MQTT broker.
The legacy simulator's random video payloads test transport only and cannot be decoded.
See [video runtime](../docs/development/VIDEO_RUNTIME.md) for the full procedure.
