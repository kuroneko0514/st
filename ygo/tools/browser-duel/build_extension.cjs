// Author-side build only. Players receive the compiled browser files.
const fs = require('node:fs');
const path = require('node:path');
const webpack = require('webpack');
const HtmlWebpackPlugin = require('html-webpack-plugin');
const TerserPlugin = require('terser-webpack-plugin');
const ts = require('typescript');
const crypto = require('node:crypto');
const root = path.resolve(__dirname, '../..');
const version = JSON.parse(fs.readFileSync(path.join(root, 'src/extension/manifest.json'), 'utf8')).version;
const output = path.join(root, `work/browser-extension/${version}/release`);
const evidence = path.join(root, `work/browser-extension/${version}/evidence`);
fs.mkdirSync(output, { recursive: true }); fs.mkdirSync(evidence, { recursive: true });
const hash = bytes => crypto.createHash('sha256').update(bytes).digest('hex').slice(0, 16);
const compile = (config, name) => new Promise((resolve, reject) => webpack(config, (error, stats) => {
  if (error) return reject(error);
  fs.writeFileSync(path.join(evidence, name + '-stats.json'), JSON.stringify(stats.toJson({ all: false, errors: true, warnings: true, assets: true, modules: true, nestedModules: true })));
  fs.writeFileSync(path.join(evidence, name + '-build.log'), stats.toString({ colors: false, modules: false, assets: true }));
  console.log(stats.toString({ colors: false, modules: false, assets: true }));
  if (stats.hasErrors()) reject(Error(name + ' build failed')); else resolve(stats);
}));
async function main() {
// The previous release is backed up by the release workflow before this rebuild.
if (!output.startsWith(path.join(root, 'work/browser-extension/')) || path.basename(output) !== 'release') throw Error('Invalid output path');
fs.rmSync(output, { recursive: true, force: true }); fs.mkdirSync(output, { recursive: true });
const runtime = path.join(root, 'work/browser-duel/ts-pilot-runtime');
fs.mkdirSync(runtime, { recursive: true });
const inherited = path.join(root, 'work/browser-duel/20261030-W11/site/browser-duel');
const sessionPath = path.join(root, 'experiments/browser-duel/live/session.ts');
const sessionSource = fs.readFileSync(sessionPath, 'utf8');
if ((sessionSource.match(/fetch\(path\)/g) ?? []).length !== 1) throw Error('Session resource adapter anchor changed');
const sessionCleaned = sessionSource
  .replace(/import\s*\{\s*createWindbot\s*\}\s*from\s*['"]\.\/windbot\/client\.mjs['"];?\r?\n?/, '')
  .replace('fetch(path)', 'resourceFetch(runtimeURL(path))');
const session = ts.transpileModule(sessionCleaned, {
  fileName: sessionPath, reportDiagnostics: true,
  compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.ES2022 },
});
if (session.diagnostics?.length) throw Error(session.diagnostics.map(d => ts.flattenDiagnosticMessageText(d.messageText, '\n')).join('\n'));
const sessionJS = "import { resourceFetch, resourceModuleURL } from '@mdpro3/ResourceLoader';\nimport { runtimeURL } from '@mdpro3/ResourceConfig';\n" + session.outputText;
fs.writeFileSync(path.join(runtime, 'session.mjs'), sessionJS);
const aliases = { '@mdpro3': path.join(root, 'src/core/resources') };
const w04Site = path.join(root, 'work/browser-duel/20261029-W04/site');
const coreHostInherited = path.join(inherited, 'core-host.mjs');
if (fs.existsSync(coreHostInherited)) {
  aliases['./core-host.mjs'] = coreHostInherited;
} else {
  const coreHostRaw = fs.readFileSync(path.join(w04Site, 'core-host.mjs'), 'utf8');
  const coreHostAdapted =
    "import { resourceFetch, resourceModuleURL } from '@mdpro3/ResourceLoader';\nimport { runtimeURL } from '@mdpro3/ResourceConfig';\n" +
    coreHostRaw
      .replace("import createOcgcore from './ocgcore.mjs';", '')
      .replace('fetch(path)', 'resourceFetch(runtimeURL(path))')
      .replace(
        'const module=await createOcgcore();',
        "const {default:createOcgcore}=await import(/* webpackIgnore: true */ await resourceModuleURL(runtimeURL('ocgcore.mjs'))); const module=await createOcgcore({ locateFile: name => runtimeURL(name), wasmBinary:new Uint8Array(await (await resourceFetch(runtimeURL('ocgcore.wasm'))).arrayBuffer()) });",
      );
  fs.writeFileSync(path.join(runtime, 'core-host.mjs'), coreHostAdapted);
  fs.copyFileSync(path.join(w04Site, 'data-lock.mjs'), path.join(runtime, 'data-lock.mjs'));
  aliases['./core-host.mjs'] = path.join(runtime, 'core-host.mjs');
}
const coreFallbacks = {
  'protocol.mjs': path.join(root, 'experiments/browser-duel/live/protocol.ts'),
  'random.mjs': path.join(root, 'experiments/browser-duel/live/random.ts'),
};
for (const name of ['protocol.mjs', 'random.mjs']) {
  const candidate = path.join(inherited, name);
  aliases['./' + name] = fs.existsSync(candidate) ? candidate : coreFallbacks[name];
}
aliases['./session.mjs'] = path.join(runtime, 'session.mjs');
const worker = await compile({
  mode: 'production', devtool: false, target: 'webworker',
  entry: path.join(root, 'src/core/duel/browser/duel-worker.ts'),
  experiments: { outputModule: true },
  output: {
    path: path.join(output, 'game'),
    filename: 'duel-worker.[contenthash:16].mjs',
    chunkFilename: 'pilot.[name].[contenthash:12].mjs',
    publicPath: '',
    library: { type: 'module' },
  },
  resolve: {
    extensions: ['.ts', '.mts', '.mjs', '.js', '.json'],
    alias: aliases,
    fallback: { module: false, fs: false, path: false, crypto: false },
  },
  module: {
    rules: [{
      test: /\.[cm]?ts$/, loader: require.resolve('ts-loader'), options: {
        transpileOnly: true, configFile: false, onlyCompileBundledFiles: true,
        compilerOptions: { target: 'ES2022', module: 'ESNext', moduleResolution: 'Bundler', resolveJsonModule: true, esModuleInterop: true, skipLibCheck: true },
      },
    }],
  },
  optimization: { minimize: true, minimizer: [new TerserPlugin({ parallel: false, extractComments: false })] },
}, 'worker');
const workerName = worker.toJson({ all: false, assets: true }).assets.find(a => /^duel-worker\..*\.mjs$/.test(a.name)).name;
const config = require('../native-field-preview.config.cjs');
config.mode = 'production'; config.devtool = false;
config.entry = path.join(root, 'src/extension/game-entry.ts');
config.output = { path: path.join(output, 'game'), filename: 'game.[contenthash:16].js',
  chunkFilename: '[name].[contenthash:16].js', clean: false, publicPath: 'auto' };
config.optimization = { minimize: true, minimizer: [new TerserPlugin({ parallel: false, extractComments: true })] };
// Avoid duplicating Three.js KTX2Loader's default new URL('../libs/basis/...') assets; we emit explicit game/basis/.
// Emit prerelease/new-card artworks as separate lazy-loaded static files under game/prerelease-art/ instead of inlining into game.*.js.
config.module = config.module || {};
config.module.rules = [
  ...(config.module.rules || []),
  {
    test: /\.webp$/,
    include: path.join(root, 'assets/prerelease/art'),
    type: 'asset/resource',
    generator: { filename: 'prerelease-art/[name].[contenthash:12][ext]' },
  },
  {
    test: /\.webp$/,
    include: path.join(root, 'assets/diy/art'),
    type: 'asset/resource',
    generator: { filename: 'diy-art/[name].[contenthash:12][ext]' },
  },
  { test: /KTX2Loader\.js$/, parser: { url: false } },
];
const builtAt = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
config.plugins = config.plugins.filter(plugin => !(plugin instanceof HtmlWebpackPlugin));
config.plugins.push(new webpack.DefinePlugin({
  __MDPRO3_RESOURCE_VERSION__: JSON.stringify('w15-ktx2-90b1181e79ca459165add3c5'),
  __MDPRO3_LOCAL_WORKER__: JSON.stringify('./' + workerName),
  __MDPRO3_EXTENSION_BUILT_AT__: JSON.stringify(builtAt),
}));
config.plugins.push(new HtmlWebpackPlugin({ scriptLoading: 'defer', templateContent:
  `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="mdpro3-extension-version" content="${version}"><title>MDPro3 决斗</title><style>html,body{margin:0;width:100%;height:100%;overflow:hidden;background:#030a1a;color:#e6f7ff;font:14px/1.5 -apple-system,BlinkMacSystemFont,"Noto Sans SC","PingFang SC","Microsoft YaHei",sans-serif}#ygo-app>button{margin:16px;padding:10px}.boot-wrap{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;padding:20px}.boot-card{width:min(420px,88vw);padding:20px 24px;border:1px solid rgba(184,243,255,.30);background:linear-gradient(180deg,rgba(10,44,86,.94),rgba(3,13,36,.97));box-shadow:0 18px 48px rgba(1,8,24,.68);display:flex;flex-direction:column;gap:10px;box-sizing:border-box}.boot-title{font-size:18px;font-weight:500;letter-spacing:.06em;color:#fff}.boot-row{display:flex;align-items:center;gap:10px}.boot-track{flex:1;height:8px;background:rgba(184,243,255,.14);border:1px solid rgba(184,243,255,.24);overflow:hidden}.boot-fill{height:100%;width:5%;background:linear-gradient(90deg,#3fb8ff,#9eeeff 58%,#f3df85);animation:bootPulse 1.5s ease-in-out infinite}.boot-pct{min-width:38px;text-align:right;font-size:12.5px;font-weight:600;color:#f3df85;font-variant-numeric:tabular-nums}.boot-sub{font-size:12.5px;color:#cde9ff}@keyframes bootPulse{0%,100%{opacity:.78}50%{opacity:1}}</style></head><body><div id="ygo-app" role="main"><div class="boot-wrap"><div class="boot-card"><strong class="boot-title">正在初始化决斗…</strong><div class="boot-row"><div class="boot-track"><div class="boot-fill"></div></div><span class="boot-pct">5%</span></div><span class="boot-sub">正在加载游戏程序…</span></div></div></div></body></html>` }));
await compile(config, 'production');
const basisSrc = path.join(root, '../node_modules/three/examples/jsm/libs/basis');
const basisOut = path.join(output, 'game/basis');
fs.mkdirSync(basisOut, { recursive: true });
for (const name of ['basis_transcoder.js', 'basis_transcoder.wasm']) {
  fs.copyFileSync(path.join(basisSrc, name), path.join(basisOut, name));
}
const buildId = hash(fs.readFileSync(path.join(output,'game/index.html')));
const hostStats = await compile({
  mode: 'production', devtool: false, target: 'web',
  entry: path.join(root, 'src/extension/index.ts'),
  experiments: { outputModule: true },
  output: { path: output, filename: `index.${version}.[contenthash:16].js`, library: { type: 'module' } },
  resolve: { extensions: ['.ts', '.js'], extensionAlias: { '.js': ['.ts', '.js'] } },
  module: {
    rules: [{
      test: /\.ts$/, loader: require.resolve('ts-loader'), options: {
        transpileOnly: true, configFile: false, onlyCompileBundledFiles: true,
        compilerOptions: { target: 'ES2022', module: 'ESNext', moduleResolution: 'Bundler', resolveJsonModule: true, esModuleInterop: true, skipLibCheck: true },
      },
    }],
    parser: { javascript: { importMeta: false, url: false } },
  },
  plugins: [new webpack.DefinePlugin({
    __MDPRO3_EXTENSION_BUILD__: JSON.stringify(buildId),
    __MDPRO3_EXTENSION_BUILT_AT__: JSON.stringify(builtAt),
  })],
  optimization: { minimize: true, minimizer: [new TerserPlugin({ parallel: false, extractComments: false })] },
}, 'host');
const indexName = hostStats.toJson({ all: false, assets: true }).assets.find(a => /^index\..*\.js$/.test(a.name)).name;
const styleBytes = fs.readFileSync(path.join(root, 'src/extension/style.css'));
const styleName = `style.${version}.${hash(styleBytes)}.css`;
fs.writeFileSync(path.join(output, styleName), styleBytes);
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'src/extension/manifest.json'), 'utf8'));
manifest.js = indexName;
manifest.css = styleName;
fs.writeFileSync(path.join(output, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
for (const name of ['capability-contract.json', 'README.md', 'ygo-duel-card.regex.json'])
  fs.copyFileSync(path.join(root, 'src/extension', name), path.join(output, name));
fs.copyFileSync(path.join(root, '../LICENSE'), path.join(output, 'LICENSE'));
fs.writeFileSync(path.join(evidence,'runtime-build.json'),JSON.stringify({buildId,workerName,aiRuntime:'ts-pilot',indexName,styleName,
  basisTranscoder: ['game/basis/basis_transcoder.js', 'game/basis/basis_transcoder.wasm'],
  snapshotPolicy:'defer-chain-opening-hint-v1',sessionSource:'experiments/browser-duel/live/session.ts',
  sessionSourceSHA256:crypto.createHash('sha256').update(sessionSource).digest('hex'),
  sessionModuleSHA256:crypto.createHash('sha256').update(sessionJS).digest('hex')},null,2));
}
main().catch(error=>{console.error(error);process.exitCode=1;});
