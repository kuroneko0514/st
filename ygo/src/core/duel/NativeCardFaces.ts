import { resourceFetch } from '../resources/ResourceLoader';
import { prereleaseArtURL, withPrereleaseCards } from '../cards/PrereleaseCards';
import {
  diyArtAsset,
  ensureDiyCardsLoaded,
  subscribeDiyPool,
  withActiveDiyCards,
} from '../diy/DiyCardStore';
import { assetURL } from "../resources/ResourceConfig";
import { resourceObjectURL } from '../resources/ResourceLoader';
import { loadResourceFont } from '../resources/ResourceMedia';
import { cardLevel, frameNumber, raceNames, type Card } from '../deck/DeckEditorModel';
import { classifyCardArtShape, overframeDescBox } from '../deck/CardFaceLayout';
import type { NativeCard } from './NativeDuelClient';

type Point = { x: number; y: number };
interface SourceNode {
  position: Point;
  size: Point;
  anchor: Point;
  pivot: Point;
  scale: Point;
  sprite?: string;
  font?: string;
  fontSize?: number;
}
interface SourceLayout {
  nodes: Record<string, SourceNode>;
  sprites: Record<string, string>;
  spellIcons: {
    sheet: string;
    glyphs: Array<{ m_GlyphRect: { m_X: number; m_Y: number; m_Width: number; m_Height: number } }>;
  };
}
const WIDTH = 724,
  HEIGHT = 1054,
  BASE = assetURL('native-card-faces/');
const FONT = 'MDPro3Print',
  NUM = 'MDPro3PrintNumbers',
  PASSWORD = 'MDPro3PrintPassword';

/** StringHelper.SecondType: summon type, pendulum, secondary types, normal/effect. */
export function printMonsterType(card: Card): string {
  const t = card.type;
  const names: string[] = [];
  const summon = [
    [0x40, '融合'],
    [0x80, '仪式'],
    [0x2000, '同调'],
    [0x800000, '超量'],
    [0x2000000, '特殊召唤'],
    [0x4000000, '连接'],
  ] as const;
  const first = (t & 0xc0) === 0xc0 ? '仪式' : summon.find(([bit]) => t & bit)?.[1];
  if (first) names.push(first);
  if (t & 0x1000000) names.push('灵摆');
  for (const [bit, label] of [
    [0x200, '灵魂'],
    [0x400, '同盟'],
    [0x800, '二重'],
    [0x1000, '调整'],
    [0x200000, '反转'],
    [0x400000, '卡通'],
  ] as const)
    if (t & bit) names.push(label);
  if (t & 0x10) names.push('通常');
  else if (t & 0x20) names.push('效果');
  if (!names.length) names.push('通常');
  return `【${raceNames[Math.log2(card.race)] ?? ''}族／${names.join('／')}】`;
}

/** Card.cs GetDescriptionSplit(true), SimplifiedChinese branch. */
export function printDescriptions(card: Card): [string, string] {
  const normalize = (text: string) =>
    text
      .replace(/\r/g, '')
      .replace(/\t\n/g, '\f')
      .replace(/\n●/g, '\f●')
      .replace(/\n/g, '')
      .replace(/\f/g, '\n')
      .replaceAll('/', '／');
  if (!(card.type & 0x1000000)) return ['', normalize(card.desc)];
  const lines = card.desc.replace(/\r/g, '').split('\n');
  const split = lines.findIndex((line, i) => i > 0 && line.startsWith('【'));
  if (split < 0) return ['', normalize(card.desc)];
  return [normalize(lines.slice(1, split).join('\n')), normalize(lines.slice(split + 1).join('\n'))];
}

/** Wrap every character, then shrink to fit; never truncate effect text. */
export function fitPrintText(
  text: string,
  width: number,
  height: number,
  initial: number,
  measure: (text: string, size: number) => number,
): { lines: string[]; size: number } {
  let size = initial;
  for (;;) {
    const lines: string[] = [];
    for (const paragraph of text.split('\n')) {
      let line = '';
      for (const char of paragraph) {
        if (line && measure(line + char, size) > width) {
          lines.push(line);
          line = '';
        }
        line += char;
      }
      lines.push(line);
    }
    if (lines.length * size <= height || size <= 1) return { lines, size };
    size -= 0.5;
  }
}

// Keep placeholder provenance on the request without retaining its DataURL.
const incompleteFaces = new WeakSet<Promise<string>>();
export function isIncompleteFaceRequest(request: unknown): boolean {
  return request instanceof Promise && incompleteFaces.has(request);
}

/** Original OCG assets + prefab coordinates. Browser font layout is not TMP. */
export class NativeCardFaces {
  constructor(private readonly fullSizeDetails = false) {}
  private resolutionScale: 0.25 | 0.5 | 1 = 1;
  private maxConcurrentRenders =
    typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ? 1 : 2;
  private activeRenders = 0;
  private renderWaiters: Array<() => void> = [];

  setResolutionScale(scale: 0.25 | 0.5 | 1) {
    const next: 0.25 | 0.5 | 1 = scale === 0.25 || scale === 0.5 ? scale : 1;
    if (next === this.resolutionScale) return;
    this.resolutionScale = next;
    this.trimCache();
  }
  getResolutionScale(): 0.25 | 0.5 | 1 {
    return this.resolutionScale;
  }
  setMaxConcurrentRenders(limit: number) {
    this.maxConcurrentRenders = Math.max(1, Math.min(4, Math.floor(limit)));
    while (this.activeRenders < this.maxConcurrentRenders && this.renderWaiters.length) {
      this.activeRenders++;
      this.renderWaiters.shift()!();
    }
  }
  getMaxConcurrentRenders(): number {
    return this.maxConcurrentRenders;
  }
  private async withRenderSlot<T>(run: () => Promise<T>): Promise<T> {
    if (this.activeRenders >= this.maxConcurrentRenders) {
      await new Promise<void>(resolve => this.renderWaiters.push(resolve));
    } else {
      this.activeRenders++;
    }
    try {
      return await run();
    } finally {
      this.activeRenders--;
      if (this.renderWaiters.length && this.activeRenders < this.maxConcurrentRenders) {
        this.activeRenders++;
        this.renderWaiters.shift()!();
      }
    }
  }
  private pinned = new Set<number>();
  pinForDuel(codes: readonly number[]) {
    this.pinned = new Set(codes);
    this.trimCache();
  }
  private trimCache() {
    // Pin a code's ordinary variants, never all its temporary full-size previews.
    const limit = Math.max(128, this.pinned.size + 32);
    for (const key of this.cache.keys()) {
      if (this.cache.size <= limit) break;
      const code = key % 0x100000000;
      if (!this.pinned.has(code) || (key === code && this.resolutionScale !== 1)) this.cache.delete(key);
    }
    // Even a very large deck must not pin every possible scale indefinitely.
    for (const key of this.cache.keys()) {
      if (this.cache.size <= limit) break;
      this.cache.delete(key);
    }
  }
  // OCG codes are unsigned 32-bit. Keep a separate numeric namespace per print resolution.
  private cacheKey(code: number, scale: 0.25 | 0.5 | 1) {
    const variant = scale === 1 ? 0 : scale === 0.5 ? 1 : 2;
    return code + variant * 0x100000000;
  }
  private cache = new Map<number, Promise<string>>();
  private completePrints = new WeakSet<HTMLCanvasElement>();
  private completeTextures = new Map<string, number>();
  private images = new Map<string, Promise<HTMLImageElement>>();
  private ready?: Promise<{ layout: SourceLayout; baseCards: Card[]; cards: Map<number, Card> }>;
  private diySubscribed = false;
  private ensureDiySync() {
    if (this.diySubscribed) return;
    this.diySubscribed = true;
    subscribeDiyPool(() => {
      void this.refreshDiyCards();
    });
  }
  private async refreshDiyCards() {
    if (!this.ready) return;
    try {
      const loaded = await this.ready;
      const merged = withActiveDiyCards(loaded.baseCards);
      const prev = loaded.cards;
      const next = new Map(merged.map(c => [c.id, c]));
      loaded.cards = next;
      // Clear cached textures only for cards added, removed, or replaced by DIY packs.
      const baseSet = new Set(loaded.baseCards.map(c => c.id));
      for (const key of [...this.cache.keys()]) {
        const code = key % 0x100000000;
        if (!baseSet.has(code) || prev.get(code) !== next.get(code)) {
          this.cache.delete(key);
        }
      }
      for (const url of [...this.images.keys()]) {
        if (url.startsWith('blob:') || url.startsWith('data:')) this.images.delete(url);
      }
    } catch {
      /* ignore if initial load failed */
    }
  }
  private load() {
    this.ensureDiySync();
    return (this.ready ??= (async () => {
      const json = async (url: string) => {
        const r = await resourceFetch(url);
        if (!r.ok) throw Error(`Card resource ${r.status}: ${url}`);
        return r.json();
      };
      const [layout, records] = await Promise.all([
        json(BASE + 'layout.json') as Promise<SourceLayout>,
        json(assetURL('deck-editor/cards.json')) as Promise<Card[]>,
        ensureDiyCardsLoaded().catch(() => undefined),
      ]);
      await Promise.all(
        [
          [FONT, 'Fonts/RenderFontChineseSimplified.ttf'],
          [NUM, layout.nodes.AtkText.font!],
          [PASSWORD, layout.nodes.TextPassword.font!],
        ].map(async ([name, file]) => {
          const face = await loadResourceFont(name, BASE + file);
          document.fonts.add(face);
        }),
      );
      const baseCards = withPrereleaseCards(records);
      return { layout, baseCards, cards: new Map(withActiveDiyCards(baseCards).map(c => [c.id, c])) };
    })().catch(error => {
      this.ready = undefined;
      throw error;
    }));
  }
  private image(url: string): Promise<HTMLImageElement> {
    let pending = this.images.get(url);
    if (!pending) {
      pending = resourceObjectURL(url).then(source => new Promise<HTMLImageElement>((resolve, reject) => {
        const image = new Image();
        image.crossOrigin = 'anonymous';
        image.onload = () => resolve(image);
        image.onerror = () => reject(Error(`Missing card image: ${url}`));
        image.src = source;
      })).catch(error => {
        this.images.delete(url);
        throw error;
      });
      this.images.set(url, pending);
      if (this.images.size > 192) this.images.delete(this.images.keys().next().value!);
    }
    return pending;
  }
  async getLinkCount(code: number): Promise<number> {
    const card = (await this.load()).cards.get(code);
    if (!card) throw Error(`Missing source card ${code}`);
    // Card.GetLinkCount counts the eight real markers, excluding center bit 4.
    return (card.def & 0x1ef).toString(2).split('1').length - 1;
  }
  get(card: Pick<NativeCard, 'code'>): Promise<string> {
    return this.texture(card, this.fullSizeDetails ? 1 : this.resolutionScale);
  }
  getFieldFace(card: Pick<NativeCard, 'code'> | number, targetScale = this.resolutionScale): Promise<string> {
    return this.texture(typeof card === 'number' ? { code: card } : card, targetScale);
  }
  private texture(card: Pick<NativeCard, 'code'>, scale: 0.25 | 0.5 | 1): Promise<string> {
    const key = this.cacheKey(card.code, scale);
    let face = this.cache.get(key);
    if (face) {
      this.cache.delete(key);
      this.cache.set(key, face);
    } else {
      // Rasterize small glyphs at half resolution, then downsample once while flipping Y.
      face = this.withRenderSlot(() => this.render(card.code, scale === 0.25 ? 0.5 : scale, scale === 0.25))
        .then(canvas => {
          // CardModel_front Y=180, v=0 on +Z; shared loader keeps flipY=false.
          // Half-resolution mode (362x527) cuts per-card VRAM from ~2.91 MiB to ~0.73 MiB (-75%).
          const outW = Math.round(WIDTH * scale);
          const outH = Math.round(HEIGHT * scale);
          const source = document.createElement('canvas');
          source.width = outW;
          source.height = outH;
          const target = source.getContext('2d')!;
          target.imageSmoothingEnabled = true;
          if ('imageSmoothingQuality' in target) target.imageSmoothingQuality = 'high';
          target.translate(0, outH);
          target.scale(1, -1);
          target.drawImage(canvas, 0, 0, outW, outH);
          const url = source.toDataURL('image/png');
          if (this.isCompletePrint(canvas)) {
            if (scale !== 1) return url;
            this.completeTextures.set(url, card.code);
            if (this.completeTextures.size > 128) this.completeTextures.delete(this.completeTextures.keys().next().value!);
          } else if (face) {
            incompleteFaces.add(face);
            if (this.cache.get(key) === face) this.cache.delete(key);
          }
          return url;
        })
        .catch(error => {
          if (this.cache.get(key) === face) this.cache.delete(key);
          throw error;
        });
      this.cache.set(key, face);
      this.trimCache();
    }
    return face;
  }
  /** Exact output identity, not the latest result for a code; old placeholders never become complete. */
  isCompleteTexture(url: string, code?: number): boolean {
    return this.completeTextures.has(url) && (code === undefined || this.completeTextures.get(url) === code);
  }
  isCompletePrint(canvas: HTMLCanvasElement): boolean { return this.completePrints.has(canvas); }
  /** Upright print also used by the visual verification page. */
  async catalog() {
    return (await this.load()).cards as ReadonlyMap<number, Card>;
  }
  async render(code: number, scale: 0.25 | 0.5 | 1 = 1, thumbnail = false): Promise<HTMLCanvasElement> {
    const { layout, cards } = await this.load();
    const card = cards.get(code);
    if (!card) throw Error(`Card ${code} missing from print database`);
    const n = layout.nodes,
      t = card.type,
      monster = !!(t & 1),
      pendulum = !!(t & 0x1000000),
      xyz = !!(t & 0x800000),
      link = !!(t & 0x4000000);
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(WIDTH * scale);
    canvas.height = Math.round(HEIGHT * scale);
    const ctx = canvas.getContext('2d')!;
    if (scale !== 1) ctx.scale(canvas.width / WIDTH, canvas.height / HEIGHT);
    const rect = (node: SourceNode): [number, number, number, number] => {
      const w = node.size.x * node.scale.x,
        h = node.size.y * node.scale.y;
      return [
        WIDTH * node.anchor.x + node.position.x - node.pivot.x * w,
        HEIGHT * (1 - node.anchor.y) - node.position.y - (1 - node.pivot.y) * h,
        w,
        h,
      ];
    };
    const draw = async (path: string, box: [number, number, number, number]) =>
      ctx.drawImage(await this.image(BASE + path), ...box);
    const text = (
      value: string,
      size: number,
      x: number,
      y: number,
      width: number,
      font = FONT,
      align: CanvasTextAlign = 'left',
    ) => {
      ctx.font = `${size}px "${font}"`;
      ctx.textAlign = align;
      ctx.textBaseline = 'middle';
      ctx.fillText(value, x, y, width);
    };
    const paragraph = (value: string, x: number, y: number, width: number, height: number, size: number) => {
      const fit = fitPrintText(value, width, height, size, (line, s) => {
        ctx.font = `${s}px "${FONT}"`;
        return ctx.measureText(line).width;
      });
      fit.lines.forEach((line, i) => text(line, fit.size, x, y + fit.size * (i + 0.5), width));
    };
    const diyArt = diyArtAsset(code);
    if (diyArt?.mode === 'full') {
      try {
        const fullImage = await this.image(diyArt.url);
        ctx.drawImage(fullImage, 0, 0, WIDTH, HEIGHT);
        this.completePrints.add(canvas);
        return canvas;
      } catch {
        console.warn('[NativeCardFaces] E_DIY_FULL_LOAD');
      }
    }
    let art: HTMLImageElement | undefined;
    try {
      art = await this.image(diyArt?.url ?? prereleaseArtURL(code) ?? assetURL(`deck-editor/art/${code}.webp`));
    } catch {
      console.warn('[NativeCardFaces] E_FACE_LOAD');
    }
    const artShape = art
      ? classifyCardArtShape(art.naturalWidth || art.width, art.naturalHeight || art.height)
      : 'square';
    const overframe = !!art && artShape === 'overframe';
    const framePath = `Texture/CardFrames/OCG_Frames/card_frame${String(frameNumber(card)).padStart(2, '0')}.png`;
    if (overframe && art) {
      ctx.drawImage(art, 0, 0, WIDTH, HEIGHT);
      const descBox = overframeDescBox(pendulum);
      const frame = await this.image(BASE + framePath);
      ctx.save();
      ctx.beginPath();
      ctx.rect(descBox.x, descBox.y, descBox.w, descBox.h);
      ctx.clip();
      ctx.globalAlpha = 0.76;
      ctx.drawImage(frame, 0, 0, WIDTH, HEIGHT);
      ctx.restore();
    } else {
      const artNode = !pendulum
        ? n.Illust_normal
        : artShape === 'square'
          ? n.Illust_pendulum_square
          : artShape === 'wide'
            ? n.Illust_pendulum_wide
            : n.Illust_pendulum;
      if (art) ctx.drawImage(art, ...rect(artNode));
      else {
        const box = rect(n.Illust_normal);
        ctx.fillStyle = '#222';
        ctx.fillRect(...box);
      }
      await draw(framePath, [0, 0, WIDTH, HEIGHT]);
    }
    const lightName = !(monster && !xyz && !link);
    ctx.fillStyle = lightName ? '#fff' : '#000';
    const nameBox = rect(n.TextCardName);
    // CardBuilder.FontSizeSimplifiedChinese=52, CardNameRectMaxWidth=544.
    // Keep the original face and fit. A small same-colour stroke preserves thin
    // printed strokes when Canvas text is minified on the three-dimensional card.
    ctx.save();
    ctx.font = `52px "${FONT}"`;
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    if (overframe) {
      ctx.strokeStyle = lightName ? '#000' : '#fff';
      ctx.lineWidth = 7;
    } else {
      ctx.strokeStyle = ctx.fillStyle;
      ctx.lineWidth = thumbnail ? 1.65 : 1.2;
    }
    ctx.strokeText(card.name, nameBox[0], nameBox[1] + nameBox[3] / 2, 544);
    text(card.name, 52, nameBox[0], nameBox[1] + nameBox[3] / 2, 544);
    ctx.restore();
    const attribute = monster
      ? (
          { 1: 'Earth', 2: 'Water', 4: 'Fire', 8: 'Wind', 16: 'Light', 32: 'Dark', 64: 'Divine' } as Record<
            number,
            string
          >
        )[card.attribute]
      : t & 2
        ? 'Spell'
        : 'Trap';
    if (attribute) await draw(layout.sprites[`attribute${attribute}_Ruby`], rect(n.AttrIcon));
    ctx.fillStyle = '#000';
    if (monster && !link) {
      // SpecialCards.cs LevelZeroMonsters defaults, matched through original ID.
      const zero = [1686814, 90884403, 26973555, 43490025, 65305468, 52653092, 41522092].includes(
        card.alias || card.id,
      );
      const count = zero ? 0 : Math.min(cardLevel(card), xyz ? 13 : 12),
        row = rect(xyz ? n.Rank : n.Level);
      for (let i = 0; i < count; i++)
        await draw((xyz ? n.RankSprite : n.LevelSprite).sprite!, [
          xyz ? row[0] + (count > 12 ? 0 : 25) + i * 50 : row[0] + row[2] - 25 - (i + 1) * 50,
          row[1],
          50,
          50,
        ]);
    } else if (!monster) {
      const box = rect(n.SpellTrap),
        icons = [0x40000, 0x10000, 0x80000, 0x80, 0x20000, 0x100000]
          .map((bit, index) => (t & bit ? index : -1))
          .filter(i => i >= 0);
      const right = box[0] + box[2],
        center = box[1] + box[3] / 2;
      text('】', 41, right, center, 41, FONT, 'right');
      for (let i = 0; i < icons.length; i++) {
        const image = await this.image(BASE + layout.spellIcons.sheet),
          r = layout.spellIcons.glyphs[icons[i]].m_GlyphRect;
        ctx.drawImage(
          image,
          r.m_X,
          image.height - r.m_Y - r.m_Height,
          r.m_Width,
          r.m_Height,
          right - 41 * (icons.length - i + 1),
          center - 20.5,
          41,
          41,
        );
      }
      text(
        t & 2 ? '【魔法卡' : '【陷阱卡',
        41,
        right - 41 * (icons.length + 1),
        center,
        box[2] - 41 * (icons.length + 1),
        FONT,
        'right',
      );
    }
    if (link && !overframe) {
      const names = ['BottomLeft', 'Bottom', 'BottomRight', 'Left', 'Right', 'TopLeft', 'Top', 'TopRight'];
      for (let i = 0; i < names.length; i++)
        if (card.def & (1 << (i < 4 ? i : i + 1))) await draw(n[names[i]].sprite!, rect(n[names[i]]));
    }
    const [pendulumText, effectText] = printDescriptions(card);
    if (pendulum) {
      const box = rect(n.PendulumText);
      paragraph(pendulumText, ...box, n.PendulumText.fontSize!);
      for (const [node, value] of [
        [n.PendulumScaleL, (card.level >>> 24) & 255],
        [n.PendulumScaleR, (card.level >>> 16) & 255],
      ] as const) {
        const b = rect(node);
        text(String(value), node.fontSize!, b[0] + b[2] / 2, b[1] + b[3] / 2, b[2], NUM, 'center');
      }
    }
    const box = rect(n.TextArea),
      typeHeight = monster ? 28 : 0,
      statsHeight = monster ? 35 : 0;
    if (monster) {
      text(printMonsterType(card), 26, box[0], box[1] + 14, box[2]);
    }
    paragraph(
      effectText,
      box[0],
      box[1] + typeHeight,
      box[2],
      box[3] - typeHeight - statsHeight,
      n.TmpCardDescription.fontSize!,
    );
    if (monster) {
      const y = box[1] + box[3] - 30,
        right = box[0] + box[2] - 5;
      ctx.fillStyle = '#323232';
      ctx.fillRect(box[0], y - 5, 605, 2);
      ctx.fillStyle = '#000';
      // AtkDefArea: right padding 5, DefRoot 145, spacing 15.52, AtkRoot 150.
      text('ATK/', 46, right - 145 - 15.52 - 150, y + 15, 74, NUM);
      text(card.atk < 0 ? '?' : String(card.atk), 46, right - 145 - 15.52, y + 15, 76, NUM, 'right');
      if (link) {
        const count = [...card.def.toString(2)].filter(bit => bit === '1').length;
        if (layout.sprites[`link${count}R`]) await draw(layout.sprites[`link${count}R`], [right - 145, y + 3, 145, 24]);
      } else {
        text('DEF/', 46, right - 145, y + 15, 69, NUM);
        text(card.def < 0 ? '?' : String(card.def), 46, right, y + 15, 76, NUM, 'right');
      }
    }
    const passwordBox = rect(n.TextPassword);
    ctx.fillStyle = xyz && !pendulum ? '#fff' : '#000';
    text(
      String(code).padStart(8, '0'),
      n.TextPassword.fontSize!,
      passwordBox[0],
      passwordBox[1] + passwordBox[3] / 2,
      passwordBox[2],
      PASSWORD,
    );
    if (art) this.completePrints.add(canvas);
    return canvas;
  }
}

export const nativeCardFaces = new NativeCardFaces(true);
