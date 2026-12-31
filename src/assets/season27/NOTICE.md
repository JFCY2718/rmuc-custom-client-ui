# 2027 操作台素材说明

- `field.webp` 依据 [RMUC 2027 比赛规则手册 V1.1.0](https://bbs.robomaster.com/wiki/20204847/1969149) 图 4-4、4-5 自行建模渲染，用于 28 m × 15 m 战术示意。障碍、扇区和图标经过简化。请用实测控制点核准定位。禁止从示意图推断实物尺寸或直接用于导航。
- `units/*.webp` 为自行建模渲染的通用机体、基地和前哨站示意，构造参考制作规范手册 V1.1.0，不代表任何队伍的机器人或官方模型。`grain.webp` 为程序生成的纹理。以上素材的源文件与重出步骤见 `scripts/art/README.md`。
- `simulator/fixtures/arena27.hevc` 为本项目独立编写的 Three.js 三维场景，使用程序化材质、自建模型和运动轨迹，无音频。源文件和生成步骤位于 `scripts/video/arena/`。它是图传联调用的 10 秒循环片段，车辆运动不对应遥测，也不表示真实场地。随包无需安装渲染器或 FFmpeg。
- 应用标记 `public/favicon.svg` 与标题栏图形为本项目绘制。桌面图标由 Tauri CLI 从该图形生成。
- 图标来自 Lucide。Barlow Condensed 的拉丁子集由 Fontsource 提供，使用 SIL Open Font License。中文字体来自本机。打包时请保留第三方声明及旧版资源的原始许可。
- 本项目与赛事主办方无隶属关系，赛事名称仅用于标识适配对象。
