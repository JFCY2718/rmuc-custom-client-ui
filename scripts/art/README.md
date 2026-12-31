# 素材渲染

操作台里的战场俯视图、机体图和金属纹理都由这里的脚本生成。改完重跑一条命令就能换图，界面代码不用动。

需要 [Blender](https://www.blender.org/) 5.2 或更新的版本，不需要其他软件。在仓库根目录运行：

```bash
blender -b -P scripts/art/field.py -- src/assets/season27/field.webp
blender -b -P scripts/art/units.py -- src/assets/season27/units
blender -b -P scripts/art/grain.py -- src/assets/season27/grain.webp
```

| 脚本       | 内容                   | 可选参数                                         |
| ---------- | ---------------------- | ------------------------------------------------ |
| `field.py` | 战场，正交俯视，28:15  | `[采样数 96] [每米像素 80]`                      |
| `units.py` | 五台机体             | `[采样数 128] [边长 480] [只渲染哪些，逗号分隔]` |
| `grain.py` | 可平铺的拉丝纹         |                                                  |
| `kit.py`   | 共用的材质、灯光、建模 |                                                  |

试改时降低采样，只出一种，几秒就能看到结果：

```bash
blender -b -P scripts/art/units.py -- /tmp/units 24 400 hero
```

## 改哪里

- 场地尺寸变了：`field.py` 的坐标以战场中心为原点，单位是米，只画红方半场，蓝方由旋转 180° 得到。地图上的阵地范围和地名在 `TacticalMap.tsx`。
- 增加机体：在 `units.py` 写一个函数，登记到 `VIEWS`，名字用界面里的机体标识（`hero`、`infantry1` 等）。界面按文件名找图，没有图时显示剪影。
- 颜色和材质：`kit.surface()` 的 `wear` 管棱边磨损，`grain` 管光泽不均，`dirt` 管角落积灰。

没有 Blender 时，用同名的 WebP 覆盖原文件即可，战场图必须是 28:15。画面标准见 [美术风格体系](../../docs/美术风格体系.md)。
