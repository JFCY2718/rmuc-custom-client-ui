# RoboMaster 2026 Communication Protocol V1.3.1 - Custom Client Extract

**Source:** `docs/official/assets/pdfs/RM2026_Communication_Protocol_V1.3.1.pdf`

**Scope:** This document extracts only the custom client communication protocol content from the official PDF. It does NOT cover serial port referee system protocol (0x commands).

**Content Extracted:**
- Section 2.1: Command Overview (custom client)
- Section 2.2: ProtoBuf Message Definitions
- Section 3: Custom Client Communication Code Example (C# MQTT)
- Appendix A: ID Encoding Specification
- Appendix B: CRC Verification

---

## Custom Client Protocol Message Inventory

| Message | Topic | Direction | Transport | QoS | Frequency | Sender | Receiver | Source Page/Section | Notes |
|---------|-------|-----------|-----------|-----|-----------|--------|----------|---------------------|-------|
| GameStatus | UNKNOWN | Server→Client | MQTT | TODO_VERIFY | TODO_VERIFY | Server | Custom Client | 2.2.1 | Game status info including stage, time, HP |
| GlobalUnitStatus | UNKNOWN | Server→Client | MQTT | TODO_VERIFY | TODO_VERIFY | Server | Custom Client | 2.2.2 | Global unit status for all robots |
| GlobalLogisticsStatus | UNKNOWN | Server→Client | MQTT | TODO_VERIFY | TODO_VERIFY | Server | Custom Client | 2.2.3 | Logistics status (bullets, coins, etc.) |
| GlobalSpecialMechanism | UNKNOWN | Server→Client | MQTT | TODO_VERIFY | TODO_VERIFY | Server | Custom Client | 2.2.4 | Special mechanism status (outpost, base shield, etc.) |
| Event | UNKNOWN | Server→Client | MQTT | TODO_VERIFY | TODO_VERIFY | Server | Custom Client | 2.2.5 | Event notifications |
| RobotInjuryStat | UNKNOWN | Server→Client | MQTT | TODO_VERIFY | TODO_VERIFY | Server | Custom Client | 2.2.6 | Robot injury statistics |
| RobotRespawnStatus | UNKNOWN | Server→Client | MQTT | TODO_VERIFY | TODO_VERIFY | Server | Custom Client | 2.2.7 | Robot respawn status |
| RobotStaticStatus | UNKNOWN | Server→Client | MQTT | TODO_VERIFY | TODO_VERIFY | Server | Custom Client | 2.2.8 | Robot static configuration |
| RobotDynamicStatus | UNKNOWN | Server→Client | MQTT | TODO_VERIFY | TODO_VERIFY | Server | Custom Client | 2.2.9 | Robot dynamic status (HP, shooter, gimbal, chassis) |
| RobotModuleStatus | UNKNOWN | Server→Client | MQTT | TODO_VERIFY | TODO_VERIFY | Server | Custom Client | 2.2.10 | Robot module status |
| RobotPosition | UNKNOWN | Server→Client | MQTT | TODO_VERIFY | TODO_VERIFY | Server | Custom Client | 2.2.11 | Robot position coordinates |
| PenaltyInfo | UNKNOWN | Server→Client | MQTT | TODO_VERIFY | TODO_VERIFY | Server | Custom Client | 2.2.12 | Penalty information |
| MapClickInfo | UNKNOWN | Server→Client | MQTT | TODO_VERIFY | TODO_VERIFY | Server | Custom Client | 2.2.13 | Map click information from referee |
| MapClickCmd | UNKNOWN | Client→Server | MQTT | TODO_VERIFY | TODO_VERIFY | Custom Client | Server | 2.2.14 | Map click command from client |
| RobotPerformanceSelectionCommand | UNKNOWN | Client→Server | MQTT | TODO_VERIFY | TODO_VERIFY | Custom Client | Server | 2.2.15 | Robot performance selection |
| DartCommand | UNKNOWN | Client→Server | MQTT | TODO_VERIFY | TODO_VERIFY | Custom Client | Server | 2.2.16 | Dart launch command |
| SentryCtrlCommand | UNKNOWN | Client→Server | MQTT | TODO_VERIFY | TODO_VERIFY | Custom Client | Server | 2.2.17 | Sentry control command |
| AirSupportCommand | UNKNOWN | Client→Server | MQTT | TODO_VERIFY | TODO_VERIFY | Custom Client | Server | 2.2.18 | Air support command |
| UDP_HEVC_VIDEO_STREAM | N/A | Server→Client | UDP | N/A | Real-time | Server | Custom Client | §2 | Not MQTT; raw UDP HEVC stream on port 3334 (not 6001 — corrected per V2.0.0 PDF and this repo's own v5.0.2 patch) |
| CustomClientCommunicationCode | N/A | N/A | N/A | N/A | N/A | N/A | N/A | Section 3 | C# MQTT example code reference |
| RobotIdNumbering | N/A | N/A | N/A | N/A | N/A | N/A | N/A | Appendix A.1 | Robot ID encoding: 1-7 red, 101-107 blue |
| SelectorIdNumbering | N/A | N/A | N/A | N/A | N/A | N/A | N/A | Appendix A.2 | Selector ID encoding for commands |
| CRC_Verification | N/A | N/A | N/A | N/A | N/A | N/A | N/A | Appendix B | CRC8 and CRC16 algorithms |

---

## Key Findings

1. **ProtoBuf v3 over MQTT:** All custom client messages use Protocol Buffers v3 serialization over MQTT transport.

2. **MQTT Topics NOT Specified:** The PDF does NOT explicitly list MQTT topic strings. Topics remain UNKNOWN and require official confirmation or reverse engineering.

3. **Message Definitions Confirmed:** Section 2.2 provides ProtoBuf message structure for 18 messages (GameStatus through AirSupportCommand).

4. **ID Encoding:** Appendix A defines robot ID numbering (1-7 red, 101-107 blue) and selector ID encoding for commands.

5. **UDP Video Stream:** Section 2 describes UDP HEVC video stream on port 3334 (not 6001 — corrected per V2.0.0 PDF and this repo's own v5.0.2 patch), NOT part of MQTT protocol.

6. **C# Example Code:** Section 3 provides C# MQTT client example using MQTTnet library, but does NOT reveal actual topic strings.

7. **CRC Verification:** Appendix B provides CRC8 and CRC16 algorithms, likely for serial port protocol integrity (not MQTT).

---

## Limitations

- **No MQTT Topic Strings:** Cannot confirm actual topic structure without official documentation or packet capture.
- **No QoS/Frequency Details:** PDF does not specify MQTT QoS levels or message frequencies.
- **No Complete Field Definitions:** Some ProtoBuf message fields are described but not fully specified.
- **No ProtoBuf .proto Files:** PDF shows message structure in text, not compilable .proto format.

---

## Next Steps for v2.3+

1. Obtain official `.proto` files or generate from PDF descriptions
2. Confirm MQTT topic strings through official channels or packet capture
3. Verify QoS levels and message frequencies
4. Implement ProtoBuf codec integration
5. Map ProtoBuf messages to internal GameState structure
