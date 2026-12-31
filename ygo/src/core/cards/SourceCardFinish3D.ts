import { loadResourceFont } from '../resources/ResourceMedia';
import * as THREE from 'three';
import { bindCardTexture, CardModelLibrary, cardSceneInputs, cardTextureInUse, trackCardTexture, type CardModelView } from './CardModelLibrary';
import type { Card } from '../deck/DeckEditorModel';
import { FinishSchema, finishStorageKey, getCardFinish } from '../deck/SourceCardFinish';
import { cardFinishMaterial, type FinishCatalog } from '../deck/DeckFinishMaterial';
import type { FinishMaterial } from '../deck/DeckFinishShader';
import { sourceGraveMaterial, sourceGraveProgram, type SourceGraveSceneInputs } from '../renderer/SourceGraveMaterial';
let nameFontReady: Promise<unknown> | undefined;

/** Physical printed ID follows CardRarity, sharing only the editor's persisted schema/overrides. */
export class SourceCardFinish3D {
  private loading?: Promise<void>;
  private settings = FinishSchema.parse({});
  private raw: string | null | undefined;
  private catalog!: FinishCatalog;
  private overrides = new Map<string, THREE.Texture>();
  private keys!: Record<string, string>;
  private kira: Record<string, { path: string }> = {};
  private applied = new WeakMap<CardModelView, string>();
  private names = new Map<number, THREE.CanvasTexture>();
  private white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
  private warmupMeshes: THREE.Mesh[] = [];
  private disposed = false;
  constructor(private library: CardModelLibrary, private normal: CardModelLibrary, private inputs: () => SourceGraveSceneInputs) {}
  get ready(): Promise<void> {
    if (this.disposed) return Promise.reject(Error('Card finish disposed'));
    const { library } = this;
    const uiBase = library.base.replace(/\/card-finish$/, '/deck-editor/finish');
    return this.loading ??= Promise.allSettled([library.load(), library.io.document(uiBase + '/programs.json')]).then(async ([models, programs]) => {
      if (this.disposed) return;
      if (models.status === 'rejected') throw models.reason;
      if (programs.status === 'rejected') throw programs.reason;
      this.keys = (library.document as unknown as { keys: Record<string, string> }).keys;
      // Native mask/normal PNGs are upright, as in DeckFinishRenderer.upload.
      // Dynamic complete card faces are pre-inverted and use the other library.
      for (const [path, texture] of library.textures) if (path !== library.document.unknown_front) {
        texture.flipY = true; texture.needsUpdate = true;
      }
      this.kira = (library.document as unknown as { overrides: Record<string, { path: string }> }).overrides;
      const ui = programs.value as FinishCatalog;
      const base = (name: string): FinishMaterial => {
        const record = library.document.materials[this.keys[name]];
        return { floats: record.rule.floats, colors: record.rule.colors, textures: {}, form: {} } as FinishMaterial;
      };
      this.catalog = { materials: { ShineStyleUI: base('ShineStyle3D'), RoyalStyleUI: base('RoyalStyle3D') }, overrides: ui.overrides };
      const load = async (base: string, path: string) => {
        if (this.disposed) return false;
        const texture = await library.io.texture(base + '/' + path);
        if (this.disposed) {
          texture.dispose();
          return false;
        }
        texture.colorSpace = THREE.NoColorSpace; texture.flipY = true; texture.generateMipmaps = false;
        texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
        texture.minFilter = texture.magFilter = THREE.LinearFilter;
        this.overrides.get(path)?.dispose();
        this.overrides.set(path, texture);
        return true;
      };
      for (const key of ['cardFrameMaskLink', 'cardFrameMaskPendulum', 'cardNormalLink', 'cardNormalPendulum', 'CardKiraNormal03_Millennium']) {
        if (!await load(uiBase, ui.overrides[key].path)) return;
      }
      for (const record of Object.values(this.kira)) {
        if (!await load(library.base, record.path)) return;
      }
    }).catch(error => {
      for (const texture of this.overrides.values()) texture.dispose();
      this.overrides.clear();
      this.loading = undefined;
      throw error;
    });
  }
  refresh() {
    if (this.disposed) return;
    try {
      const raw = typeof localStorage === 'undefined' ? null : localStorage.getItem(finishStorageKey);
      if (raw === this.raw) return;
      this.raw = raw;
      this.settings = FinishSchema.parse(raw ? JSON.parse(raw) : {});
    } catch (error) { console.warn('[DuelCards] Could not restore card finishes', error); }
  }
  enabled = true;
  finish(code: number) { return this.enabled ? getCardFinish(this.settings, code) : 1; }
  material(card: Card): THREE.ShaderMaterial {
    if (this.disposed) throw Error('Card finish disposed');
    const finish = this.finish(card.id);
    if (finish === 1) return this.normal.material(this.normal.document.front_material!, this.inputs(), true) as THREE.ShaderMaterial;
    const record = this.library.document.materials[this.keys[finish === 2 ? 'ShineStyle3D' : 'RoyalStyle3D']];
    const modified = cardFinishMaterial(this.catalog, card, finish);
    const rule = { ...record.rule, render_queue: 3000, floats: modified.floats, colors: modified.colors };
    rule.colors._CardExtensionNormal_TexelSize = [1 / 724, 1 / 175, 724, 175];
    const maps = Object.fromEntries(Object.entries(record.textures).map(([name, texture]) => [name, this.library.textures.get(texture.image.path)!]));
    for (const [name, texture] of Object.entries(modified.textures)) maps[name] = this.overrides.get(texture.path)!;
    maps._MainTex = this.normal.textures.get(this.normal.document.unknown_front)!;
    const kiraKey = card.type & 0x4000000 ? 'cardKiraMaskLink' : card.type & 0x1000000 ? 'cardKiraMaskPendulum' : 'cardKiraMask';
    maps._KiraMask = this.overrides.get(this.kira[kiraKey].path)!;
    let name = this.names.get(card.id);
    if (name) {
      this.names.delete(card.id);
      this.names.set(card.id, name);
    } else {
      const canvas = document.createElement('canvas'); canvas.width = 724; canvas.height = 175;
      const ctx = canvas.getContext('2d')!; ctx.font = '52px MDPro3Print'; ctx.fillStyle = '#ffffff'; ctx.textBaseline = 'middle';
      ctx.fillText(card.name, 55, 51 + 65.6031 / 2, 544);
      name = new THREE.CanvasTexture(canvas); trackCardTexture(name); name.generateMipmaps = false; name.colorSpace = THREE.NoColorSpace;
      name.minFilter = name.magFilter = THREE.LinearFilter; name.wrapS = name.wrapT = THREE.ClampToEdgeWrapping; this.names.set(card.id, name);
      nameFontReady ??= loadResourceFont('MDPro3Print', 'native-card-faces/Fonts/RenderFontChineseSimplified.ttf').then(font => document.fonts.add(font));
      const texture = name;
      void nameFontReady.then(() => {
        if (this.names.get(card.id) !== texture) return;
        ctx.clearRect(0, 0, canvas.width, canvas.height); ctx.font = '52px MDPro3Print'; ctx.fillStyle = '#ffffff'; ctx.textBaseline = 'middle';
        ctx.fillText(card.name, 55, 51 + 65.6031 / 2, 544); texture.needsUpdate = true;
      }).catch(error => {
        nameFontReady = undefined;
        console.warn('[DuelCards] Finish name font unavailable', error);
      });
    }
    this.white.generateMipmaps = false; this.white.colorSpace = THREE.NoColorSpace;
    this.white.minFilter = this.white.magFilter = THREE.LinearFilter; this.white.wrapS = this.white.wrapT = THREE.RepeatWrapping; this.white.needsUpdate = true;
    maps._CardExtensionNormal = name; maps._CardExtensionMask = this.white;
    const material = sourceGraveMaterial(rule, maps, { formKey: record.form_key, keywords: record.keywords, scene: cardSceneInputs(this.inputs()), presentation: true, cardFrontMipmap: true });
    material.userData.sourceCardFinish = finish;
    const program = sourceGraveProgram(record.form_key)!;
    const sampler = program.passes[0].stages.progFragment.textures.find(texture => texture.name === '_CardExtensionNormal');
    if (sampler) bindCardTexture(material, 'sourceTexture' + sampler.index, name);
    return material;
  }
  apply(view: CardModelView, card: Card, texture: THREE.Texture) {
    if (this.disposed) return;
    const key = `${card.id}/${this.finish(card.id)}`;
    if (this.applied.get(view) !== key) { view.replaceFront(this.material(card)); this.applied.set(view, key); }
    view.setFace(texture);
  }
  warmupObjects(): THREE.Object3D[] {
    if (!this.enabled || this.disposed || !this.keys || !this.catalog || !this.normal.document) return [];
    if (!this.warmupMeshes.length) {
      const dummyCard = { id: 0, name: '', type: 0x21, level: 4, attribute: 1, race: 1, atk: 0, def: 0, desc: '' } as Card;
      const geometry = new THREE.PlaneGeometry(1, 1);
      this.white.generateMipmaps = false; this.white.colorSpace = THREE.NoColorSpace;
      this.white.minFilter = this.white.magFilter = THREE.LinearFilter; this.white.wrapS = this.white.wrapT = THREE.RepeatWrapping; this.white.needsUpdate = true;
      for (const [styleName, finish] of [['ShineStyle3D', 2], ['RoyalStyle3D', 4]] as const) {
        const key = this.keys[styleName];
        const record = key ? this.library.document?.materials?.[key] : undefined;
        const unknownFront = this.normal.textures.get(this.normal.document.unknown_front);
        const kiraPath = this.kira.cardKiraMask?.path;
        const kiraMask = kiraPath ? this.overrides.get(kiraPath) : undefined;
        if (!record || !unknownFront || !kiraMask) continue;
        const modified = cardFinishMaterial(this.catalog, dummyCard, finish);
        const rule = { ...record.rule, render_queue: 3000, floats: modified.floats, colors: { ...modified.colors, _CardExtensionNormal_TexelSize: [1 / 724, 1 / 175, 724, 175] } };
        const maps = Object.fromEntries(Object.entries(record.textures).map(([name, texture]) => [name, this.library.textures.get(texture.image.path)!]));
        for (const [name, texture] of Object.entries(modified.textures)) maps[name] = this.overrides.get(texture.path)!;
        maps._MainTex = unknownFront;
        maps._KiraMask = kiraMask;
        maps._CardExtensionNormal = this.white;
        maps._CardExtensionMask = this.white;
        const material = sourceGraveMaterial(rule, maps, { formKey: record.form_key, keywords: record.keywords, scene: cardSceneInputs(this.inputs()), presentation: true, cardFrontMipmap: true });
        material.userData.sourceCardFinish = finish;
        const mesh = new THREE.Mesh(geometry, material);
        mesh.name = 'CardFinishWarmup:' + styleName;
        this.warmupMeshes.push(mesh);
      }
      if (!this.warmupMeshes.length) geometry.dispose();
    }
    return this.warmupMeshes;
  }
  get needsNameTrim() { return this.names.size > 128; }
  trimNames(active: ReadonlySet<THREE.Texture>) {
    for (const [code, name] of this.names) {
      if (!this.needsNameTrim) break;
      if (active.has(name) || cardTextureInUse(name)) continue;
      this.names.delete(code);
      name.dispose();
    }
  }
  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    const geometries = new Set<THREE.BufferGeometry>();
    for (const mesh of this.warmupMeshes) {
      geometries.add(mesh.geometry);
      (mesh.material as THREE.Material).dispose();
    }
    for (const geometry of geometries) geometry.dispose();
    this.warmupMeshes = [];
    for (const texture of [...this.overrides.values(), ...this.names.values(), this.white]) texture.dispose();
    this.overrides.clear(); this.names.clear(); this.library.dispose();
  }
}
