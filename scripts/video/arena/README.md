# Original 3D local video fixture

All arena geometry, robot models, track, markings and procedural concrete are authored here. There are no imported characters, brand/event marks, text, HUD, sound or copyrighted media. This is synthetic material for local HEVC motion/quality testing, not an actual arena or competition simulation.

The scene uses Three.js 0.180.0, PBR materials, generated environment reflections, blurred planar floor reflections, 4096px shadow mapping, contact shadows, GTAO, depth fog, mild lens depth-of-field, MSAA and a low moving camera. Robot construction includes an open ladder chassis, extruded slotted armor, roller tires, machined hub gears, cable looms and instrument-camera gimbals. Motion is deterministic and cyclic over 10 seconds, including full-turn wheel rotations. Robots are non-weaponized instrument vehicles with no firing interaction.

On Windows x64, run the following from the project root with Node.js. The renderer and encoder dependencies stay in subfolders of `.tmp`. If the pinned Playwright Chromium is already present, skip the browser download.

```powershell
npm install --prefix .tmp/arena --cache .tmp/arena/npm-cache --logs-dir .tmp/arena/npm-logs --ignore-scripts --no-audit --no-fund --save-exact three@0.180.0 playwright@1.62.1
npm install --prefix .tmp/media-tools --ignore-scripts --no-audit --no-fund --save-exact @ffmpeg-installer/win32-x64@4.1.0
node .tmp/arena/node_modules/playwright/cli.js install chromium
node scripts/video/arena/render.mjs --mode preview
node scripts/video/arena/render.mjs --mode validate
```

Review `.tmp/arena/preview1.png` (0.4s) and `preview2.png` (3.5s, near maximum lateral separation) before rendering the full clip. The validate mode renders only the two loop endpoints and compares the actual PNG hashes. The final pass uses a 3840×2160 render target with 4× MSAA, downsampled to 1920×1080. The following commands produce the loop and test the raw stream.

```powershell
node scripts/video/arena/render.mjs --mode video
node scripts/video/arena/verify.mjs
```

Output is `.tmp/arena/arena27.hevc`: 600 frames, 1920×1080 at 60fps, HEVC Annex B, AUD per access unit, no B frames, closed GOP with an IDR every 30 frames and repeated VPS/SPS/PPS. Target bitrate and VBV ceiling are 5.5 Mbit/s. `verify.mjs` checks each AUD/NAL/IDR/parameter-set group, then actually decodes all 600 pictures with the local ffmpeg and checks frame size, rate, pixel format, average bitrate and absence of B pictures. Reports are `.tmp/arena/validation.json` and `decode-validation.log`.

The renderer pipes PNG frames directly to the provided local ffmpeg; it never stores a frame sequence. No server, real network connection or UDP sender is started. All browser profiles, temporary environment paths, dependencies and outputs are under `.tmp/arena/`. No visible browser window is created. The renderer requests the high-performance D3D11 device via ANGLE. Append `--software` to render with SwiftShader on a machine without an available GPU. Both paths can take considerably longer than the ten-second clip. Progress includes elapsed wall time, with a final total.

The portable package uses the verified pair `simulator/fixtures/arena27.hevc` and `simulator/fixtures/arena27.json`. After changing the scene, inspect and decode the new loop, then copy both the bitstream and its matching `validation.json` (renamed to `arena27.json`) to that location. Output hashes may vary with the graphics driver. Neither the renderer nor FFmpeg ships with the client.

The browser's module requests are intercepted and fulfilled from local files only. Unknown origins are blocked. The bundled RoomEnvironment helper is Three.js code under its package LICENSE; it supplies generated light reflections, not imported scene imagery. Keep `.tmp/arena/` below 3GB; a normal run needs substantially less because it stores only two previews, a small compressed video and the local browser profile/dependencies.
