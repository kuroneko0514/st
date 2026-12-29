# 待补充展开路线的卡组清单（已暂移出活跃抽签池）

> 归档日期：2026-12-29  
> 备份卡表：[DeckLibraryPending.json](../src/core/duel/browser/DeckLibraryPending.json)  
> 活跃卡组池：[DeckLibrary.json](../src/core/duel/browser/DeckLibrary.json)（当前 **352** 副，全部经由 Pilot 路线/卡池覆盖核验）

下列 4 副卡组因全库扫描实证**无有效展开路线或与所绑 Pilot 错配**，已从玩家实时抽签池 `DeckLibrary.json` 暂时移出并原样保留卡表至 `DeckLibraryPending.json`。待补齐对应展开路线并通过实测门禁后再放回活跃池：

| 卡组 ID | 名称 | 原强度 | 原绑定 Pilot | 实证覆盖度 | 移出原因 | 待补充事项（TODO） |
| --- | --- | --- | --- | --- | --- | --- |
| `maliss/ignister_maliss` | 码丽丝 · 火灵码丽丝轴 | 竞技 | `maliss` | 参考路线 **0/10** | 额外缺少白棋捆绑（`95454996`）、转码语者（`46947713`）、飞溅闪屏法师（`59859086`）、连接解码员（`30342076`），开局无法走满配展开，退化为单协心兜底 | 为后禁限火灵码丽丝轴编写 Link-1（连接弟子/连环栗仔球）+ 盛悴毒蜥 + 防火龙/炽热之魂/红心加密专用展开路线，并实测先手终场达标后放回竞技池 |
| `hero/reference` | 英雄 · 基准主力轴 | 中坚 | `hero` | 参考路线 **0/36** | 缺少 `HeroReferencePlanner` 所需的关键组件（假面英雄泉水、森蚺、至爱接触、新宇侠、地狱裂魔、唤醒你沉睡的元素英雄、火焰翼侠-火焰一击、闪光新宇翼侠） | 为旧版命幻元英雄基准构筑补充「独善/天空/影雾 → 暗爪 + 凤凰人 + 血魔D」专用参考路线，或升级其卡表组件后放回中坚池 |
| `horus/AI_Horus` | 荷鲁斯 · 经典原版轴 | 魂系 | `horus` | 主卡组识别 **0/18（0%）** | 实为 2004 老版「荷鲁斯之黑炎龙 LV6 / LV8」凡骨龙卡组，与 2023 王之棺荷鲁斯 `HorusPilot` 完全不属同一体系 | 拆分或编写复古黑炎龙 LV 专用策略后再重新入池 |
| `toadallyawesome/AI_Frog` | 饼蛙 · 经典青蛙原版轴 | 魂系 | `toadallyawesome` | 额外 **0 张**（不含饼蛙） | 无额外卡组的湿地草原 + 超重力网老式青蛙封锁构筑，`ToadallyAwesomePilot` 无对应展开与贴纸控制路线 | 补充无额外湿地青蛙封锁控制路线后再重新入池 |

## 移出后对应卡组当前活跃余量

- **码丽丝 (`maliss`)**：保留 **3** 副（`maliss/maliss_pure_tb11` 10/10 中坚、`maliss/AI_Maliss` 8/10 竞技、`maliss/AI_MalissOCG` 6/10 竞技）
- **英雄 (`hero`)**：保留 **3** 副（`hero/hero_classic_cosmo` 7/36 魂系、`hero/hero_rank_verte` 7/36 中坚、`hero/hero_vision_handtrap` 13/36 竞技）
- **荷鲁斯 (`horus`)**：保留 **4** 副（`horus_stun`、`horus_eldlich`、`horus_bystial_lightsworn`、`horus_orcust`）
- **饼蛙 (`toadallyawesome`)**：保留 **5** 副（`AI_ToadallyAwesome`、`toadallyawesome_paleo`、`toadallyawesome_shark`、`toadallyawesome_mermail`、`toadallyawesome_spright`）
