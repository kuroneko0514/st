import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { registerHooks } from 'node:module';
import { fileURLToPath } from 'node:url';

registerHooks({
  resolve(specifier, context, next) {
    try {
      return next(specifier, context);
    } catch (error) {
      if (specifier.startsWith('.') && !/\.[a-z]+$/i.test(specifier)) {
        return next(specifier + '.ts', context);
      }
      throw error;
    }
  },
});

const { resolveDuelDirective } = await import('../../src/core/duel/browser/OpponentDeckMatcher.ts');

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const CARD_PATH = path.join(__dirname, 'dist', '大师决斗.json');

const card = JSON.parse(fs.readFileSync(CARD_PATH, 'utf8'));

// 1. V3 / V2 top-level sync checks
assert.equal(card.spec, 'chara_card_v3');
assert.equal(card.spec_version, '3.0');
assert.equal(card.name, card.data.name);
assert.equal(card.description, card.data.description);
assert.equal(card.first_mes, card.data.first_mes);
assert.equal(card.scenario, card.data.scenario);
assert.ok(card.data.character_book && typeof card.data.character_book.extensions === 'object');
assert.ok(Array.isArray(card.data.character_book.entries) && card.data.character_book.entries.length >= 1);

// 2. Greetings checks (swipe 0 = opening frontend marker, swipes 1..4 = 4 story openings)
assert.equal(card.data.first_mes, '<DuelOmniverseOpening/>', 'first_mes must be opening frontend marker');
const storyGreetings = card.data.alternate_greetings;
assert.ok(storyGreetings.length >= 4, 'expected 4 story alternate_greetings');
for (const [idx, g] of storyGreetings.entries()) {
  assert.ok(g.includes('<StatusPlaceHolderImpl/>'), `story greeting ${idx} missing <StatusPlaceHolderImpl/>`);
  assert.ok(g.includes('<UpdateVariable>') && g.includes('<initvar>') && g.includes('</initvar>') && g.includes('</UpdateVariable>'),
    `story greeting ${idx} missing <UpdateVariable><initvar> block`);
  assert.ok(g.indexOf('</UpdateVariable>') < g.indexOf('<StatusPlaceHolderImpl/>'),
    `story greeting ${idx} must place <UpdateVariable> before <StatusPlaceHolderImpl/>`);
}
const allGreetings = [card.data.first_mes, ...storyGreetings];

// 3. Lorebook dual-position & MVU initvar English-only contract
const entries = card.data.character_book.entries;
for (const e of entries) {
  assert.ok(e.position === 'before_char' || e.position === 'after_char', `invalid entry.position: ${e.position}`);
  assert.ok(!/\[mvu_(?:plot|update)\]/.test(e.content), `entry body must not contain routing tag: ${e.comment}`);
}
const initEntry = entries.find(e => e.comment.includes('[initvar]'));
assert.ok(initEntry && initEntry.enabled === false, 'initvar entry must exist and be disabled');
assert.ok(initEntry.content.includes('世界:') && initEntry.content.includes('玩家:') && initEntry.content.includes('角色: {}'));
assert.ok(!/物品|备注|关系|\bitems\b|\bnote\b|\brelation\b/.test(initEntry.content), 'initvar must not contain removed fields');

// 3b. Dual battle-report interpretation mode entries
const baseDuelEntry = entries.find(e => e.id === 3);
const novelModeEntry = entries.find(e => e.comment.startsWith('战报演绎模式 · 全程小说演绎'));
const summaryModeEntry = entries.find(e => e.comment.startsWith('战报演绎模式 · 终盘速接自由发挥'));
assert.ok(baseDuelEntry && baseDuelEntry.constant === true && baseDuelEntry.enabled === true, 'base duel rule entry missing or misconfigured');
assert.ok(novelModeEntry && novelModeEntry.enabled === true && novelModeEntry.constant === false, 'novel report mode entry must be enabled by default and keyword-triggered');
assert.ok(summaryModeEntry && summaryModeEntry.enabled === false && summaryModeEntry.constant === false, 'summary report mode entry must be disabled by default and keyword-triggered');
for (const modeEntry of [novelModeEntry, summaryModeEntry]) {
  assert.ok(modeEntry.keys.includes('【决斗战报】'), `${modeEntry.comment} must trigger on 【决斗战报】`);
  assert.equal(modeEntry.extensions.position, 4, `${modeEntry.comment} must inject at depth`);
  assert.equal(modeEntry.extensions.depth, 2, `${modeEntry.comment} must inject at depth 2`);
  assert.equal(modeEntry.extensions.scan_depth, 2, `${modeEntry.comment} must use scan_depth 2`);
}
assert.ok(card.data.system_prompt.includes('战报演绎模式'), 'system_prompt must reference battle report interpretation mode');

// 4. Regex scripts compile, ordering & sanity check
const regexes = card.data.extensions.regex_scripts;
assert.equal(regexes.length, 9);
assert.equal(regexes[0].id, 'duel-omniverse-no-send-mvu-update');
assert.equal(regexes[1].id, 'duel-omniverse-hide-mvu-update');
assert.ok(
  regexes.findIndex(r => r.id === 'duel-omniverse-hide-mvu-update') <
  regexes.findIndex(r => r.id === 'mdpro3-ygo-duel-card-1b'),
  'MVU update hide regex must run before <ygo-duel> card beautifier'
);
const oldReportRegex = regexes.find(r => r.id === 'duel-omniverse-no-send-old-battle-report');
assert.ok(oldReportRegex, 'missing old battle report prompt-strip regex');
assert.deepEqual(oldReportRegex.placement, [1]);
assert.equal(oldReportRegex.promptOnly, true);
assert.equal(oldReportRegex.markdownOnly, false);
assert.equal(oldReportRegex.minDepth, 1);
assert.equal(oldReportRegex.maxDepth, null);
const oldReportMatch = oldReportRegex.findRegex.match(/^\/([\s\S]+)\/([gimsuy]*)$/);
const oldReportRe = new RegExp(oldReportMatch[1], oldReportMatch[2]);
const sampleReport = '【决斗战报】\n对手（P2）：十六夜秋\n结果：P1获胜；第4回合结束（结束原因：LP 归零）\n最终 LP：P1 6400 / P2 0\n\n【双方卡组】\nP1 主卡组：码丽丝\n\n【登场卡片资料】\n长文本……\n\n【玩家接下来的行动】\n收起决斗盘。';
const compactedReport = sampleReport.replace(oldReportRe, oldReportRegex.replaceString);
assert.ok(!compactedReport.includes('【双方卡组】') && !compactedReport.includes('【登场卡片资料】'), 'old battle report body must be stripped');
assert.ok(compactedReport.includes('对手（P2）：十六夜秋') && compactedReport.includes('【玩家接下来的行动】\n收起决斗盘。'), 'old battle report summary and player action must be kept');

const foldReportRegex = regexes.find(r => r.id === 'duel-omniverse-battle-report-fold');
assert.ok(foldReportRegex, 'missing battle report display fold regex');
assert.deepEqual(foldReportRegex.placement, [1]);
assert.equal(foldReportRegex.markdownOnly, true);
assert.equal(foldReportRegex.promptOnly, false);
assert.equal(foldReportRegex.minDepth, null);
assert.equal(foldReportRegex.maxDepth, null);
const foldReportMatch = foldReportRegex.findRegex.match(/^\/([\s\S]+)\/([gimsuy]*)$/);
const foldReportRe = new RegExp(foldReportMatch[1], foldReportMatch[2]);
const foldedReport = sampleReport.replace(foldReportRe, foldReportRegex.replaceString);
assert.ok(foldedReport.includes('<details class="fer-br">') && foldedReport.includes('<summary class="fer-br-bar">'), 'battle report must wrap in <details>');
assert.ok(foldedReport.startsWith('<div class="fer-br-wrap"><style>'), 'battle report <style> must live inside wrapper div so DOMParser/body.innerHTML hooks never hoist it to head');
assert.ok(foldedReport.includes('十六夜秋') && foldedReport.includes('P1 6400 / P2 0') && foldedReport.includes('【双方卡组】'), 'battle report display must preserve metadata and log inside details');
assert.ok(foldedReport.endsWith('\n\n【玩家接下来的行动】\n收起决斗盘。'), 'player next action must remain visible outside folded details');
for (const r of regexes) {
  const m = r.findRegex.match(/^\/([\s\S]+)\/([gimsuy]*)$/);
  assert.ok(m, `invalid findRegex format on ${r.id}`);
  const re = new RegExp(m[1], m[2]);
  assert.ok(re instanceof RegExp);
  assert.equal(r.substituteRegex, 0, `${r.id} should use substituteRegex: 0`);
}
const openingRegex = regexes.find(r => r.id === 'duel-omniverse-opening-ui');
assert.ok(openingRegex && openingRegex.replaceString.includes('opening.html'), 'opening UI remote loader regex missing');
const loaderScriptMatch = openingRegex.replaceString.match(/<script>([\s\S]*?)<\/script>/);
assert.ok(loaderScriptMatch, 'opening UI remote loader missing inline <script>');
new vm.Script(loaderScriptMatch[1]);

const webOpeningPath = path.join(__dirname, 'dist', 'web', 'opening.html');
const webStatusPath = path.join(__dirname, 'dist', 'web', 'status_bar.html');
assert.ok(fs.existsSync(webOpeningPath), 'dist/web/opening.html missing');
assert.ok(fs.existsSync(webStatusPath), 'dist/web/status_bar.html missing');
const webOpeningHtml = fs.readFileSync(webOpeningPath, 'utf8');
assert.ok(webOpeningHtml.includes('do-opening-root'), 'dist/web/opening.html missing do-opening-root');
assert.ok(webOpeningHtml.includes('md-report-mode-grid'), 'dist/web/opening.html missing report mode switcher');
const webScriptMatch = webOpeningHtml.match(/<script>([\s\S]*?)<\/script>/);
assert.ok(webScriptMatch, 'dist/web/opening.html missing inline <script>');
new vm.Script(webScriptMatch[1]);

const webStatusHtml = fs.readFileSync(webStatusPath, 'utf8');
assert.ok(webStatusHtml.includes('reportModePicker'), 'dist/web/status_bar.html missing reportModePicker');
const statusScriptMatch = webStatusHtml.match(/<script>([\s\S]*?)<\/script>/);
assert.ok(statusScriptMatch, 'dist/web/status_bar.html missing inline <script>');
new vm.Script(statusScriptMatch[1]);

// 5. Tavern Helper scripts syntax & removed-field check
const scripts = card.data.extensions.tavern_helper.scripts;
assert.equal(scripts.length, 2);
for (const s of scripts) {
  // Wrap in async function to allow top-level await in script syntax check
  const stripped = s.content.replace(/^\s*export\s+/gm, '');
  new vm.Script(`async function __check__() {\n${stripped}\n}`);
}
const loaderScript = scripts.find(s => s.id === 'duel-omniverse-mvu-loader');
assert.ok(loaderScript, 'missing duel-omniverse-mvu-loader script');
assert.ok(!/if\s*\(\s*window\.Mvu\s*\)\s*return/.test(loaderScript.content), 'mvu_loader must not gate mirror loop on synchronous window.Mvu');
async function runMvuLoaderCase({ parent = {}, failUrls = [] }) {
  const imported = [];
  let readyCb = null;
  const ctx = {
    window: { parent },
    console: { warn() {} },
    $: fn => { readyCb = fn; },
    __mockImport: async specifier => {
      imported.push(specifier);
      if (failUrls.includes(specifier)) throw new Error(`failed: ${specifier}`);
      return {};
    },
  };
  const rewritten = loaderScript.content.replace(/\bimport\s*\(/g, '__mockImport(');
  assert.notEqual(rewritten, loaderScript.content, 'mvu_loader must invoke dynamic import()');
  new vm.Script(rewritten).runInNewContext(ctx);
  assert.equal(typeof readyCb, 'function', 'mvu_loader must register $() ready callback');
  const loaded = await readyCb();
  return { imported, loaded };
}
{
  const r1 = await runMvuLoaderCase({});
  assert.equal(r1.loaded, true);
  assert.equal(r1.imported.length, 1, 'mvu_loader must stop after first successful mirror instead of double-loading MVU');
  assert.ok(r1.imported[0].includes('testingcf.jsdelivr.net'));

  const r2 = await runMvuLoaderCase({
    failUrls: ['https://testingcf.jsdelivr.net/gh/MagicalAstrogy/MagVarUpdate/artifact/bundle.js'],
  });
  assert.equal(r2.loaded, true);
  assert.equal(r2.imported.length, 2, 'mvu_loader must fall back to second mirror when first mirror fails');
  assert.ok(r2.imported[1].includes('cdn.jsdelivr.net'));

  const r3 = await runMvuLoaderCase({ parent: { Mvu: {} } });
  assert.equal(r3.loaded, true);
  assert.equal(r3.imported.length, 0, 'mvu_loader must skip loading when window.parent.Mvu already exists');

  const r4 = await runMvuLoaderCase({ parent: { 'th_unique_check.MVU变量框架': new Set(['global-mvu']) } });
  assert.equal(r4.loaded, true);
  assert.equal(r4.imported.length, 0, 'mvu_loader must skip loading when MVU unique registry already has an instance');
}

const zodScript = scripts.find(s => s.id === 'duel-omniverse-mvu-zod-schema');
assert.ok(zodScript.content.includes('世界') && zodScript.content.includes('玩家') && zodScript.content.includes('角色'));
assert.ok(!/物品|备注|关系|\bitems\b|\bnote\b|\brelation\b/.test(zodScript.content), 'zod schema must not contain removed fields');

// 6. Verify every deck name cited in lorebook resolves via OpponentDeckMatcher without fallback
const citedDecks = [
  '光之黄金柜', '黑魔术师', '混沌战士', '三幻神', '青眼白龙', '青眼混沌极龙', '真红眼', '真红眼龙骑士',
  '卡通', '守墓', '阿匹卜', '破坏剑士', '千年艾克佐迪亚',
  '英雄', '电子龙', '电子暗黑', '宝玉兽', '古代的机械', '尤贝尔', '三幻魔',
  '同调士', '红莲魔龙', '黑羽', '科技属',
  '希望皇 霍普', '银河眼',
  '异色眼', 'D/D/D', '疾行机人', '捕食植物', '急袭猛禽', '妖仙兽', '超重武者',
  '码语者', '枪管', '转生炎兽', '淘气仙星', '海晶少女', '火灵天星', '幻变骚灵',
  '码丽丝', '雷火沸动', '蛇眼', '天杯龙', '刻魔均', '龙尾', '白森林', '味美喵', '纯爱妖精', '俱舍怒威族', '百夫长骑士', '荷鲁斯',
  '烙印', '相剑', '斩机', '自奏圣乐', '肃声', '雷龙', '光道', '十二兽', '教导', '神碑', '红莲魔兽', '饼蛙', '龙骑兵团',
  '半龙女仆', '拉比林斯', '闪刀姬', '虫惑魔', '魔偶甜点', '直播双子', '六花', '魔女术', '驱魔姐妹',
  '珠泪哀歌族',
];

const missed = [];
for (const deckName of citedDecks) {
  const res = resolveDuelDirective({ opponent: '', deck: deckName, strength: '中坚', first: '随机' });
  if (!res || res.matchedBy === 'fallback') {
    missed.push({ deckName, matchedBy: res?.matchedBy, picked: res?.entry?.archetype });
  }
}
assert.deepEqual(missed, [], `Unmatched lorebook deck names: ${JSON.stringify(missed)}`);

console.log(JSON.stringify({
  ok: true,
  card: path.basename(CARD_PATH),
  greetings: allGreetings.length,
  lorebookEntries: entries.length,
  regexScripts: regexes.length,
  tavernHelperScripts: scripts.length,
  verifiedCitedDecks: citedDecks.length,
  fallbackCount: 0,
}, null, 2));
