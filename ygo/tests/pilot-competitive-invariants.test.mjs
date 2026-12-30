import assert from 'node:assert/strict';
import test from 'node:test';
import { execFile } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { registerHooks, stripTypeScriptTypes } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { gzipSync } from 'node:zlib';

// Some active pilots use parameter properties. Support the plain Node 24
// invocation as well as the project's --experimental-transform-types suite.
const root = new URL('../', import.meta.url);
const loader = registerHooks({
  load(url, context, next) {
    if (!url.startsWith(root.href) || !/\.m?ts$/.test(url)) return next(url, context);
    const source = stripTypeScriptTypes(readFileSync(new URL(url), 'utf8'), { mode: 'transform', sourceUrl: url });
    return { format: 'module', source, shortCircuit: true };
  },
});
const { PILOT_REGISTRY } = await import('../src/core/duel/strategy/PilotRegistry.ts');
const { ask, decks, body, link, pick, yn, activate, idle, chain, target, chaining, msg, word, address, reference, extra } =
  await import('./pilot-audit-fixtures.mjs');
const { publicBattlePosition, evaluateRemoval, publicBanishTriggerValue, hasUsedEffect } =
  await import('../src/core/duel/strategy/SharedOpponentEvaluation.ts');
const { boardSpellScore, utilitySelection, utilityPlans, graveInterruptionTargetValue } =
  await import('../src/core/duel/strategy/SharedUtilityPolicy.ts');
const { CardPolicy } = await import('../src/core/duel/strategy/SharedCardPolicy.ts');
const { QuickLinkPolicy } = await import('../src/core/duel/strategy/SharedQuickLinkPolicy.ts');
const active = new Map();
for (const entry of PILOT_REGISTRY) {
  const deck = decks.find(d => d.pilotId === entry.id);
  if (!deck) continue;
  const Pilot = await entry.load();
  active.set(entry.id, { create: () => new Pilot(deck) });
}
loader.deregister();

const foe = (code, props) => body(code, 0, { controller: 1, ...props });
const fire = link(5043010, 0, 4, { controller: 1, attack: 2500 });
const ally = body(84815190, 0, { attack: 3000, type: 0x2021 });
const recruit = body(73956664, 2, { location: 16, attack: 1800, defense: 1500 });
const shield = foe(31305911, { position: 4, defense: 2500 });
const sp = link(29301450, 5, 2, { attack: 1600 });
const spell = (code, sequence = 0) => body(code, sequence, { location: 2, type: 2 });
const frame = (cards, patch) => ({
  turn: 4, turnPlayer: 0, phase: 4, lp: [8000, 2000], cards, used: new Set(), chains: [], ...patch,
});
const decide = (cards, prompt, history = [], patch = {}, options) =>
  new CardPolicy().answer({ ...frame(cards, patch), prompt }, history, options)?.answer;

test('I01 | each blocker needs a distinct ready teammate, with no hidden or reflected damage', () => {
  const position = (cards, options, c = recruit) => publicBattlePosition(c, cards, true, false, options);
  assert.equal(position([fire]), 4);
  assert.equal(position([fire, ally]), 1);
  for (const patch of [{ cannotAttack: true }, { cannotAttackThisTurn: true }, { position: 4 }, { canAttack: false }])
    assert.equal(position([fire, { ...ally, ...patch }]), 4);
  assert.equal(position([fire], { readyAttackers: [ally], enemyLP: 2000 }), 1);
  assert.equal(position([fire, ally], { readyAttackers: [] }), 4);
  assert.equal(position([fire, ally], { directAttackLocked: true }), 4);
  for (const defender of [shield, foe(90829280), { ...fire, battleIndestructible: true }, { ...fire, position: 8 }])
    assert.equal(position([defender, ally]), 4);
  assert.equal(position([fire, ally, { ...fire, sequence: 1 }]), 4);
  assert.equal(position([fire, ally, { ...fire, sequence: 1 }, { ...ally, sequence: 2 }]), 1);
  assert.equal(position([fire, ally], {}, { ...recruit, code: 90590303 }), 4);
  assert.equal(position([fire, ally], {}, { ...recruit, attack: 0 }), 4);
  assert.equal(position([]), 1);
});

// A legacy adapter can pass only foes or close its attack window before
// calling the shared policy. Account for these separately from team coverage.
// Use a known monster where the adapter insists on its own printed stats.
const enemiesOnly = new Set(['blackwing', 'blueeyes', 'darkmagician', 'ddd', 'dragunity', 'witchcraft']);
const noBattleWindow = new Set(['apophis', 'fiendsmithpile', 'gravekeeper', 'lightsworn', 'predaplant',
  'raidraptor', 'speedroid', 'yummy', 'brave', 'horus', 'utopia']);
const printed = { chainburn: 6983839, codetalker: 3723262, dogmatika: 68468459, ignister: 3723262,
  oddeyes: 14920218, horus: 15381421, utopia: 581014, brave: 3285552 };
const registrySource = readFileSync(new URL('src/core/duel/strategy/PilotRegistry.ts', root), 'utf8');
let teamPaths = 0;
for (const [id, { create }] of active) {
  const file = registrySource.match(new RegExp(`\\b${id}: .*?import\\('\\./([^']+)'`))?.[1];
  assert.ok(file, id);
  const src = readFileSync(new URL('src/core/duel/strategy/' + file, root), 'utf8');
  if (!/\bpublicBattlePosition\s*\(/.test(src)) continue;
  const full = !enemiesOnly.has(id) && !noBattleWindow.has(id);
  if (full) teamPaths++;
  test(`I01 | ${id} | opcode 19 ${full ? 'team' : 'limited context'}`, () => {
    // Reach the shared branch below these adapters' auto-attack thresholds.
    const card = { ...recruit, code: printed[id] ?? recruit.code,
      attack: ['cyberdark', 'toadallyawesome', 'zefra'].includes(id) ? 1100 : 1800 };
    const position = (...cards) => ask(create(), [card, ...cards], {
      opcode: 19, code: card.code, card,
      choices: [{ value: 1, label: '表侧攻击' }, { value: 4, label: '表侧守备' }],
    }, [], { lp: [8000, 2000] }).value;
    assert.equal(position(fire), 4, 'A: alone');
    if (full) {
      assert.equal(position(fire, ally), 1, 'B: teammate clears Firewall');
    } else {
      // Exercise the limited adapter too. Do not count it as a team pass
      // until it forwards both a teammate and the open battle window.
      assert.equal(position(fire, ally), 4, 'adapter context changed, reclassify this path');
      assert.equal(publicBattlePosition(card, [fire, ally], true, false), 1, 'full-context control');
    }
    assert.equal(position(shield, ally), 4, 'C: battle protection');
    assert.equal(position(), 1, 'D: open field');
  });
}
test('I01 | registry traversal exercises full-board callers', () => {
  assert.ok(teamPaths >= 35, `only ${teamPaths} team paths`);
});

for (const id of ['tearlaments', 'orcust', 'yubel', 'zefra']) {
  test(`I02 | ${id} never wipes or flips its own uncontested board`, () => {
    for (const code of [53129443, 35480699]) {
      const card = spell(code);
      const board = [card, ally, body(14558127, 1)];
      assert.equal(ask(active.get(id).create(), board, idle(activate(card))).value, 7);
      assert.equal(boardSpellScore(card, frame(board), { ownValue: () => -5000 }), -1);
      assert.equal(boardSpellScore(card, frame(board), { ownFieldLoss: () => -5000 }), -1);
      assert.ok(boardSpellScore(card, frame([card, { ...ally, controller: 1 }]), { ownFieldLoss: () => 40 }) > 0);
    }
  });
}

for (const [code, effect] of [[20938824, 2], [95454996, 2], [56713174, 1], [29596581, 1]]) {
  test(`I03 | ${code} | S:P and Bystials respect current turn banish triggers`, () => {
    const card = foe(code, { attack: 3000, attribute: 32 });
    const used = new Set([`${code}:${effect}:32`]);
    assert.ok(hasUsedEffect(used, code, effect));
    assert.ok(!hasUsedEffect(used, code, effect, 4));
    assert.ok(hasUsedEffect(new Set([`${code}:${effect}`]), code, effect, 32));
    const history = [chaining({ ...card, location: 32 }, 1, effect), msg(73, 1), msg(74)];
    for (const location of [4, 16]) {
      const victim = { ...card, location }, cards = [sp, victim];
      assert.ok(publicBanishTriggerValue(victim) >= 60);
      assert.equal(publicBanishTriggerValue(victim, used), 0);
      const value = mode => evaluateRemoval(victim, new Set(), { mode });
      assert.ok(value('banishFaceDown') > value('banish'));
      assert.ok(value('return') > value('temporaryBanish'));
      assert.equal(decide(cards, yn(sp)).value, 0);
      assert.equal(decide(cards, yn(sp), [...history, msg(40, 0)]).value, 0);
      const prompt = pick([victim], 1, 503, { code: sp.code, cancelable: true });
      assert.deepEqual(decide(cards, prompt), { cancel: true });
      assert.deepEqual(decide(cards, prompt, history), { indices: [0] });
      const safe = foe(84815190, { sequence: 1 });
      assert.deepEqual(decide([...cards, safe], pick([victim, safe], 1, 503, { code: sp.code })), { indices: [1] });
    }
    const grave = { ...card, location: 16 }, bystial = body(33854624, 0, { location: 2 });
    const f = frame([grave, bystial]), plan = f => utilityPlans(f).some(p => p.selectors.includes('utility-bystial'));
    assert.equal(plan(f), false);
    assert.equal(plan({ ...f, enemyUsed: used }), true);
    const recovery = { card: 83764718, owner: 1, location: 8, effect: 0, targets: [grave] };
    const urgent = { ...f, chains: [recovery] };
    assert.ok(graveInterruptionTargetValue(grave, urgent) >= 115);
    assert.equal(plan(urgent), true);
    assert.deepEqual(decide([sp, grave], pick([grave], 1, 503, { code: sp.code }),
      [chaining({ ...recovery, code: recovery.card, controller: 1, sequence: 0 }), target(grave)]), { indices: [0] });
    const clean = foe(89631139, { location: 16, sequence: 1, attribute: 16 });
    assert.deepEqual(utilitySelection(pick([grave, clean], 1), 'utility-bystial', f).answer, { indices: [1] });
    const ip = link(65741786, 5, 2), unicorn = extra(link(38342335, 1, 3));
    assert.deepEqual(decide([ip, grave], pick([extra(sp), unicorn], 1, 509, { code: ip.code })), { indices: [1] });
  });
}

test('I03 | field-first expansion requires a safe grave target, self-revival matches the actual copy', () => {
  const grave = foe(20938824, { location: 16 });
  const field = pick([sp], 1, 575, { cancelable: true, code: sp.code });
  assert.equal(decide([sp, grave], field), undefined);
  assert.deepEqual(decide([sp, grave], field, [chaining({ ...grave, location: 32 }, 1, 2), msg(74)]), { cancel: true });
  const reviving = foe(60764609, { location: 16 });
  const pending = { card: reviving.code, effect: 2, location: 16, owner: 1, sequence: 0 };
  const f = frame([reviving], { chains: [pending] });
  assert.equal(graveInterruptionTargetValue(reviving, f), 120);
  assert.ok(graveInterruptionTargetValue({ ...reviving, sequence: 1 }, f) < 120);
});

test('I03 | destruction, send, summon origin and lethal exceptions', () => {
  for (const code of [90829280, 69000994, 26236560, 48452496, 56713174, 44146295]) {
    const value = (mode, patch) => evaluateRemoval(foe(code), new Set(), { mode, ...patch });
    assert.ok(value('destroy') < value('return'), String(code));
    assert.ok(value('destroy', { lethal: true }) > value('destroy'));
    if ([48452496, 56713174, 44146295].includes(code)) assert.ok(value('send') < value('return'));
  }
  assert.ok(evaluateRemoval(foe(44146295, { summonType: 0x40000000 }), undefined, { mode: 'banish' }) > 20);
  assert.equal(evaluateRemoval(foe(32061192), new Set(['32061192:2:32']), { mode: 'banish' }), 88);
});

test('I04 | avoid trading lethal for a targeted negate, still dodge destruction', () => {
  for (const enemy of [foe(97268402, { location: 2 }), foe(10045474, { location: 8 })]) {
    const cards = [sp, ally], history = [chaining(enemy), target(ally), msg(71, 1)];
    assert.equal(decide(cards, chain(sp, 1), history).value, -1);
    assert.equal(decide(cards, chain(sp, 1), history, { turnPlayer: 1 }).value, 0);
    assert.equal(new QuickLinkPolicy().answer({ ...frame(cards), prompt: chain(sp, 1) },
      history, { reservedEffects: new Set([sp.code]) }), undefined);
  }
  assert.equal(decide([sp, ally], chain(sp, 1), [chaining(foe(84815190)), target(ally)]).value, 0);
});

test('I05 | Droplet seals monster responses without sacrificing a protected body', () => {
  const fee = [spell(53129443), body(60242223, 1, { location: 2 }), ally];
  const p = pick(fee.map(reference), 1, 504, { code: 24299458 });
  const cards = [...fee, { ...ally, controller: 1 }];
  assert.deepEqual(decide(cards, p), { indices: [1] });
  assert.deepEqual(decide(cards, { ...p, cards: p.cards.slice(0, 2) }), { indices: [1] });
  assert.deepEqual(utilitySelection(p, 'utility-droplet-cost', frame(cards)).answer, { indices: [1] });
});

test('I05 | Accesscode may pay itself only for direct lethal behind an unbeatable blocker', () => {
  const access = link(86066372, 5, 4, { attack: 2300 });
  const cards = [access, ally, fire], offer = () => idle(activate(reference(access), 1));
  assert.equal(decide(cards, offer()).value, 5);
  assert.equal(decide(cards, offer(), [], { lp: [8000, 3001] }).value, 7);
  assert.equal(decide(cards, offer(), [], { directAttackLocked: true }).value, 7);
  assert.equal(decide(cards, offer(), [chaining(sp), msg(73, 1), msg(74)]).value, 7);
  assert.equal(decide(cards, offer(), [chaining(sp), msg(76, 1), msg(73, 1), msg(74)]).value, 5);
  assert.equal(decide([access, { ...ally, cannotAttack: true }, fire], offer()).value, 7);
  assert.equal(decide([{ ...access, attack: 5300 }, ally, fire], offer()).value, 7);
  assert.equal(decide(cards, offer(), [], {}, { protectedCards: new Set([access.code]) }).value, 7);
  assert.deepEqual(decide(cards, pick([access], 1, 503, { code: access.code })), { indices: [0] });
});

const run = promisify(execFile);
async function audit(pilot, ...args) {
  try {
    const { stdout, stderr } = await run('python3', ['-B', 'tools/audit_pilot.py', '--pilot', pilot, ...args], { cwd: root });
    return { status: 0, stdout, stderr };
  } catch (error) {
    assert.equal(error.code, 1, String(error));
    return { status: error.code, stdout: error.stdout, stderr: error.stderr };
  }
}
function sandbox(t) {
  const folder = mkdtempSync(join(tmpdir(), 'pilot-audit-'));
  t.after(() => rmSync(folder, { recursive: true, force: true }));
  const pilot = join(folder, 'FixturePilot.ts');
  writeFileSync(pilot, 'const ok = true;');
  return { folder, pilot };
}

test('I06 | missing, empty and corrupt rounds fail, static errors differ from advisories', async t => {
  const { folder, pilot } = sandbox(t);
  const missing = await audit(pilot, '--rounds', join(folder, 'missing'));
  assert.equal(missing.status, 1);
  assert.match(missing.stdout, /no valid duel\.json\.gz/);
  writeFileSync(join(folder, 'summary.json'), JSON.stringify({ results: [] }));
  assert.equal((await audit(pilot, '--rounds', folder)).status, 1);
  writeFileSync(join(folder, 'summary.json'), JSON.stringify({ results: [{ case: '.', status: 'completed' }] }));
  writeFileSync(join(folder, 'duel.json.gz'), 'bad gzip');
  assert.equal((await audit(pilot, '--rounds', folder)).status, 1);
  const bad = 'boardSpellScore(c, frame, {\n ownValue: (x: Card) => -ownDiscardValue(x) });';
  writeFileSync(pilot, bad);
  const blocked = await audit(pilot);
  assert.equal(blocked.status, 1);
  assert.match(blocked.stdout, /\[FAIL\].*boardSpellScore.*ownValue/);
  writeFileSync(pilot, '/* ' + bad + ' */\nother({ownValue:x=>-x}); if(p.opcode===21)sort(); used.has(`${x.code}:2`);');
  const warn = await audit(pilot);
  assert.equal(warn.status, 0);
  assert.match(warn.stderr, /missing location/);
  assert.match(warn.stderr, /opcode 16/);
});

test('I06 | a shared scorer must be called before its cards count toward deck coverage', async t => {
  const { folder, pilot } = sandbox(t);
  const source = readFileSync(new URL('src/core/duel/strategy/SharedUtilityPolicy.ts', root), 'utf8');
  writeFileSync(join(folder, 'SharedUtilityPolicy.ts'), source);
  const deck = join(folder, 'sample.ydk');
  writeFileSync(deck, '#main\n53129443\n#extra\n!side\n');
  const header = "import { boardSpellScore } from './SharedUtilityPolicy.ts';\n";
  writeFileSync(pilot, header + '// boardSpellScore(c, f, ctx);');
  const unused = await audit(pilot, '--decks', deck);
  assert.equal(unused.status, 1);
  assert.match(unused.stdout, /DECK_UNMAPPED/);
  writeFileSync(pilot, header + 'boardSpellScore(c, f, ctx);');
  assert.equal((await audit(pilot, '--decks', deck)).status, 0);
});

test('I06 | native replay gates distinguish hits, negative controls and absent opportunities', async t => {
  const { folder, pilot } = sandbox(t);
  const dir = join(folder, 'trial');
  mkdirSync(dir);
  writeFileSync(join(folder, 'summary.json'), JSON.stringify({ results: [
    { case: 'trial', status: 'completed', script_first: true },
  ] }));
  async function check(duel, status) {
    writeFileSync(join(dir, 'duel.json.gz'), gzipSync(JSON.stringify(duel)));
    const result = await audit(pilot, '--rounds', folder);
    assert.equal(result.status, status, result.stdout + result.stderr);
    const report = result.stdout.split('\n').find(line => line.startsWith('[REPLAY_GATES] '));
    assert.ok(report);
    return JSON.parse(report.slice('[REPLAY_GATES] '.length));
  }
  const move = (c, location, reason, position = 1) =>
    msg(50, ...word(c.code), ...address(c), ...address({ ...c, location, position }), ...word(reason));
  const gone = foe(20938824);
  const wipe = { ...spell(53129443), location: 8 };
  const trial = bad => {
    const messages = [
      msg(40, 0), chaining(wipe), msg(72, 1), move(bad ? ally : fire, 16, 0x41), msg(73, 1), msg(74),
      chaining(sp), msg(72, 1), move(gone, 32, 0x40), msg(73, 1), msg(74),
      chaining({ ...gone, code: bad ? gone.code : 32061192, location: 32 }, 1, 2), msg(72, 1), msg(73, 1), msg(74),
      msg(110, ...address(ally), ...address(fire)),
      msg(111, ...address(ally), ...word(bad ? 1500 : 3000), ...word(0), Number(bad),
        ...address(fire), ...word(2500), ...word(0), Number(!bad)),
      msg(94, 1, ...word(2500)),
      { ...msg(10, 0, 0, 1, ...word(ally.code), 0, 4, 0, 1, 1, 1), prompt: {
        player: 0, choices: [{ value: 1, card: { ...reference(ally), direct: true } }, { value: 2 }],
      } },
    ];
    return { messages, responses: [{ message_count: messages.length, prompt: 10, raw: bad ? '02000000' : '01000000' }],
      queries: [{ after: messages.length, player: 0, location: 4,
        raw: Buffer.from([...word(20), ...word(0x103), ...word(ally.code), ...address(ally), ...word(3000)]).toString('hex') }] };
  };
  const uncovered = await check({ messages: [msg(40, 1)] }, 0);
  assert.deepEqual(Object.keys(uncovered).sort(),
    ['banish_donation', 'missed_lethal', 'self_board_wipes', 'self_terminal_pops', 'suicide_attacks']);
  for (const metric of Object.values(uncovered))
    assert.deepEqual(metric, { opportunities: 0, hits: 0, status: 'UNCOVERED' });
  for (const metric of Object.values(await check(trial(true), 1)))
    assert.deepEqual(metric, { opportunities: 1, hits: 1, status: 'FAIL' });
  const clean = await check(trial(false), 0);
  assert.equal(clean.self_terminal_pops.status, 'UNCOVERED');
  for (const [key, metric] of Object.entries(clean))
    if (key !== 'self_terminal_pops') assert.deepEqual(metric, { opportunities: 1, hits: 0, status: 'PASS' });
  const isolated = trial(false);
  isolated.responses[0].raw = '03000000';
  assert.equal((await check(isolated, 1)).missed_lethal.hits, 1);
  const isolatedPop = trial(false);
  isolatedPop.messages[3] = move(body(14558127), 16, 0x41);
  const pop = await check(isolatedPop, 1);
  assert.equal(pop.self_board_wipes.hits, 1);
  assert.equal(pop.self_terminal_pops.hits, 0);
  isolatedPop.messages.splice(4, 0, msg(62, ...word(ally.code), ...address(ally)));
  assert.equal((await check(isolatedPop, 0)).self_board_wipes.hits, 0);
  const facedown = trial(true);
  facedown.messages[8] = move(gone, 32, 0x40, 8);
  assert.equal((await check(facedown, 1)).banish_donation.status, 'UNCOVERED');
});
