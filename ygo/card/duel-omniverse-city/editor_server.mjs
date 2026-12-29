import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SRC_DIR = path.join(__dirname, 'src');
const LORE_DIR = path.join(SRC_DIR, 'lorebook');
const GREET_DIR = path.join(SRC_DIR, 'greetings');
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

const UI_HTML_PATH = path.join(__dirname, 'editor_ui.html');
const ACES_HTML_PATH = path.join(__dirname, 'aces_picker.html');
const ACES_POOL_PATH = path.join(SRC_DIR, 'ui', 'opening_aces_pool.json');
const ACES_SEL_PATH = path.join(SRC_DIR, 'ui', 'opening_aces.json');
const ACES_POOL_DIR = path.join(SRC_DIR, 'ui', 'assets', 'pool');
const CAST_PICKER_HTML_PATH = path.join(__dirname, 'cast_picker.html');
const CAST_SEL_PATH = path.join(SRC_DIR, 'ui', 'cast_gallery_selection.json');
const CAST_GALLERY_ROOT = '/home/shengyi/something/comfyui-stack/gallery_data/images/colab_cli';

const CAST_CATALOG = [
  // 珠泪哀歌族
  { slug: 'kitkallos', name: '水仙女人鱼', era: 'mist', eraLabel: '珠泪哀歌族', kw: ['kitkallos'] },
  { slug: 'rulkallos', name: '鲁莎卡人鱼', era: 'mist', eraLabel: '珠泪哀歌族', kw: ['rulkallos'] },
  { slug: 'merrli', name: '梅洛人鱼', era: 'mist', eraLabel: '珠泪哀歌族', kw: ['merrli'] },
  { slug: 'scheiren', name: '塞壬人鱼', era: 'mist', eraLabel: '珠泪哀歌族', kw: ['scheiren'] },
  { slug: 'havnis', name: '小美人鱼', era: 'mist', eraLabel: '珠泪哀歌族', kw: ['havnis'] },
  // 决斗港现代妹卡
  { slug: 'alice', name: '爱丽丝（码丽丝）', era: 'modern', eraLabel: '决斗港妹卡', kw: ['alice'] },
  { slug: 'labrynth', name: '拉比林斯（白银城）', era: 'modern', eraLabel: '决斗港妹卡', kw: ['labrynth'] },
  { slug: 'lisette', name: '莉泽特（白森林）', era: 'modern', eraLabel: '决斗港妹卡', kw: ['lisette'] },
  { slug: 'lo', name: '洛（肃声）', era: 'modern', eraLabel: '决斗港妹卡', kw: ['_lo_', '_lo.'] },
  { slug: 'martha', name: '玛尔法（驱魔姐妹）', era: 'modern', eraLabel: '决斗港妹卡', kw: ['martha'] },
  { slug: 'raye', name: '零一（闪刀姬）', era: 'modern', eraLabel: '决斗港妹卡', kw: ['raye'] },
  { slug: 'sera', name: '塞拉（虫惑魔）', era: 'modern', eraLabel: '决斗港妹卡', kw: ['sera'] },
  { slug: 'kisikil', name: '姬丝基勒（小红）', era: 'modern', eraLabel: '决斗港妹卡', kw: ['kisikil'] },
  { slug: 'lilla', name: '璃拉（小蓝）', era: 'modern', eraLabel: '决斗港妹卡', kw: ['lilla'] },
  { slug: 'verre', name: '薇儿（魔女术）', era: 'modern', eraLabel: '决斗港妹卡', kw: ['verre'] },
  { slug: 'xiaolan', name: '小蓝（半龙女仆）', era: 'modern', eraLabel: '决斗港妹卡', kw: ['xiaolan'] },
  { slug: 'botan', name: '牡丹（六花）', era: 'modern', eraLabel: '决斗港妹卡', kw: ['botan'] },
  { slug: 'magileine', name: '玛德莲（魔偶甜点）', era: 'modern', eraLabel: '决斗港妹卡', kw: ['magileine'] },
  // DM
  { slug: 'dm_yami_yugi', name: '暗游戏', era: 'dm', eraLabel: 'DM', kw: ['dm_yami_yugi'] },
  { slug: 'dm_yugi', name: '武藤游戏', era: 'dm', eraLabel: 'DM', kw: ['dm_yugi'] },
  { slug: 'dm_kaiba', name: '海马濑人', era: 'dm', eraLabel: 'DM', kw: ['dm_kaiba'] },
  { slug: 'dm_jonouchi', name: '城之内克也', era: 'dm', eraLabel: 'DM', kw: ['dm_jonouchi'] },
  { slug: 'dm_anzu', name: '真崎杏子', era: 'dm', eraLabel: 'DM', kw: ['dm_anzu'] },
  { slug: 'dm_mai', name: '孔雀舞', era: 'dm', eraLabel: 'DM', kw: ['dm_mai'] },
  { slug: 'dm_ishizu', name: '伊西丝', era: 'dm', eraLabel: 'DM', kw: ['dm_ishizu'] },
  { slug: 'dm_marik', name: '马利克', era: 'dm', eraLabel: 'DM', kw: ['dm_marik'] },
  { slug: 'dm_bakura', name: '暗貘良', era: 'dm', eraLabel: 'DM', kw: ['dm_bakura'] },
  { slug: 'dm_pegasus', name: '贝卡斯', era: 'dm', eraLabel: 'DM', kw: ['dm_pegasus'] },
  { slug: 'dm_rishid', name: '利希德', era: 'dm', eraLabel: 'DM', kw: ['dm_rishid'] },
  // GX
  { slug: 'gx_judai', name: '游城十代', era: 'gx', eraLabel: 'GX', kw: ['gx_judai'] },
  { slug: 'gx_asuka', name: '天上院明日香', era: 'gx', eraLabel: 'GX', kw: ['gx_asuka'] },
  { slug: 'gx_johan', name: '约翰', era: 'gx', eraLabel: 'GX', kw: ['gx_johan'] },
  { slug: 'gx_yubel', name: '尤贝尔', era: 'gx', eraLabel: 'GX', kw: ['gx_yubel'] },
  { slug: 'gx_ryo', name: '丸藤亮', era: 'gx', eraLabel: 'GX', kw: ['gx_ryo'] },
  { slug: 'gx_cronos', name: '库洛诺斯', era: 'gx', eraLabel: 'GX', kw: ['gx_cronos'] },
  // 5D's
  { slug: '5ds_yusei', name: '不动游星', era: '5ds', eraLabel: "5D's", kw: ['5ds_yusei'] },
  { slug: '5ds_jack', name: '杰克·阿特拉斯', era: '5ds', eraLabel: "5D's", kw: ['5ds_jack'] },
  { slug: '5ds_aki', name: '十六夜秋', era: '5ds', eraLabel: "5D's", kw: ['5ds_aki'] },
  { slug: '5ds_crow', name: '克罗', era: '5ds', eraLabel: "5D's", kw: ['5ds_crow'] },
  { slug: '5ds_bruno', name: '布鲁诺', era: '5ds', eraLabel: "5D's", kw: ['5ds_bruno'] },
  // ZEXAL
  { slug: 'zexal_yuma', name: '九十九游马', era: 'zexal', eraLabel: 'ZEXAL', kw: ['zexal_yuma'] },
  { slug: 'zexal_kotori', name: '观月小鸟', era: 'zexal', eraLabel: 'ZEXAL', kw: ['zexal_kotori'] },
  { slug: 'zexal_kaito', name: '天城快斗', era: 'zexal', eraLabel: 'ZEXAL', kw: ['zexal_kaito'] },
  { slug: 'zexal_shark', name: '神代凌牙', era: 'zexal', eraLabel: 'ZEXAL', kw: ['zexal_shark'] },
  { slug: 'zexal_astral', name: '星光体', era: 'zexal', eraLabel: 'ZEXAL', kw: ['zexal_astral'] },
  // ARC-V
  { slug: 'arcv_yuya', name: '榊游矢', era: 'arcv', eraLabel: 'ARC-V', kw: ['arcv_yuya'] },
  { slug: 'arcv_yuzu', name: '柊柚子', era: 'arcv', eraLabel: 'ARC-V', kw: ['arcv_yuzu'] },
  { slug: 'arcv_reiji', name: '赤马零儿', era: 'arcv', eraLabel: 'ARC-V', kw: ['arcv_reiji'] },
  { slug: 'arcv_shun', name: '黑咲隼', era: 'arcv', eraLabel: 'ARC-V', kw: ['arcv_shun'] },
  { slug: 'arcv_yugo', name: '游吾', era: 'arcv', eraLabel: 'ARC-V', kw: ['arcv_yugo'] },
  { slug: 'arcv_yuri', name: '游里', era: 'arcv', eraLabel: 'ARC-V', kw: ['arcv_yuri'] },
  { slug: 'arcv_gongenzaka', name: '权现坂', era: 'arcv', eraLabel: 'ARC-V', kw: ['arcv_gongenzaka'] },
  { slug: 'arcv_sawatari', name: '泽渡慎吾', era: 'arcv', eraLabel: 'ARC-V', kw: ['arcv_sawatari'] },
  // VRAINS
  { slug: 'vrains_yusaku', name: '藤木游作', era: 'vrains', eraLabel: 'VRAINS', kw: ['vrains_yusaku'] },
  { slug: 'vrains_ryoken', name: '鸿上了见', era: 'vrains', eraLabel: 'VRAINS', kw: ['vrains_ryoken'] },
  { slug: 'vrains_aoi', name: '财前葵', era: 'vrains', eraLabel: 'VRAINS', kw: ['vrains_aoi'] },
  { slug: 'vrains_emma', name: '别所艾玛', era: 'vrains', eraLabel: 'VRAINS', kw: ['vrains_emma'] },
  { slug: 'vrains_takeru', name: '穗村尊', era: 'vrains', eraLabel: 'VRAINS', kw: ['vrains_takeru'] },
  { slug: 'vrains_ai', name: 'Ai', era: 'vrains', eraLabel: 'VRAINS', kw: ['vrains_ai'] },
];

function batchLabelFor(dirName) {
  if (dirName.startsWith('ygo_cast_')) return '15张系列';
  if (dirName.includes('vol3')) return '剧情Vol3';
  if (dirName.includes('vol2')) return '剧情Vol2';
  if (dirName.includes('story_scenes')) return '剧情Vol1';
  if (dirName.includes('duelcity_waifus')) return '日常立绘';
  if (dirName.includes('tearlaments_il')) return '珠泪IL';
  if (dirName.includes('tearlaments_kf')) return '珠泪MOSS';
  return dirName;
}

function scanCastGalleryGroups() {
  const bySlug = new Map(CAST_CATALOG.map(c => [c.slug, { ...c, images: [] }]));
  if (!fs.existsSync(CAST_GALLERY_ROOT)) return [...bySlug.values()];
  const dirs = fs.readdirSync(CAST_GALLERY_ROOT, { withFileTypes: true })
    .filter(d => d.isDirectory() && d.name.startsWith('ygo_'))
    .map(d => d.name)
    .sort();
  for (const dirName of dirs) {
    const fullDir = path.join(CAST_GALLERY_ROOT, dirName);
    const files = fs.readdirSync(fullDir).filter(f => f.endsWith('.png')).sort();
    const batchTag = batchLabelFor(dirName);
    const directSlug = dirName.startsWith('ygo_cast_') ? dirName.slice('ygo_cast_'.length) : null;
    for (const file of files) {
      const rel = `${dirName}/${file}`;
      if (directSlug && bySlug.has(directSlug)) {
        bySlug.get(directSlug).images.push({ rel, file, batchTag });
        continue;
      }
      const lower = file.toLowerCase();
      for (const c of CAST_CATALOG) {
        if (c.kw.some(k => lower.includes(k))) {
          bySlug.get(c.slug).images.push({ rel, file, batchTag });
          break;
        }
      }
    }
  }
  return [...bySlug.values()].filter(g => g.images.length > 0);
}

const HOST = process.env.CARD_STUDIO_HOST || '100.77.15.86';
const PORT = Number(process.env.CARD_STUDIO_PORT || 8792);
const NODE_BIN = process.execPath;
const MAX_BODY_BYTES = 2 * 1024 * 1024;
const SAFE_FILE_RE = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,80}\.(md|yaml|yml|json|js|html)$/;

const CORE_FILES = [
  { key: 'description', label: '主卡设定 (description.md)', rel: 'description.md' },
  { key: 'system_prompt', label: '系统提示词 (system_prompt.md)', rel: 'system_prompt.md' },
  { key: 'post_history', label: '末尾检查 (post_history_instructions.md)', rel: 'post_history_instructions.md' },
  { key: 'meta', label: '基础信息 (meta.json)', rel: 'meta.json' },
  { key: 'zod_schema', label: 'MVU Zod Schema (mvu_zod_schema.js)', rel: 'scripts/mvu_zod_schema.js' },
  { key: 'status_bar', label: '状态栏 UI (status_bar.html)', rel: 'ui/status_bar.html' },
];

function sendJson(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', chunk => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new Error('Payload too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const text = Buffer.concat(chunks).toString('utf8');
        resolve(text ? JSON.parse(text) : {});
      } catch (e) {
        reject(new Error('Invalid JSON body'));
      }
    });
    req.on('error', reject);
  });
}

function readJsonFile(p) {
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}

function writeJsonFile(p, obj) {
  fs.writeFileSync(p, JSON.stringify(obj, null, 2) + '\n', 'utf8');
}

function assertSafeFilename(name) {
  if (typeof name !== 'string' || !SAFE_FILE_RE.test(name)) {
    throw new Error('文件名不合法，仅允许字母、数字、点、下划线和连字符，且须以 .md/.yaml/.json/.js/.html 结尾');
  }
}

function runNodeScript(scriptPath, extraArgs = []) {
  return new Promise(resolve => {
    execFile(
      NODE_BIN,
      [...extraArgs, scriptPath],
      {
        cwd: __dirname,
        env: { ...process.env, NODE_DISABLE_COMPILE_CACHE: '1' },
        timeout: 20000,
      },
      (err, stdout, stderr) => {
        resolve({
          ok: !err,
          code: err ? err.code || 1 : 0,
          stdout: (stdout || '').trim(),
          stderr: (stderr || '').trim(),
        });
      }
    );
  });
}

function loadFullWorkspace() {
  const loreManifest = readJsonFile(path.join(LORE_DIR, 'manifest.json'));
  const lorebook = loreManifest.map(item => ({
    ...item,
    content: fs.existsSync(path.join(LORE_DIR, item.file))
      ? fs.readFileSync(path.join(LORE_DIR, item.file), 'utf8')
      : '',
  }));

  const greetManifest = readJsonFile(path.join(GREET_DIR, 'manifest.json'));
  const greetings = greetManifest.map(item => ({
    ...item,
    content: fs.existsSync(path.join(GREET_DIR, item.file))
      ? fs.readFileSync(path.join(GREET_DIR, item.file), 'utf8')
      : '',
  }));

  const core = CORE_FILES.map(f => ({
    ...f,
    content: fs.existsSync(path.join(SRC_DIR, f.rel))
      ? fs.readFileSync(path.join(SRC_DIR, f.rel), 'utf8')
      : '',
  }));

  const manifestPath = path.join(DIST_DIR, 'build-manifest.json');
  const buildManifest = fs.existsSync(manifestPath) ? readJsonFile(manifestPath) : null;

  return { lorebook, greetings, core, buildManifest };
}

const server = http.createServer(async (req, res) => {
  try {

    const host = `100.77.15.86:${PORT}`;
    const h = req.headersDistinct;

    const one = (k, v) =>
        h[k]?.length === 1 && h[k][0] === v;

    const write = !['GET', 'HEAD'].includes(req.method);

    if (
      !one('host', host)
      || !req.url.startsWith('/')
      || req.url.startsWith('//')
      || req.url.includes('\\')
      || req.method === 'OPTIONS'
      || (
        write && (
          !one('origin', 'http://' + host)
          || !one('x-local-csrf', '1')
          || (
            h['sec-fetch-site']
            && !one('sec-fetch-site', 'same-origin')
          )
        )
      )
    ) {
      res.setHeader('Connection', 'close');

      return sendJson(res, 403, {
        ok: false,
        error: 'Forbidden',
      });
    }

    const url = new URL(req.url, 'http://' + host);
    const pathname = url.pathname;

    if (req.method === 'GET' && pathname === '/') {
      const html = fs.readFileSync(UI_HTML_PATH, 'utf8');
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(html);
      return;
    }

    if (req.method === 'GET' && pathname === '/aces') {
      const html = fs.readFileSync(ACES_HTML_PATH, 'utf8');
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(html);
      return;
    }

    if (req.method === 'GET' && pathname === '/cast-picker') {
      const html = fs.readFileSync(CAST_PICKER_HTML_PATH, 'utf8');
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(html);
      return;
    }

    if (req.method === 'GET' && pathname.startsWith('/cast-img/')) {
      const rel = decodeURIComponent(pathname.slice('/cast-img/'.length));
      const parts = rel.split('/');
      if (parts.length !== 2 || !parts[0].startsWith('ygo_') || !/^[a-zA-Z0-9._-]+$/.test(parts[0]) || !/^[a-zA-Z0-9._-]+\.png$/.test(parts[1])) {
        return sendJson(res, 400, { ok: false, error: 'Invalid cast image path' });
      }
      const root = path.resolve(CAST_GALLERY_ROOT);
      const fp = path.resolve(root, parts[0], parts[1]);
      if (!fp.startsWith(root + path.sep) || !fs.existsSync(fp) || !fs.statSync(fp).isFile()) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Not found');
        return;
      }
      res.writeHead(200, { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=86400' });
      fs.createReadStream(fp).pipe(res);
      return;
    }

    if (req.method === 'GET' && pathname === '/api/cast-picker') {
      const groups = scanCastGalleryGroups();
      const selection = fs.existsSync(CAST_SEL_PATH) ? readJsonFile(CAST_SEL_PATH) : { updatedAt: null, characters: {} };
      sendJson(res, 200, { ok: true, groups, selection });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/cast-picker/save') {
      const body = await readBody(req);
      const groups = scanCastGalleryGroups();
      const validBySlug = new Map(groups.map(g => [g.slug, new Set(g.images.map(im => im.rel))]));
      const rawChars = (body && typeof body.characters === 'object' && body.characters) ? body.characters : {};
      const cleanChars = {};
      let totalSelected = 0;
      for (const [slug, validSet] of validBySlug.entries()) {
        const rec = rawChars[slug];
        if (!rec || typeof rec !== 'object') continue;
        const sel = Array.isArray(rec.selected)
          ? [...new Set(rec.selected.map(String).filter(r => validSet.has(r)))]
          : [];
        if (sel.length === 0) continue;
        const cover = (typeof rec.cover === 'string' && sel.includes(rec.cover)) ? rec.cover : sel[0];
        cleanChars[slug] = { cover, selected: sel };
        totalSelected += sel.length;
      }
      const payload = { updatedAt: new Date().toISOString(), totalSelected, characters: cleanChars };
      writeJsonFile(CAST_SEL_PATH, payload);
      sendJson(res, 200, { ok: true, totalSelected, charactersCount: Object.keys(cleanChars).length });
      return;
    }

    if (req.method === 'GET' && pathname.startsWith('/preview/web/')) {
      const rel = pathname.slice('/preview/web/'.length);
      if (!rel || rel.includes('..') || rel.startsWith('/')) {
        return sendJson(res, 400, { ok: false, error: 'Invalid path' });
      }
      const fp = path.resolve(DIST_DIR, 'web', rel);
      const webRoot = path.resolve(DIST_DIR, 'web');
      if (!fp.startsWith(webRoot + path.sep) || !fs.existsSync(fp) || !fs.statSync(fp).isFile()) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Not found');
        return;
      }
      const ext = path.extname(fp).toLowerCase();
      const mime = ext === '.html' ? 'text/html; charset=utf-8'
        : ext === '.webp' ? 'image/webp'
        : ext === '.png' ? 'image/png'
        : ext === '.js' ? 'application/javascript; charset=utf-8'
        : 'application/octet-stream';
      res.writeHead(200, { 'Content-Type': mime, 'Cache-Control': 'no-store' });
      res.end(fs.readFileSync(fp));
      return;
    }

    if (req.method === 'GET' && pathname === '/preview/raw') {
      const webOpening = path.join(DIST_DIR, 'web', 'opening.html');
      if (fs.existsSync(webOpening)) {
        res.writeHead(302, { Location: '/preview/web/opening.html' });
        res.end();
        return;
      }
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Card web assets not built yet.');
      return;
    }

    if (req.method === 'GET' && pathname === '/preview') {
      const shell = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>大师决斗 · 开场前端实时预览</title>
<style>
  * { box-sizing: border-box; }
  body {
    margin: 0;
    min-height: 100vh;
    background: #060913;
    color: #e6eeff;
    font-family: "Noto Sans SC", "PingFang SC", system-ui, sans-serif;
    display: flex;
    flex-direction: column;
    align-items: center;
  }
  .bar {
    width: 100%;
    position: sticky;
    top: 0;
    z-index: 20;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    flex-wrap: wrap;
    padding: 10px 18px;
    background: rgba(8, 13, 28, 0.94);
    border-bottom: 1px solid rgba(103, 184, 255, 0.25);
    backdrop-filter: blur(8px);
  }
  .bar-group { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
  .btn {
    appearance: none;
    text-decoration: none;
    border: 1px solid rgba(103, 184, 255, 0.35);
    background: #101b36;
    color: #e6eeff;
    padding: 6px 12px;
    border-radius: 6px;
    font-size: 12.5px;
    font-weight: 700;
    cursor: pointer;
  }
  .btn.active {
    border-color: #ffe184;
    background: rgba(232, 185, 72, 0.18);
    color: #ffe184;
  }
  .stage {
    width: 100%;
    max-width: 880px;
    padding: 18px 14px 40px;
    transition: max-width 0.2s ease;
  }
  .stage.mobile { max-width: 418px; }
  iframe {
    width: 100%;
    height: 1180px;
    border: 1px solid rgba(103, 184, 255, 0.28);
    border-radius: 10px;
    background: #050914;
    display: block;
    box-shadow: 0 20px 60px rgba(0, 0, 0, 0.65);
  }
</style>
</head>
<body>
  <div class="bar">
    <div class="bar-group">
      <strong>大师决斗 · 开场前端实时预览</strong>
      <button class="btn active" id="btn-desk" type="button">桌面视图 (860px)</button>
      <button class="btn" id="btn-mob" type="button">手机视图 (390px)</button>
      <button class="btn" id="btn-reload" type="button">刷新随机首图</button>
    </div>
    <div class="bar-group">
      <a class="btn" href="/preview/status">状态栏预览</a>
      <a class="btn" href="/aces">选大怪立绘</a>
      <a class="btn" href="/">世界书编辑器</a>
      <a class="btn" href="/api/download" target="_blank">下载最新角色卡</a>
    </div>
  </div>
  <div class="stage" id="stage">
    <iframe id="frame" src="/preview/web/opening.html"></iframe>
  </div>
<script>
  const stage = document.getElementById('stage');
  const frame = document.getElementById('frame');
  const btnDesk = document.getElementById('btn-desk');
  const btnMob = document.getElementById('btn-mob');
  function syncHeight() {
    try {
      const h = frame.contentDocument?.documentElement?.scrollHeight;
      if (h && h > 400) frame.style.height = (h + 24) + 'px';
    } catch (_) {}
  }
  frame.addEventListener('load', () => {
    syncHeight();
    setTimeout(syncHeight, 400);
    setInterval(syncHeight, 1000);
  });
  btnDesk.onclick = () => {
    stage.classList.remove('mobile');
    btnDesk.classList.add('active');
    btnMob.classList.remove('active');
    setTimeout(syncHeight, 250);
  };
  btnMob.onclick = () => {
    stage.classList.add('mobile');
    btnMob.classList.add('active');
    btnDesk.classList.remove('active');
    setTimeout(syncHeight, 250);
  };
  document.getElementById('btn-reload').onclick = () => {
    frame.src = '/preview/web/opening.html?t=' + Date.now();
  };
</script>
</body>
</html>`;
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(shell);
      return;
    }

    if (req.method === 'GET' && (pathname.startsWith('/ygo/assets/') || pathname.startsWith('/browser-duel/'))) {
      const isAssets = pathname.startsWith('/ygo/assets/');
      const prefix = isAssets ? '/ygo/assets/' : '/browser-duel/';
      let rel = '';
      try { rel = decodeURIComponent(pathname.slice(prefix.length)); } catch { return sendJson(res, 400, { ok: false, error: 'Bad URL' }); }
      if (!rel || rel.includes('..') || rel.startsWith('/')) {
        return sendJson(res, 400, { ok: false, error: 'Invalid path' });
      }
      const rootDir = isAssets
        ? path.resolve(__dirname, '..', '..', 'assets')
        : path.resolve(__dirname, '..', '..', 'work', 'browser-duel');
      const fp = path.resolve(rootDir, rel);
      if (!fp.startsWith(rootDir + path.sep) || !fs.existsSync(fp) || !fs.statSync(fp).isFile()) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Asset not found');
        return;
      }
      const ext = path.extname(fp).toLowerCase();
      const mimeMap = {
        '.json': 'application/json; charset=utf-8',
        '.gz': 'application/octet-stream',
        '.wasm': 'application/wasm',
        '.js': 'application/javascript; charset=utf-8',
        '.mjs': 'application/javascript; charset=utf-8',
        '.webp': 'image/webp',
        '.png': 'image/png',
        '.jpg': 'image/jpeg',
        '.svg': 'image/svg+xml',
        '.woff2': 'font/woff2',
        '.ttf': 'font/ttf',
        '.mp3': 'audio/mpeg',
        '.ogg': 'audio/ogg',
        '.wav': 'audio/wav',
        '.glb': 'model/gltf-binary',
        '.gltf': 'model/gltf+json',
        '.bin': 'application/octet-stream',
        '.cdb': 'application/octet-stream',
        '.zip': 'application/zip',
      };
      res.writeHead(200, {
        'Content-Type': mimeMap[ext] || 'application/octet-stream',
        'Cache-Control': 'public, max-age=3600',
      });
      fs.createReadStream(fp).pipe(res);
      return;
    }

    if (req.method === 'GET' && pathname.startsWith('/preview/game/')) {
      const rel = pathname.slice('/preview/game/'.length);
      if (!rel || rel.includes('..') || rel.startsWith('/')) {
        return sendJson(res, 400, { ok: false, error: 'Invalid path' });
      }
      const gameRoot = path.resolve(__dirname, '..', '..', '..', 'dist', 'mdpro3-duel', 'game');
      const fp = path.resolve(gameRoot, rel);
      if (!fp.startsWith(gameRoot + path.sep) || !fs.existsSync(fp) || !fs.statSync(fp).isFile()) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Game asset not found');
        return;
      }
      const ext = path.extname(fp).toLowerCase();
      const mimeMap = {
        '.html': 'text/html; charset=utf-8',
        '.js': 'application/javascript; charset=utf-8',
        '.mjs': 'application/javascript; charset=utf-8',
        '.css': 'text/css; charset=utf-8',
        '.json': 'application/json; charset=utf-8',
        '.wasm': 'application/wasm',
        '.webp': 'image/webp',
        '.png': 'image/png',
        '.jpg': 'image/jpeg',
        '.svg': 'image/svg+xml',
        '.woff2': 'font/woff2',
        '.mp3': 'audio/mpeg',
        '.ogg': 'audio/ogg',
      };
      if (rel === 'index.html') {
        const rawHtml = fs.readFileSync(fp, 'utf8');
        const shim = `<script>Object.defineProperty(window,'__MDPRO3_RESOURCES__',{configurable:true,get:function(){return {assetRoot:'/ygo/assets/',runtimeRoot:'/browser-duel/'};},set:function(){}});</script>`;
        const patched = rawHtml.replace('<head>', '<head>' + shim);
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
        res.end(patched);
        return;
      }
      res.writeHead(200, {
        'Content-Type': mimeMap[ext] || 'application/octet-stream',
        'Cache-Control': 'no-store',
      });
      res.end(fs.readFileSync(fp));
      return;
    }

    if (req.method === 'GET' && pathname === '/preview/status') {
      const shell = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>大师决斗 · 状态栏实时预览</title>
<style>
  * { box-sizing: border-box; }
  body { margin: 0; min-height: 100vh; background: #060913; color: #e2e8f0; font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif; display: flex; flex-direction: column; align-items: center; }
  .bar { width: 100%; background: rgba(10, 15, 29, 0.94); border-bottom: 1px solid rgba(148, 163, 184, 0.2); padding: 10px 18px; display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
  .bar-group { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
  .btn, .sel { padding: 6px 12px; border-radius: 6px; border: 1px solid rgba(148, 163, 184, 0.3); background: rgba(30, 41, 59, 0.75); color: #e2e8f0; font-size: 13px; cursor: pointer; text-decoration: none; }
  .btn.active { background: #1d4ed8; border-color: #60a5fa; color: #fff; }
  .stage { width: 100%; max-width: 820px; padding: 24px 16px; transition: max-width 0.2s ease; }
  .stage.mobile { max-width: 390px; }
  iframe#frame { width: 100%; height: 760px; border: 0; background: transparent; }
  dialog#gameDialog {
    width: min(96vw, 1380px);
    height: min(92vh, 860px);
    padding: 0;
    border: 1px solid rgba(232, 197, 107, 0.5);
    border-radius: 10px;
    background: #030712;
    color: #fff;
    overflow: hidden;
  }
  dialog#gameDialog::backdrop { background: rgba(2, 6, 18, 0.82); }
  .dlg-head {
    height: 40px;
    padding: 0 14px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    background: linear-gradient(90deg, #0b1630, #122142);
    border-bottom: 1px solid rgba(114, 174, 255, 0.25);
    font-size: 13px;
  }
  .dlg-frame { width: 100%; height: calc(100% - 40px); border: 0; display: block; background: #030712; }
</style>
</head>
<body>
  <div class="bar">
    <div class="bar-group">
      <strong>大师决斗 · 状态栏实时预览</strong>
      <button class="btn active" id="btn-desk" type="button">桌面视图 (820px)</button>
      <button class="btn" id="btn-mob" type="button">手机视图 (390px)</button>
      <button class="btn active" id="btn-rich" type="button">模拟数据 (6名角色)</button>
      <button class="btn" id="btn-empty" type="button">初入空态</button>
      <select class="sel" id="sel-zone" title="切换地区测试地图标点">
        <option value="决斗港 · 中央广场">决斗港 · 中央广场</option>
        <option value="童实野旧城区 · 龟游戏屋">童实野旧城区</option>
        <option value="现代区 · 大师竞技馆">大师竞技馆</option>
        <option value="东南海岸 · 夜雾旧码头">夜雾旧码头</option>
        <option value="决斗学院岛 · 红宿舍前空地">决斗学院岛</option>
        <option value="新童实野高速区 · 卫星区修车厂">新童实野高速区</option>
        <option value="心园市 · 九十九道场前商店街">心园市</option>
        <option value="舞网市广场 · 露天娱乐决斗剧场">舞网市广场</option>
        <option value="登城 · 连接港电子咖啡馆">登城 · 连接港</option>
      </select>
    </div>
    <div class="bar-group">
      <a class="btn" href="/preview">开场页预览</a>
      <a class="btn" href="/">世界书编辑器</a>
      <a class="btn" href="/api/download" target="_blank">下载最新角色卡</a>
    </div>
  </div>
  <div class="stage" id="stage">
    <iframe id="frame" src="/preview/web/status_bar.html"></iframe>
  </div>

  <dialog id="gameDialog">
    <div class="dlg-head">
      <strong id="dlgTitle">MDPro3 · 独立卡组编辑器</strong>
      <div class="bar-group">
        <button class="btn" id="btnCloseDlg" type="button">关闭</button>
      </div>
    </div>
    <iframe id="gameFrame" class="dlg-frame" allow="autoplay; fullscreen"></iframe>
  </dialog>

<script>
  const MANIFEST_URL = 'https://assets.kuroneko521.cc.cd/releases/w14-protectors-686d269b448fba2aeda93d5d/release.json';
  const RICH = {
    '世界': { '时间': '2026年5月16日 17:45', '地点': '决斗港 · 中央广场' },
    '玩家': { '姓名': '游星', '身份': '跨世代流浪牌手', '卡组': '码丽丝', '胜场': 7, '败场': 2 },
    '角色': {
      '小蓝': { '卡组': '龙女仆', '好感度': 78, '胜场': 18, '败场': 5 },
      '零一': { '卡组': '闪刀姬', '好感度': 64, '胜场': 41, '败场': 9 },
      '爱丽丝': { '卡组': '码丽丝', '好感度': 88, '胜场': 52, '败场': 6 },
      '拉比林斯': { '卡组': '白银城', '好感度': 51, '胜场': 33, '败场': 7 },
      '小美人鱼': { '卡组': '珠泪哀歌族', '好感度': 43, '胜场': 29, '败场': 4 },
      '海马濑人': { '卡组': '青眼白龙', '好感度': 28, '胜场': 128, '败场': 11 }
    }
  };
  const EMPTY = {
    '世界': { '时间': '2026年5月16日 14:30', '地点': '决斗港 · 中央广场' },
    '玩家': { '姓名': '', '身份': '', '卡组': '', '胜场': 0, '败场': 0 },
    '角色': {}
  };
  let mode = 'rich';
  const stage = document.getElementById('stage');
  const frame = document.getElementById('frame');
  const selZone = document.getElementById('sel-zone');
  const gameDialog = document.getElementById('gameDialog');
  const gameFrame = document.getElementById('gameFrame');
  const dlgTitle = document.getElementById('dlgTitle');
  let gameLoaded = false;

  function buildState() {
    const base = JSON.parse(JSON.stringify(mode === 'rich' ? RICH : EMPTY));
    base['世界']['地点'] = selZone.value;
    return base;
  }

  function pushMock(open) {
    try {
      frame.contentWindow.postMessage({ type: 'md-status:set-mock', state: buildState(), open: Boolean(open) }, '*');
    } catch (_) {}
  }

  function openDeckEditorModal() {
    dlgTitle.textContent = 'MDPro3 · 独立卡组编辑器（无需开启决斗）';
    const qs = new URLSearchParams({ duel: '1', engine: 'browser', hosted: '1', standalone: '1', assetRoot: '/ygo/assets/', runtimeRoot: '/browser-duel/' }).toString();
    if (!gameLoaded) {
      gameFrame.src = '/preview/game/index.html?' + qs + '#deck';
      gameLoaded = true;
    } else if (gameFrame.contentWindow) {
      gameFrame.contentWindow.postMessage({ type: 'mdpro3-duel:open-deck-editor' }, location.origin);
    }
    if (!gameDialog.open) gameDialog.showModal();
  }

  frame.addEventListener('load', () => {
    pushMock(true);
    setTimeout(() => pushMock(true), 250);
  });

  window.addEventListener('message', (e) => {
    const t = e.data && e.data.type;
    if (t === 'mdpro3-duel:open-deck-editor') openDeckEditorModal();
    else if (t === 'mdpro3-duel:minimize') gameDialog.close();
  });

  document.getElementById('btnCloseDlg').onclick = () => gameDialog.close();

  selZone.onchange = () => pushMock(true);
  document.getElementById('btn-desk').onclick = function() {
    stage.classList.remove('mobile');
    this.classList.add('active');
    document.getElementById('btn-mob').classList.remove('active');
  };
  document.getElementById('btn-mob').onclick = function() {
    stage.classList.add('mobile');
    this.classList.add('active');
    document.getElementById('btn-desk').classList.remove('active');
  };
  document.getElementById('btn-rich').onclick = function() {
    mode = 'rich';
    this.classList.add('active');
    document.getElementById('btn-empty').classList.remove('active');
    pushMock(true);
  };
  document.getElementById('btn-empty').onclick = function() {
    mode = 'empty';
    this.classList.add('active');
    document.getElementById('btn-rich').classList.remove('active');
    pushMock(true);
  };
</script>
</body>
</html>`;
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(shell);
      return;
    }

    if (req.method === 'GET' && pathname.startsWith('/assets/pool/')) {
      const fname = path.basename(pathname);
      if (!/^[a-zA-Z0-9_-]+\.webp$/.test(fname)) {
        return sendJson(res, 400, { ok: false, error: 'Invalid asset name' });
      }
      const fp = path.join(ACES_POOL_DIR, fname);
      if (!fs.existsSync(fp)) {
        return sendJson(res, 404, { ok: false, error: 'Not found' });
      }
      res.writeHead(200, { 'Content-Type': 'image/webp', 'Cache-Control': 'public, max-age=3600' });
      res.end(fs.readFileSync(fp));
      return;
    }

    if (req.method === 'GET' && pathname === '/api/aces') {
      const pool = fs.existsSync(ACES_POOL_PATH) ? readJsonFile(ACES_POOL_PATH) : [];
      const sel = fs.existsSync(ACES_SEL_PATH) ? readJsonFile(ACES_SEL_PATH) : { selected: [] };
      sendJson(res, 200, { pool, selected: sel.selected || [] });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/aces/save') {
      const body = await readBody(req);
      const pool = fs.existsSync(ACES_POOL_PATH) ? readJsonFile(ACES_POOL_PATH) : [];
      const validIds = new Set(pool.map(x => x.id));
      const nextSel = Array.isArray(body.selected)
        ? body.selected.map(String).filter(id => validIds.has(id))
        : [];
      if (nextSel.length === 0) {
        return sendJson(res, 400, { ok: false, error: '至少需要选择 1 只大怪' });
      }
      writeJsonFile(ACES_SEL_PATH, { selected: nextSel });
      const b = await runNodeScript(path.join(__dirname, 'build_card.mjs'));
      if (!b.ok) return sendJson(res, 500, { ok: false, error: '打包失败', stderr: b.stderr });
      const v = await runNodeScript(path.join(__dirname, 'validate_card.mjs'), ['--experimental-transform-types']);
      if (!v.ok) return sendJson(res, 500, { ok: false, error: '校验失败', stderr: v.stderr });
      sendJson(res, 200, { ok: true, selected: nextSel });
      return;
    }

    if (req.method === 'GET' && pathname === '/api/workspace') {
      sendJson(res, 200, loadFullWorkspace());
      return;
    }

    if (req.method === 'POST' && pathname === '/api/lorebook/save') {
      const body = await readBody(req);
      assertSafeFilename(body.file);
      const manifestPath = path.join(LORE_DIR, 'manifest.json');
      const manifest = readJsonFile(manifestPath);
      const idx = manifest.findIndex(x => x.file === body.file);
      const prevEntry = idx >= 0 ? manifest[idx] : null;
      const nextEntry = {
        id: Number.isFinite(Number(body.id)) ? Math.floor(Number(body.id)) : (prevEntry ? prevEntry.id : Math.max(0, ...manifest.map(x => Number(x.id) || 0)) + 1),
        comment: String(body.comment || body.file),
        file: body.file,
        keys: Array.isArray(body.keys)
          ? body.keys.map(k => String(k).trim()).filter(Boolean)
          : String(body.keys || '').split(/[,，\n]/).map(k => k.trim()).filter(Boolean),
        constant: Boolean(body.constant),
        enabled: body.enabled !== false,
        insertion_order: Number.isFinite(Number(body.insertion_order)) ? Math.floor(Number(body.insertion_order)) : 100,
        position: body.position === 'before_char' ? 'before_char' : 'after_char',
        extPosition: Number.isFinite(Number(body.extPosition)) ? Math.floor(Number(body.extPosition)) : 1,
        depth: Number.isFinite(Number(body.depth)) ? Math.floor(Number(body.depth)) : 4,
      };
      if (Number.isFinite(Number(body.role))) nextEntry.role = Math.floor(Number(body.role));
      else if (prevEntry && prevEntry.role !== undefined) nextEntry.role = prevEntry.role;
      if (body.scan_depth !== undefined && body.scan_depth !== null && Number.isFinite(Number(body.scan_depth))) {
        nextEntry.scan_depth = Math.floor(Number(body.scan_depth));
      } else if (prevEntry && prevEntry.scan_depth !== undefined) {
        nextEntry.scan_depth = prevEntry.scan_depth;
      }
      if (idx >= 0) manifest[idx] = nextEntry;
      else manifest.push(nextEntry);
      manifest.sort((a, b) => a.insertion_order - b.insertion_order || a.id - b.id);
      writeJsonFile(manifestPath, manifest);
      fs.writeFileSync(path.join(LORE_DIR, body.file), String(body.content ?? '').replace(/\r\n/g, '\n'), 'utf8');
      sendJson(res, 200, { ok: true, entry: nextEntry });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/lorebook/delete') {
      const body = await readBody(req);
      assertSafeFilename(body.file);
      const manifestPath = path.join(LORE_DIR, 'manifest.json');
      const manifest = readJsonFile(manifestPath);
      const next = manifest.filter(x => x.file !== body.file);
      writeJsonFile(manifestPath, next);
      const filePath = path.join(LORE_DIR, body.file);
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
      sendJson(res, 200, { ok: true });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/greetings/save') {
      const body = await readBody(req);
      assertSafeFilename(body.file);
      const manifestPath = path.join(GREET_DIR, 'manifest.json');
      const manifest = readJsonFile(manifestPath);
      const idx = manifest.findIndex(x => x.file === body.file);
      const nextItem = { file: body.file, title: String(body.title || body.file) };
      if (idx >= 0) manifest[idx] = nextItem;
      else manifest.push(nextItem);
      writeJsonFile(manifestPath, manifest);
      fs.writeFileSync(path.join(GREET_DIR, body.file), String(body.content ?? '').replace(/\r\n/g, '\n'), 'utf8');
      sendJson(res, 200, { ok: true, item: nextItem });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/greetings/delete') {
      const body = await readBody(req);
      assertSafeFilename(body.file);
      const manifestPath = path.join(GREET_DIR, 'manifest.json');
      const manifest = readJsonFile(manifestPath);
      if (manifest.length <= 1) {
        sendJson(res, 400, { ok: false, error: '至少保留 1 个开场白' });
        return;
      }
      const next = manifest.filter(x => x.file !== body.file);
      writeJsonFile(manifestPath, next);
      const filePath = path.join(GREET_DIR, body.file);
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
      sendJson(res, 200, { ok: true });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/core/save') {
      const body = await readBody(req);
      const target = CORE_FILES.find(f => f.key === body.key);
      if (!target) {
        sendJson(res, 400, { ok: false, error: '未知核心文件' });
        return;
      }
      const text = String(body.content ?? '').replace(/\r\n/g, '\n');
      if (target.rel.endsWith('.json')) {
        let parsed;
        try {
          parsed = JSON.parse(text);
          if (target.key === 'meta') cardPathFor(parsed?.name);
        } catch {
          sendJson(res, 400, { ok: false, error: 'Invalid JSON or card name' });
          return;
        }
      }
      fs.writeFileSync(path.join(SRC_DIR, target.rel), text, {
        encoding: 'utf8', flag: fs.constants.O_WRONLY | fs.constants.O_CREAT | fs.constants.O_TRUNC | fs.constants.O_NOFOLLOW,
      });
      sendJson(res, 200, { ok: true });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/build') {
      const buildRes = await runNodeScript(path.join(__dirname, 'build_card.mjs'));
      if (!buildRes.ok) {
        sendJson(res, 500, { ok: false, stage: 'build', ...buildRes });
        return;
      }
      const valRes = await runNodeScript(path.join(__dirname, 'validate_card.mjs'), ['--experimental-transform-types']);
      const manifestPath = path.join(DIST_DIR, 'build-manifest.json');
      const buildManifest = fs.existsSync(manifestPath) ? readJsonFile(manifestPath) : null;
      sendJson(res, valRes.ok ? 200 : 500, {
        ok: valRes.ok,
        stage: valRes.ok ? 'done' : 'validate',
        build: buildRes,
        validate: valRes,
        buildManifest,
      });
      return;
    }

    if (req.method === 'GET' && pathname === '/api/download') {
      const meta = readJsonFile(path.join(SRC_DIR, 'meta.json'));
      const cardPath = cardPathFor(meta?.name);
      const filename = path.basename(cardPath);
      if (!fs.existsSync(cardPath)) {
        sendJson(res, 404, { ok: false, error: '尚未构建角色卡，请先点击打包' });
        return;
      }
      const data = fs.readFileSync(cardPath, { flag: fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW });
      res.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(filename)}`,
        'Cache-Control': 'no-store',
      });
      res.end(data);
      return;
    }

    sendJson(res, 404, { ok: false, error: 'Not found' });
  } catch (err) {
    sendJson(res, err?.status === 400 ? 400 : 500, { ok: false, error: err instanceof Error ? err.message : String(err) });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`[card-studio] listening on http://${HOST}:${PORT}`);
});
