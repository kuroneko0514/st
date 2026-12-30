# 卡组 AI 规则开发与验收规范

本规范用于从零开发一套卡组规则，也用于给已有规则补卡、修对局判断或扩展构筑。测试顺序为 **同构筑镜像 → 固定我方构筑打其他体系 → 更换我方同体系构筑再打同一批对手**。三阶段分别验收本家驾驶、跨卡组应对和构筑兼容。

每个阶段都按 **冻结版本 → 跑对局 → 查原核记录 → 复现具体决策 → 修改 → 同种子复测** 循环。用同种子比较改动，用未参加调试的新种子验收当前版本。开跑前记录样本量、先后手比例、胜率或行为门槛、运行预算及停止条件。镜像过半是白银城曾用的门槛，各体系和各阶段应按任务约定分别设定。

## 从零建立一套规则

1. **确定基准构筑和原核。** 优先从有对应原版 WindBot 的本地牌表开始。记录主卡、额外、副卡使用范围、规则版本及对手执行器。以实际使用的卡库、Lua 卡片脚本和原核消息核对效果。
2. **按具体效果建立清单。** 同一张卡的不同效果分开记录，覆盖发动区域、时点、费用、目标、次数限制和结算结果。把对应的原核问题和响应写进适配，包括发动、选目标、素材、位置、效果分支和强制处理。大欢迎的场上特召后回手和墓地回手解场就是两个独立的效果。
3. **写本家展开、转线和资源计划。** 先跑通代表性先手起手、后手破场和下一回合续航，再补启动被断、关键组件不在卡组、空间不足和费用不够时的转线。本家负责决定哪些卡要留、哪些可以付出，以及当前预计还有没有特召路线。
4. **接共享层和原核响应。** 对手效果从公开信息识别，己方从当前合法候选生成能力。策略选定动作后，由适配器按原核问题逐步回答。目标用当前控制者、区域和序号定位，卡号用于核验身份。同名卡可以同时在场，不能仅凭卡号选目标。
5. **用定向牌例验动作，再进整局。** 覆盖关键启动、被康转线、实际支付费用、强制效果、取对象保护、同名多实例以及连锁叠加。定向牌例核对原核实际结算，整局再测策略在随机起手下的表现。

## 分工与能力标签

| 层 | 负责的判断 | 现有入口 |
| --- | --- | --- |
| 本家规则 | 起手路线、检索、素材、转线、留牌和本家费用预算 | [白银城展开与驾驶](../src/core/duel/strategy/LabrynthPilot.ts) |
| 共享对手知识 | 哪个公开效果是启动、续展、清场或续航，何时值得拦，什么解场方式有效 | [共享断点表](../experiments/shared-interruptions/registry.json) · [共享目标评估](../src/core/duel/strategy/SharedOpponentEvaluation.ts) |
| 共享决策 | 将当前威胁与可用能力匹配，比较费用、覆盖范围、留康与解场收益 | [选康策略](../experiments/shared-interruptions/policy.mts) · [能力覆盖](../experiments/shared-interruptions/assessment.mts) |
| 原核适配 | 投影公开状态，绑定合法动作、来源与目标，执行分步响应并追踪结算 | [公共接口](../src/core/duel/strategy/SharedPublicEffects.ts) · [相剑接入](../src/core/duel/strategy/SwordsoulInterruptionAdapter.ts) |

同一个对手断点只维护一份。条目按卡号、具体效果描述和必要的发动区域匹配，记录作用与条件。同一卡片的检索、除外和复活可以有不同优先级。遇到描述冲突，先用 Lua 和实战消息确认可区分的条件。识别到某个组件，可以据此调整优先级，同时保留混轴的可能。各卡组接入了哪些共享能力，以实际响应审计为准。

墓地干扰必须同时评估移除收益、被除外后的收益和实际触发来源。公共表中的 `banishTriggerFrom` 记录来源区域，`oncePerTurnUse` 只用于已核实的卡名每回合使用限制；适配器从公开发动消息记录卡号、效果和发动区域，换回合清空。使用次数与结算成功分开：写着“使用”的效果被无效后也可能消耗次数。不要把已使用的复活永久视为危险，也不要把“从场上离开”的遗言误用于墓地移除；未知限制保持保守，不能推断对方隐藏资源。

给己方**效果实例**打标签。每次原核询问时，适配器从真实候选提供动作、能力范围、来源地址、已核验的合法目标、费用和使用后的资源预算。以实际连锁和结算更新状态，区分已发动、待结算、被无效和已处理。一个费用资源不能被两张反制同时计入预算。

| 人读标签 | 实际执行范围 |
| --- | --- |
| 三色康 `effect_chain` | 在原核允许的直接连锁窗口覆盖怪兽、魔法和陷阱效果。具体卡若只覆盖魔陷**卡的发动**，要保留这项限制。 |
| 怪兽效果康 `monster_chain`、魔陷康 `spell_trap_chain` | 直接响应范围内的上一条效果。上层插入无关连锁后，直接连锁康不能跳过去。 |
| 场上怪兽无效 `field_monster` | 绑定合法场上对象。满足时点和目标条件时，可以处理较早一层连锁的发动者。 |
| 牌组效果康 `deck_effect` | 例如灰流丽，处理包含从牌组加手、送墓或特召的效果。 |
| 宣言类型、回手、破坏、除外 | 分别建模为限制召唤或解场，单独评估能否影响当前结算及对手的后续收益。移除来源通常不会自动无效已发动的效果。 |

例如对手发动烙印融合。共享层识别该融合窗口，本家只提交自己现在能用的回答。有合法灰且足以处理时，可以把覆盖更广的三色康留给后续。若可用的是次元障壁，则单独评估能否在融合效果结算前宣言融合。适配器要按实际原核选项完成宣言。若一条已交的康仍能处理目标，避免再为同一条连锁花第二个回答。能力细节见[共享能力规范](../experiments/shared-interruptions/CAPABILITIES.md)。

策略输入限己方可知信息、对手公开信息和脱敏后的合法候选。禁止依据对手隐藏牌、完整牌表或牌序作答。未知效果应记录，按明确配置选择保守处理或启用共享默认判断。启用默认推断时作为单独配置对照，明确记录它实际做了什么。

## 三阶段对局矩阵

| 阶段 | 固定项 | 变化项 | 要查的问题 | 进入下一阶段的证据 |
| --- | --- | --- | --- | --- |
| 1. 打自己 | 同一基准构筑、原核和已冻结的双方策略 | 种子、我方先后手 | 本家启动、转线、费用、素材、交康和战斗是否合理 | 我方独立规则对原版同体系 WindBot。关键路线通过原核验证，新种子样本达到约定的镜像门槛。 |
| 2. 打别人 | 我方基准构筑、原核、已冻结的我方策略 | 对手体系、种子、我方先后手 | 对手断点漏判、终端威胁、解场方式、先后手偏差 | 按对手拆分结果，重点问题有牌例或逐局证据，修复后在原对手和种子上回归。跨卡组胜率按事先约定的目标评估。 |
| 3. 换我方构筑再打别人 | 同一套本家规则和共享层、第二阶段的对手及对手牌表 | 我方同体系牌表、种子、我方先后手 | 少了组件会不会转线，多了外挂或终端会不会用 | 每个构筑完成牌表审计、关键能力测试和整局对局，按构筑、对手、先后手逐格报告。 |

阶段 2 的对手应覆盖不同打法，例如融合、同调、超量、连接和资源控制。阶段 3 优先挑组件比例、外挂或额外终端差异明显的真实牌表，记录来源、规则环境、主卡和额外。导入本地后，用同一套规则跑对局，由规则根据实际组件选择路线。对手与先后手协议沿用第二阶段。同种子换了我方牌表后，起手也可能变化。

样本按矩阵计算。每个构筑对每个对手使用 4 个种子并交换先后手，便是每格 8 局。1 个构筑对 5 个对手共 40 局，换成 3 个构筑则是 120 局。报告每格先后手胜负和有效局数，总分只用于概览。

若更换的是一个全新主题，例如从白银城转去做英雄，则另开基准，重新从阶段 1 开始。新体系负责自己的展开、资源和能力适配，已有的公开对手断点和共享判断继续复用。

## 每轮如何复盘和修正

1. **先冻结一轮。** 记录双方构筑、对手执行器、策略和共享规则的哈希、原核及卡库脚本身份、种子、座次、是否换备和运行环境。每个种子成对交换先后手。批次中途有源码变更，单独开新轮，保留原轮证据。
2. **用合法候选重建决策。** 从回合、阶段和连锁定位窗口，对比原核给的选项、规则选择、费用和最终结算。先分清没有合法选项、适配错了、策略放过和已经交康却被对手反制，再决定修哪层。
3. **用最小复现验证改动。** 定向重放可改变一个窗口的发动和后续选目标或宣言，记录干预及原核结果。随后把规则写到对应层并同种子重跑，记录负转胜与胜转负。诊断重放与正式胜率分开计数。
4. **冻结候选换新种子。** 检查收益能否带到未参与调试的对局。将失败的改动、未完成和超时原样保留，按轮比较，分别报告有效局、无效局和失败原因。通过阈值的结论应写明本次样本和范围。

| 复盘证据 | 修复归属 | 复验要看什么 |
| --- | --- | --- |
| 白银城先做阎摩，导致已生效的时钟没有及时用上 | 本家展开 | 先盖并发动可用的欢迎，确认本家路线仍可继续。 |
| 泡影响应阎摩却选择了阿里安娜 | 原核目标适配 | 识别实际来源的区域与格子，原核选中真正的发动者。 |
| 相剑的承影在场，墓地大欢迎有解场窗口却一直跳过 | 共享威胁和回手评估 | 评估回手承影的收益，再核对合法目标和实际离场。 |
| 烙印融合发动时障壁有合法提示，但规则没宣言融合 | 共享效果识别与限制召唤能力适配 | 核对融合效果识别、合法宣言和后续实际特召。 |

这些例子的记录位于本地实验产物 `work/labrynth-mirror-20261109/REPORT.md` 和 `work/labrynth-cross-20261110/cross-01/REPORT.md`。每个问题至少保存轮次、种子、座次、回合与阶段、连锁与候选、原决策、预期决策、原核结果、归属层和复验记录。

## 异画与副轴是所有驾驶规则的基本要求

所有卡组驾驶入口与组合规则入口必须使用 `SharedArtwork.ts`：构造时规范化牌表，决策前同时规范化状态、提示和原核观察消息。异画只改变策略识别身份；卡表文件、原核卡号、回答值、候选顺序、格子及实体身份必须保留。不要在各卡组重复补单张异画，也不要把所有 `alias` 都当作同效果卡片。

`artwork-identities.json` 从本地卡库生成。映射必须满足相邻异画别名、同名、类型、等级、种族、属性、攻守和字段一致；例如通常怪兽版混沌战士不并入仪式版，融合替代等规则同名卡保留独立效果。更新卡库后运行 `python experiments/ryzeal/build_artwork_identities.py --check`；发生变化时审查后重新生成。冻结实验源码必须包含映射文件及所有新导入的副轴模块。

网上构筑中的副轴也属于驾驶范围。对每个副轴补齐启动、费用、素材、检索、召唤顺序、后续效果和受到阻断后的资源保留；特别核对“整回合”和“发动后”自肃的区别。通用手坑、公开威胁评估与三色康能力仍归共享层，卡组模块负责实际资源和路线选择。

副轴验收同时需要固定起手的原核展开证据和完整对局证据。不能以发动过一张卡或整局未报错代替路线走通；记录实际终场、发动／素材选择、未覆盖效果及自肃冲突。各构筑一起做同种子对照，再换新种子复验。新轮次用目的命名，不需要维护递增版本号。

## 如何交付和判定完成

- **规则覆盖**：在声明支持的构筑和效果范围内，关键本家路线、反制能力、目标、费用、素材和强制问题有对应的原核证据。仍缺的卡片或效果列入覆盖清单。
- **驾驶审计**：核对实际响应来源。若约定仅用通用支援处理阶段或表示形式，就检查每次支援实际做了什么。出现未授权的原版卡效驾驶，该批可保留胜负记录，策略接管验收记为未通过。
- **对局报告**：每轮保存协议、冻结源码、原核消息、逐局决策、结果与审计。明确区分定向牌例、同种子开发轮、新种子验收轮。原核 `RETRY`、Lua 错误、超时与未完成分别记为无效并报告数量。
- **测试范围**：专项回归覆盖新增判断，类型检查及受影响共享规则回归通过。按三阶段报告已测构筑、对手和先后手分项。正式浏览器或酒馆接入需要单独在对应宿主验证。

## 新卡组强制防坑清单（跨卡组程序底座＋自动门禁）

新卡组开发和共享层改动须遵守以下信息边界与原核协议，并通过相应门禁。

- 普通 Pilot 通过 `UnifiedPilotAdapter` 接收 [SharedFairInfo.ts](../src/core/duel/strategy/SharedFairInfo.ts) 处理后的视角。对手暗牌以 `code: 0` 占位，己方主卡组按卡号排序。只用当前提示的候选索引回答，不能从快照序号推断抽卡顺序。仅显式声明 `bossHooks.omniscient === true` 的 Boss 可读取全知视图。
- [SharedDuelState.ts](../src/core/duel/strategy/SharedDuelState.ts) 记录连锁、取对象、无效种类、装备、泡影列及本回合效果和战斗。适配器按累计历史追加新消息，历史分叉或缩短时重建。Pilot 可通过 `answer` 的第三个参数读取公共状态。独立使用时调用 `observe` 传入新增消息，换局调用 `reset()`。
- 数值素材用 `solveSelectSum`，优先整列贡献的路线用 `alignedSum`。加权祭品用 `solveSelectTribute`，其中 `min` 是贡献下限，`max` 是张数上限。空数组表示已满足，`undefined` 表示无解。对应回归见 [公平信息测试](../tests/pilot-fair-info-invariance.test.mjs) 和 [协议测试](../tests/pilot-protocol-solvers-20261230.test.mjs)。
- **共享防坑运行时底座**：[SharedPilotGuardrails.ts](../src/core/duel/strategy/SharedPilotGuardrails.ts)（单测 `ygo/tests/shared-pilot-guardrails.test.mjs`），统一提供 `parseNativeMessages`（`raw[0]` 偏移解析与 bit-31 掩码）、`resolvePromptCardCode`、`isBattleAttackTargetPrompt`、`isMaterialSelectionPrompt`、`shouldStopPairedUnselect`、`canSafelyAttackTarget`（防尤贝尔/御巫反伤）、`guardNormalSummon`（禁手坑通召与误上级召唤）、`guardHandTrapPhase`、`guardGenericEffectYn`、`guardTurnOneExtraSummon` 与 `guardBossCostScore`。
- **自动化静态与回放门禁**：[audit_pilot.py](../tools/audit_pilot.py)，新卡组开跑前与封板前必须执行：
  ```bash
  python3 ygo/tools/audit_pilot.py --pilot ygo/src/core/duel/strategy/<Name>Pilot.ts --decks ygo/experiments/<name>/*.ydk
  ```
  自动核验全卡号常量与 `cards.cdb` 一致性、测试 `.ydk` 100% 卡库/Lua/Pilot 映射覆盖、高危协议反模式扫描，以及可选的 `--rounds` 回放自坑审计。
- **全量通用协议契约测试门禁**：[pilot-protocol-contract.test.mjs](../tests/pilot-protocol-contract.test.mjs)，每逢新增卡组、改动 `PilotRegistry.ts` / `UnifiedPilotAdapter.ts` / 共享层或封板前必须执行（仓库根目录运行）：
  ```bash
  .tools/node-v24.21.0/bin/node --experimental-transform-types --test ygo/tests/pilot-protocol-contract.test.mjs
  ```
  在约 10 秒内自动覆盖全部已注册 Pilot，强校验：① `PilotRegistry.ts` 注册完整且 `anchors`/`supports`/`combination` 无未归一化异画卡号；② `seat = 0` 与 `seat = 1` 双席位接入原生 wire 消息流（bit-31 `MSG_CHAINING(70)`、双包 `MSG_BECOME_TARGET(83)`、`MSG_HINT(2)`、`MSG_EQUIP(93)`/`MSG_UNEQUIP(95)`、`MSG_POS_CHANGE(53)`/`MSG_SET(54)`、直接攻击 `MSG_ATTACK(110)`）及 `10/11/16/18/19/20/21/23` 提示不崩溃、返回非空合法 `responseBytes` 且双席位决策对称一致；③ `opcode 20` 加权祭品（含 `max < min`、`tribute >= 2`）与 `opcode 23` `SELECT_SUM`（含 `max = 0`、`mode = 1`、高低 16 位双等级、`0x80000000` 高位单标量、`mandatory` 已单独达标返回 `[]`）的协议正确性。

以下是底座与门禁锁死的 10 条跨卡组铁律：

1. **全卡号常量与卡表静态核对**：写完卡号常量后必须跑脚本对照本地 `cards.cdb` 逐一核对每张卡的真实卡名，并确认所有测试 `.ydk` 中的卡片 100% 纳入识别（异画通过 `SharedArtwork.ts` 归一化）。
2. **原核消息字节偏移与字段协议**：`MSG_CHAINING (70)`（卡号必须 `& 0x7fffffff` 屏蔽高位标志）、`MSG_MOVE (50)`、`MSG_SPSUMMONING (62)`、`MSG_CHAIN_SOLVING (72)` 的 `raw[0]` 均为 opcode 本身，payload 从 `raw[1]` 起算；`MSG_BECOME_TARGET (83)` 需按连锁累加而非覆盖；`MSG_CHAIN_NEGATED (75)` 回滚发动誓约而 `MSG_CHAIN_DISABLED (76)` 保留誓约；泡影纵列必须确认 `MSG_HINT (2, type=11 / HINT_ZONE)` 且拦已盖魔陷；`Prompt` 候选列表字段为 `choices`，`opcode 12` 卡号读取 `prompt.code || prompt.card?.code`（含 `desc=96` 代破），`opcode 13/30` 覆盖 `desc=30` 战斗卷回与 `desc=31` 直击确认，`opcode 14` 兼容无 `descriptionId` 时解析 `label`，`opcode 18/24` 均走 `places()` 返回 `{ indices }`，`opcode 20` 按 `tribute` 权重求解且允许 `max < min`，`opcode 23` 支持 `max === 0`、`mode = 1`、bit-31 单标量（`param & 0x7fffffff`）与 `mandatory` 单独达标返回 `[]`，`opcode 26` 使用 `cards`/`selected`/`finishable` 并以 `{ cancel: true }` 结束，`opcode 140/141` 在 `kind === 'bits'` 时返回长度为 `count` 的 `{ indices }`。
3. **禁止误把上级召唤当通常召唤**：原核将 Lv5+ 上级召唤同样标记为「通常召唤」；非上级召唤主题在 `scoreIdleNormalSummon` 中必须对 `lvOf(c) >= 5` 返回负分，防止吃掉场上大怪；`level()` 对超量/连接怪兽必须返回 `0`（避免把阶级/连接值误算作等级）。
4. **禁止手坑通召与垃圾时点白丢**：手坑（灰流丽、锁鸟、增殖的G、茸茸、普鲁莉亚、喵呜黑猫 `87126721` 等）在 `scoreIdleNormalSummon` 中一律返回负分；`茸茸`/`普鲁莉亚`/`喵呜黑猫` 仅允许在对手 Draw/Standby/MP1（`phase <= 0x04`）发动并注意普鲁莉亚对通召/手卡特召计税与多抽税叠加，`小丑与锁鸟` 严禁在对手 End Phase 白丢。
5. **战阶攻击必须接入共享反伤评估**：`canProfitablyAttack` 必须调用 `publicBattleAttackValue()` 并避开尤贝尔（含永爱守护者 `47172959` 与噩梦之苦痛外置反伤）/已装备御巫等 0 攻反伤怪及战破抗性守备墙；对手空场且我方场攻已达斩杀线时直接提高进战阶优先级，避免多余展开吃坑。
6. **战阶攻击选目标与效果选卡严格隔离**：`opcode 15` 判定攻击目标必须同时满足 `isOwnTurn() && isBattlePhase() && chain.length === 0 && min === 1 && max === 1`，避免拦掉对手战阶发动 `禁忌的一滴` 等多目标选择。
7. **`opcode 26` 素材上下文与成对停止条件**：Link/融合/超量素材选择必须进入素材评分分支，绝不能滑入「手卡丢弃 cost」分支而把场上终场大怪当废件喂给 Link 怪；成对选卡（如己方 1 只＋对方 1 张）在判断停止时只能检查 `remaining` 中己方侧是否还有非 Boss 小怪。
8. **区分 `HAND` / `MZ` / `SZ` 与区域属性缺失**：手卡丢弃加分（如送墓收益怪）必须限定 `location === HAND`，场上终场大怪在一切非本家收益的解放/送墓/除外成本中一律负分；墓地卡常缺 `level` 字段，关键卡等级应建静态表兜底；魔陷区当作永续魔法的怪兽会失去 `TYPE_MONSTER` 位，特殊召唤条件应信任原核合法性。
9. **空场防自坑护栏**：`S:P小夜①`（对手全场＋墓地皆空时）、`蛇眼原罪龙①` / `巨魁加邦加②`（对方无表侧怪兽时）在 `effectYn` 中必须答 `No`；`S:P小夜②` 选己方除外对象优先小夜自身；Turn 1 严禁乱出 `访问码语者`、`塞勒涅`、`暗灵使达克` 等无阻抗斩杀额外，未知额外默认召唤分为负。
10. **回放低级错误自动扫描**：每轮盲测后必须扫描回放中的 `default effectYn`、`option default[0]`、己方大怪自吃/自爆与反伤自杀攻击计数，确认清零后再封板。

## 泛用单卡与原核共享策略模块（按需接入）

除全局防坑底座 `SharedPilotGuardrails.ts` 外，策略目录还提供 6 个**零跨卡组耦合、浏览器分包友好**的独立泛用策略模块（详情见 [全库泛用策略审计报告](project/PILOT-AUDIT-20261229.md)）。这些模块**不会**在 `PilotRegistry.ts` 或 `SharedDefaultPilot.ts` 外层强制全局拦截，以免干扰各卡组本家展开契约、预留费用或斩杀路线；现有未接入 Pilot 补入对应泛用单卡，或开发新卡组 Pilot 时，均可**按需显式引入接入**：

| 共享模块 | 覆盖能力 | 适用场景（按需接入） |
| --- | --- | --- |
| [SharedCardPolicy.ts](../src/core/duel/strategy/SharedCardPolicy.ts) | `CardPolicy.answer(view, history)` 统一托管泛用额外（访问码、冥神、鲜花、神弓、双穹、混沌双翼、深渊潜伏者、狞猛龙、星尘龙、水晶翼、虹光、独角兽、超雷龙）、泛用魔陷（禁忌的一滴、颉颃胜负）、灵王/圣王手发结算后自肃锁，以及内置的 `QuickLinkPolicy`；另导出 `accesscodePower`、`goddessMaterials` | 构筑携带上述泛用额外、一滴、颉颃、灵王/圣王，或需要 `S:P` / `I:P` 联动的 Pilot |
| [SharedQuickLinkPolicy.ts](../src/core/duel/strategy/SharedQuickLinkPolicy.ts) | `QuickLinkPolicy` 专项处理 `S:P小夜`（① 场/墓提示与斩杀保留、② 双方回合躲坑保怪）与 `I:P莱娜`（对方主阶联动小夜/独角兽、防误吃活阻抗、保留原生选项编号） | 已内置于 `SharedCardPolicy`；仅需轻量 `S:P` / `I:P` 逻辑且不需要整套 `CardPolicy` 时可单独引入 |
| [SharedBreakerPolicy.ts](../src/core/duel/strategy/SharedBreakerPolicy.ts) | 励辉士（`excitonGain`）、提·丰（`typhonReturn` 及宿主失效/缺素材判定）、公共 `effectDisabled` / `spentInterruption` 判定 | 构筑携带励辉士、提·丰，或需要复用统一阻抗失效判定的 Pilot |
| [SharedZeusPolicy.ts](../src/core/duel/strategy/SharedZeusPolicy.ts) | 天霆号 `90448279` 战阶后叠放素材选择（`zeusMaterial`）、清场时机（`zeusWipe` / `zeusNativeWipe`）与补素材判断（`zeusReload`） | 任何含超量轴并投入天霆号的 Pilot |
| [SharedNativePolicy.ts](../src/core/duel/strategy/SharedNativePolicy.ts) | `allocateCounters`（指示物分配）、`DominusLocks`（灵王/圣王结算锁）、`accesscodeAttributes`、`nativeWindow` 等原核公共辅助 | 需要复用指示物分配、属性/自肃追踪或窗口解析的 Pilot |
| [SharedSumPolicy.ts](../src/core/duel/strategy/SharedSumPolicy.ts) | `SELECT_SUM`（`opcode 23`）对 `0x80000000` 固定贡献位、必选素材与可变组合的通用求解包装 | 存在复杂 `SELECT_SUM`（如仪式/同调/特殊素材）且未直接调用 `solveSelectSum` 的 Pilot |

**按需接入注意点：**
1. **标准调用位**：普通 Pilot 在实例中持有 `private readonly cardPolicy = new CardPolicy()`，于决策入口执行 `this.cardPolicy.answer(view, history) ?? <本家策略>`，仅对已识别的泛用原生窗口介入，其余全部交还本家。
2. **契约型路线 Pilot 协调**：若本家像 `MalissReferencePilot.ts` 一样维护严格的分步展开契约（contract cursor），接入 `CardPolicy` 时需与契约指针协同（例如跳过本家正在记账的 `access-cost` 窗口，并在泛用选卡后同步推进 cursor），避免状态错位。
3. **禁止跨 Pilot 互相导入**：新旧卡组复用泛用策略时，一律从上述 `Shared*Policy.ts` 导入，严禁直接从另一套 `*Pilot.ts` 引入辅助函数，防止浏览器端独立分包膨胀。

## r003 铁律

1. **每修一个真实战报错误，同时交付本家最小回归、根因修复、跨卡组不变量或审计规则。** 记录构筑、种子、席位、回合、原核提示与错误选择。复现时保留合法候选、原始索引、历史和公开信息。先证明旧版本失败，再验证修复和相反条件下的行为。
2. **共享层改动必须回归全部相关调用者。** 从 `PilotRegistry.ts` 和活跃构筑追踪调用链，覆盖发动、费用、选目标与后续提示。运行相关专精套件、通用协议、公平信息和[竞技不变量](../tests/pilot-competitive-invariants.test.mjs)。表示形式要分别验证单兵、队友可清场、禁攻或战破抗性、空场。只传敌场或把 `canAttackNow` 固定为假的调用者要单列，不能计入团队清场成功数。
3. **共享策略不得静默覆盖专精斩杀与资源保留。** 有已承诺路线时用 `reservedEffects` 交还该效果的决策权，用 `protectedCards` 标出保留资源，并在各次提示传递相同约束。共享决策写明原因。战斗优先传入完整场面、`readyAttackers`、`enemyLP` 和 `directAttackLocked`。发动和选目标必须使用相同的移除方式、未结算连锁和本回合已用效果。芬里尔用 `banishFaceDown`，S:P 的两次效果分别用 `banish` 和 `temporaryBanish`。
4. **费用与效果分开建模。** 用 `MoveKind` 区分费用、效果、超量拔素材、融合回收和连接素材。`boardSpellScore` 的 `ownFieldLoss` 是非负场面损失，禁止传入负弃牌评分。查次数用 `hasUsedEffect` 兼容新旧键。检查 `opcode 21` 排序时也要验证 `opcode 16` 的同时诱发候选。

在仓库根目录执行以下命令。无参数审计只扫全库竞技静态规则。单 Pilot 的卡号、Lua 和构筑检查需另传 `--pilot` 与 `--decks`。

```bash
export NODE_OPTIONS=--experimental-transform-types
.tools/node-v24.21.0/bin/node --test ygo/tests/pilot-competitive-invariants.test.mjs ygo/tests/pilot-protocol-contract.test.mjs ygo/tests/pilot-fair-info-invariance.test.mjs
python3 ygo/tools/audit_pilot.py
python3 ygo/tools/audit_pilot.py --pilot "$PILOT" --decks "$DECK" --rounds "$ROUND_DIR"
```

`boardSpellScore` 负号回调触发 `FAIL`。缺区域的手拼次数键和疑似遗漏 `opcode 16` 触发 `WARN`，逐条检查上下文。`--rounds` 的每个目录都要有 `summary.json` 和至少一局已完成、无重试和 Lua 错误、可解析的 `duel.json.gz`。缺失或损坏的已完成回放会令命令非零退出。`[REPLAY_GATES]` 输出 JSON，逐项记录 `opportunities`、`hits` 和 `status`。有命中即 `FAIL` 并非零退出。有机会且零命中才记 `PASS`。零机会记 `UNCOVERED`，报告中保留覆盖缺口并补定向样例。

| 回放门禁 | 计数依据与失败条件 |
| --- | --- |
| `self_board_wipes` | 己方清场或发生己方破坏的有效连锁环。扣除补场与获得的牌后，己方净亏至少一张且对方无场面损失，排除已登记的收益来源。 |
| `suicide_attacks` | 己方攻击对方攻击表示怪兽，结算时己方单方面战破且攻击力差至少 500。 |
| `self_terminal_pops` | 己方效果破坏己方场上卡时，实际破坏了高攻额外终端或 `--boss-ids` 指定的怪兽。 |
| `banish_donation` | 己方效果表侧除外对方卡，下一触发窗口同卡同槽从除外区发动。排除里侧除外和可确认的墓地连锁干扰。 |
| `missed_lethal` | 原核提供直击，能对齐同一提示的当前攻击力、对方 LP 和回答。单击足够斩杀却选择主阶段二或结束。多步斩杀另做人工复盘。 |

## 低级错误双轨检测工作流（自动化检测＋启发式补充）

每套新卡组从开发到封板，必须执行「**先自动化检测兜底，再启发式抽样复盘补充**」的双轨排查流程：

### 第一轨：自动化检测（开跑前＋每轮盲测后必跑）
1. **静态与 Lua 硬契约前置核验**：构建 `CARDS_MANIFEST.md` 与编写 Pilot 时，除核对 `cards.cdb` 文本与 `audit_pilot.py` 静态门禁外，对多效果卡、改名卡和自肃卡应核查 `script.zip` 中的 Lua 源码（`aux.Stringid` 效果编号、`EFFECT_CHANGE_CODE` 生效区域、`EFFECT_CANNOT_SPECIAL_SUMMON` 自肃范围），避免凭直觉猜协议或 OCG 规则。
2. **全量通用协议契约测试**：开跑前、修改共享层/适配器后与封板前，必须运行 `ygo/tests/pilot-protocol-contract.test.mjs`，确认全部已注册 Pilot 通过双席位原生消息流、异画归一化、`opcode 20` 加权祭品与 `opcode 23` `SELECT_SUM` 边界契约检查。
3. **通用回放红线扫描**。每轮盲测后执行上面的 `--rounds` 命令。除 r003 表中五项外，`yubel_hits`、`self_negates`、`invalid_games`、`imperm_column_hits` 也会导致非零退出。`defaults`、`boss_hits`、抽卡税下过展、墓指错位、无效后继续付费、终端作费用属于人工复核线索，单独列出处理结论。
4. **局面价值骤降 Top-K 定位**：对败局按单步动作前后的局面差值（场攻、阻抗、手牌、LP 与对手威胁）排序，优先查看骤降最严重的 Top 样本，快速锁定高频硬伤。

### 第二轨：启发式复盘补充（弥补自动检测的天然盲区）
自动化检测无法穷尽所有 OCG 细微规则（如场上/墓地卡名变化导致字段丢失）、多步展开断档、特定副轴联动缺失或先后手资源留存失衡。因此**不能以自动门禁全绿代替人工复盘**：
- 只要任意构筑流派胜率偏低、核心 Boss 出场率异常、或某梯队出现鸭蛋，必须人工抽查该流派的 Turn 1/2 完整决策链与败局回放，结合卡组机制做启发式诊断；
- 启发式复盘发现的每个真实错误也执行 r003 三项交付要求。

白银城的[镜像实验入口](../experiments/labrynth/README.md)说明准备和审计命令，[跨卡组入口](../experiments/labrynth/cross.py)提供固定构筑对多种 WindBot 的批次，[相剑多构筑实验](../experiments/swordsoul/VARIANTS.md)可作为第三阶段的参数和结果组织参考。运行前可在仓库根目录查看当前入口参数。

```powershell
python -X utf8 experiments/labrynth/mirror.py --help
python -X utf8 experiments/labrynth/cross.py --help
python -X utf8 experiments/swordsoul/variants.py --help
```
