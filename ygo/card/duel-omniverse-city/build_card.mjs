import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SRC_DIR = path.join(__dirname, 'src');
const DIST_DIR = path.join(__dirname, 'dist');

function cardPathFor(name) {
  const reject = () => { throw Object.assign(new Error('Invalid card filename'), { status: 400 }); };
  if (typeof name !== 'string' || !name.trim() || name === '.' || name.includes('..')
      || /[\\/\p{Cc}\p{Cs}]/u.test(name) || name.toLowerCase() === 'build-manifest'
      || Buffer.byteLength(name + '.json') > 255) reject();
  const root = path.resolve(DIST_DIR);
  const file = path.resolve(root, name + '.json');
  if (path.dirname(file) !== root || path.relative(root, file) !== name + '.json') reject();
  const dir = fs.lstatSync(root, { throwIfNoEntry: false });
  const entry = fs.lstatSync(file, { throwIfNoEntry: false });
  if (dir && (!dir.isDirectory() || fs.realpathSync.native(root) !== root)) reject();
  if (entry && (!entry.isFile() || entry.nlink !== 1)) reject();
  return file;
}

const YGO_ROOT = path.resolve(__dirname, '..', '..');
const DUEL_CARD_REGEX_PATH = path.join(YGO_ROOT, 'src', 'extension', 'ygo-duel-card.regex.json');

function readText(relPath) {
  return fs.readFileSync(path.join(SRC_DIR, relPath), 'utf8').replace(/\r\n/g, '\n').trim();
}

function makeEntry({
  id,
  comment,
  content,
  keys = [],
  constant = false,
  enabled = true,
  insertion_order = 100,
  position = 'before_char',
  extPosition = 0,
  depth = 4,
  role = 0,
  scan_depth = null,
}) {
  return {
    id,
    keys,
    secondary_keys: [],
    comment,
    content,
    constant,
    selective: false,
    insertion_order,
    enabled,
    position,
    use_regex: false,
    extensions: {
      position: extPosition,
      exclude_recursion: true,
      display_index: id,
      probability: 100,
      useProbability: true,
      depth,
      selectiveLogic: 0,
      outlet_name: '',
      group: '',
      group_override: false,
      group_weight: 100,
      prevent_recursion: false,
      delay_until_recursion: false,
      scan_depth,
      match_whole_words: null,
      use_group_scoring: false,
      case_sensitive: null,
      automation_id: '',
      role,
      vectorized: false,
      sticky: 0,
      cooldown: 0,
      delay: 0,
      match_persona_description: false,
      match_character_description: false,
      match_character_personality: false,
      match_character_depth_prompt: false,
      match_scenario: false,
      match_creator_notes: false,
      triggers: [],
      ignore_budget: false,
    },
  };
}

function build() {
  const meta = JSON.parse(readText('meta.json'));
  cardPathFor(meta?.name);
  const description = readText('description.md');
  const systemPrompt = readText('system_prompt.md');
  const postHistory = readText('post_history_instructions.md');

  const greetingManifest = JSON.parse(readText('greetings/manifest.json'));
  const greetings = greetingManifest.map(g => readText(`greetings/${g.file}`));
  if (greetings.length === 0) throw new Error('至少需要 1 个开场白');
  const firstMes = '<DuelOmniverseOpening/>';
  const altGreetings = greetings;

  const WEB_DIR = path.join(DIST_DIR, 'web');
  const WEB_ASSETS_DIR = path.join(WEB_DIR, 'assets');
  fs.rmSync(WEB_DIR, { recursive: true, force: true });
  fs.mkdirSync(WEB_ASSETS_DIR, { recursive: true });

  function publishAsset(srcRelPath, webRelPath) {
    const srcAbs = path.join(SRC_DIR, srcRelPath);
    const dstAbs = path.join(WEB_DIR, webRelPath);
    fs.mkdirSync(path.dirname(dstAbs), { recursive: true });
    fs.copyFileSync(srcAbs, dstAbs);
    return webRelPath.replace(/\\/g, '/');
  }

  const GITHUB_REPO_PATH = 'kuroneko0514/st@main/ygo/card/duel-omniverse-city/dist/web/';
  const GITHUB_PINNED_REF = '93c80ed';
  const GITHUB_PINNED_PATH = `kuroneko0514/st@${GITHUB_PINNED_REF}/ygo/card/duel-omniverse-city/dist/web/`;
  const GITHUB_RAW_PATH = 'kuroneko0514/st/main/ygo/card/duel-omniverse-city/dist/web/';

  function buildRemoteLoaderHtml(pageFile, titleText, minMarker) {
    const markerLiteral = JSON.stringify(minMarker || '');
    return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${titleText}</title>
<style>
  html, body { margin: 0; padding: 0; background: transparent; color: #dbe8ff; font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif; }
  .do-remote-loading {
    min-height: 120px; display: flex; align-items: center; justify-content: center; flex-direction: column; gap: 8px;
    padding: 24px 16px; border-radius: 10px; background: linear-gradient(180deg, #050a18, #081126);
    border: 1px solid rgba(103, 184, 255, 0.28); font-size: 13px; letter-spacing: 0.08em; text-align: center;
  }
  .do-remote-sub { font-size: 11px; color: #8fa6cf; }
</style>
</head>
<body>
<div class="do-remote-loading" id="do-remote-loading">
  <div>正在从云端加载「${titleText}」界面...</div>
  <div class="do-remote-sub" id="do-remote-sub">优先连接国内加速镜像</div>
</div>
<script>
(async function () {
  var BASES = [
    'https://testingcf.jsdelivr.net/gh/${GITHUB_REPO_PATH}',
    'https://fastly.jsdelivr.net/gh/${GITHUB_REPO_PATH}',
    'https://testingcf.jsdelivr.net/gh/${GITHUB_PINNED_PATH}',
    'https://cdn.jsdelivr.net/gh/${GITHUB_REPO_PATH}',
    'https://raw.githubusercontent.com/${GITHUB_RAW_PATH}'
  ];
  var MIN_MARKER = ${markerLiteral};
  var sub = document.getElementById('do-remote-sub');
  var html = '';
  var hitBase = '';
  var fallbackHtml = '';
  var fallbackBase = '';
  for (var i = 0; i < BASES.length; i++) {
    try {
      var res = await fetch(BASES[i] + '${pageFile}', { cache: 'no-cache' });
      if (res.ok) {
        var txt = await res.text();
        if (txt && txt.indexOf('<body') !== -1) {
          if (!fallbackHtml) {
            fallbackHtml = txt;
            fallbackBase = BASES[i];
          }
          if (!MIN_MARKER || txt.indexOf(MIN_MARKER) !== -1) {
            html = txt;
            hitBase = BASES[i];
            break;
          }
        }
      }
    } catch (_e) {}
  }
  if (!html && fallbackHtml) {
    html = fallbackHtml;
    hitBase = fallbackBase;
  }
  if (!html) {
    if (sub) sub.textContent = '远端界面加载失败，请检查网络或确认 GitHub 仓库已推送 dist/web/${pageFile}。';
    return;
  }
  var baseEl = document.querySelector('base') || document.createElement('base');
  baseEl.href = hitBase;
  document.head.prepend(baseEl);

  var parsed = new DOMParser().parseFromString(html, 'text/html');
  parsed.head.querySelectorAll('link[rel="stylesheet"], style').forEach(function (node) {
    document.head.appendChild(document.importNode(node, true));
  });
  var scripts = [];
  document.body.innerHTML = '';
  Array.from(parsed.body.childNodes).forEach(function (node) {
    if (node.nodeName === 'SCRIPT') {
      scripts.push(node);
    } else {
      document.body.appendChild(document.importNode(node, true));
    }
  });
  scripts.forEach(function (oldScript) {
    var s = document.createElement('script');
    Array.from(oldScript.attributes).forEach(function (a) { s.setAttribute(a.name, a.value); });
    s.textContent = oldScript.textContent || '';
    document.body.appendChild(s);
  });
})();
</script>
</body>
</html>`;
  }

  const statusBarHtml = readText('ui/status_bar.html');
  fs.writeFileSync(path.join(WEB_DIR, 'status_bar.html'), statusBarHtml + '\n', 'utf8');

  // Generate lightweight appearance catalog JSON + publish cosmetic preview thumbnails
  try {
    const cosSrcRoot = path.join(SRC_DIR, 'ui', 'assets', 'cosmetics');
    const cosDstRoot = path.join(WEB_ASSETS_DIR, 'cosmetics');
    const thumbSets = {};
    for (const sub of ['fields', 'graves', 'mates', 'stands', 'protectors']) {
      thumbSets[sub] = new Set();
      const sdir = path.join(cosSrcRoot, sub);
      const ddir = path.join(cosDstRoot, sub);
      if (fs.existsSync(sdir)) {
        fs.mkdirSync(ddir, { recursive: true });
        for (const f of fs.readdirSync(sdir)) {
          if (!f.endsWith('.webp')) continue;
          fs.copyFileSync(path.join(sdir, f), path.join(ddir, f));
          thumbSets[sub].add(f.slice(0, -5));
        }
      }
    }
    const isNamed = name => Boolean(name)
      && !/^\d+$/.test(String(name).trim())
      && !/^Grave_\d+$/i.test(String(name).trim())
      && !/^coming\s*soon$/i.test(String(name).trim());
    const ftTxt = fs.readFileSync(path.join(YGO_ROOT, 'src', 'core', 'field', 'FieldThemes.ts'), 'utf8');
    const fields = [];
    for (const m of ftTxt.matchAll(/"id":\s*"([^"]+)",\s*"name":\s*"([^"]+)"/g)) {
      if (isNamed(m[2])) fields.push([m[1], m[2], thumbSets.fields.has(m[1]) ? 1 : 0]);
    }
    const gkRaw = JSON.parse(fs.readFileSync(path.join(YGO_ROOT, 'assets', 'grave-kits', 'catalog.json'), 'utf8'));
    const graves = gkRaw.filter(x => isNamed(x.name)).map(x => [x.id, x.name, thumbSets.graves.has(String(x.id)) ? 1 : 0]);
    const prRaw = JSON.parse(fs.readFileSync(path.join(YGO_ROOT, 'assets', 'protectors', 'materials.json'), 'utf8'));
    const protectors = (prRaw.items || []).filter(x => isNamed(x.name)).map(x => [x.id, x.name, thumbSets.protectors.has(String(x.id)) ? 1 : 0]);
    const mtRaw = JSON.parse(fs.readFileSync(path.join(YGO_ROOT, 'assets', 'mates', 'catalog.json'), 'utf8'));
    const premRaw = JSON.parse(fs.readFileSync(path.join(YGO_ROOT, 'assets', 'mates', 'premium.json'), 'utf8'));
    const premiumVariantIds = new Set((premRaw.rules || []).flatMap(r => r.variantIds || []));
    const mates = (mtRaw.mates || [])
      .filter(x => x.available && !premiumVariantIds.has(x.id) && isNamed(x.name))
      .map(x => [x.id, x.name, thumbSets.mates.has(String(x.id)) ? 1 : 0]);
    const stands = (mtRaw.stands || [])
      .filter(x => x.available && isNamed(x.name))
      .map(x => [x.id, x.name, thumbSets.stands.has(String(x.id)) ? 1 : 0]);
    let bgm = undefined;
    try {
      const bgmContract = JSON.parse(
        fs.readFileSync(path.join(YGO_ROOT, 'assets', 'audio', 'bgm', 'source-contract.json'), 'utf8')
      );
      const std = idx => {
        const n = String(idx).padStart(2, '0');
        return [`BGM_DUEL_NORMAL_${n}`, `BGM_DUEL_KEYCARD_${n}`, `BGM_DUEL_CLIMAX_${n}`];
      };
      const T3 = ['常态', '王牌', '高潮'];
      const T2 = ['前半', '高潮'];
      const T1 = ['全曲'];
      const bgmSets = [
        { id: 'std_01', name: '标准决斗 01', sub: '森林 / 未界域 / 樱色森林 / 白雪森林', cat: 'standard', tracks: std(1), stages: T3 },
        { id: 'std_02', name: '标准决斗 02', sub: '魔导书廊 / 齿轮镇 / 教导圣堂', cat: 'standard', tracks: std(2), stages: T3 },
        { id: 'std_03', name: '标准决斗 03', sub: '仪式之间 / 荒野的神殿', cat: 'standard', tracks: std(3), stages: T3 },
        { id: 'std_04', name: '标准决斗 04', sub: '火山 / 星遗物沉眠的废墟', cat: 'standard', tracks: std(4), stages: T3 },
        { id: 'std_05', name: '标准决斗 05', sub: '异国首都', cat: 'standard', tracks: std(5), stages: T3 },
        { id: 'std_06', name: '标准决斗 06', sub: '生机盎然的碧蓝大海 / 辉石洞窟', cat: 'standard', tracks: std(6), stages: T3 },
        { id: 'std_07', name: '标准决斗 07', sub: '夜晚的摩天楼', cat: 'standard', tracks: std(7), stages: T3 },
        { id: 'std_08', name: '标准决斗 08', sub: '日本第一高中生决胜赛', cat: 'standard', tracks: std(8), stages: T3 },
        { id: 'std_09', name: '标准决斗 09', sub: '魔幻甜点・城堡 / 鬼计之馆', cat: 'standard', tracks: std(9), stages: T3 },
        { id: 'std_10', name: '标准决斗 10', sub: '经典决斗曲 10', cat: 'standard', tracks: std(10), stages: T3 },
        { id: 'std_11', name: '标准决斗 11', sub: '北斗天熊・大舀取号 / 电子足球', cat: 'standard', tracks: std(11), stages: T3 },
        { id: 'std_12', name: '标准决斗 12', sub: '突异变种研究所 / 六世坏 / 罪宝遗迹 / 电脑宇宙', cat: 'standard', tracks: std(12), stages: T3 },
        { id: 'std_13', name: '标准决斗 13', sub: '相剑的灵峰', cat: 'standard', tracks: std(13), stages: T3 },
        { id: 'std_14', name: '标准决斗 14', sub: '恶魔宫殿', cat: 'standard', tracks: std(14), stages: T3 },
        { id: 'std_15', name: '标准决斗 15', sub: '冰封的世界 / 虫惑魔森林', cat: 'standard', tracks: std(15), stages: T3 },
        { id: 'std_16', name: '标准决斗 16', sub: '古代决斗回忆 / 苏醒的天空殿 / 青眼的灵堂', cat: 'standard', tracks: std(16), stages: T3 },
        { id: 'f_01', name: '邪恶★双子', sub: 'F01 · 单曲循环', cat: 'theme', tracks: bgmContract.special['38'], stages: T1 },
        { id: 'f_02', name: '失落世界', sub: 'F02 · 双段', cat: 'theme', tracks: bgmContract.special['34'], stages: T2 },
        { id: 'f_03', name: '闪略行动模拟区域（闪刀姬）', sub: 'F03 · 三段', cat: 'theme', tracks: bgmContract.special['40'], stages: T3 },
        { id: 'f_04', name: '烙印剧城 惨绝戏', sub: 'F04 · 双段', cat: 'theme', tracks: bgmContract.special['42'], stages: T2 },
        { id: 'f_05', name: '无数生命长眠的墓地', sub: 'F05 · 双段', cat: 'theme', tracks: bgmContract.special['41'], stages: T2 },
        { id: 'f_06', name: '主题决斗场地 F06', sub: 'F06 · 双段', cat: 'theme', tracks: bgmContract.special['47'], stages: T2 },
        { id: 'f_07', name: '足球场', sub: 'F07 · 双段', cat: 'theme', tracks: bgmContract.special['46'], stages: T2 },
        { id: 'f_08', name: '白银的迷宫城・拉比丽斯', sub: 'F08 · 双段', cat: 'theme', tracks: bgmContract.special['39'], stages: T2 },
        { id: 'f_09', name: '“K9刑侦案件”', sub: 'F09 · 双段', cat: 'theme', tracks: bgmContract.special['48'], stages: T2 },
        { id: 'f_10', name: '霓虹闪烁的未来都市', sub: 'F10 · 三段', cat: 'theme', tracks: bgmContract.special['49'], stages: T3 },
        { id: 'f_11', name: '妖精领域圣咏花园', sub: 'F11 · 双段', cat: 'theme', tracks: bgmContract.special['51'], stages: T2 },
        { id: 'rate_01', name: '排位决斗专属 (RATE01)', sub: '全场地 5% 彩蛋曲', cat: 'event', tracks: bgmContract.rate, stages: T3 },
        { id: 'dc_01', name: '决斗者杯 01 (DC01)', sub: '角斗场活动池', cat: 'event', tracks: bgmContract.colosseum['2'], stages: T3 },
        { id: 'dc_02', name: '决斗者杯 02 (DC02)', sub: '角斗场活动池', cat: 'event', tracks: bgmContract.colosseum['3'], stages: T3 },
        { id: 'ex_01', name: '电脑宇宙 EX 01', sub: '单曲循环', cat: 'event', tracks: bgmContract.cyberse['2'], stages: T1 },
        { id: 'ex_02', name: '角斗场 EX 02', sub: '三段', cat: 'event', tracks: bgmContract.colosseum['1'], stages: T3 },
        { id: 'ex_03', name: 'WCS 世界赛 (EX 03)', sub: 'WCS 场地专属', cat: 'event', tracks: bgmContract.special['13'], stages: T3 },
        { id: 'ex_04', name: '角斗场 EX 04', sub: '三段', cat: 'event', tracks: bgmContract.colosseum['4'], stages: T3 },
        { id: 'ex_05', name: '角斗场 EX 05', sub: '三段', cat: 'event', tracks: bgmContract.colosseum['5'], stages: T3 },
        { id: 'ex_06', name: '角斗场 EX 06', sub: '单曲循环', cat: 'event', tracks: bgmContract.colosseum['6'], stages: T1 },
        { id: 'ex_07', name: '角斗场 EX 07', sub: '双段', cat: 'event', tracks: bgmContract.colosseum['7'], stages: T2 },
        { id: 'ex_08', name: 'WCS 2025 (EX 08)', sub: '单曲循环', cat: 'event', tracks: bgmContract.special['45'], stages: T1 },
        { id: 'ex_09', name: '同调杯 (EX 09)', sub: '双段', cat: 'event', tracks: bgmContract.special['504'], stages: T2 },
        { id: 'ex_10', name: '角斗场 EX 10', sub: '三段', cat: 'event', tracks: bgmContract.colosseum['8'], stages: T3 },
      ];
      bgm = {
        baseUrl: 'https://assets.kuroneko521.cc.cd/releases/w11-ff406fc8ce02ff87f06e40f0/assets/audio/bgm/',
        loops: bgmContract.loops || {},
        sets: bgmSets,
      };
    } catch (bgmErr) {
      console.warn('[build_card] BGM catalog generation skipped:', bgmErr?.message || bgmErr);
    }
    fs.writeFileSync(
      path.join(WEB_ASSETS_DIR, 'appearance_catalog.json'),
      JSON.stringify({ fields, graves, protectors, mates, stands, bgm }),
      'utf8'
    );
  } catch (err) {
    console.warn('[build_card] appearance_catalog.json generation skipped:', err?.message || err);
  }

  // Publish curated character cast gallery (WebP portraits + CGs + cast_gallery.json)
  try {
    const castManifestPath = path.join(SRC_DIR, 'ui', 'cast_gallery_manifest.json');
    const castSrcRoot = path.join(SRC_DIR, 'ui', 'assets', 'cast');
    const castDstRoot = path.join(WEB_ASSETS_DIR, 'cast');
    if (fs.existsSync(castManifestPath) && fs.existsSync(castSrcRoot)) {
      const CAST_META = [
        { slug: 'kitkallos', name: '水仙女人鱼', era: 'mist', eraLabel: '珠泪哀歌族', aliases: ['水仙女', '水仙女人鱼', '珠泪哀歌族·水仙女人鱼', '基特卡洛斯'] },
        { slug: 'rulkallos', name: '鲁莎卡人鱼', era: 'mist', eraLabel: '珠泪哀歌族', aliases: ['鲁莎卡', '鲁莎卡人鱼', '珠泪哀歌族·鲁莎卡人鱼'] },
        { slug: 'merrli', name: '梅洛人鱼', era: 'mist', eraLabel: '珠泪哀歌族', aliases: ['梅洛', '梅洛人鱼', '珠泪哀歌族·梅洛人鱼'] },
        { slug: 'scheiren', name: '塞壬人鱼', era: 'mist', eraLabel: '珠泪哀歌族', aliases: ['塞壬', '塞壬人鱼', '珠泪哀歌族·塞壬人鱼'] },
        { slug: 'havnis', name: '小美人鱼', era: 'mist', eraLabel: '珠泪哀歌族', aliases: ['小美人鱼', '哈弗人鱼', '珠泪哀歌族·小美人鱼'] },
        { slug: 'alice', name: '爱丽丝（码丽丝）', era: 'modern', eraLabel: '决斗港妹卡', aliases: ['爱丽丝', '白兔', '码丽丝', '白皇后'] },
        { slug: 'labrynth', name: '拉比林斯（白银城）', era: 'modern', eraLabel: '决斗港妹卡', aliases: ['拉比林斯', '白银城', '白银城之拉比林斯', '白银姬'] },
        { slug: 'lisette', name: '莉泽特（白森林）', era: 'modern', eraLabel: '决斗港妹卡', aliases: ['莉泽特', '白森林', '白森林的莉泽特'] },
        { slug: 'lo', name: '洛（肃声）', era: 'modern', eraLabel: '决斗港妹卡', aliases: ['洛', '肃声', '肃声之祈祷者 洛'] },
        { slug: 'martha', name: '玛尔法（驱魔姐妹）', era: 'modern', eraLabel: '决斗港妹卡', aliases: ['玛尔法', '驱魔姐妹', '驱魔姐妹·玛尔法'] },
        { slug: 'raye', name: '零一（闪刀姬）', era: 'modern', eraLabel: '决斗港妹卡', aliases: ['零一', '零衣', '闪刀姬', '闪刀姬-零衣'] },
        { slug: 'sera', name: '塞拉（虫惑魔）', era: 'modern', eraLabel: '决斗港妹卡', aliases: ['塞拉', '虫惑魔', '塞拉之虫惑魔'] },
        { slug: 'kisikil', name: '姬丝基勒（小红）', era: 'modern', eraLabel: '决斗港妹卡', aliases: ['姬丝基勒', '小红', '直播双子'] },
        { slug: 'lilla', name: '璃拉（小蓝）', era: 'modern', eraLabel: '决斗港妹卡', aliases: ['璃拉', '小蓝（双子）', '邪恶双子'] },
        { slug: 'verre', name: '薇儿（魔女术）', era: 'modern', eraLabel: '决斗港妹卡', aliases: ['薇儿', '魔女术', '魔女术工匠·薇儿'] },
        { slug: 'xiaolan', name: '小蓝（半龙女仆）', era: 'modern', eraLabel: '决斗港妹卡', aliases: ['小蓝', '洗衣龙女', '半龙女仆'] },
        { slug: 'botan', name: '牡丹（六花）', era: 'modern', eraLabel: '决斗港妹卡', aliases: ['牡丹', '六花', '六花圣'] },
        { slug: 'magileine', name: '玛德莲（魔偶甜点）', era: 'modern', eraLabel: '决斗港妹卡', aliases: ['玛德莲', '魔偶甜点', '布丁公主'] },
        { slug: 'dm_yami_yugi', name: '暗游戏', era: 'dm', eraLabel: 'DM', aliases: ['暗游戏', '阿图姆', '法老王'] },
        { slug: 'dm_yugi', name: '武藤游戏', era: 'dm', eraLabel: 'DM', aliases: ['武藤游戏', '表游戏', '游戏'] },
        { slug: 'dm_kaiba', name: '海马濑人', era: 'dm', eraLabel: 'DM', aliases: ['海马濑人', '海马', '社长'] },
        { slug: 'dm_jonouchi', name: '城之内克也', era: 'dm', eraLabel: 'DM', aliases: ['城之内克也', '城之内'] },
        { slug: 'dm_anzu', name: '真崎杏子', era: 'dm', eraLabel: 'DM', aliases: ['真崎杏子', '杏子'] },
        { slug: 'dm_mai', name: '孔雀舞', era: 'dm', eraLabel: 'DM', aliases: ['孔雀舞', '舞'] },
        { slug: 'dm_ishizu', name: '伊西丝', era: 'dm', eraLabel: 'DM', aliases: ['伊西丝', '伊西丝·伊修达尔'] },
        { slug: 'dm_marik', name: '马利克', era: 'dm', eraLabel: 'DM', aliases: ['马利克', '暗马利克'] },
        { slug: 'dm_bakura', name: '暗貘良', era: 'dm', eraLabel: 'DM', aliases: ['暗貘良', '貘良了', '貘良'] },
        { slug: 'dm_pegasus', name: '贝卡斯', era: 'dm', eraLabel: 'DM', aliases: ['贝卡斯', '帕伽索斯'] },
        { slug: 'dm_rishid', name: '利希德', era: 'dm', eraLabel: 'DM', aliases: ['利希德'] },
        { slug: 'gx_judai', name: '游城十代', era: 'gx', eraLabel: 'GX', aliases: ['游城十代', '十代'] },
        { slug: 'gx_asuka', name: '天上院明日香', era: 'gx', eraLabel: 'GX', aliases: ['天上院明日香', '明日香'] },
        { slug: 'gx_johan', name: '约翰', era: 'gx', eraLabel: 'GX', aliases: ['约翰', '约翰·安德森'] },
        { slug: 'gx_yubel', name: '尤贝尔', era: 'gx', eraLabel: 'GX', aliases: ['尤贝尔'] },
        { slug: 'gx_ryo', name: '丸藤亮', era: 'gx', eraLabel: 'GX', aliases: ['丸藤亮', '凯撒亮', '地狱凯撒'] },
        { slug: 'gx_cronos', name: '库洛诺斯', era: 'gx', eraLabel: 'GX', aliases: ['库洛诺斯', '库洛诺斯教授'] },
        { slug: '5ds_yusei', name: '不动游星', era: '5ds', eraLabel: "5D's", aliases: ['不动游星', '游星'] },
        { slug: '5ds_jack', name: '杰克·阿特拉斯', era: '5ds', eraLabel: "5D's", aliases: ['杰克', '杰克·阿特拉斯'] },
        { slug: '5ds_aki', name: '十六夜秋', era: '5ds', eraLabel: "5D's", aliases: ['十六夜秋', '黑蔷薇魔女'] },
        { slug: '5ds_crow', name: '克罗', era: '5ds', eraLabel: "5D's", aliases: ['克罗', '克罗·霍根'] },
        { slug: '5ds_bruno', name: '布鲁诺', era: '5ds', eraLabel: "5D's", aliases: ['布鲁诺', '安提诺米'] },
        { slug: 'zexal_yuma', name: '九十九游马', era: 'zexal', eraLabel: 'ZEXAL', aliases: ['九十九游马', '游马'] },
        { slug: 'zexal_kotori', name: '观月小鸟', era: 'zexal', eraLabel: 'ZEXAL', aliases: ['观月小鸟', '小鸟'] },
        { slug: 'zexal_kaito', name: '天城快斗', era: 'zexal', eraLabel: 'ZEXAL', aliases: ['天城快斗', '快斗'] },
        { slug: 'zexal_shark', name: '神代凌牙', era: 'zexal', eraLabel: 'ZEXAL', aliases: ['神代凌牙', '凌牙', '鲨鱼'] },
        { slug: 'zexal_astral', name: '星光体', era: 'zexal', eraLabel: 'ZEXAL', aliases: ['星光体', '阿斯特拉尔'] },
        { slug: 'arcv_yuya', name: '榊游矢', era: 'arcv', eraLabel: 'ARC-V', aliases: ['榊游矢', '游矢'] },
        { slug: 'arcv_yuzu', name: '柊柚子', era: 'arcv', eraLabel: 'ARC-V', aliases: ['柊柚子', '柚子'] },
        { slug: 'arcv_reiji', name: '赤马零儿', era: 'arcv', eraLabel: 'ARC-V', aliases: ['赤马零儿', '零儿'] },
        { slug: 'arcv_shun', name: '黑咲隼', era: 'arcv', eraLabel: 'ARC-V', aliases: ['黑咲隼', '隼'] },
        { slug: 'arcv_yugo', name: '游吾', era: 'arcv', eraLabel: 'ARC-V', aliases: ['游吾'] },
        { slug: 'arcv_yuri', name: '游里', era: 'arcv', eraLabel: 'ARC-V', aliases: ['游里'] },
        { slug: 'arcv_gongenzaka', name: '权现坂', era: 'arcv', eraLabel: 'ARC-V', aliases: ['权现坂', '权现坂升'] },
        { slug: 'arcv_sawatari', name: '泽渡慎吾', era: 'arcv', eraLabel: 'ARC-V', aliases: ['泽渡慎吾', '泽渡'] },
        { slug: 'vrains_yusaku', name: '藤木游作', era: 'vrains', eraLabel: 'VRAINS', aliases: ['藤木游作', '游作', 'Playmaker'] },
        { slug: 'vrains_ryoken', name: '鸿上了见', era: 'vrains', eraLabel: 'VRAINS', aliases: ['鸿上了见', '了见', '左轮', 'Revolver'] },
        { slug: 'vrains_aoi', name: '财前葵', era: 'vrains', eraLabel: 'VRAINS', aliases: ['财前葵', '葵', 'Blue Angel', '蓝色天使'] },
        { slug: 'vrains_emma', name: '别所艾玛', era: 'vrains', eraLabel: 'VRAINS', aliases: ['别所艾玛', '艾玛', '幽灵女孩', 'Ghost Girl'] },
        { slug: 'vrains_takeru', name: '穗村尊', era: 'vrains', eraLabel: 'VRAINS', aliases: ['穗村尊', '尊', 'Soulburner'] },
        { slug: 'vrains_ai', name: 'Ai', era: 'vrains', eraLabel: 'VRAINS', aliases: ['Ai', 'AI', '伊格尼斯'] },
      ];
      const rawCast = JSON.parse(fs.readFileSync(castManifestPath, 'utf8'));
      const charsObj = rawCast.characters || {};
      const castItems = [];
      let copiedCount = 0;
      for (const metaItem of CAST_META) {
        const entry = charsObj[metaItem.slug];
        if (!entry || !Array.isArray(entry.images) || entry.images.length === 0) continue;
        const dstSlugDir = path.join(castDstRoot, metaItem.slug);
        fs.mkdirSync(dstSlugDir, { recursive: true });
        for (const rel of entry.images) {
          const fname = path.basename(rel);
          const sFile = path.join(castSrcRoot, metaItem.slug, fname);
          if (fs.existsSync(sFile)) {
            fs.copyFileSync(sFile, path.join(dstSlugDir, fname));
            copiedCount++;
          }
        }
        castItems.push({
          slug: metaItem.slug,
          name: metaItem.name,
          era: metaItem.era,
          eraLabel: metaItem.eraLabel,
          aliases: metaItem.aliases,
          cover: entry.cover || entry.images[0],
          images: entry.images,
        });
      }
      fs.writeFileSync(
        path.join(WEB_ASSETS_DIR, 'cast_gallery.json'),
        JSON.stringify({ updatedAt: rawCast.updatedAt, totalImages: copiedCount, characters: castItems }),
        'utf8'
      );
    }
  } catch (err) {
    console.warn('[build_card] cast_gallery.json generation skipped:', err?.message || err);
  }

  const acesPool = JSON.parse(readText('ui/opening_aces_pool.json'));
  const acesSel = JSON.parse(readText('ui/opening_aces.json'));
  const selectedIds = Array.isArray(acesSel.selected) && acesSel.selected.length > 0
    ? acesSel.selected
    : acesPool.slice(0, 5).map(x => x.id);
  const selectedAceItems = selectedIds
    .map(id => acesPool.find(x => x.id === id))
    .filter(Boolean);
  function cleanAceDisplayName(name) {
    return String(name || '')
      .replace(/\s*[（(][^）)]*(?:异画|经典)[^）)]*[）)]\s*$/u, '')
      .trim();
  }
  const selectedAces = selectedAceItems.map(item => ({
    name: cleanAceDisplayName(item.name),
    aura: item.aura,
    art: publishAsset(item.file, `assets/pool/${path.basename(item.file)}`),
  }));
  if (selectedAces.length === 0) throw new Error('开场轮播至少需要 1 只大怪');

  const DECK_LIBRARY_PATH = path.join(YGO_ROOT, 'src', 'core', 'duel', 'browser', 'DeckLibrary.json');
  const deckLibrary = fs.existsSync(DECK_LIBRARY_PATH)
    ? JSON.parse(fs.readFileSync(DECK_LIBRARY_PATH, 'utf8'))
    : [];
  function parseYdkText(ydkText) {
    const main = [];
    const extra = [];
    const side = [];
    let sec = '';
    for (const raw of String(ydkText || '').split(/\r?\n/)) {
      const line = raw.trim();
      if (!line) continue;
      if (line === '#main') { sec = 'main'; continue; }
      if (line === '#extra') { sec = 'extra'; continue; }
      if (line === '!side') { sec = 'side'; continue; }
      if (/^\d+$/.test(line)) {
        const id = Number(line);
        if (sec === 'main') main.push(id);
        else if (sec === 'extra') extra.push(id);
        else if (sec === 'side') side.push(id);
      }
    }
    return { main, extra, side };
  }
  function resolveDeckCards(matchKw, deckId) {
    if (!matchKw) return { main: [], extra: [], side: [] };
    const found = deckLibrary.find(item =>
      item.id === matchKw ||
      String(item.name || '').includes(matchKw) ||
      String(item.archetype || '').includes(matchKw)
    );
    const parsed = found && found.ydk ? parseYdkText(found.ydk) : { main: [], extra: [], side: [] };
    if (!found || parsed.main.length === 0) {
      throw new Error(`Featured deck "${deckId}" failed to resolve match ${JSON.stringify(matchKw)} in DeckLibrary.json`);
    }
    return parsed;
  }

  const FEATURED_DECKS = [
    { id: 'maliss', name: '码丽丝', jp: 'Ｍ∀ＬＩＣＥ', color: '#e11d48', match: '码丽丝 · 标准轴' },
    { id: 'tearlaments', name: '珠泪哀歌族', jp: 'ティアラメンツ', color: '#0ea5e9', match: '珠泪哀歌族 · 经典原版轴' },
    { id: 'skystriker', name: '闪刀姬', jp: '閃刀姫', color: '#e11d48', match: '闪刀姬 · 经典原版轴' },
    { id: 'labrynth', name: '白银城', jp: 'ラビュリンス', color: '#9333ea', match: '拉比林斯 · 经典原版轴' },
    { id: 'blueeyes', name: '青眼白龙', jp: 'ブルーアイズ', color: '#2563eb', match: '青眼 · 经典原版轴' },
    { id: 'darkmagician', name: '黑魔术师', jp: 'ブラック・マジシャン', color: '#7c3aed', match: '黑魔术师 · 经典原版轴' },
    { id: 'redeyes', name: '真红眼黑龙', jp: 'レッドアイズ', color: '#dc2626', match: '真红眼龙骑士 · 经典原版轴' },
    { id: 'hero', name: '英雄 HERO', jp: 'Ｅ・ＨＥＲＯ', color: '#ea580c', match: 'hero/hero_vision_handtrap' },
    { id: 'stardust', name: '星尘同调', jp: 'スターダスト', color: '#0284c7', match: 'speedroid/speedroid_quasar' },
    { id: 'utopia', name: '希望皇霍普', jp: 'ホープ', color: '#d97706', match: '希望皇 霍普 · 上位竞技轴' },
    { id: 'oddeyes', name: '异色眼灵摆', jp: 'オッドアイズ', color: '#059669', match: '异色眼 · 纯本家轴' },
    { id: 'code_talker', name: '码语者', jp: 'コード・トーカー', color: '#2563eb', match: '码语者 · 纯本家轴' },
    { id: 'tenpai', name: '天杯龙', jp: '天盃龍', color: '#ea580c', match: 'tenpai/tenpai_pure_sangen' },
    { id: 'snakeeye', name: '蛇眼', jp: 'スネークアイ', color: '#0284c7', match: '蛇眼 · 纯本家轴' },
    { id: 'yubel', name: '尤贝尔', jp: 'ユベル', color: '#9333ea', match: '尤贝尔 · 经典原版轴' },
    { id: 'branded', name: '烙印', jp: '烙印', color: '#b91c1c', match: '烙印／阿不思 · 经典原版轴' },
    { id: 'whiteforest', name: '白森林', jp: '白き森', color: '#38bdf8', match: 'whiteforest/wf_toy' },
    { id: 'voiceless', name: '肃声', jp: '粛声', color: '#60a5fa', match: '肃声 · 纯本家轴' },
    { id: 'kashtira', name: '俱舍怒威族', jp: 'クシャトリラ', color: '#be123c', match: 'kashtira/AI_Kashtira' },
    { id: 'dragonmaid', name: '半龙女仆', jp: 'ドラゴンメイド', color: '#0d9488', match: '半龙女仆 · 纯本家轴' },
    { id: 'eviltwin', name: '邪恶★双子', jp: 'Evil★Twin', color: '#db2777', match: '直播双子 · 纯本家轴' },
    { id: 'exosister', name: '驱魔姐妹', jp: 'エクソシスター', color: '#c026d3', match: '驱魔姐妹 · 经典原版轴' },
    { id: 'traptrix', name: '虫惑魔', jp: '蟲惑魔', color: '#16a34a', match: '虫惑魔 · 纯本家轴' },
    { id: 'witchcrafter', name: '魔女术', jp: 'ウィッチクラフト', color: '#8b5cf6', match: '' },
    { id: 'madolche', name: '魔偶甜点', jp: 'マドルチェ', color: '#ec4899', match: 'madolche/madolche_pure' },
    { id: 'dinomorphia', name: '恐啡肽狂龙', jp: 'ダイノルフィア', color: '#dc2626', match: '' },
    { id: 'weather', name: '天气', jp: '天気', color: '#0891b2', match: '' },
    { id: 'eldlich', name: '黄金国', jp: 'エルドリッチ', color: '#ca8a04', match: '阿匹卜 · 黄金国红坑轴' },
    { id: 'dogmatika', name: '教导 / 相剑', jp: 'ドラグマ・相剣', color: '#0284c7', match: '教导 · 纯本家轴' },
    { id: 'crusadia', name: '圣像 / 机界骑士', jp: '星遺物・ジャックナイツ', color: '#4f46e5', match: '' },
  ];
  const featuredDecks = FEATURED_DECKS.map(d => {
    const cards = resolveDeckCards(d.match, d.id);
    return {
      id: d.id,
      name: d.name,
      jp: d.jp,
      color: d.color,
      pack: publishAsset(`ui/assets/packs/${d.id}.webp`, `assets/packs/${d.id}.webp`),
      main: cards.main,
      extra: cards.extra,
      side: cards.side,
    };
  });
  const customPackPath = publishAsset('ui/assets/packs/custom.webp', 'assets/packs/custom.webp');
  fs.writeFileSync(
    path.join(WEB_ASSETS_DIR, 'featured_decks.json'),
    JSON.stringify({ customPack: customPackPath, decks: featuredDecks }),
    'utf8'
  );

  const REGION_IDS = ['plaza', 'dm', 'arena', 'mist', 'gx', 'five_ds', 'zexal', 'arcv', 'vrains'];
  const regionsArt = Object.fromEntries(
    REGION_IDS.map(id => [id, publishAsset(`ui/assets/regions/${id}.webp`, `assets/regions/${id}.webp`)])
  );

  const logoPath = publishAsset('ui/assets/yugioh_logo.webp', 'assets/yugioh_logo.webp');
  const worldMapPath = publishAsset('ui/assets/duel_city_map.webp', 'assets/duel_city_map.webp');

  const openingPageFullHtml = readText('ui/opening_page.html')
    .replaceAll('{{LOGO_YUGIOH}}', logoPath)
    .replaceAll('{{CUSTOM_PACK}}', customPackPath)
    .replaceAll('{{WORLD_MAP}}', worldMapPath)
    .replace('{{REGIONS_ART_JSON}}', JSON.stringify(regionsArt))
    .replace('{{ACES_JSON}}', JSON.stringify(selectedAces))
    .replace('{{DECKS_JSON}}', JSON.stringify(featuredDecks));
  fs.writeFileSync(path.join(WEB_DIR, 'opening.html'), openingPageFullHtml + '\n', 'utf8');

  const openingPageHtml = buildRemoteLoaderHtml('opening.html', '大师决斗 · 开场界面', 'is-protector');
  const statusBarRemoteHtml = buildRemoteLoaderHtml('status_bar.html', '大师决斗 · 状态栏', 'deckGalleryOverlay');
  const mvuLoaderCode = readText('scripts/mvu_loader.js');
  const mvuZodCode = readText('scripts/mvu_zod_schema.js');

  const duelCardRegex = JSON.parse(fs.readFileSync(DUEL_CARD_REGEX_PATH, 'utf8'));

  const lorebookSpecs = JSON.parse(readText('lorebook/manifest.json'));

  const entries = lorebookSpecs.map(spec =>
    makeEntry({
      ...spec,
      content: readText(`lorebook/${spec.file}`),
    })
  );

  // Safe MVU update-block stripper:
  // - Supports <UpdateVariable>, <update>, and <VariableUpdate> (matching MagVarUpdate bundle.js).
  // - Closed branch forbids crossing another real opener or CoT closing tags (e.g., </konatan_planning~>, </thinking>)
  //   so mentioning "<UpdateVariable>" inside CoT never swallows the story body.
  // - Unclosed streaming branch only matches openers followed by newline/EOF or MVU child tags (<Analysis>/<JSONPatch>/<initvar>)
  //   with no CoT close tag ahead, hiding live streaming updates without hiding story prose.
  const mvuUpdateStripRegex =
    '/<(update(?:variable)?|variableupdate)>(?:(?:(?!<\\1>(?:\\s*<(?:analysis|json_?patch|initvar)\\b|[ \\t]*\\r?\\n)|<\\/(?:konatan_planning(?:~[^>]*)?|thinking|think|thought)\\s*>)[\\s\\S])*?<\\/\\1>|(?![\\s\\S]*<\\/\\1>)(?:[ \\t]*(?:\\r?\\n|$)|\\s*<(?:analysis|json_?patch|initvar)\\b)(?:(?!<\\/(?:konatan_planning(?:~[^>]*)?|thinking|think|thought)\\s*>)[\\s\\S])*$)/gi';

  const oldBattleReportStripRegex =
    '/^\\s*【决斗(?:战报|公开摘要)】\\r?\\n((?:(?:对手[^\\r\\n]*|结果：[^\\r\\n]*|最终 LP：[^\\r\\n]*)\\r?\\n)*)[\\s\\S]*?(?=(?:\\r?\\n)【玩家接下来的行动】|$)/';

  const battleReportDisplayRegex =
    '/^\\s*【(决斗(?:战报|公开摘要))】\\r?\\n(?:对手(?:（[^）]*）)?：([^\\r\\n]+)\\r?\\n)?结果：([^\\r\\n]+)(?:\\r?\\n|$)(?:最终 LP：([^\\r\\n]+)(?:\\r?\\n|$))?(?:\\r?\\n)*([\\s\\S]*?)(?=(?:\\r?\\n)+【玩家接下来的行动】|$)/';

  const battleReportCss = [
    '.fer-br-wrap{margin:4px 0 12px;text-align:left}',
    '.fer-br,.fer-br-bar,.fer-br-left,.fer-br-right,.fer-br-panel,.fer-br-sec,.fer-br-kvs,.fer-br-kv,.fer-br-log{box-sizing:border-box}',
    '.fer-br{position:relative;margin:0;border:1px solid rgba(184,243,255,.24);background-image:linear-gradient(90deg,rgba(196,242,255,.06) 1px,transparent 1px),linear-gradient(180deg,rgba(196,242,255,.04) 1px,transparent 1px),radial-gradient(58% 42% at 54% -6%,rgba(170,248,255,.30) 0%,rgba(40,166,214,.15) 42%,transparent 74%),linear-gradient(124deg,rgba(145,244,255,.07) 0%,transparent 28%,rgba(112,224,255,.05) 48%,transparent 68%),linear-gradient(180deg,#0b4a7a 0%,#072c5e 36%,#051c47 72%,#031232 100%);background-size:20% 72px,20% 72px,100% 100%,100% 100%,100% 100%;background-position:10% 0,0 0,0 0,0 0,0 0;box-shadow:0 16px 40px rgba(1,10,28,.50);color:#e6f7ff;font-family:-apple-system,BlinkMacSystemFont,"Noto Sans SC","Segoe UI","PingFang SC","Microsoft YaHei",sans-serif;font-size:13px;line-height:1.5;overflow:hidden}',
    '.fer-br-bar{list-style:none;min-height:48px;padding:11px 18px;background:linear-gradient(180deg,rgba(184,243,255,.10),rgba(184,243,255,.02));display:flex;align-items:center;justify-content:space-between;gap:8px 14px;flex-wrap:wrap;cursor:pointer;user-select:none;transition:background .22s ease}',
    '.fer-br-bar::-webkit-details-marker{display:none}',
    '.fer-br-bar:hover{background:linear-gradient(180deg,rgba(184,243,255,.15),rgba(184,243,255,.05))}',
    '.fer-br-left,.fer-br-right{display:flex;align-items:center;gap:8px 10px;min-width:0}',
    '.fer-br-left{flex:1 1 auto;overflow:hidden}',
    '.fer-br-right{flex:0 1 auto;justify-content:flex-end;margin-left:auto;flex-wrap:wrap}',
    '.fer-br-ring{width:7px;height:7px;flex:0 0 7px;border-radius:50%;border:1.4px solid #b8f3ff;box-shadow:0 0 8px rgba(184,243,255,.72);display:inline-block}',
    '.fer-br-title{font-family:"Noto Serif SC","Songti SC","STSong",Georgia,serif;font-size:14px;font-weight:500;letter-spacing:.08em;color:#ffffff;white-space:nowrap;flex-shrink:0}',
    '.fer-br-opp{font-size:12px;letter-spacing:.05em;color:rgba(196,234,255,.76);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}',
    '.fer-br-opp:empty{display:none}',
    '.fer-br-opp:not(:empty)::before{content:"/";margin-right:8px;color:rgba(184,243,255,.40)}',
    '.fer-br-res{font-size:12px;letter-spacing:.04em;color:#f3df85;font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:380px}',
    '.fer-br-lp{font-size:12px;letter-spacing:.03em;color:#b8f3ff;white-space:nowrap;font-variant-numeric:tabular-nums}',
    '.fer-br-lp:empty{display:none}',
    '.fer-br-lp:not(:empty)::before{content:"|";margin-right:9px;color:rgba(184,243,255,.26)}',
    '.fer-br-pill{display:inline-flex;align-items:center;gap:6px;padding:3px 10px;border:1px solid rgba(184,243,255,.32);background:rgba(184,243,255,.08);color:#e6f7ff;font-size:11px;letter-spacing:.08em;white-space:nowrap;flex-shrink:0;transition:border-color .2s ease,background .2s ease}',
    '.fer-br-bar:hover .fer-br-pill{border-color:rgba(243,223,133,.52);background:rgba(243,223,133,.12);color:#f3df85}',
    '.fer-br-chev{width:6px;height:6px;border-right:1.5px solid #b8f3ff;border-bottom:1.5px solid #b8f3ff;transform:rotate(45deg) translateY(-1px);transition:transform .25s ease,border-color .2s ease;display:inline-block}',
    '.fer-br-bar:hover .fer-br-chev{border-color:#f3df85}',
    'details.fer-br[open] .fer-br-chev{transform:rotate(-135deg) translateY(-1px);border-color:#f3df85}',
    'details.fer-br[open] .fer-br-pill{border-color:rgba(243,223,133,.46);background:rgba(243,223,133,.10);color:#f3df85}',
    '.fer-br-hint-close{display:none}',
    'details.fer-br[open] .fer-br-hint-open{display:none}',
    'details.fer-br[open] .fer-br-hint-close{display:inline}',
    '.fer-br-panel{padding:14px 18px 18px;border-top:1px solid rgba(184,243,255,.20);background:linear-gradient(180deg,rgba(4,20,54,.64),rgba(2,11,32,.84))}',
    '.fer-br-eyebrow{display:flex;align-items:center;gap:8px;margin-bottom:8px;font-size:10px;letter-spacing:.22em;color:rgba(196,234,255,.58)}',
    '.fer-br-eyebrow-line{width:22px;height:1px;background:rgba(184,243,255,.45);display:inline-block;flex-shrink:0}',
    '.fer-br-sec{display:flex;align-items:center;gap:9px;margin-bottom:12px}',
    '.fer-br-sec-t{font-family:"Noto Serif SC","Songti SC",Georgia,serif;font-size:13px;font-weight:500;letter-spacing:.10em;color:#ffffff;white-space:nowrap}',
    '.fer-br-sec-en{font-size:10px;letter-spacing:.18em;color:rgba(184,243,255,.52);white-space:nowrap}',
    '.fer-br-rule{flex:1;height:1px;background:linear-gradient(90deg,rgba(184,243,255,.42),rgba(184,243,255,.06))}',
    '.fer-br-kvs{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px 0;padding:10px 0 12px;margin-bottom:14px;border-top:1px solid rgba(184,243,255,.16);border-bottom:1px solid rgba(184,243,255,.16)}',
    '.fer-br-kv{padding:0 14px;border-left:1px solid rgba(184,243,255,.14);min-width:0}',
    '.fer-br-kv:first-child{padding-left:0;border-left:0}',
    '.fer-br-kv-k{font-size:10.5px;letter-spacing:.10em;color:rgba(196,234,255,.62);margin-bottom:4px}',
    '.fer-br-kv-v{font-size:13px;font-weight:500;color:#ffffff;word-break:break-word}',
    '.fer-br-kv-v.gold{color:#f3df85}',
    '.fer-br-kv-v.aqua{color:#b8f3ff;font-variant-numeric:tabular-nums}',
    '.fer-br-kv-v.opp-v:empty::after{content:"未具名对手";color:rgba(196,234,255,.48)}',
    '.fer-br-kv-v.lp-v:empty::after{content:"详见下方记录";color:rgba(196,234,255,.48)}',
    '.fer-br-log{margin:0;padding:13px 15px;max-height:460px;overflow:auto;background:rgba(2,10,28,.58);border:1px solid rgba(184,243,255,.16);color:#dff4ff;font-family:-apple-system,BlinkMacSystemFont,"Noto Sans SC","Segoe UI","PingFang SC","Microsoft YaHei",sans-serif;font-size:12px;line-height:1.72;white-space:pre-wrap;word-break:break-word;overflow-wrap:anywhere}',
    '.fer-br-log:empty{display:none}',
    '.fer-br-log q{color:#f3df85;font-style:normal;quotes:none}',
    '.fer-br-log q::before,.fer-br-log q::after{content:none}',
    '.fer-br-log::-webkit-scrollbar{width:6px;height:6px}',
    '.fer-br-log::-webkit-scrollbar-thumb{background:rgba(184,243,255,.32);border-radius:3px}',
    '.fer-br-log::-webkit-scrollbar-track{background:rgba(2,12,34,.45)}',
    '@media (max-width:520px){.fer-br-bar{padding:10px 12px}.fer-br-right{width:100%;justify-content:space-between;margin-left:0}.fer-br-res{max-width:100%}.fer-br-lp:not(:empty)::before{content:none;margin-right:0}.fer-br-sec-en{display:none}.fer-br-kv{padding:0;border-left:0}.fer-br-panel{padding:12px}.fer-br-log{max-height:360px;font-size:11.5px}}',
  ].join('');

  const battleReportDisplayHtml =
    `<div class="fer-br-wrap"><style>${battleReportCss}</style><details class="fer-br">` +
      `<summary class="fer-br-bar">` +
        `<span class="fer-br-left">` +
          `<span class="fer-br-ring"></span>` +
          `<span class="fer-br-title">$1</span>` +
          `<span class="fer-br-opp">$2</span>` +
        `</span>` +
        `<span class="fer-br-right">` +
          `<span class="fer-br-res">$3</span>` +
          `<span class="fer-br-lp">$4</span>` +
          `<span class="fer-br-pill"><span class="fer-br-hint-open">展开战报</span><span class="fer-br-hint-close">收起战报</span><span class="fer-br-chev"></span></span>` +
        `</span>` +
      `</summary>` +
      `<div class="fer-br-panel">` +
        `<div class="fer-br-eyebrow"><span class="fer-br-eyebrow-line"></span><span>MASTER DUEL / BATTLE RECORD</span></div>` +
        `<div class="fer-br-sec"><span class="fer-br-ring"></span><span class="fer-br-sec-t">决斗记录明细</span><span class="fer-br-sec-en">CHRONICLE</span><span class="fer-br-rule"></span></div>` +
        `<div class="fer-br-kvs">` +
          `<div class="fer-br-kv"><div class="fer-br-kv-k">对局对手</div><div class="fer-br-kv-v opp-v">$2</div></div>` +
          `<div class="fer-br-kv"><div class="fer-br-kv-k">终局结果</div><div class="fer-br-kv-v gold">$3</div></div>` +
          `<div class="fer-br-kv"><div class="fer-br-kv-k">终局生命值</div><div class="fer-br-kv-v aqua lp-v">$4</div></div>` +
        `</div>` +
        `<pre class="fer-br-log">$5</pre>\n` +
      `</div></details></div>`;

  const regexScripts = [
    {
      id: 'duel-omniverse-no-send-mvu-update',
      scriptName: '[不发送]去除变量更新',
      findRegex: mvuUpdateStripRegex,
      replaceString: '',
      trimStrings: [],
      placement: [2],
      disabled: false,
      markdownOnly: false,
      promptOnly: true,
      runOnEdit: true,
      substituteRegex: 0,
      minDepth: null,
      maxDepth: null,
    },
    {
      id: 'duel-omniverse-hide-mvu-update',
      scriptName: '[不显示]去除变量更新',
      findRegex: mvuUpdateStripRegex,
      replaceString: '',
      trimStrings: [],
      placement: [2],
      disabled: false,
      markdownOnly: true,
      promptOnly: false,
      runOnEdit: true,
      substituteRegex: 0,
      minDepth: null,
      maxDepth: null,
    },
    {
      id: 'duel-omniverse-no-send-status-hud',
      scriptName: '[不发送]状态栏',
      findRegex: '/<StatusPlaceHolderImpl\\s*\\/>/gi',
      replaceString: '',
      trimStrings: [],
      placement: [2],
      disabled: false,
      markdownOnly: false,
      promptOnly: true,
      runOnEdit: true,
      substituteRegex: 0,
      minDepth: null,
      maxDepth: null,
    },
    {
      id: 'duel-omniverse-no-send-opening-ui',
      scriptName: '[不发送]开场前端占位',
      findRegex: '/<DuelOmniverseOpening\\s*\\/>/gi',
      replaceString: '',
      trimStrings: [],
      placement: [2],
      disabled: false,
      markdownOnly: false,
      promptOnly: true,
      runOnEdit: true,
      substituteRegex: 0,
      minDepth: null,
      maxDepth: null,
    },
    {
      id: 'duel-omniverse-no-send-old-battle-report',
      scriptName: '[不发送]隐藏历史决斗战报',
      findRegex: oldBattleReportStripRegex,
      replaceString: '【历史决斗记录（详细战报已省略）】\n$1',
      trimStrings: [],
      placement: [1],
      disabled: false,
      markdownOnly: false,
      promptOnly: true,
      runOnEdit: true,
      substituteRegex: 0,
      minDepth: 1,
      maxDepth: null,
    },
    duelCardRegex,
    {
      id: 'duel-omniverse-opening-ui',
      scriptName: '[大师决斗] 开场前端美化界面',
      findRegex: '/<DuelOmniverseOpening\\s*\\/>/gi',
      replaceString: '```html\n' + openingPageHtml + '\n```\n',
      trimStrings: [],
      placement: [2],
      disabled: false,
      markdownOnly: true,
      promptOnly: false,
      runOnEdit: true,
      substituteRegex: 0,
      minDepth: null,
      maxDepth: null,
    },
    {
      id: 'duel-omniverse-status-hud',
      scriptName: '[大师决斗] 可折叠决斗状态栏 HUD',
      findRegex: '/<StatusPlaceHolderImpl\\s*\\/>/gi',
      replaceString: '```html\n' + statusBarRemoteHtml + '\n```\n',
      trimStrings: [],
      placement: [2],
      disabled: false,
      markdownOnly: true,
      promptOnly: false,
      runOnEdit: true,
      substituteRegex: 0,
      minDepth: null,
      maxDepth: null,
    },
    {
      id: 'duel-omniverse-battle-report-fold',
      scriptName: '[大师决斗] 可折叠决斗战报美化',
      findRegex: battleReportDisplayRegex,
      replaceString: battleReportDisplayHtml,
      trimStrings: [],
      placement: [1],
      disabled: false,
      markdownOnly: true,
      promptOnly: false,
      runOnEdit: true,
      substituteRegex: 0,
      minDepth: null,
      maxDepth: null,
    },
  ];

  const tavernHelperScripts = [
    {
      type: 'script',
      enabled: true,
      name: '[大师决斗] MVU 框架加载器',
      id: 'duel-omniverse-mvu-loader',
      content: mvuLoaderCode,
      info: '按需加载 MagVarUpdate (MVU) 框架，支持双 CDN 镜像自动回退。',
      button: { enabled: false, buttons: [] },
      data: {},
      export_with: { data: false, button: false },
    },
    {
      type: 'script',
      enabled: true,
      name: '[大师决斗] MVU Zod 变量校验 Schema',
      id: 'duel-omniverse-mvu-zod-schema',
      content: mvuZodCode,
      info: '注册全中文动态变量结构（世界 / 玩家 / 角色），确保好感度 0-100 与战绩非负。',
      button: { enabled: false, buttons: [] },
      data: {},
      export_with: { data: false, button: false },
    },
  ];

  const createDate = '2026-12-12';
  const scenario = '决斗都市——DM 至 VRAINS 全世代街区与现代竞技湾无缝拼合的海湾都市。一切恩怨与日常皆由决斗裁决；远处雾海流传着可怕人鱼的传说。';

  const cardData = {
    name: meta.name,
    description,
    personality: '全世代群像大世界主持：热血、鲜活、讲究决斗礼仪与“来一把”的荒诞喜剧张力。',
    scenario,
    first_mes: firstMes,
    mes_example: '',
    creator_notes: meta.creator_notes,
    system_prompt: systemPrompt,
    post_history_instructions: postHistory,
    tags: meta.tags,
    creator: meta.creator,
    character_version: meta.version,
    alternate_greetings: altGreetings,
    group_only_greetings: [],
    character_book: {
      name: `${meta.name} · 世界书`,
      description: '全世代分区、人类妹卡代表、哀歌雾海传说与中文 MVU 规则世界书',
      scan_depth: 4,
      token_budget: 2048,
      recursive_scanning: false,
      extensions: {},
      entries,
    },
    extensions: {
      talkativeness: '0.5',
      fav: false,
      world: `${meta.name} · 世界书`,
      depth_prompt: {
        prompt: '',
        depth: 4,
        role: 'system',
      },
      regex_scripts: regexScripts,
      tavern_helper: {
        scripts: tavernHelperScripts,
        variables: {},
      },
    },
  };

  const card = {
    name: cardData.name,
    description: cardData.description,
    personality: cardData.personality,
    scenario: cardData.scenario,
    first_mes: cardData.first_mes,
    mes_example: cardData.mes_example,
    creatorcomment: cardData.creator_notes,
    avatar: 'none',
    talkativeness: '0.5',
    fav: false,
    tags: cardData.tags,
    spec: 'chara_card_v3',
    spec_version: '3.0',
    create_date: createDate,
    data: cardData,
  };

  fs.mkdirSync(DIST_DIR, { recursive: true });
  const outPath = cardPathFor(meta.name);
  const jsonText = JSON.stringify(card, null, 2) + '\n';
  const writeOptions = {
    encoding: 'utf8', flag: fs.constants.O_WRONLY | fs.constants.O_CREAT | fs.constants.O_TRUNC | fs.constants.O_NOFOLLOW,
  };
  fs.writeFileSync(outPath, jsonText, writeOptions);

  let pngManifestFields = {};
  const coverPngPath = path.join(SRC_DIR, 'cover_rulkallos.png');
  if (fs.existsSync(coverPngPath)) {
    const coverBytes = fs.readFileSync(coverPngPath);
    const pngSig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    if (!coverBytes.subarray(0, 8).equals(pngSig)) {
      throw new Error('Invalid PNG signature for cover_rulkallos.png');
    }
    const makePngChunk = (typeStr, dataBuf) => {
      const typeBuf = Buffer.from(typeStr, 'ascii');
      const lenBuf = Buffer.alloc(4);
      lenBuf.writeUInt32BE(dataBuf.length, 0);
      const crcBuf = Buffer.alloc(4);
      crcBuf.writeUInt32BE(zlib.crc32(Buffer.concat([typeBuf, dataBuf])) >>> 0, 0);
      return Buffer.concat([lenBuf, typeBuf, dataBuf, crcBuf]);
    };
    const v2Card = { ...card, spec: 'chara_card_v2', spec_version: '2.0' };
    const charaB64 = Buffer.from(JSON.stringify(v2Card), 'utf8').toString('base64');
    const ccv3B64 = Buffer.from(JSON.stringify(card), 'utf8').toString('base64');
    const chunks = [pngSig];
    for (let pos = 8; pos < coverBytes.length; ) {
      const len = coverBytes.readUInt32BE(pos);
      const type = coverBytes.subarray(pos + 4, pos + 8).toString('ascii');
      const data = coverBytes.subarray(pos + 8, pos + 8 + len);
      pos += 12 + len;
      if (type === 'tEXt') {
        const nul = data.indexOf(0);
        const key = nul >= 0 ? data.subarray(0, nul).toString('latin1') : '';
        if (key === 'chara' || key === 'ccv3') continue;
      }
      if (type === 'IEND') {
        chunks.push(makePngChunk('tEXt', Buffer.from(`chara\0${charaB64}`, 'latin1')));
        chunks.push(makePngChunk('tEXt', Buffer.from(`ccv3\0${ccv3B64}`, 'latin1')));
      }
      chunks.push(makePngChunk(type, data));
    }
    const pngOutPath = outPath.replace(/\.json$/, '.png');
    const pngBuf = Buffer.concat(chunks);
    fs.writeFileSync(pngOutPath, pngBuf, {
      flag: fs.constants.O_WRONLY | fs.constants.O_CREAT | fs.constants.O_TRUNC | fs.constants.O_NOFOLLOW,
    });
    pngManifestFields = {
      pngOutput: path.relative(__dirname, pngOutPath),
      pngBytes: pngBuf.length,
      pngSha256: crypto.createHash('sha256').update(pngBuf).digest('hex'),
    };
  }

  const sha256 = crypto.createHash('sha256').update(jsonText).digest('hex');
  const manifest = {
    name: meta.name,
    version: meta.version,
    builtAt: new Date().toISOString(),
    output: path.relative(__dirname, outPath),
    bytes: Buffer.byteLength(jsonText, 'utf8'),
    sha256,
    ...pngManifestFields,
    counts: {
      greetings: 1 + cardData.alternate_greetings.length,
      lorebookEntries: entries.length,
      regexScripts: regexScripts.length,
      tavernHelperScripts: tavernHelperScripts.length,
    },
  };
  fs.writeFileSync(path.join(DIST_DIR, 'build-manifest.json'), JSON.stringify(manifest, null, 2) + '\n', writeOptions);
  console.log(JSON.stringify(manifest, null, 2));
}

build();
