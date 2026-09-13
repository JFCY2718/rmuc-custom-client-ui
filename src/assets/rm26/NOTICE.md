# RM26_Client assets

Source: https://github.com/ClearWei/RM26_Client
Reference commit: e291f2f65f5a5924509e4e2fe1b148ff9d4b24af

- minimap.png: unchanged sim/server/static/minimap_bg.png
- hero.svg, engineer.svg, infantry.svg, sentry.svg, drone.svg: unchanged resources/icons/*

The upstream ASSET_LICENSES.md explicitly lists these paths as publicly redistributable.
These files are used as map background and robot-role symbols. No team logo or match
footage is reused. The MIT source license is included alongside the assets; asset
redistribution relies on the upstream asset notice, not the code license alone.
Map view coordinates remain the current client's normalized local preview coordinates;
this reuse does not certify field calibration or a competition-ready radar map.
