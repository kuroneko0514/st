import { canMutateTextureAnisotropy, canReuploadTexture } from '../resources/TextureBacking';
import { assetURL } from '../resources/ResourceConfig';
import * as THREE from 'three';
import { cardTextureInUse, CardModelLibrary, CardModelView, trackCardTexture } from './CardModelLibrary';
import { showsCardFront } from './DuelCardRuntime';
import type { DuelCardInput, DuelCardRuntime, DuelCardView } from './DuelCardRuntime';
import type { SourceGraveSceneInputs } from '../renderer/SourceGraveMaterial';
import { SourceCardAction, type SourceCardActionKind, type SourceBattleAction } from './SourceCardAction';
import { SourceHandInteraction } from './SourceHandInteraction';
import { SourceHandShuffle } from './SourceHandShuffle';
import { SourceDeckPiles } from './SourceDeckPiles';
import type { RenderQualityPreset } from '../duel/DuelPreferences';
import { SourceMonsterStatus, type StatusHudLabel } from '../renderer/SourceMonsterStatus';
import { SourceCardCloseups } from './SourceCardCloseups';
import { SourceXyzPresentation } from './SourceXyzPresentation';
import { SourceCardBreakRelease } from './SourceCardBreakRelease';
import { SourceCardToken } from './SourceCardToken';
import { SourceCardMaterialPresentation } from './SourceCardMaterialPresentation';
import { SourceCardDisquiet } from './SourceCardDisquiet';
import { SourceCardPosition } from './SourceCardPosition';
import { SourceCardLandShake } from './SourceCardLandShake';
import { SourceCardStatusEffects } from './SourceCardStatusEffects';
import { SourceCardFinish3D } from './SourceCardFinish3D';
import { SourceCardProtectors } from './SourceCardProtectors';
import { SourceFieldInfoModel, type SourceFieldInfo } from './SourceFieldInfoModel';
import { addressKey, type NativeCard, type NativeState } from '../duel/NativeDuelClient';
import { nativeCardRecords, type CardCounter } from '../duel/SourceCardHints';
import type { Card } from '../deck/DeckEditorModel';
import { isIncompleteFaceRequest } from '../duel/NativeCardFaces';
import {
  sourceCardPosition,
  sourceCardRotation,
  sourceCardFan,
  sourceCardEuler,
  sourceCardPath,
  sampleSourceCardPath,
  sourceCardEase,
  sourceCardCubicOut,
  sourceCardCubicIn,
  sourceCardCastsShadow,
  sourceCardMotionContract as contract,
} from './SourceCardMotion';

/** Return a complete card face URL. Art-only images are not complete card faces. */
type FaceScale = 0.25 | 0.5 | 1;
type FocusCard = Pick<DuelCardInput, 'id' | 'code' | 'controller' | 'location'>;
type FacePolicy = Record<'hand' | 'focus' | 'field' | 'remote', FaceScale>;
const facePolicies: Record<RenderQualityPreset, FacePolicy> = {
  high: { hand: 1, focus: 1, field: 1, remote: 1 },
  balanced: { hand: 1, focus: 1, field: 1, remote: 1 },
  performance: { hand: 1, focus: 1, field: 1, remote: .5 },
  low: { hand: 1, focus: 1, field: 1, remote: .5 },
  potato: { hand: 1, focus: 1, field: .5, remote: .5 },
};
const crowdedHand: FacePolicy = { ...facePolicies.potato, hand: .5 };
const faceBudgetMiB = { high: 160, balanced: 112, performance: 72, low: 64, potato: 44 };
export type CardFaceResolver = (card: DuelCardInput, targetScale?: FaceScale) => string | null | Promise<string | null>;
type RuntimeAction = SourceCardAction & {
  refreshFace?: () => void;
  ownsFace?: () => boolean;
};
type Move = DuelCardView['moves'][number];
interface Pose {
  p: THREE.Vector3;
  q: THREE.Quaternion;
  s: THREE.Vector3;
}
interface Flight {
  move: Move;
  card: DuelCardInput;
  from: DuelCardInput;
  elapsed: number;
  count: number;
  target: THREE.Vector3;
  path: THREE.Vector3[];
  duration: number;
  model: CardModelView | null;
  dummy: CardModelView | null;
  sourceTexture: THREE.Texture | null;
  poses: Map<string, Pose>;
  phase: Move['phase'];
  summon?: { position: THREE.Vector3; rotation: THREE.Quaternion; heavy: boolean };
}
const _flightVecA = new THREE.Vector3();
const _flightMidVec = new THREE.Vector3();
const _flightZeroVec = new THREE.Vector3(0, 0, 0);
const _flightIdentityQuat = new THREE.Quaternion();
const _flightEuler = new THREE.Euler(0, 0, 0, 'YXZ');
const ordinary = (card: DuelCardInput) => [2, 4, 8].includes(card.location) && !card.temporary;
const visible = (object: THREE.Object3D) => {
  for (let node: THREE.Object3D | null = object; node; node = node.parent) if (!node.visible) return false;
  return true;
};

/** Visual consumer of the same owner-bound Move callbacks as the Grave effects.
 * It never emits callbacks or infers moves from count differences. Coordinates
 * remain in the source board frame; DuelScene owns the single X reflection. */
export class CardModelRuntime {
  private anisotropy = 16;
  get animating() {
    return !!(this.flights.size || this.actions.size || this.shuffles.size || this.landShakes.length || this.state.moves.length);
  }
  private faceViewer = 0;
  private quality: RenderQualityPreset = 'high';
  private overrideScale?: FaceScale;
  private focusId: string | null = null;
  private candidate: FocusCard | null = null;
  private selectedFace: FocusCard | null = null;
  private focusAt = 0;
  private shortViewport = false;
  private handSize = 0;
  /** Collect lightweight gameplay cards and card-bound visuals (both sides'
   * field/hand cards, active flights/actions, and card overlays) for the native-
   * resolution foreground pass, leaving heavy 3D board/graves/decks in layer 0. */
  appendForegroundObjects(roots: THREE.Object3D[]) {
    for (const [id, view] of this.normal) {
      const card = this.cardsById.get(id);
      if (!card || card.temporary || ![2, 4, 8].includes(card.location)) continue;
      roots.push(view.group);
    }
    for (const flight of this.flights?.values() ?? []) {
      if (flight.model) roots.push(flight.model.group);
      if (flight.dummy) roots.push(flight.dummy.group);
    }
    for (const action of this.actions?.values() ?? []) {
      if (action.temporary) roots.push(action.view.group);
    }
    if (this.xyz?.renderObjects?.length) roots.push(...this.xyz.renderObjects);
    if (this.breakRelease?.renderObjects?.length) roots.push(...this.breakRelease.renderObjects);
    if (this.tokens?.renderObjects?.length) roots.push(...this.tokens.renderObjects);
    if (this.materials?.renderObjects?.length) roots.push(...this.materials.renderObjects);
    if (this.fieldInfo?.renderObjects?.length) roots.push(...this.fieldInfo.renderObjects);
  }
  appendForegroundHands(roots: THREE.Object3D[]) {
    this.appendForegroundObjects(roots);
  }
  selectingZones = false;
  private hudEnabled = true;
  enableHud(enabled: boolean) {
    this.hudEnabled = enabled;
    for (const label of this.statusLabels.values()) label.setDomMode(this.domStatus);
  }
  appendStatusHud(out: StatusHudLabel[], width: number, height: number, dpr: number) {
    if (!this.domStatus) return;
    for (const [id, label] of this.statusLabels) {
      const card = this.cardsById.get(id);
      if (!card || !showsCardFront(card, this.faceViewer) || this.actions.has(id)) continue;
      label.appendHud(out, this.camera, width, height, dpr);
    }
  }
  setHandViewport(width: number, height: number) {
    this.shortViewport = height <= 480 && width > height;
  }
  private detachHand(id: string) {
    if (this.previous.get(id)?.location === 2) this.normal.get(id)?.node('Pivot').scale.setScalar(1);
    this.hand.detach(id);
  }
  private applyHandReadability() {
    // The native hand tween writes a fresh pivot/offset each frame. Adjust the
    // same nodes used by raycasting, never the CSS canvas or drag coordinates.
    const layout = this.hand.layout;
    const enhance = (this.shortViewport || this.economy) && !this.selectingZones && !layout.isDragging;
    const focus = this.candidate?.location === 2 && this.candidate.controller === this.faceViewer ? this.candidate : null;
    const selected = focus && this.cardsById.get(focus.id);
    const spread = enhance && selected && this.handSize >= 7;
    for (const [id, view] of this.normal) {
      const card = this.cardsById.get(id);
      if (card?.location !== 2 || this.actions.has(id) || this.shuffles.has(id)) continue;
      const pivot = view.node('Pivot');
      if (!enhance || card.controller !== this.faceViewer) {
        pivot.scale.setScalar(1);
        continue;
      }
      const focused = selected?.id === id;
      pivot.scale.setScalar(focused ? 1.09 : 1.035);
      const rotation = view.node('Offset').rotation;
      rotation.z *= focused ? .55 : .88;
      if (focused) {
        rotation.y *= .65;
        pivot.position.y += .24;
      } else if (spread && selected) {
        const distance = card.sequence - selected.sequence;
        pivot.position.x += Math.sign(distance) * (card.controller ? -1 : 1) * .48 / Math.max(1, Math.abs(distance));
      }
    }
  }
  get facePolicy(): FacePolicy {
    const override = this.overrideScale;
    return override ? { hand: override, focus: override, field: override, remote: override }
      : this.quality === 'potato' && this.handSize > 8 ? crowdedHand
      : facePolicies[this.quality ?? 'high'];
  }
  private faceScale(card: DuelCardInput): FaceScale {
    const policy = this.facePolicy;
    if (card.id === this.focusId) return policy.focus;
    if (card.location === 4 || card.location === 8) return policy.field;
    if (card.controller !== this.faceViewer) return policy.remote;
    return card.location === 2 ? policy.hand : policy.remote;
  }
  private liveFocus(identity: FocusCard) {
    const card = this.cardsById.get(identity.id);
    return card && card.code === identity.code && card.controller === identity.controller &&
      card.location === identity.location && showsCardFront(card, this.faceViewer) ? card : null;
  }
  hoverFace(card: DuelCardInput | null) {
    this.setFaceFocus(card ?? (this.selectedFace && this.liveFocus(this.selectedFace)), performance.now(), false);
  }
  setFaceFocus(card: DuelCardInput | null, now = performance.now(), select = true) {
    const next = card && showsCardFront(card, this.faceViewer) ? card : null;
    if (select) this.selectedFace = next && { id: next.id, code: next.code, controller: next.controller, location: next.location };
    if (next?.id === this.candidate?.id && next?.code === this.candidate?.code &&
        next?.location === this.candidate?.location && next?.controller === this.candidate?.controller) return;
    this.candidate = next && { id: next.id, code: next.code, controller: next.controller, location: next.location };
    this.focusAt = now + 150;
    if (this.focusId) {
      const previous = this.cardsById.get(this.focusId);
      this.focusId = null;
      if (this.loaded && previous) this.syncFaces(previous);
    }
  }
  private updateFocus(now: number) {
    if (!this.candidate || this.focusId || now < this.focusAt) return;
    const card = this.liveFocus(this.candidate);
    if (!card) {
      this.candidate = null;
      return;
    }
    this.focusId = card.id;
    this.syncFaces(card);
  }
  get domStatus() { return this.hudEnabled && this.economy; }
  private get economy() { return this.quality === 'performance' || this.quality === 'low' || this.quality === 'potato'; }
  setQuality(quality: RenderQualityPreset, refresh = true, override?: FaceScale) {
    const changed = this.quality !== quality || this.overrideScale !== override;
    this.quality = quality;
    this.overrideScale = override;
    if (this.finishes) this.finishes.enabled = quality !== 'potato';
    if (changed) {
      for (const label of this.statusLabels?.values() ?? []) label.setDomMode(this.domStatus);
      this.textureSweepDelay = 0;
      if (refresh && this.loaded) this.refreshFaces();
    }
    this.anisotropy = quality === 'high' ? 16 : 8;
    for (const texture of this.ownedTextures.values()) {
      if (texture.anisotropy === this.anisotropy || canMutateTextureAnisotropy?.(texture) === false) continue;
      texture.anisotropy = this.anisotropy;
      texture.needsUpdate = true;
    }
  }
  refreshFaces() {
    this.faceEpoch++;
    if (!this.loaded) return;
    this.syncFaces();
    this.actions?.forEach(action => action.refreshFace?.());
  }
  readonly group = new THREE.Group();
  private initialization?: Promise<void>;
  get ready(): Promise<void> {
    return this.initialization ??= this.initialize();
  }
  retryInitialization(): Promise<void> {
    return this.ready;
  }
  readonly decks: SourceDeckPiles;
  readonly closeups: SourceCardCloseups;
  readonly xyz: SourceXyzPresentation;
  readonly breakRelease: SourceCardBreakRelease;
  readonly tokens: SourceCardToken;
  readonly materials: SourceCardMaterialPresentation;
  readonly disquiet: SourceCardDisquiet;
  readonly position: SourceCardPosition;
  readonly statusEffects: SourceCardStatusEffects;
  readonly finishes: SourceCardFinish3D;
  readonly protectors: SourceCardProtectors;
  async setProtector(side: 0 | 1, id: number) {
    try {
      if (!await this.protectors.select(side, id)) return false;
      this.applyProtectors();
      return true;
    } finally { this.protectors.releaseUnused(); }
  }
  private applyProtectors() {
    for (const [id, view] of this.normal) {
      const card = this.state.cards.find(card => card.id === id);
      if (card) this.protectors.apply(view, card.controller);
    }
    for (const flight of this.flights.values()) {
      if (flight.model) this.protectors.apply(flight.model, flight.card.controller);
      if (flight.dummy) this.protectors.apply(flight.dummy, flight.from.controller);
    }
    for (const action of this.actions.values()) this.protectors.apply(action.view, action.card.controller);
    for (const side of [0, 1] as const) this.decks.setProtector(side, view => this.protectors.apply(view, side, false));
  }
  private fieldInfo?: SourceFieldInfoModel;
  private infoHeld = false;
  setInfoHeld(value: boolean) {
    if (this.infoHeld !== value) { this.infoHeld = value; this.statusDirty = true; }
    this.fieldInfo?.setHeld(value);
  }
  setFieldInfo(info: SourceFieldInfo[], counts: Record<string, number>[], viewer = 0) {
    this.fieldInfo ??= new SourceFieldInfoModel(this.group);
    this.fieldInfo.set(info, counts, viewer); this.fieldInfo.setHeld(this.infoHeld);
  }
  private landShakes: SourceCardLandShake[] = [];
  setDisquietState(state: NativeState, viewer = state.sourceEventViewer ?? 0) {
    if (this.faceViewer !== viewer) {
      this.faceViewer = viewer;
      this.handSize = this.state.cards.filter(c => c.location === 2 && c.controller === viewer && !c.temporary).length;
      this.selectedFace = this.candidate = this.focusId = null;
      for (const flight of this.flights.values()) {
        if (!showsCardFront(flight.from, viewer)) flight.sourceTexture = null;
      }
      if (this.loaded) this.syncFaces();
    }
    this.disquiet.setState(state, viewer);
    if (this.loaded) this.disquiet.sync(this.state.cards, this.normal);
  }
  private normal = new Map<string, CardModelView>();
  private statusLabels = new Map<string, SourceMonsterStatus>();
  private statusCards: NativeCard[] = [];
  private statusCatalog: ReadonlyMap<number, Card> = new Map();
  private counters = new Map<string, CardCounter[]>();
  private cardsById = new Map<string, DuelCardInput>();
  private statusCardMap = new Map<string, NativeCard>();
  private statusDirty = true;
  private lastCloseupsEnabled: boolean | undefined;
  private handSyncedRevision = -1;
  private handSyncedFov = -1;
  private transformDirty = true;
  private unknownFrontMaterial: THREE.ShaderMaterial | null = null;
  private rebuildStatusCardMap(cards: NativeCard[]) {
    this.statusCardMap.clear();
    for (const c of cards) {
      if (![4, 8].includes(c.location)) continue;
      const key = `${c.controller}:${c.location}:${c.sequence}`;
      if (!this.statusCardMap.has(key)) this.statusCardMap.set(key, c);
    }
  }
  private createUnknownFrontMaterial(): THREE.ShaderMaterial {
    return this.library.material(this.library.document.front_material!, this.inputs(), true) as THREE.ShaderMaterial;
  }
  private getUnknownFrontMaterial(): THREE.ShaderMaterial {
    if (!this.unknownFrontMaterial) {
      const mat = this.createUnknownFrontMaterial();
      mat.addEventListener('dispose', () => {
        if (this.unknownFrontMaterial === mat) this.unknownFrontMaterial = null;
      });
      this.unknownFrontMaterial = mat;
    }
    return this.unknownFrontMaterial;
  }
  private loadCachedTexture(url: string): Promise<THREE.Texture> {
    let pending = this.textures.get(url);
    if (pending) this.textureOrder.set(url, ++this.textureClock);
    if (!pending) {
      pending = this.library.io.texture(url, false).then(texture => {
        if (canReuploadTexture?.(texture) === false) return texture;
        if (canMutateTextureAnisotropy?.(texture) !== false) {
          texture.colorSpace = THREE.NoColorSpace;
          texture.flipY = false;
          texture.generateMipmaps = true;
          texture.wrapS = texture.wrapT = THREE.ClampToEdgeWrapping;
          texture.minFilter = THREE.LinearMipmapLinearFilter;
          texture.magFilter = THREE.LinearFilter;
          if (this.anisotropy === 16) texture.anisotropy = 16;
          else texture.anisotropy = this.anisotropy;
          texture.needsUpdate = true;
        }
        if (this.disposed) texture.dispose();
        else {
          trackCardTexture(texture);
          this.faceSizes.set(texture, this.textureBytes(texture));
          this.ownedTextures.set(url, texture);
          this.textureSweepDelay = 0;
        }
        return texture;
      });
      this.textures.set(url, pending);
      this.textureOrder.set(url, ++this.textureClock);
      void pending.catch(() => {
        if (this.textures.get(url) === pending) {
          this.textures.delete(url);
          this.textureOrder.delete(url);
        }
        if (!this.disposed) console.warn('[DuelCards] E_FACE_CACHE');
      });
    }
    return pending;
  }
  setCounterState(state: NativeState, viewer = state.sourceEventViewer ?? 0) {
    this.counters = new Map([...nativeCardRecords(state, this.statusCatalog, viewer)].map(([key, record]) => [key, record.counters]));
    this.statusDirty = true;
  }
  setStatusCards(cards: NativeCard[]) { this.statusCards = cards; this.rebuildStatusCardMap(cards); this.statusDirty = true; if (this.loaded) this.syncStatus(0); }
  setStatusCatalog(catalog: ReadonlyMap<number, Card>) { this.statusCatalog = catalog; this.statusDirty = true; }
  readonly hand = new SourceHandInteraction();
  presentationCards() { return this.state.cards; }
  presentationInputs() { return this.inputs(); }
  presentationCamera() { return this.camera; }
  presentationMaterial(code: number, sharedUnknown = true) {
    const origin = this.statusCatalog.get(code);
    if (origin) return this.finishes.material(origin);
    return sharedUnknown ? this.getUnknownFrontMaterial() : this.createUnknownFrontMaterial();
  }
  presentationBack(id: string) {
    return this.normal.get(id)?.meshes.find(mesh => mesh.name === 'CardModel_back__card')?.material;
  }
  interactionAnchor(id: string, highlight = false) {
    const view = this.actions.has(id) ? undefined : this.normal.get(id);
    return highlight ? view?.node('Effects') : view?.root;
  }
  interactionCards() {
    return this.state.cards.filter(c => this.normal.has(c.id) && !this.actions.has(c.id));
  }
  private actions = new Map<string, RuntimeAction>();
  private shuffles = new Map<string, SourceHandShuffle>();
  private flights = new Map<string, Flight>();
  private previous = new Map<string, DuelCardInput>();
  private state: DuelCardView;
  private unsubscribe: () => void;
  private loaded = false;
  private disposed = false;
  private fault: string | null = null;
  private resolver: CardFaceResolver | null = null;
  private faceEpoch = 0;
  private faces = new Map<string, { key: string; code: number; viewer: number; texture: THREE.Texture | null }>();
  private textures = new Map<string, Promise<THREE.Texture>>();
  private ownedTextures = new Map<string, THREE.Texture>();
  private textureOrder = new Map<string, number>();
  private textureClock = 0;
  // Bitmap dimensions can become zero on upload. Keep the pre-upload estimate.
  private faceSizes = new WeakMap<THREE.Texture, number>();
  private textureBytes(texture: THREE.Texture) {
    const image = texture.image as { width?: number; height?: number } | null;
    return this.faceSizes.get(texture) ?? Math.ceil((image?.width || 724) * (image?.height || 1054) * 4 * 4 / 3);
  }
  private textureSweepDelay = 0;
  private trimFaceTextures(delta: number) {
    this.textureSweepDelay -= delta;
    if (this.textureSweepDelay > 0) return;
    this.textureSweepDelay = 0.5;
    const budget = faceBudgetMiB[this.quality] * 1024 ** 2;
    const fullSize = (texture: THREE.Texture) => this.textureBytes(texture) >= 724 * 1054 * 4;
    const limitFull = this.economy && this.overrideScale !== 1;
    let bytes = 0, full = 0;
    for (const texture of this.ownedTextures.values()) {
      bytes += this.textureBytes(texture);
      if (fullSize(texture)) full++;
    }
    const active = new Set<THREE.Texture>();
    for (const face of this.faces.values()) if (face.texture) active.add(face.texture);
    for (const flight of this.flights.values()) if (flight.sourceTexture) active.add(flight.sourceTexture);
    // Count distinct live prints, not hand slots (duplicates share one GPU upload).
    let maxFull = limitFull ? 0 : Infinity;
    if (limitFull) for (const texture of active) if (fullSize(texture)) maxFull++;
    if (this.ownedTextures.size <= 128 && bytes <= budget && full <= maxFull && !this.finishes.needsNameTrim) return;
    // Cinematics and token/material effects may still use a face after its card
    // left membership. Check bound samplers in the scene as well as card IDs.
    let scene: THREE.Object3D = this.group;
    while (scene.parent) scene = scene.parent;
    scene.traverse(object => {
      const material = (object as THREE.Mesh).material;
      if (!material) return;
      for (const shader of Array.isArray(material) ? material : [material])
        for (const uniform of Object.values((shader as THREE.ShaderMaterial).uniforms ?? {}))
          if (uniform.value?.isTexture) active.add(uniform.value);
    });
    this.finishes.trimNames(active);
    const unused = [...this.ownedTextures].filter(([, texture]) => !active.has(texture) && !cardTextureInUse(texture))
      .sort(([a, x], [b, y]) => (limitFull && Number(fullSize(y)) - Number(fullSize(x))) ||
        this.textureOrder.get(a)! - this.textureOrder.get(b)!);
    for (const [url, texture] of unused) {
      const hd = fullSize(texture);
      if (this.ownedTextures.size <= 128 && bytes <= budget && (!hd || full <= maxFull)) continue;
      bytes -= this.textureBytes(texture);
      if (hd) full--;
      this.textures.delete(url);
      this.textureOrder.delete(url);
      this.ownedTextures.delete(url);
      texture.dispose();
    }
  }
  private summonOrigins = new Map<string, NonNullable<Flight['summon']>>();
  readonly shaderLibraries: CardModelLibrary[] = [];
  warmupObjects(): THREE.Object3D[] {
    return [...this.protectors.warmupObjects(), ...this.finishes.warmupObjects()];
  }
  prepareSummonOrigin(card: DuelCardInput, position: THREE.Vector3, rotation: THREE.Quaternion, heavy: boolean) {
    this.summonOrigins.set(`${card.controller}/${card.sequence}`, {
      position: position.clone(),
      rotation: rotation.clone(),
      heavy,
    });
  }
  clearSummonOrigins() {
    this.summonOrigins.clear();
  }

  constructor(
    cards: DuelCardRuntime,
    parent: THREE.Object3D,
    private camera: THREE.PerspectiveCamera,
    private inputs: () => SourceGraveSceneInputs,
    readonly library: CardModelLibrary,
  ) {
    this.shaderLibraries.push(library);
    const presentationLibrary = (...args: ConstructorParameters<typeof CardModelLibrary>) => {
      const result = new CardModelLibrary(...args);
      this.shaderLibraries.push(result);
      return result;
    };
    this.group.name = 'SourceDuelCards';
    this.closeups = new SourceCardCloseups(library);
    this.protectors = new SourceCardProtectors(inputs, path =>
      library.io.texture(assetURL('protectors/' + path.slice('bundled/protectors/'.length)), true));
    this.finishes = new SourceCardFinish3D(presentationLibrary(library.base.replace(/\/cards$/, '/card-finish'), library.io, 0, 'materials.json'), library, inputs);
    this.statusEffects = new SourceCardStatusEffects(presentationLibrary(library.base.replace(/\/cards$/, '/card-status'), library.io, 3, 'card-status.json.gz'), inputs);
    this.position = new SourceCardPosition(presentationLibrary(library.base, library.io, 1, 'position.json.gz'), inputs);
    this.disquiet = new SourceCardDisquiet(
      presentationLibrary(library.base.replace(/\/cards$/, '/duel-presentation'), library.io, 1, 'disquiet.json.gz'),
      inputs,
    );
    this.xyz = new SourceXyzPresentation(
      presentationLibrary(library.base.replace(/\/cards$/, '/xyz'), library.io, 3, 'xyz.json.gz'),
      this.group, inputs,
    );
    this.shaderLibraries.push(this.xyz.inLibrary);
    this.breakRelease = new SourceCardBreakRelease(
      presentationLibrary(library.base.replace(/\/cards$/, '/card-break-release'), library.io, 7, 'break-release.json.gz'),
      this.group, inputs,
    );
    this.tokens = new SourceCardToken(
      presentationLibrary(library.base.replace(/\/cards$/, '/card-token'), library.io, 2, 'card-token.json.gz'),
      this.group, inputs,
    );
    this.materials = new SourceCardMaterialPresentation(
      presentationLibrary(library.base.replace(/\/cards$/, '/card-material'), library.io, 5, 'card-material.json.gz'),
      this.group, inputs,
    );
    this.decks = new SourceDeckPiles(
      this.group,
      inputs,
      presentationLibrary(library.base.replace(/\/cards$/, '/duel-presentation'), library.io, 1, 'decks.json.gz'),
      card => this.presentationMaterial(card.code, false),
    );
    parent.add(this.group);
    this.state = cards.inspect();
    this.cardsById = new Map(this.state.cards.map(c => [c.id, c]));
    this.unsubscribe = cards.subscribe(state => {
      this.state = state;
      if (this.loaded) this.sync();
    });
  }
  private async initialize(): Promise<void> {
    if (this.disposed) throw Error('Card model runtime disposed');
    const results = await Promise.allSettled([this.library.load(), this.decks.ready, this.xyz.ready, this.disquiet.ready, this.position.ready,
      this.breakRelease.ready, this.tokens.ready, this.materials.ready, this.statusEffects.ready, this.finishes.ready, this.protectors.ready]);
    try {
      const failure = results.find(result => result.status === 'rejected');
      if (failure?.status === 'rejected') throw failure.reason;
      if (this.disposed) throw Error('Card model runtime disposed during initialization');
      this.applyProtectors();
      this.sync();
      this.fault = null;
      this.loaded = true;
      console.info('[DuelCards] Source card models and 12 pile Timelines ready');
    } catch (error) {
      this.initialization = undefined;
      if (!this.disposed) {
        this.fault = String(error);
        console.error('[DuelCards] E_MODEL_LOAD');
      }
      throw error;
    }
  }
  setFaceResolver(resolver: CardFaceResolver | null): void {
    this.resolver = resolver;
    this.faces.clear();
    this.selectedFace = this.candidate = this.focusId = null;
    this.refreshFaces();
  }
  /** Pick committed ordinary cards only; moving models and hidden data never become UI commands. */
  pick(raycaster: THREE.Raycaster): DuelCardInput | null {
    if (this.disposed || !this.loaded) return null;
    let closest = Infinity;
    let picked: DuelCardInput | null = null;
    this.group.updateWorldMatrix(true, true);
    for (const [id, model] of this.normal) {
      if (!visible(model.group)) continue;
      const hit = raycaster.intersectObjects(model.meshes.filter(visible), false)[0];
      if (hit && hit.distance < closest) {
        const card = this.state.cards.find(card => card.id === id);
        if (card) {
          closest = hit.distance;
          picked = { ...card };
        }
      }
    }
    return picked;
  }
  private handCount(card: DuelCardInput, from = false): number {
    return Math.max(
      1,
      this.state.cards.filter(c => c.controller === card.controller && c.location === 2).length +
        (from && card.location === 2 ? 1 : 0),
    );
  }
  private create(name: string, card: DuelCardInput): CardModelView {
    const view = this.library.create(name, this.inputs());
    this.protectors.apply(view, card.controller);
    view.setDisabled(card);
    this.group.add(view.group);
    const face = this.faces.get(card.id)?.texture;
    if (face) this.applyViewFace(view, card, face);
    return view;
  }
  private place(view: CardModelView, card: DuelCardInput, movingTo = 0, from = false): void {
    this.protectors.apply(view, card.controller);
    view.setDisabled(card);
    view.root.position.copy(card.location === 2 ? this.hand.layout.position(card, this.handCount(card, from))
      : sourceCardPosition(card, this.handCount(card, from), this.camera.fov, movingTo));
    view.root.quaternion.identity();
    const r = sourceCardRotation(card),
      planar = [1, 32, 64].includes(card.location);
    view
      .node('CardPlane')
      .quaternion.setFromEuler(sourceCardEuler([r[0], planar ? r[1] : r[1] === 0 || r[1] === 270 ? 0 : 180, 0]));
    view
      .node('Turn')
      .quaternion.setFromEuler(sourceCardEuler([0, !planar && (r[1] === 90 || r[1] === 270) ? 270 : 0, r[2]]));
    view.node('Pivot').scale.set(card.location === 8 ? 0.8 : 1, 1, card.location === 8 ? 0.8 : 1);
    const fan = sourceCardFan(view.root.position.x, card.controller);
    view.node('Pivot').position.set(0, 0, card.location === 2 ? fan.offset : 0);
    view
      .node('Offset')
      .quaternion.setFromEuler(
        sourceCardEuler(card.location === 2 ? [0, fan.rotation, contract.hand_angle] : [0, 0, 0]),
      );
    for (const mesh of view.meshes) mesh.castShadow = mesh.parent?.name !== 'CloseUp' && !mesh.parent?.name.startsWith('MagicPendulum') && sourceCardCastsShadow(card);
  }
  private makeFlight(move: Move, card: DuelCardInput): Flight {
    this.detachHand(card.id);
    this.closeups.remove(card.id);
    // Preserve an existing opponent hand's Off flag until MoveEndAction. A new
    // source-pile model starts with its prefab's serialized On flags.
    const old = this.previous.get(card.id),
      from = { ...card, ...move.from, position: old?.position ?? card.position, code: old?.code ?? card.code };
    const existing = this.normal.get(card.id),
      model = existing ?? this.create('DuelCardModel', card);
    this.normal.delete(card.id);
    this.statusLabels.get(card.id)?.dispose();
    this.statusLabels.delete(card.id);
    if (!existing) {
      this.place(model, from, 0, true);
      for (const mesh of model.meshes) mesh.castShadow = !!mesh.userData.sourceCardCast;
    }
    const type = move.motion?.type ?? from.type ?? this.cardType(card.code);
    const breakRelease = this.breakRelease.present(model, from, move.to, move.motion?.reason ?? 0, !!(type & 0x4000));
    this.materials.material({ ...from, type }, model.root.position, this.faces.get(card.id)?.texture ?? undefined,
      move.motion?.reason ?? 0, move.to.location);
    if (move.from.location & 128) this.xyz.out(model);
    model.setDisabled({ ...card, ...move.to });
    const count = this.state.moves.filter(
      m => m.phase !== 'arrive' && m.to.controller === move.to.controller && m.to.location === move.to.location,
    ).length;
    const destination = { ...card, ...move.to, position: move.targetPosition ?? card.position };
    const target = destination.location === 2 ? this.hand.layout.position(destination, this.handCount(destination))
      : sourceCardPosition(destination, this.handCount(destination), this.camera.fov, count);
    if (!(from.location & 128) && !(move.to.location & 64) && (move.to.location & 128)
      && ((move.motion?.reason ?? 0) & 0x200000))
      this.xyz.in(model, target, (move.motion?.duration ?? contract.travel_duration)
        + ([16, 32].includes(from.location) ? contract.from_duration : 0));
    const originKey = `${move.to.controller}/${move.to.sequence}`,
      summon = this.summonOrigins.get(originKey);
    if (summon && move.to.location === 4) {
      model.root.position.copy(summon.position);
      model.root.quaternion.copy(summon.rotation);
      this.summonOrigins.delete(originKey);
    }
    const poses = new Map<string, Pose>();
    for (const name of ['CardPlane', 'Pivot', 'Offset', 'Turn']) {
      const node = model.node(name);
      poses.set(name, { p: node.position.clone(), q: node.quaternion.clone(), s: node.scale.clone() });
    }
    poses.set('root', {
      p: model.root.position.clone(),
      q: model.root.quaternion.clone(),
      s: model.root.scale.clone(),
    });
    const flight: Flight = {
      move,
      card: { ...card },
      from,
      elapsed: 0,
      count: THREE.MathUtils.clamp(count, 1, 5),
      target,
      path: sourceCardPath(move.motion?.gather ? new THREE.Vector3(...move.motion.gather) : model.root.position,
        target, move.motion?.height ?? contract.path.height),
      duration:
        breakRelease.duration ?? move.motion?.duration ??
        (card.location === 2 && card.controller === 0 ? contract.near_hand_duration : contract.travel_duration),
      model,
      dummy: null,
      sourceTexture:
        showsCardFront(from, this.faceViewer) && this.faces.get(card.id)?.code === from.code
          ? this.faces.get(card.id)?.texture ?? null
          : null,
      poses,
      phase: 'begun',
      summon,
    };
    // The logical destination may already be private or face-down. This texture
    // belongs only to the visible move and must not restore identity in the
    // card/query state.
    if (showsCardFront(from, this.faceViewer) && !flight.sourceTexture) void this.faceTexture(from).then(texture => {
      if (!texture || this.disposed || this.flights.get(move.id) !== flight) return;
      flight.sourceTexture = texture;
      if (!showsCardFront(flight.card, this.faceViewer) || !this.faces.get(flight.card.id)?.texture) {
        if (flight.model) this.applyViewFace(flight.model, from, texture);
        if (flight.dummy) this.applyViewFace(flight.dummy, from, texture);
      }
    }).catch(() => { if (!this.disposed) console.warn('[DuelCards] E_MOVING_FACE'); });
    return flight;
  }
  private changePhase(flight: Flight, phase: Move['phase']): void {
    flight.phase = phase;
    flight.elapsed = 0;
    flight.dummy?.dispose();
    flight.dummy = null;
    const useSourceFace = showsCardFront(flight.from, this.faceViewer) && !!flight.sourceTexture
      && (!showsCardFront(flight.card, this.faceViewer) || !this.faces.get(flight.card.id)?.texture);
    if (phase === 'depart') {
      flight.model!.group.visible = false;
      const name = flight.from.location === 16 ? 'DuelFromGrave01' : 'DuelFromExclude01';
      flight.dummy = this.create(name, flight.card);
      if (useSourceFace) this.applyViewFace(flight.dummy, flight.from, flight.sourceTexture!);
      flight.dummy.root.position.copy(sourceCardPosition(flight.from, 1, this.camera.fov));
      flight.dummy.root.quaternion.setFromEuler(sourceCardEuler(sourceCardRotation(flight.from)));
    } else if (phase === 'travel') {
      if (flight.model) flight.model.group.visible = true;
    } else if (phase === 'arrive') {
      flight.model?.dispose();
      flight.model = null;
      flight.dummy = this.create(
        `DuelTo${flight.card.location === 16 ? 'Grave' : 'Exclude'}0${flight.count}`,
        flight.card,
      );
      if (useSourceFace) this.applyViewFace(flight.dummy, flight.from, flight.sourceTexture!);
      flight.dummy.root.position.copy(flight.target);
      flight.dummy.root.quaternion.setFromEuler(sourceCardEuler(sourceCardRotation(flight.card)));
    }
  }
  private sync(): void {
    this.handSize = this.state.cards.reduce((n, c) =>
      n + Number(c.location === 2 && c.controller === this.faceViewer && !c.temporary), 0);
    this.hand.setCards(this.state.cards, this.camera.fov);
    this.handSyncedRevision = this.state.revision;
    this.handSyncedFov = this.camera.fov;
    this.cardsById = new Map(this.state.cards.map(c => [c.id, c]));
    const retiredFaces = new Map<number, THREE.Texture>();
    for (const [id, face] of this.faces) {
      if (!this.cardsById.has(id)) {
        if (face.texture && face.code > 0 && face.viewer === this.faceViewer) {
          const existing = retiredFaces.get(face.code);
          if (!existing || this.textureBytes(face.texture) > this.textureBytes(existing))
            retiredFaces.set(face.code, face.texture);
        }
        this.faces.delete(id);
      }
    }
    this.statusDirty = true;
    this.transformDirty = true;
    this.decks.setCards(this.state.cards);
    for (const [id, action] of this.actions)
      if (!this.state.cards.some(c => c.id === id)) {
        action.restorePose();
        this.restoreActionFace(action);
        if (action.temporary) action.view.dispose();
        this.actions.delete(id);
      }
    if (this.disposed) return;
    const ids = new Set(this.state.moves.map(m => m.id));
    for (const [id, flight] of this.flights)
      if (!ids.has(id)) {
        this.destroyFlight(flight);
        this.flights.delete(id);
      }
    const moving = new Set(this.state.moves.map(m => m.cardId));
    for (const move of this.state.moves) {
      const card = this.state.cards.find(c => c.id === move.cardId)!;
      let flight = this.flights.get(move.id);
      if (!flight) {
        flight = this.makeFlight(move, card);
        this.flights.set(move.id, flight);
      }
      if (card.code > 0 && this.previous.get(card.id)?.code !== card.code && flight.model)
        for (const mesh of flight.model.meshes) mesh.castShadow = mesh.parent?.name !== 'CloseUp' && !mesh.parent?.name.startsWith('MagicPendulum') && sourceCardCastsShadow(card);
      flight.card = { ...card };
      if (flight.phase !== move.phase) this.changePhase(flight, move.phase);
    }
    for (const [id, view] of this.normal)
      if (!this.state.cards.some(c => c.id === id && ordinary(c)) || moving.has(id)) {
        this.shuffles.delete(id);
        this.detachHand(id);
        this.closeups.remove(id);
        this.statusLabels.get(id)?.dispose();
        this.statusLabels.delete(id);
        view.dispose();
        this.normal.delete(id);
      }
    for (const card of this.state.cards)
      if (ordinary(card) && !moving.has(card.id)) {
        if (this.actions.has(card.id)) {
          this.normal.get(card.id)?.setDisabled(card);
          continue;
        }
        let view = this.normal.get(card.id);
        const fresh = !view;
        if (!view) {
          view = this.create('DuelCardModel', card);
          this.normal.set(card.id, view);
        }
        const old = this.previous.get(card.id);
        view.setDisabled(card);
        if (this.shuffles.has(card.id)) continue;
        const layoutChanged =
          card.location === 2 &&
          [...this.previous.values()].filter(c => c.location === 2 && c.controller === card.controller).length !==
            this.handCount(card);
        if (
          fresh ||
          layoutChanged ||
          !old ||
          ['controller', 'location', 'sequence', 'position', 'code'].some(
            k => old[k as keyof DuelCardInput] !== card[k as keyof DuelCardInput],
          )
        ) {
          this.detachHand(card.id);
          this.place(view, card);
          view.node('Offset').position.set(0, 0, 0);
          if (card.location === 2 && !this.actions.has(card.id)) this.hand.attach(card.id, view, card);
        }
      }
    this.previous = new Map(this.state.cards.map(card => [card.id, { ...card }]));
    this.disquiet.sync(this.state.cards, this.normal);
    this.position.sync(this.views());
    this.syncFaces(undefined, retiredFaces);
  }
  private syncFaces(only?: DuelCardInput, retiredFaces?: ReadonlyMap<number, THREE.Texture>): void {
    if (this.selectedFace && !this.liveFocus(this.selectedFace)) this.selectedFace = null;
    if (this.candidate && !this.liveFocus(this.candidate)) this.candidate = this.focusId = null;
    // Focus changes affect one view only, without re-reading finish preferences.
    if (!only && this.finishes.enabled) this.finishes.refresh();
    for (const card of only ? [only] : this.state.cards) {
      const front = showsCardFront(card, this.faceViewer);
      const scale = this.faceScale(card);
      const key = `${front}:${this.faceViewer}:${scale}:${this.faceEpoch}:${card.code}:${card.controller}:${this.finishes.finish(card.code)}`;
      if (this.faces.get(card.id)?.key === key) continue;
      const previous = this.faces.get(card.id);
      const keep = front && this.resolver
        ? (previous?.code === card.code && previous.viewer === this.faceViewer
          ? previous.texture
          : retiredFaces?.get(card.code) ?? null)
        : null;
      const pending = { key, code: card.code, viewer: this.faceViewer, texture: keep };
      this.faces.set(card.id, pending);
      const fallback = this.library.textures.get(this.library.document.unknown_front)!;
      this.applyFace(card.id, keep ?? fallback);
      if (!front || !this.resolver) continue;
      const current = () => !this.disposed && this.faces.get(card.id) === pending;
      void Promise.resolve()
        .then(async () => {
          if (!current()) return;
          const request = this.resolver?.({ ...card }, scale);
          const url = await request;
          if (!current()) return;
          if (!url || isIncompleteFaceRequest(request)) {
            if (keep) pending.key = ''; else this.faces.delete(card.id);
            return;
          }
          const texture = await this.loadCachedTexture(url);
          if (!current()) return;
          this.applyFace(card.id, texture);
          this.faces.set(card.id, { ...pending, texture });
        })
        .catch(() => {
          if (!current()) return;
          if (keep) pending.key = ''; else this.faces.delete(card.id);
          console.warn('[DuelCards] E_FACE_LOAD');
        });
    }
  }
  private applyFace(id: string, texture: THREE.Texture): void {
    const card = this.cardsById.get(id);
    if (card?.location === 64) this.decks.setFace(card, texture);
    this.xyz.setFace(id, texture);
    this.tokens.setFace(id, texture);
    this.materials.setFace(id, texture);
    const normal = this.normal.get(id);
    // Keep caching the ordinary slot face for restoration while the reveal owns the view.
    if (normal && card && !this.actions.get(id)?.ownsFace?.()) this.applyViewFace(normal, card, texture);
    const unknownFront = this.library.textures.get(this.library.document.unknown_front);
    for (const flight of this.flights.values())
      if (flight.card.id === id) {
        const hiddenDestination = !showsCardFront(flight.card, this.faceViewer) && showsCardFront(flight.from, this.faceViewer);
        const fallbackToSource = !hiddenDestination && showsCardFront(flight.from, this.faceViewer)
          && texture === unknownFront && !!flight.sourceTexture;
        const useSource = hiddenDestination || fallbackToSource;
        const display = useSource ? flight.from : flight.card;
        const face = useSource ? flight.sourceTexture ?? texture : texture;
        if (face && flight.model) this.applyViewFace(flight.model, display, face);
        if (face && flight.dummy) this.applyViewFace(flight.dummy, display, face);
      }
  }
  private applyViewFace(view: CardModelView, card: DuelCardInput, texture: THREE.Texture) {
    const origin = this.statusCatalog.get(card.code);
    if (origin && view.front.length) this.finishes.apply(view, origin, texture);
    else view.setFace(texture);
  }
  private sampleFlight(flight: Flight): void {
    const view = flight.model;
    if (!view || flight.phase !== 'travel') return;
    const gather = flight.move.motion?.gather;
    if (gather && flight.elapsed < 0.2) {
      view.root.position.lerpVectors(flight.poses.get('root')!.p, _flightVecA.set(gather[0], gather[1], gather[2]), sourceCardEase(flight.elapsed / 0.2));
      return;
    }
    const time = flight.elapsed - (gather ? 0.2 : 0),
      duration = flight.duration,
      card = flight.card,
      r = sourceCardRotation(card),
      planar = [1, 32, 64].includes(card.location);
    view.root.position.copy(sampleSourceCardPath(flight.path, sourceCardEase(time / duration)));
    view.root.quaternion
      .copy(flight.poses.get('root')!.q)
      .slerp(_flightIdentityQuat, sourceCardEase(time / duration));
    const applyNodeRotation = (name: string, dx: number, dy: number, dz: number, seconds: number, cubic = false) => {
      const start = _flightEuler.setFromQuaternion(flight.poses.get(name)!.q, 'YXZ');
      const factor = cubic ? sourceCardCubicOut(time / seconds) : sourceCardEase(time / seconds);
      const stepAngle = (v: number, deg: number) =>
        v + (THREE.MathUtils.euclideanModulo((deg * Math.PI) / 180 - v + Math.PI, Math.PI * 2) - Math.PI) * factor;
      view.node(name).rotation.set(stepAngle(start.x, dx), stepAngle(start.y, dy), stepAngle(start.z, dz), 'YXZ');
    }; /*
      const start = new THREE.Euler().setFromQuaternion(flight.poses.get(name)!.q, 'YXZ');
      const values = [start.x, start.y, start.z].map((v, i) => {
        const end = (degrees[i] * Math.PI) / 180,
          delta = THREE.MathUtils.euclideanModulo(end - v + Math.PI, Math.PI * 2) - Math.PI;
        return v + delta * (cubic ? sourceCardCubicOut(time / seconds) : sourceCardEase(time / seconds));
      });
      view.node(name).rotation.set(values[0], values[1], values[2], 'YXZ');
    };
    */ const appeal = card.location === 2 && card.controller === 0;
    applyNodeRotation('CardPlane', r[0], planar ? r[1] : r[1] === 0 || r[1] === 270 ? 0 : 180, 0, duration * 0.5);
    applyNodeRotation('Turn', 0, planar ? 0 : r[1] === 0 || r[1] === 180 ? 0 : 270, r[2], duration * 0.6, appeal && !planar);
    const pivot = view.node('Pivot'),
      offset = view.node('Offset'),
      fan = sourceCardFan(flight.target.x, card.controller);
    pivot.scale
      .copy(flight.poses.get('Pivot')!.s)
      .lerp(
        _flightVecA.set(card.location === 8 ? 0.8 : 1, 1, card.location === 8 ? 0.8 : 1),
        sourceCardEase(time / (duration * 0.95)),
      );
    pivot.position
      .copy(flight.poses.get('Pivot')!.p)
      .lerp(_flightVecA.set(0, 0, card.location === 2 ? fan.offset : 0), sourceCardEase(time / (duration / 4)));
    if (card.location === 2) applyNodeRotation('Offset', 0, fan.rotation, contract.hand_angle, duration / 4);
    else {
      applyNodeRotation('Offset', 0, 0, 0, 0.21);
      applyNodeRotation('Pivot', 0, 0, 0, duration / 4);
      offset.position
        .copy(flight.poses.get('Offset')!.p)
        .lerp(_flightZeroVec, sourceCardEase(time / (duration / 4)));
    }
    if (appeal)
      view.node('Turn').position.z =
        time <= duration
          ? 10 * sourceCardCubicOut(time / duration)
          : 10 * (1 - sourceCardCubicIn((time - duration) / contract.appeal_duration));
    if (flight.summon) {
      const heavy = flight.summon.heavy,
        travel = heavy ? 0.4 : 0.3,
        raiseAt = heavy ? 0.26 : 0.16,
        raiseDuration = heavy ? 0.4 : 0.3,
        landAt = travel + (heavy ? 0.26 : 0.16);
      const mid = _flightMidVec.copy(flight.target).setY(heavy ? 15 : 10);
      view.root.position.lerpVectors(flight.summon.position, mid, sourceCardEase(time / travel));
      view.root.quaternion.copy(flight.summon.rotation).slerp(_flightIdentityQuat, sourceCardEase(time / travel));
      const u = THREE.MathUtils.clamp((time - raiseAt) / raiseDuration, 0, 1),
        quart = u < 0.5 ? 8 * u ** 4 : 1 - (-2 * u + 2) ** 4 / 2;
      pivot.position.y = (heavy ? 10 : 5) * quart;
      pivot.rotation.x = ((-(heavy ? 35 : 15) * Math.PI) / 180) * quart;
      if (time >= landAt) {
        const down = THREE.MathUtils.clamp((time - landAt) / 0.14, 0, 1) ** 4;
        pivot.position.y = (heavy ? 10 : 5) * (1 - down);
        pivot.rotation.x = ((-(heavy ? 35 : 15) * Math.PI) / 180) * (1 - down);
        view.root.position.lerpVectors(mid, flight.target, down);
      }
    }
  }
  private syncStatus(delta: number) {
    if (this.lastCloseupsEnabled !== this.closeups.enabled) {
      this.lastCloseupsEnabled = this.closeups.enabled;
      this.statusDirty = true;
    }
    if (this.statusDirty) {
      this.statusDirty = false;
      for (const [id, view] of this.normal) {
        const card = this.cardsById.get(id);
        if (!card) continue;
        const slotData = [4, 8].includes(card.location)
          ? this.statusCardMap.get(`${card.controller}:${card.location}:${card.sequence}`)
          : undefined;
        const data = slotData?.code === card.code
          ? slotData
          : ([4, 8].includes(card.location)
              ? this.statusCards.find(c => c.code === card.code && c.controller === card.controller && c.location === card.location && c.sequence === card.sequence)
              : undefined);
        let label = this.statusLabels.get(id);
        if (!label && data) {
          label = new SourceMonsterStatus(view, kind => this.statusEffects.present(view, kind));
          label.setDomMode(this.domStatus);
          this.statusLabels.set(id, label);
        }
        if (label) {
          label.setInfoHeld(this.infoHeld);
          label.set(
            data || undefined,
            data ? this.statusCatalog.get(data.code) : undefined,
            data ? this.counters.get(addressKey(data))?.[0] : undefined,
          );
        }
        this.closeups.set(
          card,
          view,
          data?.attribute ?? this.statusCatalog.get(card.code)?.attribute ?? 0,
          ['activate', 'negate'].includes(this.actions.get(id)?.kind ?? ''),
        );
      }
    }
    for (const label of this.statusLabels.values()) { label.update(delta); /*
    for (const [id, view] of this.normal) {
      const card = this.state.cards.find(c => c.id === id);
      const data = card && this.statusCards.find(c => c.code === card.code && c.controller === card.controller && [4, 8].includes(c.location) && c.location === card.location && c.sequence === card.sequence);
      let label = this.statusLabels.get(id);
      if (!label && data) { label = new SourceMonsterStatus(view, kind => this.statusEffects.present(view, kind)); this.statusLabels.set(id, label); }
      if (label) { label.setInfoHeld(this.infoHeld); label.set(data || undefined, data ? this.statusCatalog.get(data.code) : undefined,
        data ? this.counters.get(addressKey(data))?.[0] : undefined); label.update(delta); }
      this.closeups.set(card!, view, data?.attribute ?? this.statusCatalog.get(card!.code)?.attribute ?? 0,
        ['activate', 'negate'].includes(this.actions.get(id)?.kind ?? '')); */
    }
  }
  update(delta: number): void {
    if (!this.loaded || this.disposed) return;
    if (this.state.revision !== this.handSyncedRevision || this.camera.fov !== this.handSyncedFov) {
      this.handSyncedRevision = this.state.revision;
      this.handSyncedFov = this.camera.fov;
    this.hand.setCards(this.state.cards, this.camera.fov);
    }
    this.updateFocus(performance.now());
    this.hand.update(delta);
    this.applyHandReadability();
    this.decks.update(delta);
    for (const [id, shuffle] of this.shuffles) {
      shuffle.update(delta);
      if (shuffle.finished) { this.shuffles.delete(id); this.resumeHand(id, shuffle.view); }
    }
    this.syncStatus(delta);
    for (const flight of this.flights.values()) {
      flight.elapsed += delta;
      this.sampleFlight(flight);
      flight.dummy?.update(delta, this.camera, this.inputs());
    }
    for (const [id, action] of this.actions) {
      action.update(delta);
      if (action.finished) {
        action.restorePose();
        this.restoreActionFace(action);
        if (action.temporary) action.view.dispose();
        this.actions.delete(id);
        this.statusDirty = true;
        this.transformDirty = true;
        if (!action.temporary) this.resumeHand(id, action.view);
      }
    }
    this.closeups.update(delta);
    this.xyz.update(delta, this.camera);
    this.breakRelease.update(delta, this.camera);
    this.tokens.update(delta, this.camera);
    this.materials.update(delta, this.camera);
    this.disquiet.update(delta, this.camera);
    this.position.update(delta);
    this.statusEffects.update(delta, this.camera);
    this.trimFaceTextures(delta);
    for (const shake of this.landShakes) shake.update(delta);
    if (this.landShakes.length) {
      this.landShakes = this.landShakes.filter(shake => !shake.finished && !!shake.view.group.parent);
    }
    const needMatrixSync =
      this.transformDirty ||
      this.flights.size > 0 ||
      this.actions.size > 0 ||
      this.shuffles.size > 0 ||
      this.landShakes.length > 0;
    this.transformDirty = false;
    if (needMatrixSync)
    this.group.updateWorldMatrix(true, true);
  }
  private presentationView(card: DuelCardInput) {
    const input = this.state.cards.find(c => addressKey(c) === addressKey(card))!;
    return this.normal.get(input.id) ?? [...this.flights.values()].find(flight => flight.card.id === input.id)?.model;
  }
  cardType(code: number) { return this.statusCatalog.get(code)?.type ?? 0; }
  presentTokenIn(card: DuelCardInput) {
    return this.tokens.in(card, this.normal.get(card.id)!, this.faces.get(card.id)?.texture ?? undefined);
  }
  presentTokenOut(card: DuelCardInput) {
    const model = this.normal.get(card.id)!;
    this.detachHand(card.id);
    this.closeups.remove(card.id);
    this.statusLabels.get(card.id)?.dispose();
    this.statusLabels.delete(card.id);
    const duration = this.tokens.out(card, model);
    this.normal.delete(card.id);
    return duration;
  }
  setPresentationVisible(card: Pick<NativeCard, 'controller' | 'location' | 'sequence'>, visible: boolean) {
    this.transformDirty = true;
    const input = this.state.cards.find(c => addressKey(c) === addressKey(card));
    const model = input && this.normal.get(input.id);
    if (model) model.group.visible = visible;
  }
  presentPosition(card: DuelCardInput) {
    const view = this.presentationView(card)!;
    this.position.present(view, card.position ?? 1);
    return 0.85;
  }
  presentLandShake(card: DuelCardInput, level: 0 | 1 | 2) {
    this.transformDirty = true;
    if (level === 0) return;
    const summoner = this.presentationView(card)!, origin = summoner.root.position;
    for (const neighbor of this.state.cards) {
      if (neighbor.temporary || ![4, 8].includes(neighbor.location)) continue;
      const view = this.presentationView(neighbor);
      if (!view || view === summoner) continue;
      this.landShakes.push(new SourceCardLandShake(view, origin, level));
    }
  }
  private restoreActionFace(action: RuntimeAction) {
    action.refreshFace = action.ownsFace = undefined;
    if (action.temporary || action.kind === 'target' || action.kind === 'battle') return;
    action.view.setFace(
      this.faces.get(action.card.id)?.texture ?? this.library.textures.get(this.library.document.unknown_front)!,
    );
  }
  private resumeHand(id: string, view: CardModelView) {
    this.transformDirty = true;
    const card = this.state.cards.find(c => c.id === id && c.location === 2);
    if (!card || !this.normal.has(id)) return;
    const position = view.root.position.clone();
    this.place(view, card);
    view.root.position.copy(position);
    view.node('Offset').position.set(0, 0, 0);
    this.hand.attach(id, view, card);
  }
  presentShuffle(controller: number, location: number) {
    this.transformDirty = true;
    if (location === 1) return this.decks.shuffle(controller);
    for (const card of this.state.cards.filter(c => c.controller === controller && c.location === 2)) {
      const view = this.normal.get(card.id)!;
      this.detachHand(card.id);
      this.shuffles.set(card.id, new SourceHandShuffle(view, () => ({
        position: this.hand.layout.position(card), controller,
        code: this.state.cards.find(c => c.id === card.id)!.code,
      })));
    }
    return .3;
  }
  presentAction(card: DuelCardInput, kind: SourceCardActionKind, battle?: SourceBattleAction, confirmationOrder = 0) {
    if (!this.loaded || this.disposed) return undefined;
    const runtimeCard = this.state.cards.find(
      c => c.controller === card.controller && c.location === card.location && c.sequence === card.sequence,
    );
    const input = { ...card, id: runtimeCard?.id ?? card.id };
    if (kind === 'confirm') this.disquiet.hide(input.id);
    this.detachHand(input.id);
    const old = this.actions.get(input.id);
    old?.restorePose();
    if (old) this.restoreActionFace(old);
    if (old?.temporary) old.view.dispose();
    const existing = this.normal.get(input.id),
      view = existing ?? this.create('DuelCardModel', input);
    if (!existing) this.place(view, input);
    if (!existing && [1, 64].includes(input.location)) view.node('Pivot').scale.set(0.9, 1, 0.9);
    const action: RuntimeAction = new SourceCardAction(view, input, kind, !existing, battle, confirmationOrder);
    this.actions.set(input.id, action);
    this.statusDirty = true;
    this.transformDirty = true;
    // Confirmations and public MSG_CHAINING codes can temporarily reveal a
    // private slot. Never promote that face to the slot's normal cached face.
    const revealed = kind === 'confirm' || kind === 'confirmDeck' ||
      ((kind === 'activate' || kind === 'negate') && card.id.startsWith('effect:'));
    const viewer = this.faceViewer;
    const originalCode = runtimeCard?.code;
    const validAction = () => {
      if (this.disposed || this.actions.get(input.id) !== action || this.faceViewer !== viewer) return false;
      if (!runtimeCard) return true;
      const current = this.cardsById.get(input.id);
      return !!current && current.controller === input.controller && current.location === input.location &&
        current.sequence === input.sequence && (revealed ? current.code === originalCode :
          current.code === input.code && showsCardFront(current, viewer));
    };
    if (input.code && kind !== 'target' && (revealed || showsCardFront(input, viewer))) {
      if (revealed) action.ownsFace = () => !!this.resolver && validAction();
      action.refreshFace = () => {
        if (!this.resolver || !validAction()) return;
        const epoch = this.faceEpoch;
        const current = () => epoch === this.faceEpoch && !!action.refreshFace && validAction();
        void Promise.resolve(this.resolver(input, this.faceScale(input)))
          .then(async url => {
            if (!url || !current()) return;
            const texture = await this.loadCachedTexture(url);
            if (current()) view.setFace(texture);
          })
          .catch(() => console.warn('[DuelCards] E_ACTION_FACE'));
      };
      action.refreshFace();
    }
    return {
      duration: action.duration,
      view,
      alive: () => !this.disposed && !!view.group.parent,
      freezeAt: (time: number) => {
        action.previewStop = time;
      },
    };
  }
  presentXyzMaterial(address: DuelCardInput) {
    const card = this.state.cards.find(c => addressKey(c) === addressKey(address))!;
    const view = this.normal.get(card.id)!;
    this.xyz.material(card, view.root.position,
      this.faces.get(card.id)?.texture ?? this.library.textures.get(this.library.document.unknown_front));
    this.statusLabels.get(card.id)?.dispose();
    this.statusLabels.delete(card.id);
    this.closeups.remove(card.id);
    view.dispose();
    this.normal.delete(card.id);
  }
  clearActions() {
    this.breakRelease.clear();
    this.tokens.clear();
    this.materials.clear();
    this.position.clear();
    this.statusEffects.clear();
    for (const shake of this.landShakes) shake.restore();
    this.landShakes = [];
    for (const [id, shuffle] of this.shuffles) {
      this.place(shuffle.view, this.state.cards.find(c => c.id === id)!);
      this.resumeHand(id, shuffle.view);
    }
    this.shuffles.clear();
    this.decks.clearShuffles();
    for (const a of this.actions.values()) {
      a.restorePose();
      this.restoreActionFace(a);
      if (a.temporary) a.view.dispose();
      else this.resumeHand(a.card.id, a.view);
    }
    this.actions.clear();
    this.statusDirty = true;
    this.transformDirty = true;
  }
  async faceTexture(card: DuelCardInput): Promise<THREE.Texture | undefined> {
    const viewer = this.faceViewer;
    if (!this.resolver || this.disposed || !showsCardFront(card, viewer)) return;
    const url = await this.resolver(card, this.faceScale(card));
    if (!url || this.disposed || viewer !== this.faceViewer) return;
    const texture = await this.loadCachedTexture(url);
    return this.disposed || viewer !== this.faceViewer ? undefined : texture;
  }
  get isReady(): boolean {
    return this.loaded;
  }
  updateScene(scene: SourceGraveSceneInputs): void {
    this.decks.updateScene(scene);
    this.xyz.updateScene(scene);
    this.breakRelease.updateScene(scene);
    this.tokens.updateScene(scene);
    this.materials.updateScene(scene);
    this.disquiet.updateScene(scene);
    this.position.updateScene(scene);
    this.statusEffects.updateScene(scene);
    for (const view of this.views()) view.updateScene(scene);
  }
  private readonly viewScratch: CardModelView[] = [];
  private views(): CardModelView[] {
    const views = this.viewScratch;
    views.length = 0;
    for (const view of this.normal.values()) views.push(view);
    for (const action of this.actions.values()) if (action.temporary) views.push(action.view);
    for (const flight of this.flights.values()) {
      if (flight.model) views.push(flight.model);
      if (flight.dummy) views.push(flight.dummy);
    }
    return views;
  }
  private collectObjects(out: THREE.Object3D[]) {
    out.push(...this.decks.renderObjects, ...this.xyz.renderObjects, ...this.breakRelease.renderObjects,
      ...this.tokens.renderObjects, ...this.materials.renderObjects, ...this.disquiet.renderObjects,
      ...this.position.renderObjects, ...this.statusEffects.renderObjects);
    if (this.fieldInfo) out.push(...this.fieldInfo.renderObjects);
    for (const view of this.views()) {
      for (const mesh of view.meshes) out.push(mesh);
      for (const particle of view.particles) if (particle.renderObject) out.push(particle.renderObject);
      for (const trail of view.trails) out.push(trail.mesh);
    }
    return out;
  }
  get renderObjects(): THREE.Object3D[] {
    return this.collectObjects([]);
  }
  get requiresSceneDepth() { return this.statusEffects.requiresSceneDepth || this.disquiet.requiresSceneDepth || this.breakRelease.requiresSceneDepth
    || this.xyz.requiresSceneDepth || this.tokens.requiresSceneDepth || this.materials.requiresSceneDepth; }
  appendShadowCasters(out: THREE.Mesh[]) {
    for (const mesh of this.decks.shadowCasters) if (visible(mesh)) out.push(mesh);
    for (const view of this.views())
      for (const mesh of view.meshes) if (mesh.castShadow && visible(mesh)) out.push(mesh);
    return out;
  }
  get shadowCasters(): THREE.Mesh[] {
    return this.appendShadowCasters([]);
  }
  collectTransparentObjects(out: THREE.Object3D[]) {
    out.length = 0;
    this.collectObjects(out);
    let count = 0;
    for (const object of out) {
      if (!(object instanceof THREE.Mesh) || (Array.isArray(object.material)
        ? object.material.some((m: THREE.Material) => m.transparent) : object.material.transparent))
        out[count++] = object;
    }
    out.length = count;
    return out;
  }
  get transparentObjects(): THREE.Object3D[] {
    return this.collectTransparentObjects([]);
  }
  inspect() {
    return {
      hand: this.hand.inspect(),
      closeups: this.closeups.inspect(),
      xyz: this.xyz.inspect(),
      breakRelease: this.breakRelease.inspect(),
      tokens: this.tokens.inspect(),
      materials: this.materials.inspect(),
      disquiet: this.disquiet.inspect(),
      position: this.position.inspect(),
      statusEffects: this.statusEffects.inspect(),
      fieldInfo: this.fieldInfo?.inspect() ?? null,
      landShakes: this.landShakes.map(shake => shake.inspect()),
      monsterStatus: [...this.statusLabels]
        .map(([id, label]) => ({
          id,
          status: label.inspect(),
          monochrome: this.normal
            .get(id)
            ?.front.map(m => m.uniforms[m.userData.sourcePropertyUniforms?._Monochrome]?.value),
        }))
        .filter(x => x.status),
      loaded: this.loaded,
      decks: this.decks.inspect(),
      fault: this.fault,
      disposed: this.disposed,
      normal: [...this.normal].map(([id, view]) => ({
        id,
        position: view.root.position.toArray(),
        cast: view.meshes.filter(m => m.parent?.name !== 'CloseUp').map(m => m.castShadow),
      })),
      moves: [...this.flights].map(([id, f]) => ({
        id,
        cardId: f.card.id,
        phase: f.phase,
        elapsed: f.elapsed,
        count: f.count,
        model: !!f.model && f.model.group.visible,
        dummy: f.dummy?.name ?? null,
        position: f.model?.root.position.toArray() ?? f.dummy?.root.position.toArray(),
        casters: (f.model?.meshes ?? f.dummy?.meshes ?? [])
          .filter(m => m.castShadow && visible(m))
          .map(m => m.userData.sourceRendererId),
      })),
      casters: this.shadowCasters.length,
      full_card_art_coverage: false,
      profile: 'normal EFFECT/RETURN Hand/Grave/Removed; printed-code Normal/Shine/Royal/Gold/Millennium 3D card materials',
    };
  }
  private destroyFlight(flight: Flight) {
    flight.model?.dispose();
    flight.dummy?.dispose();
  }
  dispose(): void {
    this.clearActions();
    this.hand.clear();
    this.clearSummonOrigins();
    if (this.disposed) return;
    this.disposed = true;
    this.unsubscribe();
    this.viewScratch.length = 0;
    this.closeups.dispose();
    this.xyz.dispose();
    this.breakRelease.dispose();
    this.tokens.dispose();
    this.materials.dispose();
    this.disquiet.dispose();
    this.position.dispose();
    this.statusEffects.dispose();
    this.finishes.dispose();
    this.fieldInfo?.dispose();
    this.decks.dispose();
    this.protectors.dispose();
    for (const label of this.statusLabels.values()) label.dispose();
    this.statusLabels.clear();
    this.faceEpoch++;
    for (const view of this.normal.values()) view.dispose();
    for (const flight of this.flights.values()) this.destroyFlight(flight);
    this.normal.clear();
    this.flights.clear();
    this.faces.clear();
    this.textures.clear();
    for (const t of this.ownedTextures.values()) t.dispose();
    this.ownedTextures.clear();
    this.textureOrder.clear();
    this.previous.clear();
    this.cardsById.clear();
    this.unknownFrontMaterial?.dispose();
    this.unknownFrontMaterial = null;
    this.library.dispose();
    this.group.removeFromParent();
  }
}
