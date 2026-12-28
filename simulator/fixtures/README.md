# HEVC test fixtures

The Windows portable kit defaults to `arena27.hevc`, an original, looping, ten-second 3D tracking shot. Its 600 HEVC frames use 1920×1080, 60 fps, YUV420p, Annex B, an AUD per frame, repeated parameter sets every 30 frames and no B pictures. The validation record in `arena27.json` covers a full decode and the exact SHA-256. The scene is independent of the MQTT simulator. See [rendering and verification](../../scripts/video/arena/README.md).

Run `node simulator/video-sender.mjs simulator/fixtures/arena27.hevc --loops 10000 --duration 180` from the repository root after starting the loopback receiver. Use `node --test simulator/video-sender.test.mjs` to check both fixtures.

## First-use examples

The portable kit includes `example-display.json`, `example-byte-layout.json` and `sample-replay.zip`. The archive is the unmodified ZIP export of a Windows desktop recording against the local training peer. The simulation clock is 3×. The video depicts the independently rendered scene above. No live teams, robot data, network credentials or physical match video are involved.

To recreate it after building the Windows client, prepare the HD training directory with `node scripts/release/prepare-training.mjs --video-fixture simulator/fixtures/arena27.hevc`. Set `$env:RMUC_MAKE_EXAMPLE = '1'` for a single `npm run test:archive` run, then clear that variable. The exercise adjusts synthetic HP, heat, inventory and currency via loopback. The test exports through the desktop interface, checks re-import and writes `.tmp/sample-replay.zip`. Inspect it before replacing the repository fixture. Different timestamps or system video encoders produce different bytes. The provided example requires an MP4-capable WebView2 on the machine that regenerates it.

Use `npm run test:examples` to open the two settings files and the bundled recording in the desktop app. Set `RMUC_PORTABLE` to the extracted folder and `RMUC_EXE` to its EXE to exercise the bundled, localized names.

## Low-resolution diagnostics

`color-bars.hevc` is generated from FFmpeg's synthetic testsrc2, not a match capture.
It contains 12 320x180 Main-profile frames at 60 fps, Annex B with AUDs,
repeated VPS/SPS/PPS, no B frames, and a keyframe every six frames.

Generation (FFmpeg 7.1, libx265):

```sh
ffmpeg -f lavfi -i testsrc2=size=320x180:rate=60 -frames:v 12 -c:v libx265 -pix_fmt yuv420p -x265-params aud=1:repeat-headers=1:bframes=0:keyint=6:min-keyint=6:scenecut=0:level-idc=4 -f hevc color-bars.hevc
```

Run `python simulator/video_sender.py --loops 50` after starting the local video
panel in Tauri. No MQTT broker or third-party Python package is required.
This small fixture tests correctness; it is not a 1080p60 performance benchmark.
