import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks, stripTypeScriptTypes } from 'node:module';
import { readFileSync } from 'node:fs';
import { computed, ref, reactive, toRaw, nextTick } from 'vue';
import { parse, compileScript } from 'vue/compiler-sfc';
import { assets, fixture, ydk } from './hero-reference-fixtures.mjs';
import { CoreHost } from '../work/browser-duel/20261029-W04/site/core-host.mjs';
import { intBytes, unhex, splitMessages, responseBytes } from '../experiments/browser-duel/live/protocol.ts';

registerHooks({ resolve(s, context, next) {
  if (s === './windbot/client.mjs') return { shortCircuit: true,
    url: 'data:text/javascript,export function createWindbot(){throw Error("Unexpected WindBot")}' };
  const runtime = {
    './session.mjs': '../experiments/browser-duel/live/session.ts',
    './core-host.mjs': '../work/browser-duel/20261029-W04/site/core-host.mjs',
    './protocol.mjs': '../experiments/browser-duel/live/protocol.ts',
    './random.mjs': '../experiments/browser-duel/live/random.ts',
  };
  if (runtime[s]) return next(new URL(runtime[s], import.meta.url).href, context);
  if (s.startsWith('.') && !/\.[a-z]+$/i.test(s)) return next(s + '.ts', context);
  return next(s, context);
} });
const duel = name => import('../src/core/duel/' + name + '.ts');
const { BrowserWorkerSession } = await duel('browser/BrowserWorkerSession');
const { nativeDeckKnowledge, nativeRevealedCards } = await duel('NativeDeckKnowledge');
const { addressKey, visibleCard } = await duel('NativeDuelClient');
const refs = await duel('SourceCardReference');
const { buildLiveCardIndex, projectDisplayCard } = refs;
const { sourceCardExpand } = await duel('SourceCardExpand');
const { sourceCancelAnswer, sourcePromptState } = await duel('SourcePromptText');
const { nativeSetShuffle } = await duel('SourceSetShuffle');
const { sourceAutomaticSelection } = await duel('SourceAutomaticSelection');
const { sourceFieldAutoSubmit } = await duel('SourceSelection');
const { nativeInteractionState } = await duel('NativeInteractionState');
const { sourcePendulumCommand } = await duel('SourcePendulumCommands');
const { deckTopMessage } = await duel('SourceConfirmationPlan');
const { sourceLogCardTimeline } = await duel('SourceDuelLogCards');
const { sourceDuelLogPresentation } = await duel('SourceDuelLogPresentation');
const { DuelCardRuntime } = await duel('../cards/DuelCardRuntime');
const { cardChoices } = await duel('SourceDuelPresentation');
const word = n => [...intBytes(n)];
const card = (controller, location, sequence = 0, position = 8, code = 77) =>
  ({ controller, location, sequence, position, code, name: '测试卡' });
const gps = c => [c.controller, c.location, c.sequence, c.position];
const ref3 = c => [...word(c.code), ...gps(c).slice(0, 3)];
const event = (bytes, index = 0) => ({ index, opcode: bytes[0], raw: Buffer.from(bytes).toString('hex') });
const frame = (cards, ...packets) => ({ session: 'protocol', cards, fieldEvents: packets.map(event) });
const context = (s, viewer = 0) => ({ viewer, prompt: s.prompt, liveIndex: buildLiveCardIndex(s.cards),
  revealedKnowledge: nativeRevealedCards(s, viewer), deckKnowledge: nativeDeckKnowledge(s, viewer) });
const unicorn = 68304193, talents = 25311006, ash = 14558127;
function deck(hand, rest = {}) {
  return ydk(fixture({ minimumMain: rest, minimumExtra: { 73542331: 1, 48626373: 1, 95474755: 1 },
    validation: { opening: hand } }));
}
const input = { seed: 73, noShuffle: true, opponent: 'manual',
  decks: [deck([unicorn, talents], { 69540484: 2 }), deck([ash])] };
const respond = (game, answer) => game.respond(game.prompt.id, answer);

async function scripted(t, body, options = {}) {
  const game = new BrowserWorkerSession(assets, { ...input, ...options });
  t.after(() => game.dispose());
  const path = 'script/track-a.lua';
  game.host = await CoreHost.create(assets.data, { [path]: `
    local e=Effect.GlobalEffect()
    e:SetType(EFFECT_TYPE_FIELD+EFFECT_TYPE_CONTINUOUS)
    e:SetCode(EVENT_PHASE+PHASE_DRAW)
    e:SetCountLimit(1)
    e:SetOperation(function(e,tp)
      ${body}
    end)
    Duel.RegisterEffect(e,0)` });
  game.duel = game.host.createDuel(game.coreSeed);
  assert.equal(game.host.preload(game.duel, path), 1, JSON.stringify(game.host.logs));
  game.host.startDuel(game.duel, game.decks, game.options);
  await game.pump();
  assert.deepEqual(game.host.logs, []);
  return game;
}

test('WASM · 俱舍独角兽与三战之才按确认地址展示，洗牌后撤销', async t => {
  const game = await BrowserWorkerSession.create(assets, input);
  t.after(() => game.dispose());
  const choose = async (opcode, answer) => {
    assert.equal(game.prompt.opcode, opcode);
    const state = await respond(game, answer);
    assert.equal(state.fault, null);
    return state;
  };
  const activate = code => choose(11, { value: game.prompt.choices.find(c =>
    c.card?.code === code && (c.value & 65535) === 5).value });
  await choose(11, { value: 1 });
  await choose(18, { indices: [0] });
  await choose(19, { value: 1 });
  await activate(unicorn);
  assert.equal(game.prompt.choices[0].card.code, ash);
  await choose(16, { value: 0 });
  for (const location of [64, 2]) {
    if (location === 64) await choose(12, { value: 1 });
    else {
      await activate(talents);
      await choose(18, { indices: [0] });
      await choose(14, { value: 1 });
    }
    const s = game.nativeState(), ctx = context(s);
    assert.equal(s.prompt.opcode, 15);
    assert.equal(s.prompt.cards.length, location === 64 ? 3 : 4);
    for (const c of s.prompt.cards) {
      assert.equal(c.location, location);
      assert.ok(c.code && !visibleCard(c, 0));
      assert.equal(ctx.revealedKnowledge.get(addressKey(c)), c.code);
      const display = projectDisplayCard(c, ctx);
      assert.equal(display.code, c.code);
      assert.equal(sourceCardExpand({ ...display }, undefined, false, 0).code, c.code);
      assert.equal(projectDisplayCard(c, { ...ctx, revealedKnowledge: undefined }).code, 0);
    }
    const after = await choose(15, { indices: [0] });
    assert.equal(nativeRevealedCards(after).size, 0);
  }
  assert.deepEqual(game.host.logs, []);
});

test('WASM · 后攻 SortDecktop 双向隔离、0xff 保持顺序及 SelectUnselect 两组控制者', async t => {
  const game = await scripted(t, `
    Duel.SortDecktop(1,0,3)
    Duel.SortDecktop(0,1,3)
    local g=Duel.GetFieldGroup(1,LOCATION_HAND,0)
    local sg=Group.FromCards(g:GetFirst())
    g:Sub(sg)
    g:SelectUnselect(sg,1,true,true,1,5)
  `, { firstPlayer: 'opponent' });
  for (const player of [0, 1, 0]) {
    const state = game.nativeState(), last = state.fieldEvents.at(-1);
    const [wire] = splitMessages(unhex(last.raw));
    assert.equal(wire.prompt.player, player);
    const p = state.prompt;
    assert.equal(p.player, player);
    for (const group of ['cards', 'selected'])
      assert.deepEqual(wire.prompt[group]?.map(addressKey), p[group]?.map(addressKey));
    if (p.opcode === 26) {
      assert.ok(p.selected.length && p.cards.length);
      const pre = nativeInteractionState(state, [], [], null, null, false).cards.at(-1);
      assert.ok(pre.selected && pre.preselected && pre.selectable);
      const next = await respond(game, { indices: [p.cards.length] });
      assert.ok(!next.prompt?.retry);
      return;
    }
    assert.equal(p.opcode, 25);
    for (const c of p.cards) {
      assert.equal(c.controller, player ^ 1);
      assert.equal(projectDisplayCard(c, context(state, player)).code, c.code);
      assert.equal(projectDisplayCard(c, context(state, player ^ 1)).code, 0);
    }
    const answer = sourceCancelAnswer(p);
    assert.deepEqual([...responseBytes(p, answer)], [255]);
    await respond(game, answer);
  }
  assert.fail('Expected SELECT_UNSELECT_CARD');
});

test('WASM · pilot 裸选暗手牌不泄露，确认后可见，增量与完整导出分离', async t => {
  const game = await scripted(t, `
    local g=Duel.GetFieldGroup(0,0,LOCATION_HAND)
    g:Select(0,1,1,nil)
    Duel.ConfirmCards(0,g)
    Duel.SelectYesNo(0,123)
    g:Select(0,1,1,nil)
    Duel.ShuffleHand(1)
  `, { opponent: 'pilot' });
  const raw = game.export(), state = game.nativeState();
  assert.equal(state.prompt.opcode, 15);
  assert.ok(raw.state.prompt.cards.every(c => c.code));
  assert.ok(state.prompt.cards.every(c => c.code === 0));
  assert.ok(splitMessages(unhex(state.fieldEvents.at(-1).raw))[0].prompt.cards.every(c => !c.code));
  const hidden = state.cards.filter(c => c.controller === 1);
  assert.equal(hidden.length, 43);
  for (const c of hidden) assert.deepEqual(Object.keys(c).sort(),
    ['code', 'controller', 'location', 'name', 'position', 'sequence']);
  assert.ok(hidden.every(c => !c.code && c.name === '未公开卡片'));
  const draws = state.fieldEvents.find(e => e.opcode === 90 && e.raw.startsWith('5a01'));
  assert.ok(/^5a01050+$/.test(draws.raw));
  assert.notEqual(draws.raw, raw.messages[draws.index].raw);
  assert.deepEqual(game.proof().operations, raw.operations);
  assert.deepEqual(game.export().messages, raw.messages);
  const confirmed = await respond(game, { indices: [0] });
  assert.equal(confirmed.prompt.opcode, 13);
  assert.equal(nativeRevealedCards(confirmed).size, 5);
  const cursor = game.historyCursor('test', 1);
  const delta = await game.respond(game.prompt.id, { value: 1 }, cursor);
  assert.equal(delta.fieldEvents[0].index, cursor.fieldEvents);
  assert.ok(delta.prompt.cards.every(c => c.code));
  assert.ok(delta.cards.filter(c => c.controller && c.location === 2).every(c => c.code));
  const shuffled = await respond(game, { indices: [0] });
  assert.equal(nativeRevealedCards(shuffled).size, 0);
  assert.ok(shuffled.cards.filter(c => c.controller && c.location === 2).every(c => !c.code));
  assert.ok(shuffled.fieldEvents.some(e => /^2101050+$/.test(e.raw)));
});

test('后攻原始提示逐组翻转，保留掩码、响应参数和 PLAYER_NONE', () => {
  const game = new BrowserWorkerSession(assets, { ...input, firstPlayer: 'opponent' });
  const a = ref3(card(1, 4)), b = ref3(card(0, 2)), material = ref3(card(2, 128));
  const packets = [
    [10, 1, 1, ...a, ...word(1160), 1, ...b, 1, 1, 1],
    [11, 1, ...Array(5).fill([1, ...a]).flat(), 1, ...b, ...word(1160), 1, 0, 1],
    [12, 1, ...a, 1, ...word(221)], [13, 1, ...word(15)], [14, 1, 1, ...word(55)],
    [15, 1, 1, 1, 2, 2, ...a, 1, ...b, 10],
    [16, 1, 2, 1, ...word(1), ...word(2), 0, 1, ...a, 1, ...word(99), 1, 0, ...b, 10, ...word(88)],
    [18, 1, 1, ...word(0xffffffe0)], [19, 1, ...word(77), 5],
    [20, 1, 1, 1, 2, 2, ...a, 2, ...b, 1], [21, 1, 2, ...a, ...b],
    [22, 1, 1, 0, 1, 0, 1, ...a, 2, 0],
    [23, 0, 1, ...word(6), 1, 2, 1, ...a, ...word(1), 2, ...material, ...word(2), ...b, ...word(3)],
    [24, 1, 2, ...word(0xfffcffff)], [25, 1, 2, ...a, ...b],
    [26, 1, 0, 1, 1, 2, 1, ...a, 1, 1, ...b, 10],
    [132, 1], [140, 1, 1, ...word(7)], [141, 1, 1, ...word(3)], [142, 1, 0], [143, 1, 1, ...word(9)],
  ];
  game.messages = packets.map(event);
  for (const { raw, index, opcode } of game.projectedMessages()) {
    const decode = bytes => splitMessages(bytes)[0].prompt;
    const expected = decode(Uint8Array.from(packets[index]));
    expected.player = 0;
    for (const c of [expected.card, ...expected.choices.map(x => x.card), ...expected.places ?? [],
      ...expected.cards ?? [], ...expected.selected ?? [], ...expected.mandatory ?? []])
      if (c && c.controller <= 1) c.controller ^= 1;
    assert.deepEqual(decode(unhex(raw)), expected, 'opcode ' + opcode);
    assert.deepEqual(game.messages[index], event(packets[index], index));
  }
});

const move = (c, to) => [50, ...word(c.code), ...gps(c), ...gps(to), ...word(0)];
const confirm = (...cards) => [31, 0, 0, cards.length, ...cards.flatMap(ref3)];

test('pilot 保留公区移动及明确确认，屏蔽私有确认、盖放、洗切和暗区移动', () => {
  const game = new BrowserWorkerSession(assets, { ...input, opponent: 'pilot' });
  const hand = card(1, 2, 0, 10), set = card(1, 8, 1, 2), grave = card(1, 16, 0, 1);
  const deck = card(1, 1), extra = card(1, 64);
  const packets = [[54, ...word(77), ...gps(set)], [39, 1, 1, ...word(77)], move(hand, set),
    move(set, grave), [31, 1, 0, 1, ...ref3(deck)], confirm(extra), [90, 1, 1, ...word(0x8000004d)]];
  game.messages = packets.map(event);
  game.state = () => ({ session: 'private', cards: [deck, hand, set, grave, extra], prompt: null });
  const s = game.nativeState();
  assert.deepEqual(s.cards.map(c => c.code), [0, 0, 0, 77, 77]);
  const bytes = s.fieldEvents.map(e => Buffer.from(e.raw, 'hex'));
  assert.deepEqual([1, 3, 1, 1, 4, 4, 3].map((at, i) => bytes[i].readUInt32LE(at)), [0, 0, 0, 77, 0, 77, 0x8000004d]);
  game.opponent = 'manual';
  assert.deepEqual(game.nativeState().fieldEvents, packets.map(event));
});

test('确认与撤销绑定区域、地址和卡号，保留未涉及的权限', () => {
  const cards = [2, 4, 8, 32, 64].map((loc, i) => card(1, loc, 0, 8, 100 + i));
  const [hand, monster, set, removed, extra] = cards;
  for (const [packet, forgotten] of [
    [[33, 1, 1, ...word(0)], [hand]], [[39, 1, 1, ...word(0)], [extra]], [[35, 1], [extra]],
    [[36, 8, 1, ...gps({ ...set, position: 2 }), 0, 0, 0, 0], [set]],
    [move(removed, card(1, 16)), [removed]], [[55, ...ref3(monster), 8, ...ref3(set), 8], [monster, set]],
    [[33, 0, 0], []], [[5, 0, 0], cards], [[162], cards],
  ]) {
    const known = nativeRevealedCards(frame(cards, confirm(...cards), packet));
    for (const c of cards) assert.equal(known.has(addressKey(c)), !forgotten.includes(c));
  }
  for (const c of cards) {
    const ctx = context(frame(cards, confirm(c)));
    assert.equal(projectDisplayCard(c, ctx).code, c.code);
    assert.equal(projectDisplayCard({ ...c, code: 999 }, ctx).code, 0);
    assert.equal(projectDisplayCard(c, context(frame(cards))).code, 0);
  }
  assert.equal(projectDisplayCard(extra, context(frame(cards, [42, 1, 1, ...ref3(extra)]))).code, extra.code);
  const next = { ...hand, sequence: 1, code: 201 };
  assert.equal(nativeRevealedCards(frame(cards, confirm(hand, next), move(hand, card(1, 16)))).get('1/2/0'), 201);
});

test('2–5 张盖卡，所有显式及全零目标组合保持双射并拒绝重复或残缺 GPS', () => {
  for (let n = 2; n <= 5; n++) {
    const slots = Array.from({ length: n }, (_, i) => [1, 4, i, 8]);
    for (let mask = 0; mask < 1 << n; mask++) {
      const targets = slots.map((_, i) => mask & (1 << i) ? slots[(i + 1) % n] : [0, 0, 0, 0]);
      const packet = event([36, 4, n, ...slots.flat(), ...targets.flat()]);
      const moves = nativeSetShuffle(packet);
      assert.deepEqual(moves, nativeSetShuffle(packet));
      assert.deepEqual(moves.map(m => m.to.sequence).sort(), slots.map(s => s[2]));
      for (let i = 0; i < n; i++) if (targets[i][1]) assert.deepEqual(gps(moves[i].to), targets[i]);
    }
  }
  assert.throws(() => nativeSetShuffle(event([36, 4, 2, 1, 4, 0, 8, 1, 4, 1, 8, ...Array(2).fill([1, 4, 0, 8]).flat()])), /Duplicate/);
  assert.throws(() => nativeSetShuffle(event([36, 4, 1, 1, 4, 0, 8, 1, 0, 0, 0])), /Invalid/);
});

test('素材移动和快照接受序号 16–255，普通表示形式仍拒绝 16', () => {
  const runtime = new DuelCardRuntime({ setHint() {}, setCounts() {}, cancelEffects() {} });
  const from = { ...card(0, 4), id: 'mat' };
  for (const [location, position, legal] of [[132, 16, true], [132, 255, true], [132, 256, false], [4, 16, false]]) {
    runtime.dispatch({ type: 'snapshot', cards: [from] });
    const to = { ...from, location, position };
    const begin = () => runtime.dispatch({ type: 'move-begin', id: location + '/' + position, cardId: from.id, from, to, position });
    const update = () => runtime.dispatch({ type: 'card-data', cards: [to] });
    if (legal) { assert.ok(begin()); assert.ok(update()); }
    else { assert.throws(begin, /Invalid move position/); assert.throws(update, /snapshot/); }
  }
});

test('公开手牌、稀疏引用、无宿主 SELECT_SUM 与真素材索引 0', () => {
  for (const position of [0, 10, 5]) assert.equal(visibleCard(card(1, 2, 0, position), 0), position === 5);
  const host = { ...card(1, 4, 3, 1), overlays: [93, 94] };
  const ctx = context(frame([host]));
  assert.equal(projectDisplayCard({ ...host, position: 0 }, ctx).position, 1);
  const mat = { ...card(2, 128, 0, 0, 93), position: undefined, parameter: 3 };
  assert.equal(addressKey(mat), '2/128/0');
  const resolved = projectDisplayCard(mat, ctx);
  assert.equal(addressKey(resolved), '1/132/3/0');
  assert.equal(resolved.parameter, 3);
  assert.equal(projectDisplayCard(mat, context(frame([]))).code, 93);
  assert.equal(projectDisplayCard(mat, context(frame([host, { ...host, sequence: 4 }]))).controller, 2);
});

test('检索伪序号仅在当前我方 prompt 有效，确认的卡组顶和高位标记可展开', () => {
  const search = card(0, 1, 0, 8, 111), real = card(0, 1, 0, 8, 222), top = card(0, 1, 1, 8, 333);
  const packet = [38, 0, 0, ...word(0x80000000 | top.code)];
  assert.equal(deckTopMessage(event(packet)).code, top.code);
  const a = ref3(search);
  for (const selection of [
    [15, 0, 0, 1, 1, 1, ...a, 8], [20, 0, 0, 1, 1, 1, ...a, 1],
    [23, 0, 0, ...word(2), 1, 1, 0, 1, ...a, ...word(2)], [26, 0, 0, 1, 1, 1, 0, 1, ...a, 8],
  ]) {
    const s = frame([real, top], [30, 0, 1, ...ref3(top)], packet, selection);
    s.prompt = splitMessages(Uint8Array.from(selection))[0].prompt;
    const ctx = context(s);
    assert.deepEqual([...ctx.deckKnowledge], [['0/1/1', 333]]);
    assert.equal(projectDisplayCard(search, ctx).code, 111);
    assert.equal(projectDisplayCard(real, ctx).code, 0);
    assert.equal(projectDisplayCard(search, { ...ctx, prompt: null }).code, 0);
    assert.equal(projectDisplayCard(search, { ...ctx, viewer: 1 }).code, 0);
    assert.equal(sourceCardExpand(projectDisplayCard(top, ctx), undefined, false, 0).code, 333);
    assert.equal(sourceCardExpand(top, undefined, false, 0, 222).code, 0);
  }
});

test('日志素材序号不影响朝向，洗额外保留表侧，查询增删和替换宿主素材', () => {
  const host = card(1, 4, 2, 1), extra = card(1, 64, 0, 5);
  const query = codes => [6, 1, 4, ...word(20 + codes.length * 4), ...word(0x10003),
    ...word(host.code), ...gps(host), ...word(codes.length), ...codes.flatMap(word)];
  const history = frame([], move(card(1, 0), extra), [39, 1, 1, ...word(0)],
    move(card(1, 0), host), query([55, 66]), query([99]), query([]));
  const log = sourceLogCardTimeline(history);
  assert.equal(log.cardAt(1, extra, 'after').code, 77);
  const mat = position => ({ ...host, location: 132, position });
  assert.equal(log.cardAt(3, mat(0), 'after').code, 55);
  assert.equal(log.cardAt(3, mat(1), 'after').code, 66);
  assert.equal(log.cardAt(4, mat(0), 'after').code, 99);
  assert.equal(log.cardAt(4, mat(1), 'after'), undefined);
  assert.equal(log.cardAt(5, mat(0), 'after'), undefined);
  for (const position of [0, 2, 4, 8, 16]) {
    const to = mat(position);
    const [row] = sourceDuelLogPresentation({ kind: 'move', rows: [{ kind: 'card', code: 77, card: to, to }] }).rows;
    assert.equal(row.faceDown, false);
    assert.equal(row.rotation, 0);
  }
});

test('灵摆命令兼容原始 description，手动双方的选位、抽卡和生命值按 viewer 显示', () => {
  const p = { opcode: 11, choices: [{ value: 5, card: { description: 1160 } }] };
  assert.equal(sourcePendulumCommand(p, 5), 'setPendulum');
  p.choices[0].descriptionId = 123;
  assert.equal(sourcePendulumCommand(p, 5), null);
  for (const opcode of [18, 24]) {
    const s = frame([card(0, 4, 0, 1, unicorn)], [2, 3, 1, ...word(unicorn)]);
    s.opponent = 'manual';
    s.prompt = { id: 'p:1', opcode, player: 1, choices: [] };
    assert.equal(sourcePromptState(s).prompt.hint, '请为对方的「测试卡」选择位置。');
    assert.equal(sourcePromptState(s, 0).prompt.hint, '请为我方的「测试卡」选择位置。');
  }
  for (const opcode of [90, 91, 92]) {
    const s = frame([], [opcode, 1, 0, ...word(0)]);
    s.prompt = { id: 'p:1', opcode: 16, choices: [] };
    assert.match(sourcePromptState(s, 1).prompt.hint, /^我方/);
    assert.match(sourcePromptState(s).prompt.hint, /^对方/);
  }
});

test('可取消单选与不同子集不自动提交，同一子集不同贡献值仍可自动提交', () => {
  const p = { opcode: 15, min: 1, max: 1, cancelable: true, cards: [card(0, 2)] };
  assert.equal(sourceAutomaticSelection(p), null);
  assert.deepEqual(sourceAutomaticSelection({ ...p, cancelable: false }), { indices: [0] });
  const sum = { opcode: 23, target: 6, min: 1, max: 2,
    cards: [2 | (6 << 16), 4].map((parameter, i) => ({ ...card(0, 4, i), parameter })) };
  assert.equal(sourceAutomaticSelection(sum), null);
  assert.equal(sourceFieldAutoSubmit(sum, [0]), false);
  assert.equal(sourceFieldAutoSubmit(sum, [0, 1]), true);
  assert.equal(sourceAutomaticSelection({ ...sum, min: 0, mandatory: [sum.cards[0]], cards: [sum.cards[1]] }), null);
  sum.cards[0].parameter = 2 | (4 << 16);
  sum.cards[1].parameter = 4 | (2 << 16);
  assert.deepEqual(sourceAutomaticSelection(sum), { indices: [0, 1] });
});

function component(name) {
  const filename = name + '.vue';
  const { descriptor } = parse(readFileSync(new URL('../src/components/' + filename, import.meta.url), 'utf8'), { filename });
  compileScript(descriptor, { id: name, inlineTemplate: true });
  return descriptor;
}
function run(parts, result, env) {
  const src = parts.map(([component, start, end]) => {
    const source = component.scriptSetup.content, a = source.indexOf(start), b = source.indexOf(end, a);
    assert.ok(a >= 0 && b > a, start);
    return source.slice(a, b);
  }).join('\n');
  const deps = { computed, ref, nextTick, ...env };
  return Function(...Object.keys(deps), stripTypeScriptTypes(src, { mode: 'transform' }) +
    '\nreturn {' + result + '};')(...Object.values(deps));
}

test('Vue · 缓存预览在同槽换卡后失效，二级连锁返回选卡，链标响应双人视角', async () => {
  const ui = component('SourceDuelUI');
  const props = reactive({ viewer: 0, candidates: [], state: { session: 'test', cards: [] } });
  const prompt = ref({ opcode: 11, choices: [] });
  const { canPreview, allActions } = run([[ui, 'function canInspect', 'const drawerCards'],
    [ui, 'const allActions =', 'const actions =']], 'canPreview, allActions',
    { ...refs, nativeRevealedCards, props, viewerSeat: ref(0), prompt, logPreview: ref(null), toRaw,
      deckKnowledge: ref(new Map()), cardCatalog: ref(new Map()), addressKey, visibleCard, cardChoices,
      sourceFieldSelection: () => false, commandSkin: () => '', pendulumCommandLabel: () => undefined });
  for (const location of [2, 4, 8]) {
    const first = card(0, location);
    props.preview = first;
    props.state.cards = [first];
    prompt.value.choices = [{ value: 1, card: first }];
    assert.equal(allActions.value.length, 1);
    const next = { ...first, code: 88 };
    props.state.cards = [next];
    prompt.value.choices = [{ value: 1, card: next }];
    assert.equal(canPreview.value, false);
    assert.equal(allActions.value.length, 0);
    props.state.cards = [];
    assert.equal(canPreview.value, false);
  }
  prompt.value = { opcode: 16 };
  const options = ref(true);
  const { backToPileCards } = run([[ui, 'function backToPileCards', 'function confirmSelection']], 'backToPileCards',
    { prompt, chainEffectOptions: options, chainClickTime: 1, pileSelection: ref(null), popupHidden: ref(false),
      promptModal: ref(null), fieldSoundPlayer: { playSound() {} } });
  assert.match(ui.template.content, /prompt.opcode === 16" class="source-confirm-row source-pile-back"[\s\S]*?返回选卡/);
  assert.equal(backToPileCards(), true);
  await nextTick();
  assert.equal(options.value, false);
  const viewer = ref(1);
  const { color } = run([[component('SourceChainLabel'), 'const viewer =', 'function node']], 'color',
    { props: { controller: 1 }, inject: () => viewer });
  assert.equal(color.value, '#0ff');
  viewer.value = 0;
  assert.equal(color.value, '#f00');
});

test('WASM · EFFECT_PUBLIC 在实际调整完成后显示对手手牌', async t => {
  const game = await scripted(t, `
    local pe=Effect.GlobalEffect()
    pe:SetType(EFFECT_TYPE_FIELD)
    pe:SetCode(EFFECT_PUBLIC)
    pe:SetTargetRange(0,LOCATION_HAND)
    Duel.RegisterEffect(pe,0)
  `, { opponent: 'pilot' });
  const hand = game.nativeState().cards.filter(c => c.controller === 1 && c.location === 2);
  assert.equal(hand.length, 5);
  for (const c of hand) {
    assert.equal(c.position, 5);
    assert.ok(c.code && visibleCard(c, 0));
    assert.equal(sourceCardExpand(c, undefined, false, 0).code, c.code);
  }
});

test('WASM · 实际确认对手盖卡后选择，ShuffleSetCard 清除五个隐藏去向', async t => {
  const game = await scripted(t, `
    local g=Duel.GetFieldGroup(0,0,LOCATION_HAND)
    local zone=1
    for c in aux.Next(g) do Duel.MoveToField(c,1,1,LOCATION_MZONE,POS_FACEDOWN_DEFENSE,true,zone) zone=zone*2 end
    Duel.ConfirmCards(0,g)
    g:Select(0,1,1,nil)
    Duel.ShuffleSetCard(g)
    Duel.SelectYesNo(0,123)
  `, { opponent: 'pilot' });
  const state = game.nativeState(), ctx = context(state);
  assert.equal(state.prompt.opcode, 15);
  assert.equal(ctx.revealedKnowledge.size, 5);
  assert.ok(state.prompt.cards.every(c => !visibleCard(c, 0) && projectDisplayCard(c, ctx).code > 0));
  const after = await respond(game, { indices: [0] });
  const shuffle = after.fieldEvents.find(e => e.opcode === 36);
  assert.ok(shuffle.raw.endsWith('0'.repeat(40)));
  assert.equal(new Set(nativeSetShuffle(shuffle).map(m => addressKey(m.to))).size, 5);
  assert.equal(nativeRevealedCards(after).size, 0);
  assert.ok(after.cards.filter(c => c.controller === 1 && c.location === 4).every(c => !c.code));
});

test('WASM · 第十七张素材入场，SELECT_SUM 无宿主地址按卡号与素材序号恢复', async t => {
  const game = await scripted(t, `
    local host=Duel.GetFieldGroup(0,LOCATION_EXTRA,0):GetFirst()
    Duel.MoveToField(host,0,0,LOCATION_MZONE,POS_FACEUP_ATTACK,true,1)
    local g=Duel.GetDecktopGroup(0,17)
    Duel.Overlay(host,g)
    local mg=host:GetOverlayGroup()
    mg:SelectWithSumEqual(0,function(c) return 1 end,2,1,3)
  `);
  const s = game.nativeState(), ctx = context(s);
  assert.equal(s.prompt.opcode, 23);
  assert.equal(s.prompt.cards.length, 17);
  const host = s.cards.find(c => c.location === 4);
  const last = s.prompt.cards.find(c => c.sequence === 16);
  assert.equal(addressKey(last), '2/128/16');
  assert.equal(addressKey(projectDisplayCard(last, ctx)), '0/132/0/16');
  assert.equal(last.code, host.overlays[16]);
  const packet = s.fieldEvents.find(e => e.opcode === 50 && unhex(e.raw)[10] === 132 && unhex(e.raw)[12] === 16);
  assert.ok(packet);
  const after = await respond(game, { indices: [0, 16] });
  assert.ok(!after.prompt?.retry && !after.fault);
});
