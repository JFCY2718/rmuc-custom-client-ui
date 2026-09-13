# Operator station

The default app now opens an operator workspace: match scoreboard, primary HEVC
video, tactical map, seven-robot selection and a selected-robot telemetry console.
Video and map exchange prominence without remounting the decoder. Settings keeps
the original customizer and protocol diagnostics accessible as a separate workspace.

## Controls

- V switches video/map prominence; F toggles fullscreen. Text inputs and dialogs
  suppress these shortcuts. Escape closes dialogs or exits fullscreen.
- Select a robot in the roster or on the map to update the telemetry console.
- Switch red/blue view to rotate the map, positions and headings together.
- 本地标记 arms a local-only marker. Click the map, or focus it and use arrow keys
  then Enter. The marker displays 未发送 and does not publish a command.
- 连接本地图传 starts the existing localhost HEVC session; 断开图传 releases it.
  See [video runtime](VIDEO_RUNTIME.md) for the synthetic sender and codec setup.
- 指令演练 reuses the existing dispatcher, validation, rate limits and log. Its
  result describes local processing, never a robot execution acknowledgement.

## Reuse and data scope

Reference: [ClearWei/RM26_Client](https://github.com/ClearWei/RM26_Client), commit
`e291f2f65f5a5924509e4e2fe1b148ff9d4b24af`. This is a community implementation.
The layout draws on TacticalCommandPage/TacticalVideoStage; coordinate inversion
follows TacticalRadarMap. The minimap and five role icons are reused unchanged;
exact paths and asset redistribution notice are in `src/assets/rm26/NOTICE.md`.
Qt components are not introduced into the React app.

Existing GameState adapters, alert ranking, CommandArea and LocalVideoSession are
reused. `useLocalVideo` shares lifecycle/metrics between both video views. Official
locked mode masks simulated telemetry and disables command practice. Data older
than two seconds is marked stale. Development telemetry still follows the existing
local protocol adapter; this change does not connect real match MQTT. Map coordinates
remain normalized preview coordinates, without field calibration. The optional
reference reticle is uncalibrated and off by default.

## Verification

On 2026-09-13, native Windows/WebView2 playback of the 320x180 synthetic HEVC sample
showed approximately 60 FPS and zero decoder drops; changing the main view preserved
playback. Stream interruption and settings interaction were checked on the desktop.
This does not establish real hardware or 1080p60 performance.

Repeatable browser smoke (Vite on port 5173):

```powershell
node scripts/ui/smoke-operator.cjs
```

Requires Playwright available to Node and Microsoft Edge. `NODE_PATH` can point to
an existing Playwright installation; `BROWSER_CHANNEL` selects another installed
Chromium channel and `OPERATOR_URL` overrides the server URL. The script creates
an isolated browser context and checks selection, mirror coordinates, keyboard
markers, dialog shortcuts, local command feedback, workspace navigation and locked
data masking. It verifies 1280x720, 1920x1080, 1024x768 and 390x844 layouts and saves
screenshots to ignored `.tmp/operator-*.png`. Browser smoke cannot decode native
Tauri video; the separate desktop smoke remains in `scripts/video/smoke-hevc.cjs`.
