import { assetURL } from "../resources/ResourceConfig";
import * as THREE from 'three';
import { CardModelLibrary, type CardModelView } from '../cards/CardModelLibrary';
import { sourceCardEase } from '../cards/SourceCardMotion';
import type { SourceGraveSceneInputs } from './SourceGraveMaterial';
import layout from '../../../assets/duel-presentation/phase-button-layout.json';

export function phaseLabelRect(
  name: 'TextMain' | 'TextAbove' | 'TextBelow',
  margin: { x: number; y: number; z: number; w: number },
) {
  const [width, height] = layout.labels[name].size;
  return {
    width: width - margin.x - margin.z,
    height: height - margin.y - margin.w,
    x: (margin.x - margin.z) / 2,
    y: (margin.w - margin.y) / 2,
  };
}

/** PhaseButtonHandler.cs: source meshes, native programs, collider and tween durations. */
export class SourcePhaseButton {
  readonly ready: Promise<void>;
  private view?: CardModelView;
  private collider?: THREE.Mesh;
  private disposed = false;
  private turn = -1;
  private side = 0;
  private turnTime = 1;
  private scaleFrom = [1, 0.1];
  private hover = 0;
  private hoverFrom = 0;
  private hoverTarget = 0;
  private hoverTime = 1;
  private active = false;
  private hint = false;
  private overlay = false;
  get domMode() { return this.overlay; }
  setDomMode(enabled: boolean) {
    if (this.overlay === enabled) return;
    if (enabled) this.pointer(false, false);
    this.overlay = enabled;
    if (!this.view) return;
    this.view.group.visible = this.shown && !enabled;
    if (!enabled) {
      this.paint();
      this.setHint(this.hint);
      if (this.hint) for (const p of this.view.particles) p.play();
    }
  }
  appendForegroundObjects(roots: THREE.Object3D[]) {
    if (!this.overlay && this.shown && this.view) roots.push(this.view.group);
  }
  get particleObjects() {
    return this.view?.particles.flatMap(p => (p.renderObject ? [p.renderObject] : [])) ?? [];
  }
  get requiresSceneDepth() {
    return !this.overlay && this.shown && this.hint && !!this.view?.requiresSceneDepth;
  }
  setHint(value: boolean) {
    const changed = value !== this.hint;
    this.hint = value;
    if (this.overlay || !this.view) return;
    this.view.node('fxp_HL_PhaseButton_001').visible = value;
    if (changed && value) for (const p of this.view.particles) p.play();
  }
  private shown = false;
  private sourceTextures = new Map<THREE.Texture, THREE.Texture>();
  private labels: Array<{
    mesh: THREE.Mesh;
    canvas: HTMLCanvasElement;
    texture: THREE.CanvasTexture;
    fontSize: number;
    alpha: number;
  }> = [];
  private text = ['', '', ''];
  constructor(
    private parent: THREE.Object3D,
    private inputs: () => SourceGraveSceneInputs,
    readonly library = new CardModelLibrary(assetURL('duel-presentation'), undefined, 0, 'models.json.gz'),
  ) {
    this.ready = this.library.load().then(() => {
      if (this.disposed) return;
      this.view = this.library.create('PhaseButton_c001', this.inputs());
      // The source atlas is exported as a top-left PNG, while the raw mesh UVs
      // retain Unity's bottom-left origin. Keep this correction local to the
      // phase view: duel sprites and card pictures have their own UV contracts.
      for (const material of this.view.materials) {
        if (!(material instanceof THREE.ShaderMaterial)) continue;
        for (const uniform of Object.values(material.uniforms)) {
          const original = uniform.value;
          if (!(original instanceof THREE.Texture) || ![...this.library.textures.values()].includes(original)) continue;
          let texture = this.sourceTextures.get(original);
          if (!texture) {
            texture = original.clone();
            texture.flipY = true;
            texture.needsUpdate = true;
            this.sourceTextures.set(original, texture);
          }
          uniform.value = texture;
        }
      }
      this.parent.add(this.view.group);
      this.view.group.visible = this.shown && !this.overlay;
      const prefab = this.view.prefab as typeof this.view.prefab & {
        colliders: Array<{
          node: string;
          tree: { m_Size: { x: number; y: number; z: number }; m_Center: { x: number; y: number; z: number } };
        }>;
      };
      const c = prefab.colliders[0],
        size = c.tree.m_Size,
        center = c.tree.m_Center;
      this.collider = new THREE.Mesh(
        new THREE.BoxGeometry(size.x, size.y, size.z),
        new THREE.MeshBasicMaterial({ visible: false }),
      );
      this.collider.position.set(center.x, center.y, center.z);
      this.view.objects.get(c.node)!.add(this.collider);
      const labels = (
        prefab as typeof prefab & {
          labels: Array<{
            node: string;
            tree: {
              m_margin: { x: number; y: number; z: number; w: number };
              m_fontSize: number;
              m_fontColor: { a: number };
            };
          }>;
        }
      ).labels;
      for (const name of ['TextMain', 'TextAbove', 'TextBelow'] as const) {
        const label = labels.find(l => this.view!.objects.get(l.node) === this.view!.node(name));
        if (!label) throw Error('Missing source phase label: ' + name);
        const rect = phaseLabelRect(name, label.tree.m_margin);
        const canvas = document.createElement('canvas');
        canvas.width = Math.ceil(rect.width * 128);
        canvas.height = Math.ceil(rect.height * 128);
        const texture = new THREE.CanvasTexture(canvas);
        texture.anisotropy = 8;
        const mesh = new THREE.Mesh(
          new THREE.PlaneGeometry(rect.width, rect.height),
          new THREE.MeshBasicMaterial({
            map: texture,
            transparent: true,
            depthWrite: false,
            depthTest: false,
            side: THREE.DoubleSide,
            toneMapped: false,
          }),
        );
        mesh.position.set(rect.x, rect.y, 0);
        // Double-sided TMP plane already receives the scene's handedness conversion.
        mesh.scale.x = 1;
        mesh.renderOrder = 4000;
        this.view.node(name).add(mesh);
        this.labels.push({
          mesh, canvas, texture,
          fontSize: name === 'TextBelow' ? 10 : label.tree.m_fontSize,
          alpha: label.tree.m_fontColor.a,
        });
      }
      this.paint();
      this.setHint(this.hint);
      void document.fonts.load('64px MDSourceUI').then(() => {
        if (!this.disposed) this.paint();
      }).catch(error => {
        if (!this.disposed) console.warn('[SourcePhaseButton] Font unavailable', error);
      });
    }).catch(error => {
      this.dispose();
      throw error;
    });
  }
  set visible(value: boolean) {
    this.shown = value;
    if (this.view) this.view.group.visible = value && !this.overlay;
  }
  setState(turn: number, side: number, phase: string, active: boolean, below: string) {
    if (turn !== this.turn || side !== this.side) {
      this.scaleFrom = [this.view?.node('PlayerPart').scale.x ?? 1, this.view?.node('OpponentPart').scale.x ?? 0.1];
      this.turn = turn;
      this.side = side;
      this.turnTime = 0;
    }
    this.active = active;
    const text = [phase, `Turn ${turn}`, below];
    if (text.join() !== this.text.join()) {
      this.text = text;
      this.paint();
    }
    if (!active) this.pointer(false, false);
  }
  private paint() {
    if (this.overlay) return;
    this.labels.forEach(({ canvas, texture, fontSize, alpha }, i) => {
      const ctx = canvas.getContext('2d')!;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = `rgba(255,255,255,${alpha})`;
      ctx.font = `${fontSize * 0.1 * 128}px MDSourceUI, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(this.text[i], canvas.width / 2, canvas.height / 2, canvas.width);
      texture.needsUpdate = true;
    });
  }
  inspect() {
    return {
      asset: 'PhaseButton_c001',
      ready: !!this.view,
      visible: this.shown,
      turn: this.turn,
      controller: this.side,
      text: [...this.text],
      atlasFlipY: [...this.sourceTextures.values()].every(t => t.flipY),
      labelSizes: this.labels.map(l => {
        const geometry = l.mesh.geometry as THREE.PlaneGeometry;
        return [geometry.parameters.width, geometry.parameters.height];
      }),
    };
  }
  hit(ray: THREE.Raycaster) {
    return !!(!this.overlay && this.shown && this.active && this.collider && ray.intersectObject(this.collider, false).length);
  }
  inViewport(camera: THREE.Camera) {
    if (this.overlay || !this.shown || !this.collider) return false;
    const point = this.collider.getWorldPosition(new THREE.Vector3()).project(camera);
    return Math.abs(point.x) < 0.88 && Math.abs(point.y) < 0.88 && point.z >= -1 && point.z <= 1;
  }
  pointer(hover: boolean, pressed: boolean) {
    if (this.overlay) return;
    const target = hover && this.active ? 1 : 0;
    if (target !== this.hoverTarget) {
      this.hoverFrom = this.hover;
      this.hoverTarget = target;
      this.hoverTime = 0;
    }
    this.property('PlayerPart', '_PressButton', target && pressed ? 1 : 0);
  }
  private property(part: string, name: string, value: number) {
    if (!this.view) return;
    this.view.node(part).traverse(o => {
      if (!(o instanceof THREE.Mesh)) return;
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        const uniform = m.userData.sourcePropertyUniforms?.[name];
        if (uniform) (m as THREE.ShaderMaterial).uniforms[uniform].value = value;
      }
    });
  }
  update(dt: number, camera: THREE.Camera) {
    if (this.overlay || !Number.isFinite(dt) || dt < 0) return;
    if (!this.view) return;
    this.turnTime += dt;
    this.hoverTime += dt;
    const t = sourceCardEase(this.turnTime / 0.3);
    this.view.node('CommonPart').scale.setScalar(t);
    for (const [i, name] of ['PlayerPart', 'OpponentPart'].entries())
      this.view.node(name).scale.setScalar(THREE.MathUtils.lerp(this.scaleFrom[i], i === this.side ? 1 : 0.1, t));
    this.hover = THREE.MathUtils.lerp(this.hoverFrom, this.hoverTarget, sourceCardEase(this.hoverTime / 0.2));
    this.property('PlayerPart', '_Active', Number(this.active));
    this.property('PlayerPart', '_MouseOver', this.hover);
    this.property('OpponentPart', '_SwitchTurn', 1);
    this.view.update(dt, camera, this.inputs());
  }
  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.view?.dispose();
    this.view = undefined;
    this.shown = false;
    this.library.dispose();
    for (const texture of this.sourceTextures.values()) texture.dispose();
    this.sourceTextures.clear();
    if (this.collider) {
      this.collider.removeFromParent();
      this.collider.geometry.dispose();
      (this.collider.material as THREE.Material).dispose();
      this.collider = undefined;
    }
    for (const label of this.labels) {
      label.mesh.removeFromParent();
      label.mesh.geometry.dispose();
      (label.mesh.material as THREE.Material).dispose();
      label.texture.dispose();
    }
    this.labels.length = 0;
  }
}
