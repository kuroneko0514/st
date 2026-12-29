# st-ygo 工作区规则与导航

本仓库根目录为 `/home/shengyi/projects/st-ygo`，核心业务位于 `ygo/` 子应用（共享根目录的 `package.json`、`pnpm-lock.yaml`、`node_modules` 与 `webpack.config.ts`）。根目录的 `AGENTS.md` 为原始 `tavern_helper_template` 模板参考，具体任务以 `ygo/` 下的文档与本文件为准。

## 当前三条并行任务线与入口

1. **SillyTavern 独立前端扩展主线（产品交付）**
   - 唯一任务清单：`ygo/docs/project/TODO.md`
   - 剧情决斗指令规范：`ygo/docs/project/DUEL_DIRECTIVE_SPEC.md`（`<ygo-duel>` 标签解析：`对手`、`卡组`、`强度` 固定 `魂系 / 中坚 / 竞技`、可选 `先手`：`我方 / 对手 / 随机`；内部 352 副已验多流派 `DeckLibrary.json` 分层检索＋随机数抽签＋自动读取最新 AI 楼层＋终局完整战报写回酒馆原生聊天；待补充牌表隔离在 `DeckLibraryPending.json`）。
   - 当前重点：`W-14` 本地代码与模拟单测已完成（待真实酒馆实测闭环）、`PERF-02`（真实酒馆 FPS 与默认材质路径修复）、`W-15`（真实酒馆生命周期）、`W-16`（手机真机与 Termux 保活验收）。
2. **YGOMD 展开规则库（Combo Library）**
   - 最新交接：`ygo/docs/combo-library-handoff-20261127.md`
   - 停工点：**1,328 / 1,412（94.05%，`audit-final-1328.log`，`nativeVerifiedBranchSelections: 904`，`wholeSource: 2,262/2,262`，`adaptedSource: 462/462`）**；全库 1,412 条路线已 100% 完成攻关与实证分流，剩余 84 条非完整路线（7 条无正文、1 条仅起手对照、13 条部分分支已证、63 条源页硬规则/草稿/Domain Format/特例缺口）已全部归档。
3. **卡组独立 AI 规则（已完成 85 套独立 Pilot 封板，115 套扩展待办）**
   - 验收规范：`ygo/docs/DECK_AI_WORKFLOW.md`
   - 总进度表：`ygo/docs/DECK_AI_ROADMAP.md`
   - 当前进度：仓库 `ygo/src/core/duel/strategy/` 共 **85 套独立卡组 `*Pilot.ts`** 已全部通过实测、单测及路线 B 85/85 全库实战审计修复闭环（`ygo/docs/pilot-audit-20261207/ROUTE_B_85_PROGRESS.md`）；**浏览器端已完全替换老 WindBot 与 `.NET` WASM**，统一由轻量 `PilotCatalog.ts` + 85 独立 chunk 懒加载 `PilotRegistry.ts` + `BrowserWorkerSession.ts`（含 `firstPlayer: 'opponent'` 视角翻转）＋ 352 副已验多流派随机抽签库（含 R2 + jsDelivr 双通道热更）驱动。
   - 当前待办：全路线图剩余 **115 套扩展待办**（三期 71 套＋四期 44 套，下一步重点为三期 H 组 2024–2026 现代竞技主流 `Vanquish Soul`、`K9`、`Unchained`、`Spright`、`Rescue-ACE`、`Primite` 等）。

## 必须遵守的工程纪律

- **真实证据优先**：禁止用定向牌例代替整局胜率，禁止删除败局或将无效局（`RETRY`、Lua error、超时、fallback）混入有效胜率；开发种子与新种子验收集必须严格区分。
- **低级错误双轨检测（自动化检测＋启发式补充）**：每套卡组开跑前与每轮盲测后，必须先执行自动化检测（`audit_pilot.py` 静态与 `--rounds` 回放红线、关键卡 `script.zip` Lua 契约核验、自清场/早交陷阱/Turn 1 自伤自爆/局面骤降 Top-K 扫描）；同时因自动检测天然存在盲区，**严禁以自动门禁全绿代替人工复盘**——凡存在流派胜率偏低、核心终场出场率异常或梯队鸭蛋，必须补充启发式败局决策链复盘，并将新发现的问题补齐回归单测与跨卡组护栏（详见 `ygo/docs/DECK_AI_WORKFLOW.md`）。
- **独立驾驶与异画规范**：我方策略使用独立 TypeScript Pilot，严格模式不兜底调用原版 WindBot；所有卡组入口必须通过 `SharedArtwork.ts` 归一化异画。
- **不越界修改**：未获明确授权，不顺带修改已冻结的旧卡组策略、原版牌表（`.ydk`）、历史回执或用户真实酒馆实例；任何批次尚在运行时不修改源码或共享依赖。
- **工具链提示**：
  - 安装/构建命令在仓库根目录执行（`pnpm@12.11.2`）。
  - `ygo/.nvmrc` 目标 Node 版本为 `24.21.0`，已隔离安装在 `/home/shengyi/projects/st-ygo/.tools/node-v24.21.0/bin/node`（不影响系统默认 Node 与云酒馆）；运行含 TypeScript parameter property 的原生测试或脚本时，请显式使用该路径（加 `--experimental-transform-types`）或将其前置到单条命令的 `PATH`。
  - 本地 `.NET 8.0 SDK` 已隔离安装在 `/home/shengyi/projects/st-ygo/.tools/dotnet`（不影响系统环境）；本地跑 `mirror.py` 等需编译 WindBot 的命令时，需导出 `DOTNET_SYSTEM_GLOBALIZATION_INVARIANT=1`、`DOTNET_ROOT=/home/shengyi/projects/st-ygo/.tools/dotnet` 并将 `.tools/dotnet` 与 `.tools/node-v24.21.0/bin` 前置到 `PATH`。
- **高负载计算调度（全量运算上计算小鸡铁律）**：
  - **所有运算一律使用计算小鸡**：本机仅用于读代码、写策略、`tsc` 类型检查与轻量级单元测试，绝不占用本机资源跑对局运算（保障云酒馆等常驻服务流畅）。凡涉及任何对局运行（无论是 8–16 局小样本排错、镜像复测，还是 128 局纯盲测镜像、10 梯队跨卡组、现代构筑验收或全量重跑/回归等运算任务），**一律调用 GCP 计算小鸡 `runprogram`**（Project: `acquired-goods-480014-r6`，Zone: `us-central1-f`，机型: `c3d-highcpu-8`，脚本 `ygo/tools/gcp_compute.sh`）。
  - **随用随开、只摘锁不强关（方案 B + 5 分钟空闲自动停机）**：任务开始前开机并挂独立锁文件 `/tmp/compute-locks/<job>.lock`、定向增量同步，跑完拉回产物与回执后**只删除自己的锁文件，绝不主动执行关机**（避免误杀其他并行对话任务）；关机统一由 VM 内部启用的 **5 分钟空闲自动关机（`idle-autoshutdown.timer`，`IDLE_LIMIT=300`）** 兜底执行。
- **多会话协作与防工作树/发行漂移铁律（单源真理 + 互斥锁 + CI 门禁）**：
  - **并行会话必须用 `git worktree` 隔离**：严禁两个及以上对话或代理同时修改同一主工作树 `/home/shengyi/projects/st-ygo`；凡需并行开展独立改动，必须创建独立 `git worktree` 与独立分支（`git worktree add ../st-ygo-<topic> -b <topic>`），验收通过后再合入 `main`。
  - **先提交推远端、再构建发布**：严禁基于未提交的脏工作树直接构建并推送 `kuroneko0514/st-ygo` 或覆盖云酒馆扩展。标准发布链路固定为：`本地单测与类型检查全绿 → commit 并正常 git push origin main → 等待 Publish MDPro3 Hot Updates CI 门禁绿灯 → 执行 build_extension.py（内置 work/browser-extension/.build.lock flock 互斥锁，禁止手工绕过并发删除 release/）→ 同步云酒馆并推送 kuroneko0514/st-ygo`，保证源码仓（`st`）、热更通道（R2 + jsDelivr `hot-updates`）、发行仓（`st-ygo`）与云酒馆四端一致。
  - **保持本地 `main` 与 `origin/main` 零分叉**：开工前先检查 `git status` 与 `git fetch origin`；严禁长期积累未同步的本地孤立提交，亦禁止用临时对象树嫁接绕过本地分支同步。
  - **卡组池与角色卡构筑准入门禁**：严禁将无对应 Pilot 识别或零展开路线的牌表放入活跃 `DeckLibrary.json`（未补齐展开的统一放 `DeckLibraryPending.json` 并在 `ygo/docs/PENDING_DECK_ROUTES.md` 登记）；任何对策略、卡组库或角色卡构筑的改动必须通过 `tests/deck-library-coverage.test.mjs`、`tests/all-pilots-runtime-fallback.test.mjs`、`tests/maliss-lancea-fallback.test.mjs` 与 `tests/hot-update-manager.test.mjs`（亦已接入 GitHub Actions 发布前强制门禁）。
