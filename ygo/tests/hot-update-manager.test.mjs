import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

registerHooks({
  resolve(specifier, context, nextResolve) {
    if ((specifier.startsWith('./') || specifier.startsWith('../')) && !/\.[a-z0-9]+$/i.test(specifier) && context.parentURL?.startsWith('file:')) {
      const base = path.dirname(fileURLToPath(context.parentURL));
      const tsPath = path.resolve(base, specifier + '.ts');
      if (fs.existsSync(tsPath)) return { shortCircuit: true, url: pathToFileURL(tsPath).href };
    }
    return nextResolve(specifier, context);
  },
});

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ygoRoot = path.resolve(__dirname, '..');

function makeStorage() {
  const map = new Map();
  return {
    getItem: key => (map.has(key) ? map.get(key) : null),
    setItem: (key, val) => { map.set(String(key), String(val)); },
    removeItem: key => { map.delete(key); },
    clear: () => { map.clear(); },
  };
}

function makeCaches() {
  const buckets = new Map();
  return {
    async open(name) {
      let bucket = buckets.get(name);
      if (!bucket) {
        bucket = new Map();
        buckets.set(name, bucket);
      }
      return {
        async match(key) {
          const buf = bucket.get(String(key));
          if (!buf) return undefined;
          return new Response(buf.slice(0), { status: 200 });
        },
        async put(key, response) {
          const arr = await response.arrayBuffer();
          bucket.set(String(key), arr.slice(0));
        },
        async delete(key) {
          return bucket.delete(String(key));
        },
      };
    },
  };
}

function sha256Hex(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function makeFileRef(file, content) {
  const buf = Buffer.from(content, 'utf8');
  return {
    ref: { file, sha256: sha256Hex(buf), bytes: buf.length },
    buf,
  };
}

const hotMod = await import('../src/core/duel/HotUpdateManager.ts');
const catalogMod = await import('../src/core/duel/strategy/PilotCatalog.ts');
const matcherMod = await import('../src/core/duel/browser/OpponentDeckMatcher.ts');

test('validateHotUpdateManifest accepts valid manifest and rejects unsafe/incompatible payloads', () => {
  const validSha = 'a'.repeat(64);
  const base = {
    schema: hotMod.HOT_UPDATE_SCHEMA,
    contractVersion: hotMod.HOT_UPDATE_CONTRACT_VERSION,
    version: '20261229-abcdef12',
    worker: { file: 'duel-worker.1234.mjs', sha256: validSha, bytes: 1024 },
    chunks: { 'pilot.100.abcd.mjs': { sha256: validSha, bytes: 512 } },
    data: {
      pilotCatalog: { file: 'pilot-catalog.1234.json', sha256: validSha, bytes: 2048 },
      deckLibrary: { file: 'deck-library.1234.json', sha256: validSha, bytes: 4096 },
    },
  };
  assert.ok(hotMod.validateHotUpdateManifest(base));
  assert.equal(hotMod.validateHotUpdateManifest({ ...base, schema: 'wrong' }), null);
  assert.equal(hotMod.validateHotUpdateManifest({ ...base, contractVersion: 99 }), null);
  assert.equal(
    hotMod.validateHotUpdateManifest({ ...base, worker: { ...base.worker, file: '../escape.mjs' } }),
    null,
  );
  assert.equal(
    hotMod.validateHotUpdateManifest({ ...base, chunks: { '../evil.mjs': { sha256: validSha, bytes: 10 } } }),
    null,
  );
  assert.equal(
    hotMod.validateHotUpdateManifest({ ...base, worker: { ...base.worker, sha256: 'not-a-sha' } }),
    null,
  );
  assert.equal(
    hotMod.validateHotUpdateManifest({ ...base, worker: { ...base.worker, bytes: 64 * 1024 * 1024 } }),
    null,
  );
});

test('normalizeHotUpdateBaseUrl and resolveHotUpdateBases order mirrors cleanly', () => {
  assert.equal(
    hotMod.normalizeHotUpdateBaseUrl('https://mirror.example.com/hot/manifest.json?x=1#y'),
    'https://mirror.example.com/hot/',
  );
  assert.equal(hotMod.normalizeHotUpdateBaseUrl('javascript:alert(1)'), null);
  assert.equal(hotMod.normalizeHotUpdateBaseUrl('https://user:pass@example.com/hot/'), null);

  const bases = hotMod.resolveHotUpdateBases({
    enabled: true,
    customBaseUrl: 'https://mirror.example.com/hot',
  });
  assert.equal(bases[0], 'https://mirror.example.com/hot/');
  assert.equal(bases[1], hotMod.DEFAULT_HOT_UPDATE_BASES[0]);
  assert.equal(bases[2], hotMod.DEFAULT_HOT_UPDATE_BASES[1]);
  assert.equal(bases[3], hotMod.DEFAULT_HOT_UPDATE_BASES[2]);
});

test('checkAndApplyHotUpdate fails over mirrors, rejects tampered SHA-256, live-updates registries, caches offline, and rolls back cleanly', async () => {
  const prevStorage = globalThis.localStorage;
  const prevCaches = globalThis.caches;
  const prevFetch = globalThis.fetch;

  const storage = makeStorage();
  const cachesMock = makeCaches();
  globalThis.localStorage = storage;
  globalThis.caches = cachesMock;
  hotMod._resetHotUpdateManagerForTests();

  const builtinPilotCount = catalogMod.PILOT_CATALOG.length;
  const builtinDeckCount = matcherMod.DECK_LIBRARY.length;
  const builtinPresetCount = hotMod.getActivePilotPresets().length;

  try {
    const hotPilots = [
      ...catalogMod.PILOT_CATALOG,
      {
        id: 'hot-test-pilot-999',
        displayName: '热更新测试卡组 · HotTest999',
        aliases: ['热更新测试', 'hottest999'],
        tier: 'primary',
        minScore: 8,
        minDistinct: 1,
        anchors: { main: [[99990001, 4]] },
        supports: { main: [[99990002, 1]] },
      },
    ];
    const hotDecks = [
      ...matcherMod.DECK_LIBRARY,
      {
        id: 'hot-test-deck-999',
        name: '热更新测试构筑',
        archetype: 'hot-test-pilot-999',
        aliases: ['热更新测试构筑'],
        strength: '竞技',
        tags: ['热更新'],
        source: 'hot-update-test',
        pilotId: 'hot-test-pilot-999',
        ydk: '#main\n99990001\n99990001\n99990001\n#extra\n!side\n',
      },
    ];
    const hotPresets = [
      ...hotMod.getActivePilotPresets(),
      {
        id: 'hot-test-pilot-999',
        name: '热更新测试卡组',
        deck: 'HotTest999.ydk',
        ydk: '#main\n99990001\n#extra\n!side\n',
      },
    ];

    const catalogAsset = makeFileRef('pilot-catalog.hot999.json', JSON.stringify(hotPilots));
    const deckAsset = makeFileRef('deck-library.hot999.json', JSON.stringify(hotDecks));
    const presetAsset = makeFileRef('pilot-presets.hot999.json', JSON.stringify(hotPresets));
    const workerAsset = makeFileRef('duel-worker.hot999.mjs', 'self.onmessage = () => {};');
    const chunkAsset = makeFileRef('pilot.999.hot999.mjs', 'export const ok = true;');

    const manifest = {
      schema: hotMod.HOT_UPDATE_SCHEMA,
      contractVersion: hotMod.HOT_UPDATE_CONTRACT_VERSION,
      version: '20261229-hot999',
      worker: workerAsset.ref,
      chunks: { [chunkAsset.ref.file]: { sha256: chunkAsset.ref.sha256, bytes: chunkAsset.ref.bytes } },
      data: {
        pilotCatalog: catalogAsset.ref,
        deckLibrary: deckAsset.ref,
        pilotPresets: presetAsset.ref,
      },
    };
    const manifestJson = JSON.stringify(manifest);

    const filesByName = new Map([
      [catalogAsset.ref.file, catalogAsset.buf],
      [deckAsset.ref.file, deckAsset.buf],
      [presetAsset.ref.file, presetAsset.buf],
      [workerAsset.ref.file, workerAsset.buf],
      [chunkAsset.ref.file, chunkAsset.buf],
    ]);

    const seenUrls = [];
    // Mirror 0 (R2) returns 404 for manifest;
    // Mirror 1 (jsDelivr) returns valid manifest, TAMPERED pilot-catalog bytes, valid other files;
    // Mirror 2 (GitHub Raw) returns valid pilot-catalog bytes -> verifies SHA-256 tamper failover!
    globalThis.fetch = async url => {
      const s = String(url);
      seenUrls.push(s);
      if (s.startsWith(hotMod.DEFAULT_HOT_UPDATE_BASES[0])) {
        return new Response('not found', { status: 404 });
      }
      if (s.includes('/manifest.json')) {
        return new Response(manifestJson, { status: 200, headers: { 'content-type': 'application/json' } });
      }
      const fileName = new URL(s).pathname.split('/').pop();
      const buf = filesByName.get(fileName);
      if (!buf) return new Response('missing', { status: 404 });
      if (s.startsWith(hotMod.DEFAULT_HOT_UPDATE_BASES[1]) && fileName === catalogAsset.ref.file) {
        // Same byte length, tampered 1 byte -> must fail SHA-256 and fall back to Mirror 2!
        const tampered = Buffer.from(buf);
        tampered[0] = tampered[0] === 0x5b ? 0x20 : 0x5b;
        return new Response(tampered, { status: 200 });
      }
      return new Response(buf, { status: 200 });
    };

    const status = await hotMod.checkAndApplyHotUpdate({ force: true, timeoutMs: 3000 });
    assert.equal(status.state, 'updated');
    assert.equal(status.version, '20261229-hot999');
    assert.equal(status.sourceLabel, 'jsDelivr (GitHub)');
    assert.equal(status.pilotCount, builtinPilotCount + 1);
    assert.equal(status.deckCount, builtinDeckCount + 1);
    assert.ok(seenUrls.some(u => u.startsWith(hotMod.DEFAULT_HOT_UPDATE_BASES[2]) && u.includes(catalogAsset.ref.file)));

    // Verify live PilotCatalog + OpponentDeckMatcher + Presets + WorkerSpec updated in place
    assert.ok(catalogMod.findPilotCatalogEntry('hot-test-pilot-999'));
    const match = catalogMod.matchDeckPilotCatalog({ main: [99990001, 99990001, 99990001], extra: [] });
    assert.equal(match.matchedId, 'hot-test-pilot-999');
    assert.ok(matcherMod.DECK_LIBRARY.some(d => d.id === 'hot-test-deck-999'));
    assert.equal(hotMod.getActivePilotPresets().length, builtinPresetCount + 1);
    const workerSpec = hotMod.getActiveHotWorkerSpec();
    assert.ok(workerSpec);
    assert.equal(workerSpec.version, '20261229-hot999');
    assert.equal(workerSpec.worker.file, workerAsset.ref.file);

    // Wait briefly for background worker warm-up, then simulate offline cold boot from CacheStorage
    await new Promise(r => setTimeout(r, 30));
    hotMod._resetHotUpdateManagerForTests();
    assert.equal(catalogMod.PILOT_CATALOG.length, builtinPilotCount);
    globalThis.fetch = async () => { throw new Error('Network offline'); };
    const cachedStatus = await hotMod.hydrateCachedHotUpdate();
    assert.equal(cachedStatus.state, 'cached');
    assert.equal(cachedStatus.version, '20261229-hot999');
    assert.equal(catalogMod.PILOT_CATALOG.length, builtinPilotCount + 1);
    assert.equal(matcherMod.DECK_LIBRARY.length, builtinDeckCount + 1);
    assert.ok(hotMod.getActiveHotWorkerSpec());

    // Mark hot worker failed -> getActiveHotWorkerSpec() immediately falls back to built-in worker (null)
    hotMod.markHotWorkerFailed('20261229-hot999');
    assert.equal(hotMod.getActiveHotWorkerSpec(), null);

    // Disabling hot updates cleanly reverts catalogs and presets to built-in
    const disabledStatus = hotMod.updateHotUpdateSettings({ enabled: false, customBaseUrl: '' });
    assert.equal(disabledStatus.state, 'disabled');
    assert.equal(catalogMod.PILOT_CATALOG.length, builtinPilotCount);
    assert.equal(matcherMod.DECK_LIBRARY.length, builtinDeckCount);
    assert.equal(hotMod.getActivePilotPresets().length, builtinPresetCount);
    assert.equal(hotMod.getActiveHotWorkerSpec(), null);
  } finally {
    hotMod._resetHotUpdateManagerForTests();
    globalThis.localStorage = prevStorage;
    globalThis.caches = prevCaches;
    globalThis.fetch = prevFetch;
  }
});

test('hot-update wiring across BrowserWorkerFactory, BrowserFieldClient, DuelBoard3D, and GitHub Actions workflow', () => {
  const factorySrc = fs.readFileSync(path.join(ygoRoot, 'src/core/duel/browser/BrowserWorkerFactory.ts'), 'utf8');
  assert.match(factorySrc, /export function createHotBrowserWorker/);
  assert.match(factorySrc, /__mdpro3ImportHotChunk/);
  assert.match(factorySrc, /SHA-256/);

  const clientSrc = fs.readFileSync(path.join(ygoRoot, 'src/core/duel/browser/BrowserFieldClient.ts'), 'utf8');
  assert.match(clientSrc, /ensureHotUpdatesReady/);
  assert.match(clientSrc, /createHotBrowserWorker/);
  assert.match(clientSrc, /markHotWorkerFailed/);

  const vueSrc = fs.readFileSync(path.join(ygoRoot, 'src/components/DuelBoard3D.vue'), 'utf8');
  assert.match(vueSrc, /duel-hot-update-settings/);
  assert.match(vueSrc, /triggerHotUpdateCheck/);
  assert.match(vueSrc, /triggerAllUpdatesCheck/);
  assert.match(vueSrc, /mdpro3-duel:check-update/);
  assert.match(vueSrc, /mdpro3-duel:trigger-update/);
  assert.match(vueSrc, /mdpro3-duel:reload-host/);
  assert.match(vueSrc, /AI 策略与卡组库热更新/);

  // Stale hot-update guard: manifests built on or before the extension bundle are superseded by built-in
  const builtinMs = Date.parse('2027-01-02T14:00:00Z');
  assert.equal(hotMod.isHotManifestOlderThanBuiltin({ builtAt: '2027-01-02T13:55:00Z' }, builtinMs), true);
  assert.equal(hotMod.isHotManifestOlderThanBuiltin({ builtAt: '2027-01-02T14:00:00Z' }, builtinMs), true);
  assert.equal(hotMod.isHotManifestOlderThanBuiltin({ builtAt: '2027-01-02T14:05:00Z' }, builtinMs), false);
  assert.equal(hotMod.isHotManifestOlderThanBuiltin({ builtAt: '2027-01-02T13:55:00Z' }, Number.NaN), false);

  const workflowPath = fs.existsSync(path.join(ygoRoot, '../.github/workflows/publish-hot-updates.yml'))
    ? path.join(ygoRoot, '../.github/workflows/publish-hot-updates.yml')
    : path.join(ygoRoot, 'tools/browser-duel/publish-hot-updates.workflow.yml');
  const workflowSrc = fs.readFileSync(workflowPath, 'utf8');
  assert.match(workflowSrc, /build_hot_updates\.cjs/);
  assert.match(workflowSrc, /hot-updates:refs\/heads\/hot-updates/);
  assert.match(workflowSrc, /purge\.jsdelivr\.net/);
  assert.match(workflowSrc, /publish_hot_updates_r2\.py/);

  const scriptSrc = fs.readFileSync(path.join(ygoRoot, 'tools/browser-duel/publish_hot_updates.sh'), 'utf8');
  assert.match(scriptSrc, /build_hot_updates\.cjs/);
  assert.match(scriptSrc, /publish_hot_updates_r2\.py/);
});
