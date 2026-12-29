/**
 * Standalone hot-update bundle builder for MDPro3 SillyTavern extension.
 * Compiles duel-worker + lazy pilot chunks + PilotCatalog / DeckLibrary / PilotPresets JSONs
 * into a self-contained directory with SHA-256 verified manifest.json for Channel A (GitHub/jsDelivr)
 * and Channel B (Cloudflare R2).
 *
 * Works cleanly on a fresh CI checkout (no local work/ directory required).
 */
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { execSync } = require('node:child_process');
const { pathToFileURL } = require('node:url');
const webpack = require('webpack');
const TerserPlugin = require('terser-webpack-plugin');
const ts = require('typescript');

const root = path.resolve(__dirname, '../..');
const distDir = path.resolve(process.env.HOT_UPDATES_OUT || path.join(root, 'work/hot-updates/dist'));
const tmpDir = path.join(root, 'work/hot-updates/tmp');
const workerRuntimeDir = path.join(__dirname, 'worker-runtime');

const RELEASE_MANIFEST_URL =
  process.env.MDPRO3_RELEASE_MANIFEST_URL ||
  'https://assets.kuroneko521.cc.cd/releases/w15-ktx2-90b1181e79ca459165add3c5/release.json';
const FALLBACK_CARDS_JSON_URL =
  'https://assets.kuroneko521.cc.cd/releases/w11-ff406fc8ce02ff87f06e40f0/assets/deck-editor/cards.json';

const sha256 = bytes => crypto.createHash('sha256').update(bytes).digest('hex');

async function ensureDeckEditorCardsJson() {
  const target = path.join(root, 'assets/deck-editor/cards.json');
  if (fs.existsSync(target) && fs.statSync(target).size > 1024 * 1024) {
    return target;
  }
  fs.mkdirSync(path.dirname(target), { recursive: true });
  const candidates = [];
  try {
    const resp = await fetch(RELEASE_MANIFEST_URL);
    if (resp.ok) {
      const manifest = await resp.json();
      if (manifest?.roots?.assets) {
        const assetsBase = new URL(manifest.roots.assets, RELEASE_MANIFEST_URL);
        candidates.push(new URL('deck-editor/cards.json', assetsBase).href);
      }
    }
  } catch (err) {
    console.warn('[hot-updates] Release manifest probe failed, using direct fallback:', err?.message || err);
  }
  if (!candidates.includes(FALLBACK_CARDS_JSON_URL)) {
    candidates.push(FALLBACK_CARDS_JSON_URL);
  }

  let lastErr;
  for (const url of candidates) {
    try {
      console.log('[hot-updates] Downloading deck-editor/cards.json from', url);
      const resp = await fetch(url);
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const buf = Buffer.from(await resp.arrayBuffer());
      if (buf.length < 1024 * 1024) throw new Error(`Unexpected small cards.json (${buf.length} bytes)`);
      JSON.parse(buf.toString('utf8'));
      fs.writeFileSync(target, buf);
      console.log(`[hot-updates] Saved deck-editor/cards.json (${buf.length} bytes, sha256=${sha256(buf).slice(0, 16)})`);
      return target;
    } catch (err) {
      lastErr = err;
    }
  }
  throw new Error(`Failed to obtain assets/deck-editor/cards.json: ${lastErr}`);
}

function buildSessionModule() {
  fs.mkdirSync(tmpDir, { recursive: true });
  const sessionPath = path.join(root, 'experiments/browser-duel/live/session.ts');
  const sessionSource = fs.readFileSync(sessionPath, 'utf8');
  if ((sessionSource.match(/fetch\(path\)/g) ?? []).length !== 1) {
    throw new Error('Session resource adapter anchor changed');
  }
  const sessionCleaned = sessionSource
    .replace(/import\s*\{\s*createWindbot\s*\}\s*from\s*['"]\.\/windbot\/client\.mjs['"];?\r?\n?/, '')
    .replace('fetch(path)', 'resourceFetch(runtimeURL(path))');
  const transpiled = ts.transpileModule(sessionCleaned, {
    fileName: sessionPath,
    reportDiagnostics: true,
    compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.ES2022 },
  });
  if (transpiled.diagnostics?.length) {
    throw new Error(transpiled.diagnostics.map(d => ts.flattenDiagnosticMessageText(d.messageText, '\n')).join('\n'));
  }
  const sessionJS =
    "import { resourceFetch, resourceModuleURL } from '@mdpro3/ResourceLoader';\n" +
    "import { runtimeURL } from '@mdpro3/ResourceConfig';\n" +
    transpiled.outputText;
  const outPath = path.join(tmpDir, 'session.mjs');
  fs.writeFileSync(outPath, sessionJS);
  return outPath;
}

function compileWebpack(config) {
  return new Promise((resolve, reject) => {
    webpack(config, (error, stats) => {
      if (error) return reject(error);
      console.log(stats.toString({ colors: false, modules: false, assets: true, chunks: false }));
      if (stats.hasErrors()) {
        return reject(new Error('Hot-update worker build failed:\n' + stats.toString({ colors: false, all: false, errors: true })));
      }
      resolve(stats);
    });
  });
}

async function extractPilotCatalog() {
  const catalogPath = path.join(root, 'src/core/duel/strategy/PilotCatalog.ts');
  const mod = await import(pathToFileURL(catalogPath).href);
  if (!Array.isArray(mod.PILOT_CATALOG) || mod.PILOT_CATALOG.length === 0) {
    throw new Error('Failed to load PILOT_CATALOG from PilotCatalog.ts');
  }
  return mod.PILOT_CATALOG;
}

function readGitCommit() {
  if (process.env.GITHUB_SHA && /^[0-9a-f]{7,40}$/i.test(process.env.GITHUB_SHA)) {
    return process.env.GITHUB_SHA.slice(0, 40);
  }
  try {
    return execSync('git rev-parse HEAD', { cwd: root, encoding: 'utf8' }).trim();
  } catch {
    return 'unknown';
  }
}

function writeHashedJson(prefix, value) {
  const text = JSON.stringify(value);
  const bytes = Buffer.from(text, 'utf8');
  const hash = sha256(bytes);
  const file = `${prefix}.${hash.slice(0, 16)}.json`;
  fs.writeFileSync(path.join(distDir, file), bytes);
  return { file, sha256: hash, bytes: bytes.length };
}

function verifyWorkerChunks(workerFile, chunkFiles) {
  const workerText = fs.readFileSync(path.join(distDir, workerFile), 'utf8');
  const chunkImportRe = /\bimport\s*\(\s*(['"])\.\/([a-zA-Z0-9._-]+\.mjs)\1\s*\)/g;
  const importedChunks = new Set();
  for (const match of workerText.matchAll(chunkImportRe)) {
    importedChunks.add(match[2]);
  }
  const missingInWorker = chunkFiles.filter(name => !importedChunks.has(name));
  const missingOnDisk = [...importedChunks].filter(name => !chunkFiles.includes(name));
  if (missingInWorker.length || missingOnDisk.length) {
    throw new Error(
      `Hot-update chunk parity failed! missingInWorker=${JSON.stringify(missingInWorker)} missingOnDisk=${JSON.stringify(missingOnDisk)}`,
    );
  }
  for (const chunk of chunkFiles) {
    const text = fs.readFileSync(path.join(distDir, chunk), 'utf8');
    if (/\bimport\s+(?:[\w*{]|\s*['"])/.test(text) || /\bimport\s*\(\s*['"]\.\//.test(text)) {
      throw new Error(`Unexpected relative/static import inside pilot chunk ${chunk}; hot worker loader requires self-contained pilot chunks.`);
    }
  }
}

async function main() {
  if (!path.basename(distDir) || distDir === '/' || distDir === root) {
    throw new Error(`Refusing unsafe HOT_UPDATES_OUT: ${distDir}`);
  }
  await ensureDeckEditorCardsJson();
  const sessionModulePath = buildSessionModule();

  fs.rmSync(distDir, { recursive: true, force: true });
  fs.mkdirSync(distDir, { recursive: true });

  const aliases = {
    '@mdpro3': path.join(root, 'src/core/resources'),
    './core-host.mjs': path.join(workerRuntimeDir, 'core-host.mjs'),
    './protocol.mjs': path.join(root, 'experiments/browser-duel/live/protocol.ts'),
    './random.mjs': path.join(root, 'experiments/browser-duel/live/random.ts'),
    './session.mjs': sessionModulePath,
  };

  await compileWebpack({
    mode: 'production',
    devtool: false,
    target: 'webworker',
    entry: path.join(root, 'src/core/duel/browser/duel-worker.ts'),
    experiments: { outputModule: true },
    output: {
      path: distDir,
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
        test: /\.[cm]?ts$/,
        loader: require.resolve('ts-loader'),
        options: {
          transpileOnly: true,
          configFile: false,
          onlyCompileBundledFiles: true,
          compilerOptions: {
            target: 'ES2022',
            module: 'ESNext',
            moduleResolution: 'Bundler',
            resolveJsonModule: true,
            esModuleInterop: true,
            skipLibCheck: true,
          },
        },
      }],
    },
    optimization: {
      minimize: true,
      minimizer: [new TerserPlugin({ parallel: false, extractComments: false })],
    },
  });

  const emitted = fs.readdirSync(distDir).sort();
  const workerFile = emitted.find(name => /^duel-worker\.[a-zA-Z0-9._-]+\.mjs$/.test(name));
  if (!workerFile) throw new Error('duel-worker.*.mjs not emitted');
  const chunkFiles = emitted.filter(name => /^pilot\.[a-zA-Z0-9._-]+\.mjs$/.test(name)).sort();
  verifyWorkerChunks(workerFile, chunkFiles);

  const workerBytes = fs.readFileSync(path.join(distDir, workerFile));
  const chunks = {};
  for (const chunkName of chunkFiles) {
    const bytes = fs.readFileSync(path.join(distDir, chunkName));
    chunks[chunkName] = { sha256: sha256(bytes), bytes: bytes.length };
  }

  const pilotCatalog = await extractPilotCatalog();
  const deckLibrary = JSON.parse(fs.readFileSync(path.join(root, 'src/core/duel/browser/DeckLibrary.json'), 'utf8'));
  const pilotPresets = JSON.parse(fs.readFileSync(path.join(root, 'src/core/duel/browser/PilotPresets.json'), 'utf8'));
  if (!Array.isArray(deckLibrary) || !deckLibrary.length) throw new Error('DeckLibrary.json is empty');
  if (!Array.isArray(pilotPresets) || !pilotPresets.length) throw new Error('PilotPresets.json is empty');

  const catalogRef = writeHashedJson('pilot-catalog', pilotCatalog);
  const deckRef = writeHashedJson('deck-library', deckLibrary);
  const presetsRef = writeHashedJson('pilot-presets', pilotPresets);

  const commit = readGitCommit();
  const now = new Date();
  const datePart = now.toISOString().slice(0, 10).replace(/-/g, '');
  const version = `${datePart}-${commit.slice(0, 8)}`;

  const manifest = {
    schema: 'mdpro3-hot-update-1',
    contractVersion: 1,
    version,
    commit,
    builtAt: now.toISOString(),
    counts: {
      pilots: pilotCatalog.length,
      decks: deckLibrary.length,
      presets: pilotPresets.length,
      chunks: chunkFiles.length,
    },
    worker: {
      file: workerFile,
      sha256: sha256(workerBytes),
      bytes: workerBytes.length,
    },
    chunks,
    data: {
      pilotCatalog: catalogRef,
      deckLibrary: deckRef,
      pilotPresets: presetsRef,
    },
  };

  fs.writeFileSync(path.join(distDir, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
  fs.writeFileSync(
    path.join(distDir, 'README.md'),
    `# MDPro3 SillyTavern Hot-Update Snapshot\n\nAuto-generated by GitHub Actions from \`main\` (${commit}).\n\n- Version: \`${version}\`\n- Pilots: ${pilotCatalog.length}\n- Decks: ${deckLibrary.length}\n- Presets: ${pilotPresets.length}\n- Worker chunks: ${chunkFiles.length}\n`,
  );

  console.log(
    `[hot-updates] Built ${version} -> ${distDir} (${pilotCatalog.length} pilots, ${deckLibrary.length} decks, ${chunkFiles.length} chunks, worker ${(workerBytes.length / 1024).toFixed(1)} KiB)`,
  );
}

main().catch(err => {
  console.error(err);
  process.exitCode = 1;
});
