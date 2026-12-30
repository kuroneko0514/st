# Pilot 合并审计与验收 · r001 + r002

审计日期为 2026-12-29，基线为 `5725a37`。全程离线。按编辑器的 `parseYdk` 解析主卡组和额外卡组，归一化异画，排除备牌，得到 **352 副活跃牌表、87 个 Pilot**。

## 结论

- 84 个新增或修改的策略文件严格类型检查通过，`git diff --check` 通过。
- 8 份专项及 140 份原测共 **8,284/8,284** 通过，含全部五个必跑门禁。另有 2 份跨策略原测 **337/383**，与原始 HEAD 逐条一致。
- 合并所有独立测试文件为 **8,621/8,667**，失败 46 项，跳过 0 项。未达到所有原测全绿。复跑和门禁子集不重复计数。

## 根因与修复

| 范围 | 修复与验证重点 |
| --- | --- |
| 原核协议 | 识别 `SELECT_SUM` 的 `0x80000000` 固定贡献，保留低 31 位，处理必选素材和独立可变贡献。修复部分计数器分配、属性或种族选项下标以及卡号来源混用。 |
| 励辉士、提丰 | 励辉士按叠放后的手场差与实际可破坏目标计算收益，避免重复扣素材和错过斩杀。提丰区分活阻抗和失效、缺素材的宿主，按已选召唤方式放行，结算时按非取对象回手选敌方。 |
| S:P、I:P | 跟踪开放连锁、分包指定对象和连续选材。S:P ①识别 221 与先场后墓提示，保留直接斩杀。②在双方回合规避泡影、效遮及取对象破坏，优先保住受威胁怪兽。I:P 限对方主阶段一、二，衔接小夜和独角兽，避免把活阻抗误作素材，保持原生选项编号。 |
| 访问码、冥神 | 访问码计入即将送墓的连接素材，选最高连接值加攻，分清除外费用和非取对象破坏，按结算结果登记属性。冥神按连接值 5、至少 4 体及可用的 1 体对方怪兽规划，区分登场无效与原核确认的墓地复活反制，覆盖无取对象自苏。 |
| 其他额外怪兽 | 兼容混沌双翼的 0、2 和 221 提示，区分双穹伤害计算和墓地洗回，处理泥睡守备、潜伏者无效状态、鲜花待机与神弓 800 攻边界。补测狞猛龙、星尘龙、水晶翼、虹光、超雷龙、迦楼罗、旧神及独角兽。 |
| 泛用魔陷与手坑 | 核对超融合弃牌、融合体和连续选材。一滴识别连锁建立前的手发或翻开费用，区分 504 与 574，保留己方活大怪并按实付张数选敌方，补上斩机发动评分。核对颉颃强制除外、陨石合法窗口及灵王对无描述发动的响应。 |
| 自肃与提示 | 灵王、圣王手发成功结算后才施加整局属性限制，盖放或无效不误锁。巨大喷流、启辉器、一时休战按适用方和实际持续时间清理。结合区域、阶段和效果编号识别天狱之王、星尘龙、鲜花等 221 提示。 |

以下数字依次为主卡组或额外卡组含该卡的牌表数与去重 Pilot 数。励辉士和提丰的专项按 Pilot 去重。

| 卡片 | 牌表 / Pilot | 卡片 | 牌表 / Pilot | 卡片 | 牌表 / Pilot |
| --- | ---: | --- | ---: | --- | ---: |
| 励辉士 | 34 / 16 | 提丰 | 73 / 38 | S:P | 150 / 57 |
| I:P | 76 / 41 | 访问码 | 54 / 29 | 冥神 | 33 / 20 |
| 混沌双翼 | 38 / 19 | 泥睡 | 32 / 20 | 潜伏者 | 20 / 10 |
| 鲜花 | 40 / 19 | 神弓 | 23 / 13 | 双穹 | 9 / 7 |
| 超融合 | 27 / 17 | 一滴 | 43 / 26 | 颉颃 | 12 / 9 |
| 陨石 | 65 / 35 | 灵王 | 17 / 12 | 圣王 | 13 / 9 |

## 专项与门禁

专项位于 `ygo/tests/`，公用夹具为 `pilot-audit-fixtures.mjs`。专项直接调用注册的策略，并通过 `responseBytes` 核对原核应答。

| 轮次 | 新增专项文件 | 通过 |
| --- | --- | ---: |
| r001 | `pilot-native-sum-20261229.test.mjs` | 189/189 |
| r001 | `pilot-exciton-20261229.test.mjs` | 65/65 |
| r001 | `pilot-typhon-20261229.test.mjs` | 106/106 |
| r002 | `pilot-sp-ip-20261229.test.mjs` | 749/749 |
| r002 | `pilot-extra-deck-20261229.test.mjs` | 449/449 |
| r002 | `pilot-generic-20261229.test.mjs` | 192/192 |
| r002 | `pilot-staples-20261229.test.mjs` | 251/251 |
| r002 | `pilot-locks-20261229.test.mjs` | 39/39 |

- r001 共 360 项，r002 新增 1,680 项，合计 2,040 项。
- 常规原测 108 份共 5,692 项。五个门禁合跑及逐文件复跑均为 963/963。各文件通过数为 `zeus-overlay-regression` 949、`all-pilots-runtime-fallback` 3、`deck-library-coverage` 3、`maliss-lancea-fallback` 4、`hot-update-manager` 4，文件后缀均为 `.test.mjs`。
- 19 份原核及相关原测 431 项，9 份直接导入受改 Pilot 的 `combo-*` 原测 89 项。另跑 `browser-worker-pilot`、`combo-assisted-pilot`、`shared-counter-capabilities`、`shared-counter-spent-field` 共 32 项。
- 使用本地 Node 24.21.0 和 `--experimental-transform-types`。常规与专项还按独立进程复核 116/116 个文件。原核测试在临时目录运行，原测与工作区逐字节一致。缺失的 Maliss 基线挂载仓库自带的 WindBot `AI_Maliss.ydk`。组合测试使用仓库 `experiments/combo-library/*-verified.json` 中 10 组完整候选，原始尝试数、通过数和实际载入数均为 78，保留原顺序与所有模块。未编辑牌表和既有测试。
- 在项目根目录运行 `./node_modules/.bin/tsc --ignoreConfig --noEmit --target es2024 --lib es2024,dom --module esnext --moduleResolution bundler --allowImportingTsExtensions --strict --skipLibCheck`，末尾传入下列全部 84 个策略文件。

## 未通过的既有原测

在同一批原测、牌表和运行环境下，用 HEAD 策略和当前策略分别运行以下两份文件。只移除耗时和临时目录前缀后，两份 TAP 输出完全一致。

- `tests/pilot-router.test.mjs` 有 45 条失败记录，含父级汇总。测试固定要求 85 个注册项，当前有 87 个。实验牌表目录还含 10 个未注册系列的 40 副牌表，且缺失 `work/mathmech-rules/final-salamangreat-cross/own.ydk`。
- `tests/maliss-adaptation.test.mjs:46` 有 1 条失败。未注册牌组第二次收到同形提示时，共享默认策略返回结束主阶段的应答，断言要求 `undefined`。
- 未修改 `PilotRegistry.ts`、`PilotCatalog.ts`、`DeckLibrary.json`、`SharedDefaultPilot.ts`、其余受保护共享文件、牌表、卡片资源、渲染代码或旧断言。未用加载器屏蔽失败。

## 合并修改文件清单

策略目录为 `ygo/src/core/duel/strategy/`。以下按首次涉及的轮次去重，部分 r001 文件在 r002 中也有修复。新增测试与夹具已列在专项表，共 9 份。代码与测试合计 93 份。另在 `ygo/.gitignore` 放行 `tests/pilot-audit-fixtures.mjs` 一项，并新增本报告 `ygo/docs/project/PILOT-AUDIT-20261229.md`。

### 新增共享策略 5 份（按需接入）

以下 5 份模块（以及既有 `SharedZeusPolicy.ts`）均与单个卡组解耦，不在 `PilotRegistry.ts` 或 `SharedDefaultPilot.ts` 外层全局强制拦截；未接入的既有 Pilot（补入对应泛用卡时）以及后续新开发的卡组 Pilot 均可按需显式引入接入（接入说明见 `ygo/docs/DECK_AI_WORKFLOW.md`）：

- `SharedBreakerPolicy.ts`、`SharedCardPolicy.ts`、`SharedNativePolicy.ts`
- `SharedQuickLinkPolicy.ts`、`SharedSumPolicy.ts`

### r001 已涉及的 Pilot 50 份

- `AncientGearPilot.ts`、`ApophisPilot.ts`、`BravePilot.ts`、`BusterBladerPilot.ts`、`CenturIonPilot.ts`
- `ChainBurnPilot.ts`、`DogmatikaPilot.ts`、`DracotailPilot.ts`、`DragunPilot.ts`、`EgyptianGodsPilot.ts`
- `ExosisterPilot.ts`、`FiendsmithPilePilot.ts`、`GrenMajuPilot.ts`、`HorusPilot.ts`、`IgnisterPilot.ts`
- `LabrynthPilot.ts`、`LightswornPilot.ts`、`MadolchePilot.ts`、`MementoPilot.ts`、`MikankoPilot.ts`
- `MillenniumExodiaPilot.ts`、`MitsurugiPilot.ts`、`NekrozPilot.ts`、`OddEyesPilot.ts`、`OrcustPilot.ts`
- `PhantasmPilot.ts`、`PredaplantPilot.ts`、`PurrelyPilot.ts`、`RaidraptorPilot.ts`、`RedDragonArchfiendPilot.ts`
- `RedEyesPilot.ts`、`RikkaPilot.ts`、`RunickPilot.ts`、`RyzealPilot.ts`、`SalamangreatPilot.ts`
- `ShiningSarcophagusPilot.ts`、`SkyStrikerBossPilot.ts`、`SkyStrikerPilot.ts`、`SnakeEyePilot.ts`、`ThunderDragonPilot.ts`
- `TimeThiefPilot.ts`、`ToonPilot.ts`、`TraptrixPilot.ts`、`UtopiaPilot.ts`、`VoicelessVoicePilot.ts`
- `WhiteForestPilot.ts`、`YosenjuPilot.ts`、`YugiBossPilot.ts`、`ZefraPilot.ts`、`ZoodiacPilot.ts`

### r002 另外涉及的 Pilot 29 份

- `AlbazPilot.ts`、`AltergeistPilot.ts`、`BlackLusterSoldierPilot.ts`、`BlackwingPilot.ts`、`BorrelPilot.ts`
- `CodeTalkerPilot.ts`、`CrystalBeastPilot.ts`、`CyberdarkPilot.ts`、`DddPilot.ts`、`DragonmaidPilot.ts`
- `DragunityPilot.ts`、`GalaxyEyesPilot.ts`、`GravekeeperPilot.ts`、`KashtiraPilot.ts`、`LiveTwinPilot.ts`
- `MalissReferencePilot.ts`、`MarincessPilot.ts`、`MathmechPilot.ts`、`SacredBeastsPilot.ts`、`SpeedroidPilot.ts`
- `SuperheavySamuraiPilot.ts`、`SwordsoulPilot.ts`、`TearlamentsPilot.ts`、`TenpaiPilot.ts`、`TgPilot.ts`
- `ToadallyAwesomePilot.ts`、`TrickstarPilot.ts`、`YubelPilot.ts`、`YummyPilot.ts`
