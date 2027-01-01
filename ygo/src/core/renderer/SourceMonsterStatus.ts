import { acquireResourceObjectURL } from '../resources/ResourceLoader';
import { ResourceTextureLoader } from '../resources/ResourceMedia';
import { assetURL } from "../resources/ResourceConfig";
import * as THREE from 'three';
import type { CardModelView } from '../cards/CardModelLibrary';
import type { NativeCard } from '../duel/NativeDuelClient';
import type { Card } from '../deck/DeckEditorModel';
import { sourceMonsterStatus, sourcePendulumStatus } from '../duel/SourceMonsterStatus';
import contract from '../../../assets/data/source_monster_status_contract.json' with { type: 'json' };
import ui from '../../../assets/duel-ui/layout.json' with { type: 'json' };
import { SourcePendulumText } from './SourcePendulumText';
import type { CardCounter } from '../duel/SourceCardHints';
import { sourceCardInfoIcons } from '../duel/SourceCardInfoDetail';
import type { CardStatusEffect } from '../cards/SourceCardStatusEffects';

type Part = { text: string; color: string; scale?: number };
type TextKey = 'TextPowerPoint' | 'TextLevel' | 'TextLinkCount' | 'TextMonsterMaterials' | 'TextCounter'
  | 'TextPendulumLeft' | 'TextPendulumRight';
export interface StatusHudLabel {
  id: string;
  x: number;
  y: number;
  fontSize: number;
  opacity: number;
  parts: readonly Part[];
}
type Label = { node: THREE.Object3D; mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>; canvas: HTMLCanvasElement; texture: THREE.CanvasTexture; key: string };
// Decode once per atlas. Only UV variants need distinct Texture transforms.
type Atlas = { refs: number; ready: Promise<THREE.Texture>; views: Map<string, THREE.Texture> };
const atlases = new Map<string, Atlas>();
async function loadStatusAtlas(url: string) {
  const lease = await acquireResourceObjectURL(url);
  try {
    return await new Promise<THREE.Texture>((resolve, reject) => {
      new ResourceTextureLoader().load(lease.url, resolve, undefined, reject);
    });
  } finally { lease.release(); }
}
function bindStatusIcon(material: THREE.MeshBasicMaterial, url: string, uv = [0, 0, 1, 1]) {
  let atlas = atlases.get(url);
  if (!atlas) {
    const ready = loadStatusAtlas(url);
    atlas = { refs: 0, ready, views: new Map() };
    atlases.set(url, atlas);
    ready.catch(error => {
      if (atlases.get(url) === atlas) atlases.delete(url);
      console.warn('[SourceMonsterStatus] 图标加载失败', url, error);
    });
  }
  atlas.refs++;
  let released = false;
  void atlas.ready.then(source => {
    if (released) return;
    const key = uv.join(',');
    let texture = atlas.views.get(key);
    if (!texture) {
      texture = atlas.views.size ? source.clone() : source;
      texture.colorSpace = THREE.NoColorSpace;
      texture.offset.set(uv[0], uv[1]);
      texture.repeat.set(uv[2], uv[3]);
      atlas.views.set(key, texture);
    }
    material.map = texture;
    material.needsUpdate = true;
  }, () => {});
  return () => {
    if (released) return;
    released = true;
    material.map = null;
    if (--atlas.refs) return;
    if (atlases.get(url) === atlas) atlases.delete(url);
    if (atlas.views.size) {
      for (const texture of atlas.views.values()) texture.dispose();
      atlas.views.clear();
    } else void atlas.ready.then(texture => texture.dispose(), () => {});
  };
}
let fontReady: Promise<unknown> | undefined;
// Status models contain primitive display values. Compare values, not mutable
// NativeCard identities, so in-place query/counter updates remain visible.
function sameDisplay<T extends object>(a: T | null | undefined, b: T | null | undefined): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  for (const key in a) if (a[key] !== b[key]) return false;
  return true;
}
/** Original world-space TMP nodes; Pendulum uses the original SDF glyphs. */
export class SourceMonsterStatus {
  private releaseIcons: Array<() => void> = [];
  private paths = new Map<string, THREE.Object3D>();
  private labels = new Map<string, Label>();
  private domMode = false;
  private readonly hud = new Map<TextKey, { node: THREE.Object3D; parts: Part[] }>();
  private readonly clip = new THREE.Vector4();
  private readonly projected = new Map<TextKey, StatusHudLabel>();

  setDomMode(enabled: boolean) {
    if (this.domMode === enabled || this.disposed) return;
    this.domMode = enabled;
    this.projected.clear();
    for (const label of this.labels.values()) label.mesh.visible = !enabled;
    for (const label of this.pendulumLabels.values()) label.mesh.visible = !enabled;
    this.paint();
  }

  // Called after the main scene updates matrixWorld. Respect authored Timeline
  // visibility all the way up to the board, including scaled-out label groups.
  appendHud(out: StatusHudLabel[], camera: THREE.Camera, width: number, height: number, dpr: number) {
    if (!this.domMode || this.disposed) return;
    labels: for (const [key, { node, parts }] of this.hud) {
      for (let p: THREE.Object3D | null = node; p; p = p.parent) if (!p.visible) continue labels;
      const opacity: number = node.userData.sourceTextColor?.w ?? 1;
      if (opacity <= 0) continue;
      const m = node.matrixWorld.elements;
      const scale = Math.hypot(m[4], m[5], m[6]);
      if (scale < 0.001) continue;
      const pos = this.clip.set(m[12], m[13], m[14], 1)
        .applyMatrix4(camera.matrixWorldInverse).applyMatrix4(camera.projectionMatrix);
      if (pos.w <= 0 || Math.max(Math.abs(pos.x), Math.abs(pos.y), Math.abs(pos.z)) > pos.w) continue;
      const px = height * camera.projectionMatrix.elements[5] * scale / (2 * pos.w);
      const fontSize = Math.round(Math.max(12, Math.min(36, contract.labels[key].fontSize * .1 * px)));
      const x = Math.round((1 + pos.x / pos.w) * width * dpr / 2) / dpr;
      const y = Math.round((1 - pos.y / pos.w) * height * dpr / 2) / dpr;
      let row = this.projected.get(key);
      if (!row || row.x !== x || row.y !== y || row.fontSize !== fontSize || row.opacity !== opacity ||
          (row.parts !== parts && (parts.length !== row.parts.length ||
            parts.some((part, i) => !sameDisplay(part, row!.parts[i]))))) {
        row = { id: node.uuid, parts, fontSize, opacity, x, y };
        this.projected.set(key, row);
      }
      out.push(row);
    }
  }
  private pendulumLabels = new Map<string, SourcePendulumText>();
  private icons = new Map<string, THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>>();
  private sprites: Array<THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>> = [];
  private from = [0, 0];
  private to = [0, 0];
  private elapsed = 0.6;
  private shown = false;
  private disposed = false;
  private fontLoaded = false;
  private value: ReturnType<typeof sourceMonsterStatus> = null;
  private pendulum: ReturnType<typeof sourcePendulumStatus> = null;
  private counter: CardCounter | undefined;
  private counterIcons = new Map<string, THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>>();
  private dynamicIcons = new Map<string, THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>>();
  private lastAttribute = 0;
  private lastRace = 0;
  private infoHeld = false;
  private heldTween = { from: 1, to: 1, elapsed: .2 };
  constructor(private view: CardModelView, private effect: (kind: CardStatusEffect) => void = () => {}) {
    fontReady ??= loadResourceFont('MDSourceStatus', 'duel-ui/Fonts/AtkDef.ttf').then(font => document.fonts.add(font));
    void fontReady.then(() => { if (!this.disposed) { this.fontLoaded = true; this.paint(); } });
    for (const spec of contract.sprites) {
      if ([contract.labels.IconAttribute.path, contract.labels.IconType.path, contract.labels.MagicType.path].includes(spec.path)) continue;
      const marker = spec.path.startsWith(contract.labels.LinkMarkerRoot.path + '/');
      const material = new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false,
        ...(marker ? { depthTest: contract.linkMaterial.depthTest, premultipliedAlpha: contract.linkMaterial.premultipliedAlpha } : {}),
        toneMapped: false, side: THREE.DoubleSide, color: new THREE.Color(spec.color.r, spec.color.g, spec.color.b), opacity: spec.color.a });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(spec.size[0], spec.size[1]), material);
      mesh.renderOrder = 4000 + (marker ? contract.linkMaterial.sortingOrder : 0); this.path(spec.path).add(mesh); this.sprites.push(mesh);
      this.releaseIcons.push(bindStatusIcon(material, assetURL('duel-ui/') + spec.image, spec.uv));
    }
  }
  private path(path: string) {
    const cached = this.paths.get(path);
    if (cached) return cached;
    let target: THREE.Object3D | undefined = this.view.root;
    for (const name of path.split('/').slice(1)) target = target?.children.find(n => n.name === name);
    if (!target) throw Error('Missing original monster label ' + path);
    this.paths.set(path, target);
    return target;
  }
  private node(label: keyof typeof contract.labels) { return this.path(contract.labels[label].path); }
  setInfoHeld(value: boolean) {
    if (value === this.infoHeld) return;
    this.infoHeld = value; this.heldTween = { from: this.node('LinkMarkerRoot').scale.x, to: value ? 1.7 : 1, elapsed: 0 };
  }
  private dynamicIcon(key: string, node: 'IconAttribute' | 'IconType' | 'MagicType') {
    if (!this.dynamicIcons.has(key)) {
      const spec = contract.dynamicIcons[key as keyof typeof contract.dynamicIcons];
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(spec.size[0], spec.size[1]),
        new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
      mesh.renderOrder = 4000; this.node(node).add(mesh); this.dynamicIcons.set(key, mesh);
      this.releaseIcons.push(bindStatusIcon(mesh.material, assetURL('duel-ui/') + spec.image, spec.uv));
    }
    for (const [name, mesh] of this.dynamicIcons) if ((name.startsWith('attribute') ? 'IconAttribute' : name.startsWith('race') || name === 'typeNone' ? 'IconType' : 'MagicType') === node) mesh.visible = name === key;
  }
  set(card: NativeCard | undefined, origin?: Card, counter?: CardCounter) {
    const next = card ? sourceMonsterStatus(card, origin) : null;
    const pendulum = card ? sourcePendulumStatus(card, origin) : null;
    const spell = !!card?.code && card.location === 8 && !!((card.position ?? 0) & 5);
    const nextCounter = card && [4, 8].includes(card.location) && ((card.position ?? 0) & 5) && counter?.count ? counter : undefined;
    const repaint = !sameDisplay(this.value, next) || !sameDisplay(this.pendulum, pendulum) || !sameDisplay(this.counter, nextCounter);
    this.pendulum = pendulum;
    this.counter = nextCounter ? { ...nextCounter } : undefined;
    this.node('StatusLabelRoot').visible = !!next || !!this.pendulum || !!this.counter || (spell && this.infoHeld);
    this.node('CardCounter').visible = !!this.counter;
    this.node('CardCounter').rotation.y = card?.controller ? Math.PI : 0;
    this.node('CardPendulumBody').visible = !!this.pendulum;
    this.node('CardPendulumBody').rotation.y = card?.controller ? Math.PI : 0;
    this.node('PendulumLeft').visible = !!this.pendulum?.left;
    this.node('PendulumRight').visible = !!this.pendulum && !this.pendulum.left;
    if (!next) {
      for (const key of ['CardAttackBody', 'CardLevel', 'LinkCount', 'MonsterMaterialsRoot', 'LinkMarkerRoot', 'TunerIconRoot', 'CardAttribute', 'CardType', 'MagicTypeBase'] as const)
        this.node(key).visible = false;
      if (spell && this.infoHeld) {
        const info = sourceCardInfoIcons(card!, origin);
        this.node('CardAttribute').visible = true; this.node('CardAttribute').rotation.y = card!.controller ? Math.PI : 0;
        this.dynamicIcon(info.attribute, 'IconAttribute');
        this.node('MagicTypeBase').visible = !!info.spellIcon; this.node('MagicTypeBase').rotation.y = card!.controller ? Math.PI : 0;
        this.node('MagicTypeChange').visible = false;
        if (info.spellIcon) this.dynamicIcon(info.spellIcon, 'MagicType');
      }
      this.shown = false; this.value = null; if (repaint) this.paint(); return;
    }
    if (this.shown && next.attack !== this.to[0]) this.effect(next.attack > this.to[0] ? 'up' : 'down');
    for (const [changed, value, last] of [[next.attributeChanged, next.attribute, 'lastAttribute'], [next.raceChanged, next.race, 'lastRace']] as const) {
      if (changed && this[last] !== value) { this[last] = value; this.effect('change'); }
    }
    this.node('TunerIconRoot').visible = next.tuner;
    this.node('TunerIconOutline').visible = next.tunerChanged;
    this.node('IconAttributeChange').visible = next.attributeChanged;
    this.node('IconTypeChange').visible = next.raceChanged;
    this.node('CardAttribute').visible = this.infoHeld || next.attributeChanged;
    this.node('CardType').visible = this.infoHeld || next.raceChanged;
    this.node('MagicTypeBase').visible = false;
    for (const key of ['TunerIconRoot', 'CardAttribute', 'CardType'] as const) this.node(key).rotation.y = card!.controller ? Math.PI : 0;
    const info = sourceCardInfoIcons(card!, origin);
    this.dynamicIcon(info.attribute, 'IconAttribute');
    this.dynamicIcon(info.raceIcon, 'IconType');
    if (this.to[0] !== next.attack || this.to[1] !== next.defense) {
      this.from = this.shown ? this.numbers() : [next.attack, next.defense];
      this.to = [next.attack, next.defense]; this.elapsed = this.shown ? 0 : 0.6;
    }
    this.value = next; this.shown = true;
    // Unlike camera-facing text, direction markers follow the card's world yaw.
    // Our DefaultShow stays unrotated (the original non-closeup label profile).
    this.node('LinkMarkerRoot').rotation.set(0, 0, 0);
    this.node('LinkMarkerRoot').visible = next.link;
    for (const marker of contract.linkMarkers)
      this.node(marker.label as keyof typeof contract.labels).visible = next.link && !!(next.linkMarker & marker.bit);
    for (const key of ['CardAttackBody', 'CardLevel', 'LinkCount', 'MonsterMaterialsRoot'] as const) {
      const node = this.node(key);
      node.rotation.y = card!.controller ? Math.PI : 0;
      node.visible = key === 'CardAttackBody' || (key === 'CardLevel' ? !next.link : key === 'LinkCount' ? next.link : next.xyz);
    }
    // Pose/visibility writes above intentionally remain live: card Timeline
    // sampling can restore those nodes between frames. Text only changes with
    // display data, the number tween below, or the font-ready callback.
    if (repaint) this.paint();
  }
  private numbers() {
    const t = 1 - (1 - Math.min(1, this.elapsed / 0.6)) ** 2;
    return this.to.map((v, i) => Math.round(this.from[i] + (v - this.from[i]) * t));
  }
  update(dt: number) {
    if (this.shown && this.elapsed < 0.6) { this.elapsed += dt; this.paint(); }
    if (this.heldTween.elapsed < .2) {
      this.heldTween.elapsed += dt; const t = Math.min(1, this.heldTween.elapsed / .2), ease = t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
      this.node('LinkMarkerRoot').scale.setScalar(this.heldTween.from + (this.heldTween.to - this.heldTween.from) * ease);
    }
  }
  private text(key: 'TextPowerPoint' | 'TextLevel' | 'TextLinkCount' | 'TextMonsterMaterials' | 'TextCounter', parts: Part[]) {
    if (this.domMode) {
      this.hud.set(key, { node: this.node(key), parts });
      return;
    }
    let label = this.labels.get(key);
    if (!label) {
      const spec = contract.labels[key], node = this.node(key), canvas = document.createElement('canvas');
      canvas.width = spec.size.x * 128; canvas.height = spec.size.y * 128;
      const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.NoColorSpace;
      const material = new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthTest: false,
        depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(spec.size.x, spec.size.y), material);
      mesh.renderOrder = 4001; node.add(mesh);
      node.userData.cinematicText = { texture, material, geometry: mesh.geometry };
      label = { node, mesh, canvas, texture, key: '' }; this.labels.set(key, label);
    }
    const signature = JSON.stringify([parts, this.fontLoaded]);
    if (signature === label.key) return;
    label.key = signature;
    const ctx = label.canvas.getContext('2d')!, fontSize = contract.labels[key].fontSize * 0.1 * 128;
    ctx.clearRect(0, 0, label.canvas.width, label.canvas.height);
    const font = (p: Part) => `${fontSize * (p.scale ?? 1)}px MDSourceStatus, sans-serif`;
    const widths = parts.map(p => { ctx.font = font(p); return ctx.measureText(p.text).width; });
    const width = widths.reduce((a, b) => a + b, 0), fit = Math.min(1, label.canvas.width / width);
    ctx.save(); ctx.translate(key === 'TextCounter' ? 0 : (label.canvas.width - width * fit) / 2, label.canvas.height / 2); ctx.scale(fit, 1);
    ctx.textBaseline = 'middle'; ctx.lineWidth = 5; ctx.strokeStyle = '#000';
    let x = 0;
    parts.forEach((p, i) => { ctx.font = font(p); ctx.fillStyle = p.color; ctx.strokeText(p.text, x, 0); ctx.fillText(p.text, x, 0); x += widths[i]; });
    ctx.restore(); label.texture.needsUpdate = true;
  }
  private icon(kind: 'typeRank' | 'typeLevel') {
    if (this.icons.has(kind)) return;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.64, 0.64), new THREE.MeshBasicMaterial({ transparent: true,
      depthTest: false, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
    mesh.renderOrder = 4000; this.node('IconLevel').add(mesh); this.icons.set(kind, mesh);
    this.releaseIcons.push(bindStatusIcon(mesh.material, assetURL('duel-ui/') + ui.selectionIcons[kind]));
  }
  private paint() {
    this.hud.clear();
    if (this.counter) {
      this.text('TextCounter', [{ text: String(this.counter.count), color: '#ffffff' }]);
      const key = String(this.counter.type) in contract.counterIcons ? String(this.counter.type) : 'normal';
      if (!this.counterIcons.has(key)) {
        const spec = contract.counterIcons[key as keyof typeof contract.counterIcons];
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(spec.size[0], spec.size[1]),
          new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false,
            toneMapped: false, side: THREE.DoubleSide }));
        mesh.renderOrder = 4000; this.node('IconCounter').add(mesh); this.counterIcons.set(key, mesh);
        this.releaseIcons.push(bindStatusIcon(mesh.material, assetURL('duel-ui/') + spec.image, spec.uv));
      }
      for (const [id, mesh] of this.counterIcons) mesh.visible = id === key;
    }
    if (this.pendulum) {
      const key = this.pendulum.left ? 'TextPendulumLeft' : 'TextPendulumRight';
      if (this.domMode) {
        this.hud.set(key, { node: this.node(key), parts: [{ text: String(this.pendulum.value), color: this.pendulum.color }] });
        return;
      }
      let label = this.pendulumLabels.get(key);
      if (!label) { label = new SourcePendulumText(this.node(key)); this.pendulumLabels.set(key, label); }
      label.set(this.pendulum.value, this.pendulum.color);
      return;
    }
    const s = this.value; if (!s) return;
    const [atk, def] = this.numbers();
    const parts: Part[] = [{ text: String(atk), color: s.attackColor, scale: s.attackScale }];
    if (!s.link) parts.push({ text: '/', color: '#ffffff' }, { text: String(def), color: s.defenseColor, scale: s.defenseScale });
    this.text('TextPowerPoint', parts);
    this.text(s.link ? 'TextLinkCount' : 'TextLevel', [{ text: String(s.level), color: s.levelColor }]);
    if (s.xyz) this.text('TextMonsterMaterials', [{ text: String(s.materials), color: '#ffffff' }]);
    if (!s.link) this.icon(s.xyz ? 'typeRank' : 'typeLevel');
    for (const [key, mesh] of this.icons) mesh.visible = !s.link && key === (s.xyz ? 'typeRank' : 'typeLevel');
  }
  inspect() { if (this.pendulum) return { pendulum: true, ...this.pendulum,
    rotation: this.node('CardPendulumBody').rotation.y, counter: this.counter,
    fontLoaded: this.pendulumLabels.get(this.pendulum.left ? 'TextPendulumLeft' : 'TextPendulumRight')?.ready ?? false };
    return this.shown || this.counter ? { ...this.value, counter: this.counter,
    counterRotation: this.node('CardCounter').rotation.y, displayed: this.numbers(), fontLoaded: this.fontLoaded,
    target: [...this.to], tweenElapsed: this.elapsed,
    tunerVisible: this.node('TunerIconRoot').visible, tunerOutline: this.node('TunerIconOutline').visible,
    attributeVisible: this.node('CardAttribute').visible, raceVisible: this.node('CardType').visible,
    markers: this.value?.link ? contract.linkMarkers.filter(m => this.node(m.label as keyof typeof contract.labels).visible)
      .map(m => ({ direction: m.direction, position: this.node(m.label as keyof typeof contract.labels).getWorldPosition(new THREE.Vector3()).toArray() })) : [],
  } : null; }
  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    for (const release of this.releaseIcons) release();
    this.releaseIcons.length = 0;
    this.node('StatusLabelRoot').visible = false;
    for (const mesh of this.dynamicIcons.values()) { mesh.removeFromParent(); mesh.geometry.dispose(); mesh.material.dispose(); }
    for (const mesh of this.counterIcons.values()) { mesh.removeFromParent(); mesh.geometry.dispose(); mesh.material.dispose(); }
    for (const label of this.pendulumLabels.values()) label.dispose();
    for (const mesh of this.icons.values()) { mesh.removeFromParent(); mesh.geometry.dispose(); mesh.material.dispose(); }
    for (const mesh of this.sprites) { mesh.removeFromParent(); mesh.geometry.dispose(); mesh.material.dispose(); }
    for (const label of this.labels.values()) {
      label.mesh.removeFromParent(); label.mesh.geometry.dispose(); label.mesh.material.dispose(); label.texture.dispose();
      delete label.node.userData.cinematicText;
    }
    this.hud.clear();
    this.projected.clear();
    this.paths.clear();
  }
}
import { loadResourceFont } from '../resources/ResourceMedia';
