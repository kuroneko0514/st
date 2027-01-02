import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks, stripTypeScriptTypes } from 'node:module';
import { parse, compileScript } from 'vue/compiler-sfc';
import { createRenderer, h, markRaw, reactive, nextTick } from 'vue';

const read = rel => readFileSync(new URL(rel, import.meta.url), 'utf8');

const CARD_GODDESS_NORMAL = {
  id: 98127546,
  alias: 0,
  type: 0x4000021, // Monster | Effect | Link
  atk: 3000,
  def: 0x1a6, // Bottom(2) | BottomRight(4) | Right(32) | Top(128) | TopRight(256)
  level: 5,
  race: 8, // Fiend
  attribute: 16, // Light
  name: '闭锁世界的冥神',
  desc: '效果怪兽4只以上\n测试文本',
};

const CARD_GODDESS_OVERFRAME = {
  ...CARD_GODDESS_NORMAL,
  id: 98127547,
  alias: 98127546,
};

const CARD_ARCRAY_PENDULUM_OVERFRAME = {
  id: 6218705,
  alias: 0,
  type: 0x1000061, // Monster | Effect | Fusion | Pendulum
  atk: 4000,
  def: 4000,
  level: (13 << 24) | (13 << 16) | 12,
  race: 8192, // Dragon
  attribute: 16, // Light
  name: '霸王天龙 异色眼弧光射线龙',
  desc: '【灵摆效果】\n灵摆测试\n【怪兽效果】\n怪兽测试',
};

const hooks = registerHooks({
  resolve(s, c, next) {
    if (c.parentURL?.endsWith('/DeckCard.vue')) {
      if (s === '../core/resources/ResourceMedia') return { shortCircuit: true, url: 'mock:overframe-media' };
      if (s === '../core/cards/PrereleaseCards') return { shortCircuit: true, url: 'mock:overframe-prerelease' };
    }
    if (c.parentURL?.includes('/ygo/src/') && s.startsWith('.') && !/\.[a-z0-9]+$/i.test(s)) {
      return next(s + '.ts', c);
    }
    return next(s, c);
  },
  load(url, c, next) {
    if (url === 'mock:overframe-media') {
      return { format: 'module', shortCircuit: true, source: 'export const resourceImageURL = s => s;' };
    }
    if (url === 'mock:overframe-prerelease') {
      return { format: 'module', shortCircuit: true, source: 'export const prereleaseArtURL = () => null;' };
    }
    if (url.endsWith('.json')) {
      return { format: 'module', shortCircuit: true, source: 'export default ' + readFileSync(new URL(url), 'utf8') };
    }
    if (url.endsWith('.vue')) {
      const { descriptor, errors } = parse(readFileSync(new URL(url), 'utf8'), { filename: url });
      assert.deepEqual(errors, []);
      return {
        format: 'module',
        shortCircuit: true,
        source: stripTypeScriptTypes(compileScript(descriptor, { id: 'of-test', inlineTemplate: true }).content),
      };
    }
    return next(url, c);
  },
});

const {
  CARD_LINK_MARKERS,
  cardArtBox,
  cardStarBoxes,
  cardStarCount,
  classifyCardArtShape,
  overframeDescBox,
} = await import('../src/core/deck/CardFaceLayout.ts');
const { cardFinishMaterial } = await import('../src/core/deck/DeckFinishMaterial.ts');
const DeckCard = (await import('../src/components/DeckCard.vue')).default;
const { rasterDeckCard } = await import('../src/core/deck/DeckCardRaster.ts');
const { NativeCardFaces } = await import('../src/core/duel/NativeCardFaces.ts');
hooks.deregister();

test('CARD_LINK_MARKERS matches CardBuilderOCG layout.json Unity RectTransform pivots and scales exactly', () => {
  const layout = JSON.parse(read('../assets/native-card-faces/layout.json'));
  const WIDTH = 724;
  const HEIGHT = 1054;
  const expectedNames = [
    [1, 'BottomLeft'],
    [2, 'Bottom'],
    [4, 'BottomRight'],
    [8, 'Left'],
    [32, 'Right'],
    [64, 'TopLeft'],
    [128, 'Top'],
    [256, 'TopRight'],
  ];
  assert.equal(CARD_LINK_MARKERS.length, expectedNames.length);
  for (const [bit, nodeName] of expectedNames) {
    const node = layout.nodes[nodeName];
    const w = node.size.x * node.scale.x;
    const h = node.size.y * node.scale.y;
    const x = WIDTH * node.anchor.x + node.position.x - node.pivot.x * w;
    const y = HEIGHT * (1 - node.anchor.y) - node.position.y - (1 - node.pivot.y) * h;
    const marker = CARD_LINK_MARKERS.find(m => m.bit === bit);
    assert.ok(marker, `Missing marker bit ${bit}`);
    assert.ok(Math.abs(marker.x - x) < 1e-3, `${nodeName}.x expected ${x}, got ${marker.x}`);
    assert.ok(Math.abs(marker.y - y) < 1e-3, `${nodeName}.y expected ${y}, got ${marker.y}`);
    assert.ok(Math.abs(marker.w - w) < 1e-3, `${nodeName}.w expected ${w}, got ${marker.w}`);
    assert.ok(Math.abs(marker.h - h) < 1e-3, `${nodeName}.h expected ${h}, got ${marker.h}`);
  }
  // Verify cardinal arrows sit flush on the [90..634] x [196..740] art frame rather than ~25px inside the artwork.
  const bottom = CARD_LINK_MARKERS.find(m => m.bit === 2);
  const top = CARD_LINK_MARKERS.find(m => m.bit === 128);
  const left = CARD_LINK_MARKERS.find(m => m.bit === 8);
  const right = CARD_LINK_MARKERS.find(m => m.bit === 32);
  assert.equal(bottom.y, 740);
  assert.equal(top.y + top.h, 195.5);
  assert.equal(left.x + left.w, 90.3);
  assert.equal(right.x, 634);
});

test('classifyCardArtShape, cardArtBox, and overframeDescBox cover square, Over-Frame, Pendulum tall/wide, and invalid sizes', () => {
  assert.equal(classifyCardArtShape(320, 320), 'square');
  assert.equal(classifyCardArtShape(220, 320), 'overframe');
  assert.equal(classifyCardArtShape(724, 1054), 'overframe');
  assert.equal(classifyCardArtShape(251, 320), 'tall');
  assert.equal(classifyCardArtShape(606, 455), 'wide');
  assert.equal(classifyCardArtShape(0, 0), 'square');
  assert.equal(classifyCardArtShape(-10, 320), 'square');
  assert.equal(classifyCardArtShape(Number.NaN, 320), 'square');

  assert.deepEqual(cardArtBox(false, 'square'), { x: 90, y: 196, w: 544, h: 544 });
  assert.deepEqual(cardArtBox(false, 'overframe'), { x: 0, y: 0, w: 724, h: 1054 });
  assert.deepEqual(cardArtBox(true, 'overframe'), { x: 0, y: 0, w: 724, h: 1054 });
  assert.deepEqual(cardArtBox(true, 'tall'), { x: 50.9, y: 190.4, w: 622.2, h: 797.64 });
  assert.deepEqual(cardArtBox(true, 'wide'), { x: 50.9, y: 189.42, w: 622.2, h: 467.16 });
  assert.deepEqual(cardArtBox(true, 'square'), { x: 50.9, y: 188.9, w: 622.2, h: 622.2 });

  assert.deepEqual(overframeDescBox(false), { x: 40, y: 776, w: 644, h: 227 });
  assert.deepEqual(overframeDescBox(true), { x: 42, y: 651, w: 641, h: 350 });
});

function createElement(type, text = '') {
  return markRaw({
    type,
    text,
    children: [],
    props: {},
    style: {},
    getAttribute(key) {
      return this.props[key] ?? null;
    },
  });
}

const renderer = createRenderer({
  createElement: type => createElement(type),
  createText: s => createElement('#text', s),
  createComment: () => createElement('#comment'),
  insert(el, parent, anchor) {
    el.parent = parent;
    const i = parent.children.indexOf(anchor);
    parent.children.splice(i < 0 ? parent.children.length : i, 0, el);
  },
  remove(el) {
    el.parent.children.splice(el.parent.children.indexOf(el), 1);
  },
  setElementText(el, text) { el.text = text; },
  setText(el, text) { el.text = text; },
  parentNode: el => el.parent,
  nextSibling: el => el.parent?.children[el.parent.children.indexOf(el) + 1],
  patchProp(el, key, prev, value) {
    if (value === undefined || value === null) delete el.props[key];
    else el.props[key] = value;
  },
});

const collectNodes = el => [el, ...el.children.flatMap(collectNodes)];
const flush = async () => {
  await new Promise(resolve => setImmediate(resolve));
  await nextTick();
  await new Promise(resolve => setImmediate(resolve));
  await nextTick();
};

test('DeckCard renders art beneath frame, aligns Link arrows, and switches Over-Frame Link/Pendulum cards cleanly', async t => {
  const prevImage = globalThis.Image;
  const dimsByUrl = new Map([
    ['https://r2.test/art/98127546.webp', { w: 320, h: 320 }],
    ['https://r2.test/art/98127547.webp', { w: 220, h: 320 }],
    ['https://r2.test/art/6218705.webp', { w: 220, h: 320 }],
  ]);
  globalThis.Image = class MockProbeImage {
    set src(value) {
      this._src = value;
      const dims = dimsByUrl.get(value) ?? { w: 320, h: 320 };
      this.naturalWidth = this.width = dims.w;
      this.naturalHeight = this.height = dims.h;
      queueMicrotask(() => this.onload?.());
    }
    get src() { return this._src; }
  };
  t.after(() => {
    if (prevImage === undefined) delete globalThis.Image;
    else globalThis.Image = prevImage;
  });

  const observed = [];
  const mountCard = props => {
    const state = reactive(props);
    const root = createElement('root');
    const app = renderer.createApp({ render: () => h(DeckCard, { ...state }) });
    app.provide('deckFinishRenderer', () => ({
      observe(canvas, source, card, finish, report, variant) {
        observed.push({ id: card.id, finish, variant });
        return () => {};
      },
    }));
    app.mount(root);
    t.after(() => app.unmount());
    return {
      state,
      all: type => collectNodes(root).filter(n => n.type === type),
    };
  };

  // 1) Normal square Link-5 (98127546): art UNDER frame, 5 Link arrows at exact CardBuilderOCG coords.
  const normal = mountCard({ card: CARD_GODDESS_NORMAL, code: 98127546, base: 'https://r2.test', finish: 1 });
  await flush();
  const normalImages = normal.all('image');
  const artIdx = normalImages.findIndex(el => el.props['data-resource-url']?.endsWith('/art/98127546.webp'));
  const frameIdx = normalImages.findIndex(el => el.props['data-resource-url']?.includes('/card_frame18.png'));
  assert.ok(artIdx >= 0 && frameIdx >= 0, 'Expected both art and frame images');
  assert.ok(artIdx < frameIdx, `Art image (${artIdx}) must precede card_frame (${frameIdx}) in SVG paint order`);
  assert.deepEqual(
    [normalImages[artIdx].props.x, normalImages[artIdx].props.y, normalImages[artIdx].props.width, normalImages[artIdx].props.height],
    [90, 196, 544, 544],
  );
  assert.equal(normal.all('text').some(el => `${el.text ?? ''}${(el.children ?? []).map(c => c.text).join('')}`.includes('★')), false);
  assert.equal(normalImages[frameIdx].props.opacity, undefined);
  assert.equal(normalImages[frameIdx].props['data-clip-rect'], undefined);
  const linkImages = normalImages.filter(el => el.props['data-resource-url']?.includes('/LinkMarkers/'));
  assert.equal(linkImages.length, 5);
  const downArrow = linkImages.find(el => el.props['data-resource-url'].endsWith('/arrow-down-on.png'));
  const upArrow = linkImages.find(el => el.props['data-resource-url'].endsWith('/arrow-up-on.png'));
  const rightArrow = linkImages.find(el => el.props['data-resource-url'].endsWith('/arrow-right-on.png'));
  assert.deepEqual([downArrow.props.x, downArrow.props.y, downArrow.props.width, downArrow.props.height], [244.547, 740, 234.906, 50.5]);
  assert.deepEqual([upArrow.props.x, upArrow.props.y, upArrow.props.width, upArrow.props.height], [244.547, 145, 234.906, 50.5]);
  assert.deepEqual([rightArrow.props.x, rightArrow.props.y, rightArrow.props.width, rightArrow.props.height], [634, 322.665, 51, 289.87]);

  // 2) Over-Frame Link-5 (98127547, 220x320) with glossy finish=2: full-bleed art, clipped translucent frame, 0 duplicate Link arrows, contrasting name stroke, finish variant='overframe'.
  const ofLink = mountCard({ card: CARD_GODDESS_OVERFRAME, code: 98127547, base: 'https://r2.test', finish: 2 });
  await flush();
  const ofImages = ofLink.all('image');
  const ofArt = ofImages.find(el => el.props['data-resource-url']?.endsWith('/art/98127547.webp'));
  const ofFrame = ofImages.find(el => el.props['data-resource-url']?.includes('/card_frame18.png'));
  assert.deepEqual([ofArt.props.x, ofArt.props.y, ofArt.props.width, ofArt.props.height], [0, 0, 724, 1054]);
  assert.equal(ofFrame.props.opacity, 0.76);
  assert.equal(ofFrame.props['data-clip-rect'], '40,776,644,227');
  assert.match(ofFrame.props['clip-path'], /^url\(#deck-card-of-\d+\)$/);
  const clipRect = ofLink.all('clipPath')[0]?.children[0];
  assert.deepEqual([clipRect.props.x, clipRect.props.y, clipRect.props.width, clipRect.props.height], [40, 776, 644, 227]);
  assert.equal(ofImages.filter(el => el.props['data-resource-url']?.includes('/LinkMarkers/')).length, 0);
  const nameText = ofLink.all('text').find(el => el.props.y === '103');
  assert.equal(nameText.props.fill, 'white');
  assert.equal(nameText.props.stroke, '#000');
  assert.equal(nameText.props['stroke-width'], 7);
  assert.equal(nameText.props['paint-order'], 'stroke');
  assert.equal(observed.at(-1)?.id, 98127547);
  assert.equal(observed.at(-1)?.variant, 'overframe');

  // 3) Over-Frame Pendulum Fusion (6218705, 220x320): Pendulum desc clip box (42,651,641,350), dark text with white stroke.
  const ofPend = mountCard({ card: CARD_ARCRAY_PENDULUM_OVERFRAME, code: 6218705, base: 'https://r2.test', finish: 1 });
  await flush();
  const ofPendFrame = ofPend.all('image').find(el => el.props['data-resource-url']?.includes('/card_frame'));
  assert.equal(ofPendFrame.props['data-clip-rect'], '42,651,641,350');
  assert.equal(ofPendFrame.props.opacity, 0.76);
  const pendName = ofPend.all('text').find(el => el.props.y === '103');
  assert.equal(pendName.props.fill, '#14100e');
  assert.equal(pendName.props.stroke, '#fff');
  assert.equal(pendName.props['stroke-width'], 7);
});

test('rasterDeckCard clips Over-Frame frame overlay with opacity and strokes outlined card names on face only', async t => {
  const prev = {
    document: globalThis.document,
    Image: globalThis.Image,
    getComputedStyle: globalThis.getComputedStyle,
  };
  const opsByCanvas = [];
  globalThis.document = {
    fonts: { ready: Promise.resolve() },
    createElement: () => {
      const ops = [];
      opsByCanvas.push(ops);
      let alpha = 1;
      return {
        getContext: () => ({
          set globalAlpha(v) { alpha = v; ops.push(['globalAlpha', v]); },
          get globalAlpha() { return alpha; },
          save: () => ops.push(['save']),
          restore: () => ops.push(['restore']),
          beginPath: () => ops.push(['beginPath']),
          rect: (...a) => ops.push(['rect', ...a]),
          clip: () => ops.push(['clip']),
          drawImage: (...a) => ops.push(['drawImage', a.length, ...a.slice(1)]),
          strokeText: (...a) => ops.push(['strokeText', ...a]),
          fillText: (...a) => ops.push(['fillText', ...a]),
        }),
      };
    },
  };
  globalThis.getComputedStyle = () => ({ fontFamily: 'MDPro3Card' });
  globalThis.Image = class {
    width = 220;
    height = 320;
    set src(value) {
      this._src = value;
      queueMicrotask(() => this.onload?.());
    }
  };
  t.after(() => {
    for (const [k, v] of Object.entries(prev)) {
      if (v === undefined) delete globalThis[k];
      else globalThis[k] = v;
    }
  });

  const makeEl = (tagName, attrs, textContent = '') => ({
    tagName,
    textContent,
    getAttribute: k => attrs[k] ?? null,
  });
  const svg = {
    querySelectorAll: () => [
      makeEl('image', { href: 'https://r2.test/art/98127547.webp', x: '0', y: '0', width: '724', height: '1054', preserveAspectRatio: 'xMidYMid slice' }),
      makeEl('image', { href: 'https://r2.test/card_frame18.png', x: '0', y: '0', width: '724', height: '1054', opacity: '0.76', 'data-clip-rect': '40,776,644,227' }),
      makeEl('text', { x: '55', y: '103', fill: 'white', stroke: '#000', 'stroke-width': '7', 'font-size': '42' }, '闭锁世界的冥神'),
    ],
  };

  await rasterDeckCard(svg);
  const [faceOps, nameOps] = opsByCanvas;
  assert.ok(faceOps.some(op => op[0] === 'rect' && op[1] === 40 && op[2] === 776 && op[3] === 644 && op[4] === 227));
  assert.ok(faceOps.some(op => op[0] === 'clip'));
  assert.ok(faceOps.some(op => op[0] === 'globalAlpha' && op[1] === 0.76));
  const strokeIdx = faceOps.findIndex(op => op[0] === 'strokeText' && op[1] === '闭锁世界的冥神');
  const fillIdx = faceOps.findIndex(op => op[0] === 'fillText' && op[1] === '闭锁世界的冥神');
  assert.ok(strokeIdx >= 0 && fillIdx > strokeIdx, 'Face canvas must stroke name before filling');
  assert.equal(nameOps.some(op => op[0] === 'strokeText'), false, 'Name crop canvas must remain unstroked white mask');
  assert.ok(nameOps.some(op => op[0] === 'fillText' && op[1] === '闭锁世界的冥神'));
});

test('NativeCardFaces.render handles Over-Frame Link/Pendulum full-bleed art, preserves LINK-5 badge, and keeps normal Link arrows aligned', async t => {
  const layout = JSON.parse(read('../assets/native-card-faces/layout.json'));
  const prevDoc = globalThis.document;
  t.after(() => {
    if (prevDoc === undefined) delete globalThis.document;
    else globalThis.document = prevDoc;
  });

  const renderCard = async (card, artWidth, artHeight) => {
    const ops = [];
    globalThis.document = {
      createElement: () => ({
        width: 0,
        height: 0,
        getContext: () => {
          const ctx = {
            fillStyle: '',
            strokeStyle: '',
            lineWidth: 1,
            globalAlpha: 1,
            font: '',
            textAlign: 'left',
            textBaseline: 'alphabetic',
            lineJoin: 'miter',
            save: () => ops.push({ op: 'save' }),
            restore: () => ops.push({ op: 'restore' }),
            scale: () => {},
            beginPath: () => ops.push({ op: 'beginPath' }),
            rect: (x, y, w, h) => ops.push({ op: 'rect', x, y, w, h }),
            clip: () => ops.push({ op: 'clip' }),
            fillRect: (x, y, w, h) => ops.push({ op: 'fillRect', x, y, w, h }),
            drawImage: (img, ...args) => ops.push({ op: 'drawImage', url: img.url, alpha: ctx.globalAlpha, args }),
            strokeText: (value, x, y, w) => ops.push({ op: 'strokeText', value, x, y, w, strokeStyle: ctx.strokeStyle, lineWidth: ctx.lineWidth }),
            fillText: (value, x, y, w) => ops.push({ op: 'fillText', value, x, y, w, fillStyle: ctx.fillStyle }),
            measureText: s => ({ width: s.length * 16 }),
          };
          return ctx;
        },
      }),
    };
    const faces = new NativeCardFaces(true);
    faces.ready = Promise.resolve({ layout, cards: new Map([[card.id, card]]) });
    faces.image = async url => {
      if (url.includes(`/art/${card.id}.webp`)) {
        return { url, width: artWidth, height: artHeight, naturalWidth: artWidth, naturalHeight: artHeight };
      }
      return { url, width: 704, height: 1024, naturalWidth: 704, naturalHeight: 1024 };
    };
    await faces.render(card.id, 1, false);
    return ops;
  };

  // 1) Over-Frame Link-5 (98127547, 220x320)
  const ofLinkOps = await renderCard(CARD_GODDESS_OVERFRAME, 220, 320);
  const ofLinkArt = ofLinkOps.find(o => o.op === 'drawImage' && o.url.includes('/art/98127547.webp'));
  assert.deepEqual(ofLinkArt.args, [0, 0, 724, 1054]);
  const ofLinkFrame = ofLinkOps.find(o => o.op === 'drawImage' && o.url.includes('card_frame18.png'));
  assert.equal(ofLinkFrame.alpha, 0.76);
  assert.ok(ofLinkOps.some(o => o.op === 'rect' && o.x === 40 && o.y === 776 && o.w === 644 && o.h === 227));
  assert.ok(ofLinkOps.some(o => o.op === 'strokeText' && o.value === CARD_GODDESS_OVERFRAME.name && o.strokeStyle === '#000' && o.lineWidth === 7));
  // No duplicate Link arrows, but LINK-5 stat badge MUST still render (never DEF/422!).
  assert.equal(ofLinkOps.filter(o => o.op === 'drawImage' && o.url.includes('LinkMarkers')).length, 0);
  assert.ok(ofLinkOps.some(o => o.op === 'drawImage' && o.url.includes(layout.sprites.link5R)));
  assert.equal(ofLinkOps.some(o => o.op === 'fillText' && o.value === 'DEF/'), false);

  // 2) Normal square Link-5 (98127546, 320x320)
  const normalOps = await renderCard(CARD_GODDESS_NORMAL, 320, 320);
  const normalArt = normalOps.find(o => o.op === 'drawImage' && o.url.includes('/art/98127546.webp'));
  assert.deepEqual(normalArt.args, [90, 196, 544, 544]);
  const normalFrame = normalOps.find(o => o.op === 'drawImage' && o.url.includes('card_frame18.png'));
  assert.equal(normalFrame.alpha, 1);
  const normalArrows = normalOps.filter(o => o.op === 'drawImage' && o.url.includes('LinkMarkers'));
  assert.equal(normalArrows.length, 5);
  assert.ok(normalOps.some(o => o.op === 'drawImage' && o.url.includes(layout.sprites.link5R)));

  // 3) Over-Frame Pendulum Fusion (6218705, 220x320)
  const ofPendOps = await renderCard(CARD_ARCRAY_PENDULUM_OVERFRAME, 220, 320);
  const ofPendArt = ofPendOps.find(o => o.op === 'drawImage' && o.url.includes('/art/6218705.webp'));
  assert.deepEqual(ofPendArt.args, [0, 0, 724, 1054]);
  assert.ok(ofPendOps.some(o => o.op === 'rect' && o.x === 42 && o.y === 651 && o.w === 641 && o.h === 350));
  assert.ok(ofPendOps.some(o => o.op === 'strokeText' && o.value === CARD_ARCRAY_PENDULUM_OVERFRAME.name && o.strokeStyle === '#fff' && o.lineWidth === 7));
});

test('Level/Rank star icons align with CardBuilderOCG layout.json and Shine/Royal shader bounds without duplicate text stars', async t => {
  const layout = JSON.parse(read('../assets/native-card-faces/layout.json'));
  const catalog = JSON.parse(read('../assets/deck-editor/finish/programs.json'));
  const WIDTH = 724;
  const HEIGHT = 1054;
  const rect = node => {
    const w = node.size.x * node.scale.x;
    const h = node.size.y * node.scale.y;
    return [
      WIDTH * node.anchor.x + node.position.x - node.pivot.x * w,
      HEIGHT * (1 - node.anchor.y) - node.position.y - (1 - node.pivot.y) * h,
      w,
      h,
    ];
  };
  const levelRow = rect(layout.nodes.Level);
  const rankRow = rect(layout.nodes.Rank);
  assert.deepEqual(levelRow, [37, 128, 650, 50]);
  assert.deepEqual(rankRow, [37, 128, 650, 50]);

  const cardTrueBlueEyes = {
    id: 101308029,
    alias: 0,
    type: 0x61, // Monster | Effect | Fusion
    atk: 4500,
    def: 3800,
    level: 12,
    race: 8192,
    attribute: 16,
    name: '真青眼超究极龙',
    desc: '测试效果',
  };
  const level12 = cardStarBoxes(cardTrueBlueEyes);
  assert.equal(level12.length, 12);
  assert.equal(level12[0].x, 612);
  assert.equal(level12[11].x, 62);
  assert.ok(level12.every(s => s.y === 128 && s.w === 50 && s.h === 50 && s.file === 'GUI_T_Icon1_Other_Level.png'));

  const rank4 = cardStarBoxes({ id: 100, alias: 0, type: 0x800021, level: 4 });
  assert.equal(rank4.length, 4);
  assert.deepEqual(rank4.map(s => s.x), [62, 112, 162, 212]);
  assert.ok(rank4.every(s => s.y === 128 && s.file === 'GUI_T_Icon1_Other_Rank.png'));

  const rank13 = cardStarBoxes({ id: 101, alias: 0, type: 0x800021, level: 13 });
  assert.equal(rank13.length, 13);
  assert.equal(rank13[0].x, 37);
  assert.equal(rank13[12].x, 637);

  // Level-0 special monster and Link monster emit 0 stars both in layout and finish shader material.
  const tzolkin = { id: 1686814, alias: 0, type: 0x2021, level: 12, attribute: 32, race: 8192, atk: 0, def: 0, name: '究极神', desc: '' };
  assert.equal(cardStarCount(tzolkin), 0);
  assert.deepEqual(cardStarBoxes(tzolkin), []);
  assert.equal(cardFinishMaterial(catalog, tzolkin, 2).floats._LevelRankValue, 0);
  assert.equal(cardFinishMaterial(catalog, cardTrueBlueEyes, 2).floats._LevelRankValue, 12);
  assert.equal(cardFinishMaterial(catalog, cardTrueBlueEyes, 4).floats._LevelRankValue, 12);
  assert.equal(cardFinishMaterial(catalog, cardTrueBlueEyes, 4, { fullCustomArt: true }).floats._LevelRankValue, 0);
  assert.equal(cardFinishMaterial(catalog, { ...cardTrueBlueEyes, type: 0x800021, level: 13 }, 4).floats._LevelRankValue, -13);

  // DeckCard renders 12 official 50x50 Level icon <image>s and zero Unicode '★' text nodes, with ATK/DEF inside description box.
  const root = createElement('root');
  const app = renderer.createApp({
    render: () => h(DeckCard, { card: cardTrueBlueEyes, code: cardTrueBlueEyes.id, base: 'https://r2.test/assets/deck-editor', finish: 4 }),
  });
  app.provide('deckFinishRenderer', () => ({ observe: () => () => {} }));
  app.mount(root);
  t.after(() => app.unmount());
  await flush();
  const images = collectNodes(root).filter(n => n.type === 'image');
  const starImages = images.filter(el => el.props['data-resource-url']?.endsWith('/native-card-faces/Texture/Icons_Types/GUI_T_Icon1_Other_Level.png'));
  assert.equal(starImages.length, 12);
  assert.deepEqual([starImages[0].props.x, starImages[0].props.y, starImages[0].props.width, starImages[0].props.height], [612, 128, 50, 50]);
  assert.deepEqual([starImages[11].props.x, starImages[11].props.y, starImages[11].props.width, starImages[11].props.height], [62, 128, 50, 50]);
  const texts = collectNodes(root).filter(n => n.type === 'text');
  const nodeText = el => `${el.text ?? ''}${(el.children ?? []).map(c => c.text).join('')}`;
  assert.equal(texts.some(el => nodeText(el).includes('★')), false);
  const atkText = texts.find(el => nodeText(el).includes('ATK/'));
  assert.ok(atkText && Number(atkText.props.y) <= 985, `ATK/DEF text y (${atkText?.props.y}) must sit inside description box`);
});
