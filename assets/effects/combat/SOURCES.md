# 战斗攻击特效素材

## 当前资源：PixelFX（v5.34.1，2026-12-03）

- 项目：[patch-gg/pixelfx](https://github.com/patch-gg/pixelfx)，版本 0.3.1。
- 固定提交：`5294518ce7c72e48b6100a744596e0acf57f2826`。
- 许可：MIT，Copyright (c) 2026 Patch / Hugo Duprez。完整原文存于 [pixelfx/LICENSE](pixelfx/LICENSE)，上游第三方声明存于 [pixelfx/NOTICE.md](pixelfx/NOTICE.md)。部分核心演出代码包含 rehan-remade / Hollow Crown 的 MIT 声明；仅作为生成器依赖保存，游戏运行不加载该演出系统。
- 仅保存所选效果与其依赖（`pixelfx/src/`）及无依赖 PNG 编码器。没有使用上游 gallery 字体、默认人物素材、在线服务或发布功能。
- `combat-atlas.json` 记录提交、25 条动画、600 帧、导出区间、配色、中心与裁切范围，以及所有保存的源码 SHA-256。原始文件保留在 `pixelfx/src/`，本项目改编保存在 `pixelfx/adapted/`。

| 游戏用途 | PixelFX 原始效果 | 处理 |
| --- | --- | --- |
| 剑击 / 枪箭命中 | `impacts/hit-spark` | 冷色剑光、暖色枪箭火花；无额外刀形轨迹，适配角色已有的挥砍方向 |
| 斧击 / 拳击 | `impacts/blunt-hit` | 重击气浪、尘雾与碎粒；拳击范围更集中 |
| 长枪突刺 | `melee/thrust` | 横向延展到 312 像素，另保留 250 像素渐淡速度线 |
| 弓箭飞行 | `projectiles/arrow` | 保留原角色弓身和拉弦，释放后显示带破风线的羽箭 |
| 魔法球尾焰 | `fire/fireball` | 七套属性色，叠加在原有透明能量球、光带、光絮与残影后方 |
| 火焰命中 | `explosions/small-explosion` | 缩小爆燃与烟雾规模，衔接受击位置 |
| 冰系命中 | `ice/snowflake-burst` | 跳过聚能，直接进入雪晶散射 |
| 风 / 奥术命中 | `arcane/mana-burst` | 绿色或紫色符文爆发，直接从释放帧开始 |
| 雷系命中 | `explosions/plasma-explosion` | 金色电光爆发与光环，叠加短暂纵向光束 |
| 暗系命中 | `shadow/dark-explosion` | 跳过聚能，紫色暗爆与收缩涡流 |
| 光系命中 | `holy/smite` | 跳过前摇，从圣光落下的命中帧开始 |
| 斧击落地尘土 | `explosions/dirt-explosion` | 压扁、减淡后放置在脚下 |
| 所有暴击 | `impacts/crit-hit` | 命中当刻增加独立金色碎光；不用于未命中 |
| 吸取：敌人金色圆环 | `arcane/rune-circle` | 原文保留；`adapted/drain-ring.js` 将透视比从 0.3 改为 1，缩小半径并重着色为金色，作为直立圆环围住目标 |
| 吸取：能量回流 | `shadow/life-steal` | 金色配色、空人物蒙版，去掉默认人物着色；将目标/施法者两个源坐标映射到实际双方位置，叠加从敌人向施法者移动的空心金环与光束 |
| 吸取：绿色回复 | `holy/heal-aoe`（Healing ring） | 范围缩至 36、绿色配色，在施法者位置播放；叠加绿色加号与逐击实际回复量 |

## 重建与时间轴

```sh
node tools/prepare-pixelfx.mjs
node tests/test-combat-vfx.js
node build-standalone.js
```

生成器只使用仓库内固定的源码和 Node 内置模块，不联网、不安装包。固定种子 17；生成时以 PixelFX 的 120 Hz 模拟步长采样，每条动画 24 帧。运行时只按战斗时钟查找贴图，不运行粒子模拟、不消耗游戏随机数。

图集 3072 × 3200，约 3.43 MB；最近邻采样保持像素边缘。所有源效果均不绘制默认人物，导出边界渐隐，单次效果末帧透明。普通魔法 46% 释放、58% 命中，箭矢使用相同飞行窗口；普通命中最长 650 毫秒。未命中不播放目标爆发；资源加载失败则使用程序特效。伤害、经验、天赋及存档规则不变。

吸取不发出通用魔法球或圣光爆炸：从 28% 在敌人身上聚拢金环，58% 命中，60%–80% 金色光束回到施法者，80%–100% 显示绿色回复。普通吸取总时长 2300 毫秒，暴击 2500 毫秒。演出 HP 和绿色数字使用锁定的 `strike.healed`，不修改真实 HP；真实结算仍由 `Game.applyCombat` 完成。未命中/零伤害不回流，满血只保留绿色能量表现而不显示回复数字；图集失败仍保留金环、回流光束及绿色加号。

完整许可也写入 `src/combat-vfx.js` 注释，随构建进入 `standalone.html`。单文件版内嵌图集，无需网络或 PixelFX 运行库。

## 验证与预览

- `tests/test-combat-vfx.js`：上游哈希、元数据、帧边界、七属性、透明能量场、箭矢、长枪、主角与重装、暴击与未命中、加载失败和内嵌资源。
- `tools/render-combat-vfx-preview.js`：真实 `BattleScene` 的 96 个时序画面、24 个飞行/命中面板、392 种命中/闪避/暴击/重装/Boss 时间点组合；使用 `@napi-rs/canvas`。
- `tools/prepare-combat-vfx-preview.py`：用 Pillow 生成战斗动图。
- `tools/verify-combat-vfx-browser.js`：普通版与离线单文件版共 800 个浏览器真实画布时间点（含 176 个吸取场景），验证版本、贴图、回复时机、自然播放结束、无脚本错误与游戏状态不变；单文件版直接从本地文件打开并阻止外部请求。
- `node tools/render-combat-vfx-preview.js --drain` 与 `python tools/prepare-drain-preview.py`：吸取的 60 帧动图、六个阶段面板以及三名施法者的命中/闪避/暴击组合。
- [近战与火焰动图](../../../docs/previews/combat-vfx-battle.gif) · [弓拳与魔法动图](../../../docs/previews/pixelfx-ranged-battle.gif)。

## 历史资源（v5.7–5.33）

旧图集来自 Cethiel 的 [Weapon Slash - Effect](https://opengameart.org/content/weapon-slash-effect) 和 para 的 [Animated particle effects #1](https://opengameart.org/content/animated-particle-effects-1)，均为 CC0。`source/`、`sources.json` 与 `tools/fetch-combat-vfx.py` 保留原始来源和校验记录；当前游戏图集已由 PixelFX 替换。旧 Python 导出器改为写入 `legacy-combat-atlas.*`，以免覆盖当前图集。
