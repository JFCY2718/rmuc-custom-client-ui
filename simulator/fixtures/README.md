# HEVC test fixture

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
