import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { findPilotCatalogEntry, matchDeckPilotCatalog } from '../src/core/duel/strategy/PilotCatalog.ts';
import { HeroReferencePlanner } from '../src/core/duel/strategy/HeroReferencePlanner.ts';
import { MalissReferencePilot } from '../src/core/duel/strategy/MalissReferencePilot.ts';

const YGO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ACTIVE_PATH = path.join(YGO_ROOT, 'src/core/duel/browser/DeckLibrary.json');
const PENDING_PATH = path.join(YGO_ROOT, 'src/core/duel/browser/DeckLibraryPending.json');
const BUILD_CARD_PATH = path.join(YGO_ROOT, 'card/duel-omniverse-city/build_card.mjs');

function parseYdk(ydkText) {
  const main = [];
  const extra = [];
  const side = [];
  let section = 'main';
  for (const rawLine of String(ydkText || '').split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#created')) continue;
    if (line === '#main') { section = 'main'; continue; }
    if (line === '#extra') { section = 'extra'; continue; }
    if (line === '!side') { section = 'side'; continue; }
    if (/^\d+$/.test(line)) {
      const code = Number(line);
      if (section === 'main') main.push(code);
      else if (section === 'extra') extra.push(code);
      else side.push(code);
    }
  }
  return { main, extra, side };
}

test('DeckLibrary active entries have valid sizes, registered pilots, card overlap, and zero-missing routes where required', () => {
  const activePayload = JSON.parse(fs.readFileSync(ACTIVE_PATH, 'utf8'));
  const entries = Array.isArray(activePayload) ? activePayload : activePayload.decks;
  assert.ok(Array.isArray(entries) && entries.length >= 300, `Expected active DeckLibrary array, got ${entries?.length}`);

  const seenIds = new Set();
  const heroPlanner = new HeroReferencePlanner(true);
  const failures = [];

  for (const entry of entries) {
    if (!entry?.id || seenIds.has(entry.id)) {
      failures.push(`duplicate or missing id: ${entry?.id}`);
      continue;
    }
    seenIds.add(entry.id);

    const catalogEntry = findPilotCatalogEntry(entry.pilotId);
    if (!catalogEntry) {
      failures.push(`${entry.id}: unknown pilotId ${JSON.stringify(entry.pilotId)}`);
      continue;
    }

    const deck = parseYdk(entry.ydk);
    if (deck.main.length < 40 || deck.main.length > 60) {
      failures.push(`${entry.id}: invalid main deck size ${deck.main.length}`);
    }
    if (deck.extra.length > 15) {
      failures.push(`${entry.id}: invalid extra deck size ${deck.extra.length}`);
    }

    const match = matchDeckPilotCatalog(deck, { forcePilotId: catalogEntry.id });
    if (match.score <= 0) {
      failures.push(`${entry.id}: forced pilot ${catalogEntry.id} scored ${match.score} (0 card recognition)`);
    }

    if (catalogEntry.id === 'maliss') {
      const covered = new MalissReferencePilot(deck).coverage().filter(route => route.missing.length === 0);
      if (covered.length === 0) {
        failures.push(`${entry.id}: maliss deck has 0 covered reference routes`);
      }
    } else if (catalogEntry.id === 'hero') {
      const covered = heroPlanner.coverage(deck).filter(route => route.missing.length === 0);
      if (covered.length === 0) {
        failures.push(`${entry.id}: hero deck has 0 covered reference routes`);
      }
    }
  }

  assert.deepEqual(failures, [], `DeckLibrary coverage gate failed:\n${failures.join('\n')}`);
});

test('DeckLibraryPending has no duplicate IDs overlapping active DeckLibrary', () => {
  if (!fs.existsSync(PENDING_PATH)) return;
  const activePayload = JSON.parse(fs.readFileSync(ACTIVE_PATH, 'utf8'));
  const activeIds = new Set((Array.isArray(activePayload) ? activePayload : activePayload.decks).map(d => d.id));
  const pendingPayload = JSON.parse(fs.readFileSync(PENDING_PATH, 'utf8'));
  const pendingEntries = Array.isArray(pendingPayload) ? pendingPayload : pendingPayload.decks || [];

  const overlap = pendingEntries.filter(d => activeIds.has(d.id)).map(d => d.id);
  assert.deepEqual(overlap, [], `Pending decks still present in active DeckLibrary: ${overlap.join(', ')}`);
});

test('Character card FEATURED_DECKS non-empty matches all resolve cleanly in DeckLibrary.json', () => {
  if (!fs.existsSync(BUILD_CARD_PATH)) return;
  const activePayload = JSON.parse(fs.readFileSync(ACTIVE_PATH, 'utf8'));
  const entries = Array.isArray(activePayload) ? activePayload : activePayload.decks;
  const source = fs.readFileSync(BUILD_CARD_PATH, 'utf8');
  const matchBlock = source.match(/const FEATURED_DECKS = \[([\s\S]*?)\];/);
  assert.ok(matchBlock, 'Could not locate FEATURED_DECKS in build_card.mjs');

  const specs = [...matchBlock[1].matchAll(/\{\s*id:\s*'([^']+)'[\s\S]*?match:\s*'([^']*)'\s*\}/g)].map(m => ({
    id: m[1],
    match: m[2],
  }));
  assert.ok(specs.length >= 20, `Expected FEATURED_DECKS entries, parsed ${specs.length}`);

  const missing = [];
  for (const spec of specs) {
    if (!spec.match) continue;
    const found = entries.find(item =>
      item.id === spec.match ||
      String(item.name || '').includes(spec.match) ||
      String(item.archetype || '').includes(spec.match),
    );
    if (!found || parseYdk(found.ydk).main.length < 40) {
      missing.push(`${spec.id} (match=${JSON.stringify(spec.match)})`);
    }
  }
  assert.deepEqual(missing, [], `Unresolved FEATURED_DECKS in build_card.mjs: ${missing.join(', ')}`);
});
