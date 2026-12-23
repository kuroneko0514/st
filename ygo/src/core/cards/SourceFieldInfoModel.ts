import { ResourceTextureLoader } from '../resources/ResourceMedia';
import { assetURL } from "../resources/ResourceConfig";
import * as THREE from 'three';
import layout from '../../../assets/card-status/field-info/layout.json' with { type: 'json' };

export interface SourceFieldInfo { summon: number; specialSummon: number; attack: number }
let fontReady: Promise<unknown> | undefined;
/** FieldSummonRightInfo's authored world transforms, sprites and TMP rectangles. */
export class SourceFieldInfoModel {
  readonly group = new THREE.Group();
  private objects = new Map<string, THREE.Group>();
  private meshes: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>[] = [];
  private texts = new Map<string, { canvas: HTMLCanvasElement; texture: THREE.CanvasTexture; key: string }>();
  private data: SourceFieldInfo[] = [];
  private counts: Record<string, number>[] = [];
  private viewer = 0;
  private loaded = false;
  private disposed = false;
  constructor(parent: THREE.Object3D) {
    this.group.name = 'FieldSummonRightInfo'; this.group.visible = false; parent.add(this.group);
    for (const n of layout.nodes) {
      const object = new THREE.Group(); object.name = n.name;
      object.position.set(n.position.x, n.position.y, n.position.z);
      object.quaternion.set(n.rotation.x, n.rotation.y, n.rotation.z, n.rotation.w);
      object.scale.set(n.scale.x, n.scale.y, n.scale.z); object.visible = !!n.active;
      this.objects.set(n.id, object);
    }
    for (const n of layout.nodes) {
      const object = this.objects.get(n.id)!;
      (this.objects.get(n.parent) ?? this.group).add(object);
      if (!this.objects.has(n.parent)) object.visible = true;
      if (n.sprite) {
        const s = n.sprite, m = new THREE.MeshBasicMaterial({ color: new THREE.Color(s.color.r, s.color.g, s.color.b), opacity: s.color.a,
          transparent: true, depthTest: false, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(s.size[0], s.size[1]), m);
        mesh.renderOrder = 4000 + s.order; object.add(mesh); this.meshes.push(mesh);
        new ResourceTextureLoader().load(assetURL('card-status/field-info/') + s.image, texture => {
          if (this.disposed) { texture.dispose(); return; } texture.colorSpace = THREE.NoColorSpace; m.map = texture; m.needsUpdate = true;
        });
      }
      if (n.text) {
        const canvas = document.createElement('canvas'); canvas.width = n.size!.x * 128; canvas.height = n.size!.y * 128;
        const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.NoColorSpace;
        const material = new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(n.size!.x, n.size!.y), material); mesh.renderOrder = 4002; object.add(mesh); this.meshes.push(mesh);
        this.texts.set(n.id, { canvas, texture, key: '' });
      }
    }
    fontReady ??= loadResourceFont('MDSourceFieldInfo', 'duel-ui/Fonts/FOT-KafuTechnoStd-H.otf').then(font => document.fonts.add(font));
    void fontReady.then(() => { if (!this.disposed) { this.loaded = true; this.paint(); } });
    this.paint();
  }
  set(info: SourceFieldInfo[], counts: Record<string, number>[], viewer = 0) { this.data = info; this.counts = counts; this.viewer = viewer; this.paint(); }
  setHeld(value: boolean) { this.group.visible = value; }
  private values() {
    const values = new Map<string, string>();
    const roots = ['RootNear', 'RootFar'];
    for (const n of layout.nodes.filter(n => n.text)) {
      let object: THREE.Object3D | null = this.objects.get(n.id)!;
      let side = n.name.endsWith('Far') ? 1 : 0;
      while (object) { if (roots.includes(object.name)) { side = roots.indexOf(object.name); break; } object = object.parent; }
      const info = this.data[side];
      const stat = n.name === 'TextSummon' ? info?.summon : n.name === 'TextSpSummon' ? info?.specialSummon : n.name === 'TextTotalAtk' ? info?.attack : undefined;
      const zone = n.name.match(/^(Deck|Extra|Grave|Exclude|Hand)(Near|Far)$/)?.[1];
      const location = zone ? ({ Deck: '1', Extra: '64', Grave: '16', Exclude: '32', Hand: '2' } as Record<string, string>)[zone] : undefined;
      values.set(n.id, String(stat ?? (location ? this.counts[side ^ this.viewer]?.[location] ?? 0 : n.text!.value)));
    }
    return values;
  }
  private paint() {
    const values = this.values();
    for (const n of layout.nodes.filter(n => n.text)) {
      const t = this.texts.get(n.id)!, value = values.get(n.id)!, key = `${value}/${this.loaded}`;
      if (key === t.key) continue; t.key = key;
      const ctx = t.canvas.getContext('2d')!, spec = n.text!;
      ctx.clearRect(0, 0, t.canvas.width, t.canvas.height); ctx.font = `${spec.size * .1 * 128}px MDSourceFieldInfo`;
      ctx.textBaseline = 'middle'; ctx.textAlign = 'center'; ctx.fillStyle = `rgb(${spec.color.r * 255},${spec.color.g * 255},${spec.color.b * 255})`;
      ctx.fillText(value, t.canvas.width / 2, t.canvas.height / 2, t.canvas.width); t.texture.needsUpdate = true;
    }
  }
  get renderObjects() { return this.meshes; }
  inspect() { return { held: this.group.visible, fontLoaded: this.loaded, values: Object.fromEntries([...this.values()].map(([id, value]) => [layout.nodes.find(n => n.id === id)!.name + '/' + id, value])), sources: layout.sources }; }
  dispose() { this.disposed = true; this.group.removeFromParent(); for (const mesh of this.meshes) { mesh.geometry.dispose(); mesh.material.map?.dispose(); mesh.material.dispose(); } this.meshes = []; }
}
import { loadResourceFont } from '../resources/ResourceMedia';
