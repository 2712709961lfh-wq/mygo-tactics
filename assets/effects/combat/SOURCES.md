# 战斗攻击特效素材

当前使用 PixelFX 原尺寸演出，v5.38.2 调整魔女的诅咒表现。

## 来源与许可

- 项目：[patch-gg/pixelfx](https://github.com/patch-gg/pixelfx)，版本 0.3.1，固定提交 `5294518ce7c72e48b6100a744596e0acf57f2826`。
- MIT，Copyright (c) 2026 Patch / Hugo Duprez。完整许可见 [pixelfx/LICENSE](pixelfx/LICENSE)，第三方声明见 [pixelfx/NOTICE.md](pixelfx/NOTICE.md)，上游说明见 [pixelfx/UPSTREAM-README.md](pixelfx/UPSTREAM-README.md)。
- 选用源码及依赖保存在 `pixelfx/src/`，项目改编保存在 `pixelfx/adapted/`。保留 PNG 编码器与全部重建输入；运行时不加载上游粒子模拟器。

## 当前与兼容资源

主要演出使用 `native/library.json` 记录的 57 组效果、3912 帧和 6 张纹理。按上游原始尺寸、锚点、30fps 和前后景导出，只无损裁去透明空间，保留渐变、亮边、抖色与颗粒。清单记录调色选项、帧位置及逐文件 SHA-256。

魔女使用同一固定提交的`shadow/hex-sigil.js`与`shadow/shadow-flames.js`，源码原样保留，沿用上游VOID紫黑调色板。符印在命中前描绘，原版2.6秒闪亮帧对齐实际命中，命中后按原顺序碎裂、落下余烬；脚边暗焰只低强度补充压制感。已移除不再引用的`critters/ghost.js`。预览见[魔女动图](../../../docs/previews/banshee-vfx.gif)。

`combat-atlas.png/json` 和 `combat-signatures.png/json` 继续用于箭矢、吸取、暴击及原尺寸资源失败时的兼容演出。这些文件仍被当前代码使用，其源码与导出器一并保留。

吸取保持目标金环、金色回流与绿色真实回复。命中时点仍为58%，未命中不产生目标爆发、暴击或回复。演出不改变伤害、经验、职业、存档与战斗随机数。

## 重建与验证

```sh
node tools/prepare-pixelfx.mjs
node tools/prepare-pixelfx-native.mjs
node tests/test-combat-vfx.js
node tests/test-pixelfx-native.mjs
node tests/test-vfx-tiers.js
node build-standalone.js
```

生成器只使用仓库中的固定源码和 Node 内置模块。普通版按招式加载并缓存纹理；单文件版内嵌相同资源和许可。全部资源失败时保留程序特效。

完整招式、时长、加载机制与验证见 [PixelFX 原尺寸说明](../../../docs/PIXELFX-NATIVE.md)。当前预览：[近战](../../../docs/previews/pixelfx-native-melee.gif) · [原创职业](../../../docs/previews/pixelfx-native-classes.gif) · [元素法术](../../../docs/previews/pixelfx-native-spells.gif) · [暗魔法](../../../docs/previews/pixelfx-native-dark.gif) · [雷与圣光](../../../docs/previews/pixelfx-native-light.gif)。

## 已替换资源

v5.7–5.33 使用 Cethiel 的 [Weapon Slash - Effect](https://opengameart.org/content/weapon-slash-effect) 和 para 的 [Animated particle effects #1](https://opengameart.org/content/animated-particle-effects-1)，均为 CC0，现已由 PixelFX 替换。v5.38.1 删除旧源包、解压副本及旧 Python 导入、导出工具；保留 `sources.json` 作为来源与校验记录。旧版方格与手绘覆盖层方案文档、预览也已清理，当前实现以原尺寸说明为准。
