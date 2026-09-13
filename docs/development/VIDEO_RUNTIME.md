# Local HEVC video runtime

Phase 3 implements localhost UDP -> bounded access-unit queue -> WebCodecs HEVC -> Canvas.
The existing dry-run tools remain separate from the live simulator panel.

Protocol source: communication protocol V2.0.0 (2026-06-26), PDF page 45 / printed page 44:
UDP 3334, 60 fps, 1920x1080 HEVC; 8-byte big-endian header (u16 frame,
u16 shard, u32 access-unit length), at most 1400 bytes per datagram.
Annex B and one access unit per frame are explicit local simulator requirements;
actual hardware captures remain to be verified. The PDF does not specify codec profile.

The local panel uses a configurable codec string (default Main, level 4), probes
VideoDecoder.isConfigSupported, and never calls capability support decoded output.
No FFmpeg binary or native decoder is bundled. Unsupported runtimes report an error.
See https://www.w3.org/TR/webcodecs-hevc-codec-registration/ for the WebCodecs contract.

Only explicit Start binds 127.0.0.1:3334. Stop/unmount releases the receiver and decoder.
Four compressed frames (at most 20 MiB) may await bridge consumption; only one bridge
request is in flight. Decoder backlog, missing/reordered frames, and malformed access
units reset decoding until an IRAP with VPS/SPS/PPS arrives. No reference-frame replay.
Decoded VideoFrame resources are closed immediately after drawing.

Validation targets: malformed/oversized shards, metadata conflicts, bounded queues,
clean socket restart, missing keyframe, sequence wrap, decoder overload, and cleanup.
Real 1080p60 latency and Windows WebView2 HEVC availability require device verification;
unit tests alone do not establish these properties.


## Run locally

1. Run `npm run tauri:dev` with `CARGO_TARGET_DIR` pointing to your build cache.
2. In the default operator station, click **连接本地图传**. For the diagnostics panel,
   open **设置 → 进入工作台 → 视频面板（本地 HEVC / Dry Run）**.
3. In diagnostics click **启动本地视频**; then run `python simulator/video_sender.py --loops 50`.
4. The default synthetic sample should display 320x180; after the sender finishes,
   the panel should report 视频中断. Click **断开图传** (or diagnostics **停止视频**) to release UDP 3334.

The old `simulator.py` random video bytes remain transport-only test data and are
not decodable HEVC. `video_sender.py` reuses its packetization helper but needs no MQTT.
For your own files use Annex B with AUD on each frame and repeated parameter sets.
The local decoder supports cropped sizes up to 4096x2160. SPS dimensions configure
WebView2 explicitly: omitting them returned a 1280x720 display rectangle for a 320x180
sample on the test device. Full SPS/VUI syntax validation remains the browser's job;
the local fixture uses square pixels.

## Verification on 2026-09-13

- Windows Tauri debug build, actual localhost UDP, actual WebView2 HEVC decoder.
- 240 synthetic frames displayed at 320x180, zero decoder drops during that run.
- Canvas pixel sample contained 189 distinct colors (not a placeholder/blank canvas).
- Stream-stall indication and a second successful start/send/stop cycle passed.
- 14 focused Rust UDP tests, 10 frontend video tests, 3 Python packetizer/fixture tests.
- Related TypeScript/lint and Rust clippy/build checked locally; full regression in CI.
- This does not certify 1080p60 latency, hardware captures, other OS decoders, or match use.

Optional repeatable desktop smoke: set `WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS` to
`--remote-debugging-port=9223` only in the test shell before starting the debug app.
With Vite on port 5173 and Playwright available, run `node scripts/video/smoke-hevc.cjs`.
`PYTHON_BIN` can select a Python executable, and `NODE_PATH` can select a separate
Playwright installation. The smoke uses the existing test app at localhost:9223,
checks real pixels, stall and restart, and writes `.tmp/video-smoke.png`.
Close the test app after use; no remote debugging is enabled by production code.
