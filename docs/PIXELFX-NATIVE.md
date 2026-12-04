# PixelFX 原尺寸特效重制

v5.38.2，2026-12-04。

## 图像与时序

上一版将不同大小的效果缩入128×128方格再拉伸，削弱了刃面、亮边、颗粒和烟尘细节；手绘实色弧面、直线和折线又覆盖了原效果。本版移除这些覆盖层，用PixelFX原版效果完成招式。

来源为[patch-gg/pixelfx](https://github.com/patch-gg/pixelfx)固定提交`5294518ce7c72e48b6100a744596e0acf57f2826`，保留MIT许可与原始文件。上游完整效果目录已重新核对；新增依赖按实际import关系保存在`assets/effects/combat/pixelfx/`。

- 57组效果、3912帧，30fps。直接使用上游`meta.size`和`meta.origin`建立画布，加12像素透明边距；不缩为方格，不重采样。只无损裁去透明空间，保存每帧原始偏移。
- 保留原始前后景两层，后景在角色之前绘制，前景在角色与武器之后绘制。回旋剑光、烟雾、碎片能自然穿过人物前后。
- 保留原版配色及渐变层次；暴君、皇帝、鬼舞者、封魔剑魂和部分法术使用明确记录的主题调色板。无额外实色刀弧、折线电流或简化尖刺。
- 近战接触帧优先取上游`act.hits`中停顿最强的命中；接触帧向上对齐到30fps帧格，再对齐游戏58%的命中时点。蓄势和挥出保持原版速度，主要压缩命中后的烟尘、余光退场以适配游戏总时长。
- 近战初／中／高／最高级时长维持1.8／2.1／2.45／2.85秒；法术E至S为1.8／2.05／2.35／2.75／3.2／3.6秒。吸取维持独立2.3秒演出，暴击额外0.2秒。

## 招式

剑客和佣兵用原版`sword-slash`；剑圣、勇者及星之剑士用`double-slash`，星之剑士附加原版`star-fall`；盗贼和暗杀者用`dagger-flurry`；鬼舞者用`spin-slash`；封魔剑魂用`scythe-reap`；暴君用血色`heavy-cleave`；皇帝用金色`double-slash`；枪和拳分别用`thrust`、`spear-sweep`、`uppercut`，圣斗士与神圣天翼兵追加太阳碎光和风羽。

火焰使用原版火球和爆炸；烈火使用火柱，末世烈焰叠加火焰龙卷；陨石使用同一段原版动画的飞入、撞地、熔痕和烟尘。冰雪使用冰枪与碎冰；芬布尔使用三根落冰、地面冰刺及少量暴雪。风刃和烈风使用原版风色剑斩飞行，圣风使用能量风盘和完整龙卷。

雷电使用电光弹与`zap-hit`；托隆使用蓝色`arcane-beam`的白热内芯、扭转光丝、沿束脉冲和终端碎光；雷暴使用风暴云、天降雷击和雷鸣冲击。箭雨保留`arcane-missiles`原版扇形发射、弯曲追踪和拖尾；阿格尼尔之箭使用金色冰枪和圣击。

瘴气、沼泽分别使用`poison-cloud`、`toxic-puddle`及抓取幽手；虫群使用有扇翅、翅脉和发光鳞粉的蛾群；魔女使用原版hex-sigil诅咒符印和少量shadow-flames暗焰；死神使用绿色骷髅；月神使用日蚀黑月和暗刃；黑暗尖刺使用紫色`earth-spike`的完整地裂与岩刺；冥府使用触须和暗爆。天使、灵光、阿布拉克萨斯分别用羽毛圣击、原版太阳光芒、多束圣柱与圣击。

施法者的手部聚能、暗羽、圣羽、魔刃和暗球也来自原版效果。爽世出手点按其动作图的手部位置校准。吸取沿用既有金环、回流和真实绿色回复。

## 加载与离线

`node tools/prepare-pixelfx-native.mjs`生成`assets/effects/combat/native/library.json`和6张不超过4096×4096的纹理，同时同步运行脚本内的元数据。全部源文件SHA-256存入清单。命令只用Node内置模块和仓库中的PixelFX源码。

普通启动只预载基础／兼容图集；`UI.showCutin`在开始当前演出前等待`prepareFor(attacker)`，只解码当前招式涉及的页面，并保留最多4页热缓存；当前招式确有更大需求时优先保留其必要页。原尺寸贴图失败时回退兼容特效，所有资源失败时保留程序特效。单文件版内嵌相同6页及元数据，不依赖联网。

## 验证与预览

- `tests/test-pixelfx-native.mjs`验证全部原尺寸、锚点、帧矩形、源哈希和运行时元数据，重新执行上游源码，并对395,074个抽样像素逐项比较RGBA。
- `tests/test-vfx-tiers.js`覆盖26种攻击法术差异、职业招式、施法职业细节、接触帧、未命中、自然结束、跳过、状态与RNG不变。
- `tests/test-combat-vfx.js`保留基础资源、暴击、未命中和吸取测试，增加按需加载、独立资源失败和单文件内嵌页面测试。
- `tools/render-tier-vfx-preview.js`用生产BattleScene生成5组60帧对比及820个附加时间点；`tools/prepare-tier-vfx-preview.py`输出新版GIF。预览不修改正式存档。
- 浏览器已检查原版重劈定格、托隆能量束、点击跳过、自然结束和无页面脚本错误。

[近战阶级](previews/pixelfx-native-melee.gif) · [原创职业](previews/pixelfx-native-classes.gif) · [元素法术](previews/pixelfx-native-spells.gif) · [暗魔法](previews/pixelfx-native-dark.gif) · [雷与圣光](previews/pixelfx-native-light.gif)。

## 魔女单项调整（v5.38.2）

移除卡通幽灵，统一为PixelFX原版VOID紫黑调色板。目标身上的诅咒符印依次描绘、点亮符文，在58%真实命中时对齐原版闪亮帧，再碎裂为余烬。脚边暗焰仅用48%强度的渐入渐出，不遮挡角色主体。未命中不爆发，演出仍为2.35秒，伤害和移动下降效果沿用既有规则。

`node tools/render-tier-vfx-preview.js --banshee`生成48帧生产BattleScene预览和六阶段图；`python tools/prepare-tier-vfx-preview.py --banshee`导出动图并删除临时长图。[魔女动图](previews/banshee-vfx.gif) · [分阶段图](previews/banshee-vfx-stages.png)。
