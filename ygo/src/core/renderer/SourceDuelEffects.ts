import * as THREE from 'three';
import { nativeCardSwap, swapMappedCards } from '../duel/NativeCardSwap';
import { nativeSetShuffle, shuffleSetMap } from '../duel/SourceSetShuffle';
import { CardModelLibrary, type CardModelView } from '../cards/CardModelLibrary';
import { sourceCardPosition } from '../cards/SourceCardMotion';
import { updateSourceGraveScene, type SourceGraveSceneInputs } from './SourceGraveMaterial';
import { fieldSoundPlayer } from '../audio/FieldSoundPlayer';
import { SourceShuffleSounds } from '../audio/SourceShuffleSounds';
import { sourceSummonPlan, sourceBattlePlan, type EffectCardData } from '../duel/SourceDuelEffectPlan';
import type { CardModelRuntime } from '../cards/CardModelRuntime';
import type { Card } from '../deck/DeckEditorModel';
import type { DuelCardInput } from '../cards/DuelCardRuntime';
import { addressKey, type NativeState } from '../duel/NativeDuelClient';

/** Original summon prefab and ShowAttackLine's nine authored points. */
export class SourceDuelEffects {
  private effects: Array<{
    view: CardModelView;
    time: number;
    preview: boolean;
    frozen: boolean;
    life: number;
    delay: number;
    name: string;
    alive?: () => boolean;
  }> = [];
  private freezePreview = false;
  private previewRunning = false;
  private pendulum = false;
  private catalog: ReadonlyMap<number, Card> = new Map();
  private chain: Array<DuelCardInput> = [];
  private resolutionNegates = new Set<number>();
  private pendulumTargets: Array<{ controller: number; sequence: number }> = [];
  private materialCards = false;
  private pending: Array<{ at: number; run: (delay: number) => void }> = [];
  private faults = new Set<string>();
  private addresses = new Map<string, number>();
  private counterSoundSession = '';
  private counterSoundIndex = -1;
  private counterSoundEpoch = 0;
  private disposed = false;
  private epoch = 0;
  private shuffleSounds = new SourceShuffleSounds();
  private sound(name: string, active?: () => boolean) {
    const epoch = this.epoch;
    void fieldSoundPlayer.playSound(name, 1, () => !this.disposed && epoch === this.epoch && (!active || active()), { scaled: true });
  }
  seedCards(cards: NativeState['cards']) {
    this.addresses = new Map(cards.map(c => [`${c.controller}/${c.location}/${c.sequence}`, c.code]));
  }
  onShake?: (heavy: boolean) => void;
  onHasCutin?: (code: number) => boolean;
  onBattleCamera?: (direct: number | null, high?: boolean) => void;
  onSpecialBattle?: (event: NonNullable<NativeState['fieldEvents']>[number]) => boolean;
  negateForResolution(index: number) {
    this.resolutionNegates.add(index);
    this.negateChain(index, false);
  }
  private negateChain(index: number, preview: boolean) {
    const card = this.chain[index - 1];
    if (card) {
      const action = this.cards?.presentAction(card, 'negate');
      if (action) this.spawn('fxp_bff_disable_001', new THREE.Vector3(0, 0.1, 0), 1, preview,
        action.view.node('Effects'), 0, 0, action.alive);
      this.sound('SE_EFFECT_INVALID');
      return 1;
    }
    return 0;
  }
  appendForegroundObjects(roots: THREE.Object3D[]) {
    for (const e of this.effects) roots.push(e.view.group);
    for (const l of this.lines) if (l.mesh.visible) roots.push(l.mesh);
  }
  get renderObjects() {
    return this.effects.flatMap(e => e.view.renderObjects);
  }
  get requiresSceneDepth() {
    return this.effects.some(e => e.view.requiresSceneDepth);
  }
  setCatalog(catalog: ReadonlyMap<number, Card>) {
    this.catalog = catalog;
  }
  /** DuelBGManager.FinishDamageEffect: world placement and Destroy(obj, 10). */
  finishDamage(defender: 0 | 1) {
    return this.spawn(
      `fxp_dithit_fin_${defender === 0 ? 'near' : 'far'}_001`,
      new THREE.Vector3(0, 15, defender === 0 ? -25 : 25), 10, false,
    );
  }
  preview(kind: string, high: boolean, state: NativeState, attribute = 16) {
    if (this.disposed) return;
    this.clear();
    this.previewRunning = true;
    if (kind.startsWith('battle-recorded')) {
      const event = state.fieldEvents?.filter(e => e.opcode === 111).at(-1);
      if (!event) return;
      this.seedCards(state.cards);
      this.event({ ...event, index: kind.endsWith('freeze') ? -1 : -2 }, state);
      return;
    }
    const original =
      state.cards.find(c => c.controller === 0 && c.location === 4) ??
      state.cards.find(c => c.controller === 0 && c.code);
    const types: Record<string, number> = {
      fusion: 0x40,
      synchro: 0x2000,
      xyz: 0x800000,
      link: 0x4000000,
      ritual: 0x80,
    };
    const card = {
      ...original,
      code: original?.code ?? 0,
      name: '演出检查',
      controller: 0 as const,
      location: 4,
      sequence: 2,
      position: 1,
      type: types[kind] ?? 1,
      attribute,
      level: high ? 7 : kind === 'tribute' ? 5 : kind === 'xyz' ? 3 : kind === 'link' ? 2 : 4,
    };
    const mock = { ...state, cards: [card] },
      word = (n: number) => Array.from({ length: 4 }, (_, i) => (n >>> (i * 8)) & 255),
      gps = [0, 4, 2, 1];
    const fire = (opcode: number, bytes: number[]) =>
      this.event(
        { index: -2, opcode, raw: [opcode, ...bytes].map(v => v.toString(16).padStart(2, '0')).join('') },
        mock,
      );
    if (kind === 'battle') {
      this.seedCards(mock.cards);
      fire(111, [...gps, ...word(high ? 3000 : 1500), ...word(1000), 0, 1, 4, 2, 1, ...word(1000), ...word(1000), 0]);
    } else if (kind === 'activate') fire(70, [...word(card.code), ...gps]);
    else if (kind === 'negate') {
      this.chain = [{ ...card, id: 'preview' }];
      fire(75, [1]);
    } else if (kind === 'set') fire(54, [...word(card.code), ...gps]);
    else {
      this.materialCards = !!types[kind];
      this.pendulum = kind === 'pendulum';
      fire(kind === 'tribute' ? 60 : 62, [...word(card.code), ...gps]);
    }
  }
  private spawn(
    name: string,
    position: THREE.Vector3,
    life: number,
    preview: boolean,
    parent = this.parent,
    rotation = 0,
    delay = 0,
    alive?: () => boolean,
  ) {
    if (this.disposed) return;
    if (!this.library.document.prefabs[name]) {
      this.faults.add('Missing ' + name);
      return undefined;
    }
    let view: CardModelView | undefined;
    try {
      view = this.library.create(name, this.inputs());
      view.root.position.copy(position);
      view.root.rotation.y = rotation;
      parent.add(view.group);
      this.effects.push({ view, time: 0, preview, frozen: preview && this.freezePreview, life, delay, name, alive });
      return view;
    } catch (error) {
      view?.dispose();
      const fault = name + ': ' + String(error);
      if (!this.faults.has(fault)) console.warn('[SourceDuelEffects]', fault);
      this.faults.add(fault);
      return undefined;
    }
  }
  private lines: Array<{ mesh: THREE.Mesh; source: any }> = [];
  private endpoints?: [THREE.Vector3, THREE.Vector3];
  private previewLine = false;
  constructor(
    private library: CardModelLibrary,
    private parent: THREE.Object3D,
    private inputs: () => SourceGraveSceneInputs,
    private cards?: CardModelRuntime,
  ) {}
  event(
    event: NonNullable<NativeState['fieldEvents']>[number],
    state: NativeState,
    next?: NonNullable<NativeState['fieldEvents']>[number],
  ) {
    if (this.disposed) return 0;
    this.freezePreview = event.index === -1;
    if (!this.library.document) return 0;
    if (event.index >= 0) {
      if (this.previewRunning) {
        this.epoch++;
        this.pending = [];
        this.cards?.clearActions();
        this.previewRunning = false;
      }
      for (const effect of this.effects.filter(e => e.preview)) {
        effect.view.dispose();
        this.effects.splice(this.effects.indexOf(effect), 1);
      }
      if (this.previewLine) {
        this.endpoints = undefined;
        this.lines.forEach(l => (l.mesh.visible = false));
        this.previewLine = false;
      }
    }
    const b = Uint8Array.from(event.raw.match(/../g) ?? [], v => parseInt(v, 16));
    const gps = (i: number) => ({
      controller: b[i] as 0 | 1,
      location: b[i + 1],
      sequence: b[i + 2],
      position: b[i + 3],
      id: 'effect',
      code: 0,
    });
    const code = b.length >= 5 ? new DataView(b.buffer).getUint32(1, true) & 0x7fffffff : 0;
    const cardAt = (card: ReturnType<typeof gps>, id = code) => ({
      ...card,
      code: id,
      id: `effect:${id}:${card.controller}/${card.location}/${card.sequence}`,
    });
    const metadata = (id: number, card: ReturnType<typeof gps>) => {
      const known = state.cards?.find(c => c.code === id && addressKey(c) === addressKey(card))
          ?? state.cards?.find(c => c.code === id),
        print = this.catalog.get(id),
        markers = known?.linkMarker ?? (print && (print.type & 0x4000000) ? print.def : undefined);
      return {
        type: known?.type ?? print?.type ?? 1,
        // TcpHelper merges the three current query values; XYZ and Link often
        // carry level=0, so nullish level alone incorrectly selects S1.
        level: known && [known.level, known.rank, known.link].some(v => v !== undefined)
          ? Math.max(known.level ?? 0, known.rank ?? 0, known.link ?? 0) : (print?.level ?? 0) & 255,
        linkCount: markers === undefined ? known?.link : (markers & 0x1ef).toString(2).split('1').length - 1,
        attribute: known?.attribute ?? print?.attribute ?? 0,
        attack: known?.attack ?? print?.atk ?? 0,
      } as EffectCardData;
    };
    const preview = event.index < 0;
    if (event.opcode === 90) {
      if (b.length !== 3 + b[2] * 4) throw Error('Invalid native DRAW');
      // Draw starts every preHand.MoveAsync together; each source move chooses
      // its own cosmetic SE before the deck/hand callback timeline begins.
      for (let i = 0; i < b[2]; i++)
        this.sound('SE_CARD_MOVE_0' + (1 + Math.floor(Math.random() * 4)));
      return 0;
    }
    if ([32, 33, 34].includes(event.opcode)) {
      const duration = this.cards?.presentShuffle(b[1], event.opcode === 33 ? 2 : 1) ?? 0;
      if (duration) this.shuffleSounds.play();
      return duration;
    }
    const swap = nativeCardSwap(event);
    if (swap) swapMappedCards(this.addresses, swap, (_code, move) => move.code);
    const shuffle = nativeSetShuffle(event);
    if (shuffle) shuffleSetMap(this.addresses, shuffle, () => 0);
    if (preview) this.previewRunning = true;
    if (event.opcode === 101 || event.opcode === 102) {
      if (preview || this.disposed || !state.session) return 0;
      // DuelMessage reads UInt16 type + ShortGPS + UInt16 count. GameCard
      // plays once before changing the count; it adds no presentation wait.
      if (!/^(?:[\da-f]{2})+$/i.test(event.raw) || b.length !== 8 || b[0] !== event.opcode || b[3] > 1)
        throw Error('Invalid native counter message');
      if (this.counterSoundSession !== state.session) {
        this.counterSoundSession = state.session;
        this.counterSoundIndex = -1;
        this.counterSoundEpoch++;
      }
      const counterIndex = event.coreIndex ?? event.index;
      if (counterIndex <= this.counterSoundIndex) return 0;
      this.counterSoundIndex = counterIndex;
      if (this.addresses.has(`${b[3]}/${b[4]}/${b[5]}`)) {
        const epoch = this.counterSoundEpoch;
        void fieldSoundPlayer.playSound('SE_CARD_COUNTER', 1, () => !this.disposed && epoch === this.counterSoundEpoch, { scaled: true });
      }
      return 0;
    }
    if (event.opcode === 50 && b.length === 17) {
      const from = gps(5),
        to = gps(9),
        reason = new DataView(b.buffer).getUint32(13, true);
      this.addresses.delete(`${from.controller}/${from.location}/${from.sequence}`);
      this.addresses.set(`${to.controller}/${to.location}/${to.sequence}`, code);
      if (from.location === 1 && to.location === 2)
        this.sound('SE_CARD_MOVE_0' + (1 + Math.floor(Math.random() * 4)));
      if (from.location !== to.location && reason & 8 && !(from.location & 128)) this.materialCards = true;
      if (from.location === 4 && to.location === 192) {
        this.cards?.presentXyzMaterial(from);
        this.sound('SE_SUMMON_XYZ_MATERIAL');
        return 0.2;
      }
      if ((from.location & 128) && !(reason & 0x400) && !(to.location & 64))
        this.sound('SE_CARD_XYZ_OUT');
    }
    // DuelMessage.ReadGPS is GPS4. The core may send the scales in separate messages.
    if (event.opcode === 83 && (b.length < 2 || b.length !== 2 + b[1] * 4))
      throw Error('Invalid BECOME_TARGET');
    if (event.opcode === 83 && this.chain.length === 0 && [4, 256].includes(state.phase)) {
      for (let i = 0; i < b[1]; i++) {
        const address = gps(2 + i * 4),
          id = this.addresses.get(`${address.controller}/${address.location}/${address.sequence}`) ?? 0,
          known = state.cards.find(
            c =>
              c.controller === address.controller && c.location === address.location && c.sequence === address.sequence,
          );
        if (
          address.location === 8 &&
          [0, 4].includes(address.sequence) &&
          (known?.type ?? this.catalog.get(id)?.type ?? 0) & 0x1000000 &&
          !(address.position & 10)
        )
          this.pendulumTargets.push(address);
      }
      if (
        this.pendulumTargets.length === 2 &&
        this.pendulumTargets[0].controller === this.pendulumTargets[1].controller
      )
        this.pendulum = true;
    }
    if (event.opcode === 54) {
      const card = gps(5);
      this.spawn('fxp_som_mgctrpfld_001', sourceCardPosition(card, 1, 30), 3, preview);
      this.sound('SE_LAND_MT_SET');
    }
    if (event.opcode === 60 || event.opcode === 62) {
      const card = gps(5),
        data = metadata(code, card),
        plan = sourceSummonPlan(data, event.opcode === 62, this.materialCards, this.pendulum);
      const token = event.opcode === 62 && !!(data.type & 0x4000);
      if (!token) this.cards?.presentPosition(cardAt(card));
      const pos = sourceCardPosition(card, 1, 30),
        defense = !!(card.position & 12);
      for (const name of plan.prefabs) {
        const view = this.spawn(
          name,
          pos,
          event.opcode === 60 && data.level > 4 && data.level <= 6 && !name.includes('imp') ? 10 : 5,
          preview,
          this.parent,
          defense && name !== 'fxp_somldg_Hand_001' ? Math.PI / 2 : 0,
        );
        if (name === 'fxp_somldg_Hand_001' && view) view.node(defense ? 'Root_ATK' : 'Root_DEF').visible = false;
      }
      if (plan.sound) this.sound(plan.sound, () => this.effects.some(e => e.time < e.life));
      if (plan.prefabs.length > 1) this.onShake?.(plan.heavy);
      if (!token) {
        const level = event.opcode === 60
          ? data.level > 6 ? 2 : data.level > 4 || this.onHasCutin?.(code) ? 1 : 0
          : plan.heavy ? 2 : this.onHasCutin?.(code) ? 1 : 0;
        this.cards?.presentLandShake(cardAt(card), level);
      }
      this.materialCards = false;
      return plan.duration;
    }
    if (event.opcode === 70) {
      const card = cardAt(gps(5));
      this.chain.push(card);
      const action = this.cards?.presentAction(card, 'activate');
      if (action)
        this.spawn(
          'fxp_bff_active_001',
          new THREE.Vector3(0, 0.1, 0),
          1.1,
          preview,
          action.view.node('Effects'),
          0,
          0,
          action.alive,
        );
      this.sound('SE_CARDVIEW_01');
      return 1.1;
    }
    if (event.opcode === 75 || event.opcode === 76) {
      if (event.opcode === 76 && this.resolutionNegates.has(b[1])) return 0;
      return this.negateChain(b[1], preview);
    }
    if (event.opcode === 73) this.materialCards = false;
    if (event.opcode === 74) {
      this.chain = [];
      this.resolutionNegates.clear();
      this.materialCards = false;
      this.pendulum = false;
      this.pendulumTargets = [];
    }
    if ([40, 41].includes(event.opcode)) {
      this.pendulum = false;
      this.pendulumTargets = [];
    }
    if (event.opcode === 111 && b.length === 27) {
      if (this.onSpecialBattle?.(event)) {
        this.endpoints = undefined;
        this.lines.forEach(line => (line.mesh.visible = false));
        return 0;
      }
      const from = gps(1),
        to = gps(14),
        v = new DataView(b.buffer),
        attack = v.getInt32(5, true),
        defender = to.location
          ? { position: to.position, attack: v.getInt32(18, true), defense: v.getInt32(22, true) }
          : undefined;
      const id =
          this.addresses.get(`${from.controller}/${from.location}/${from.sequence}`) ??
          state.cards?.find(
            c => c.controller === from.controller && c.location === from.location && c.sequence === from.sequence,
          )?.code ??
          0,
        data = metadata(id, from);
      const target = to.location
        ? sourceCardPosition(to, 1, 30)
        : new THREE.Vector3(0, 15, from.controller === 0 ? 25 : -25);
      const plan = sourceBattlePlan(data.attribute ?? 0, attack, defender, from.controller);
      this.onBattleCamera?.(to.location ? 0 : from.controller === 0 ? 1 : -1, plan.heavy);
      const action = this.cards?.presentAction(cardAt(from, id), 'battle', { attack, target });
      if (preview && this.freezePreview) action?.freezeAt(plan.hitAt);
      if (action)
        this.pending.push({
          at: plan.tailAt,
          run: delay => {
            if (!action.alive()) return;
            const tail = this.spawn(
              plan.tail,
              new THREE.Vector3(),
              3,
              preview,
              action.view.node('CardPlane'),
              0,
              delay,
              action.alive,
            );
            // DuelMessage activates every tail Transform at the authored callback.
            if (tail) for (const node of tail.objects.values()) node.visible = true;
          },
        });
      this.pending.push({
        at: plan.hitAt,
        run: delay => {
          this.spawn(plan.hit, target.clone().add(new THREE.Vector3(0, 5, 0)), 5, preview, this.parent, 0, delay);
          this.sound(plan.hitSound);
          this.onShake?.(plan.heavy);
        },
      });
      this.sound(plan.attackSound);
      this.endpoints = undefined;
      this.lines.forEach(l => (l.mesh.visible = false));
      return next?.opcode === 91 ? plan.hitAt : plan.duration;
    }
    if (event.opcode === 110) {
      this.previewLine = event.index < 0;
      const from = gps(1),
        to = gps(5);
      this.endpoints = [
        to.location ? sourceCardPosition(to, 1, 30) : new THREE.Vector3(0, 15, from.controller === 0 ? 25 : -25),
        sourceCardPosition(from, 1, 30),
      ];
      if (!this.lines.length) {
        const doc = this.library.document.prefabs
          .fxp_atk_select_arrow_001 as (typeof this.library.document.prefabs)[string] & {
          lines: Array<{ tree: any; materials: string[] }>;
        };
        for (const line of doc.lines) {
          const mesh = new THREE.Mesh(
            new THREE.BufferGeometry(),
            this.library.material(line.materials[0], this.inputs()),
          );
          mesh.frustumCulled = false;
          this.parent.add(mesh);
          this.lines.push({ mesh, source: line.tree.m_Parameters });
        }
      }
      this.lines.forEach(l => (l.mesh.visible = true));
    } else if ([41, 111, 112, 5].includes(event.opcode)) {
      this.endpoints = undefined;
      this.lines.forEach(l => (l.mesh.visible = false));
    }
    return 0;
  }
  update(dt: number, camera: THREE.Camera) {
    if (this.disposed || !Number.isFinite(dt) || dt < 0) return;
    const epoch = this.epoch;
    this.shuffleSounds.update(dt);
    const inputs = this.inputs();
    for (const p of [...this.pending]) {
      const delay = Math.max(0, p.at);
      p.at -= dt;
      if (p.at <= 0) {
        this.pending.splice(this.pending.indexOf(p), 1);
        p.run(delay);
        if (epoch !== this.epoch) return;
      }
    }
    for (const effect of [...this.effects]) {
      // A tail or hit created mid-frame only sees the time after its cue.
      const active = Math.max(0, dt - effect.delay);
      effect.delay = Math.max(0, effect.delay - dt);
      const step = effect.frozen ? Math.max(0, Math.min(active, 0.2 - effect.time)) : active;
      effect.time += step;
      if (effect.time >= effect.life || (effect.alive && !effect.alive())) {
        effect.view.dispose();
        this.effects.splice(this.effects.indexOf(effect), 1);
      } else effect.view.update(step, camera, inputs);
    }
    if (!this.endpoints) return;
    const [start, end] = this.endpoints,
      heights = [5, 5.8, 6.3, 6.5, 6.5, 6.5, 6.3, 5.8, 5];
    const points = heights.map((y, i) =>
      start
        .clone()
        .lerp(end, i / 8)
        .setY(y),
    );
    const cameraPosition = this.parent.worldToLocal(camera.getWorldPosition(new THREE.Vector3()));
    const distances = [0];
    for (let i = 1; i < 9; i++) distances.push(distances[i - 1] + points[i].distanceTo(points[i - 1]));
    for (const { mesh, source } of this.lines) {
      const positions: number[] = [],
        uv: number[] = [],
        colors: number[] = [],
        indices: number[] = [];
      for (let i = 0; i < 9; i++) {
        const tangent = points[Math.min(i + 1, 8)]
          .clone()
          .sub(points[Math.max(i - 1, 0)])
          .normalize();
        const side = new THREE.Vector3()
          .crossVectors(tangent, cameraPosition.clone().sub(points[i]))
          .normalize()
          .multiplyScalar(source.widthMultiplier / 2);
        const progress = distances[i] / distances[8];
        const gradient = source.colorGradient;
        let alpha = gradient.key0.a;
        for (let j = 1; j < gradient.m_NumAlphaKeys; j++) {
          const a = gradient['atime' + (j - 1)] / 65535,
            z = gradient['atime' + j] / 65535;
          if (progress >= a)
            alpha = THREE.MathUtils.lerp(
              gradient['key' + (j - 1)].a,
              gradient['key' + j].a,
              THREE.MathUtils.clamp((progress - a) / (z - a), 0, 1),
            );
        }
        for (const sign of [-1, 1]) {
          positions.push(...points[i].clone().addScaledVector(side, sign).toArray());
          uv.push(source.textureMode === 2 ? i / 8 : distances[i], sign === -1 ? 0 : 1);
          colors.push(1, 1, 1, alpha);
        }
        if (i < 8) {
          const n = i * 2;
          indices.push(n, n + 1, n + 2, n + 1, n + 3, n + 2);
        }
      }
      for (const [name, values, width] of [
        ['position', positions, 3],
        ['uv', uv, 2],
        ['sourceColor', colors, 4],
      ] as const) {
        const attribute = mesh.geometry.getAttribute(name);
        if (attribute) {
          (attribute.array as Float32Array).set(values);
          attribute.needsUpdate = true;
        } else mesh.geometry.setAttribute(name, new THREE.Float32BufferAttribute(values, width));
      }
      if (!mesh.geometry.index) mesh.geometry.setIndex(indices);
      updateSourceGraveScene(mesh.material as THREE.ShaderMaterial, inputs);
    }
  }
  inspect() {
    return {
      effects: this.effects.map(e => ({
        name: e.name,
        time: e.time,
        position: e.view.root.position.toArray(),
        life: e.life,
        particles: e.view.particles.map(p => p.inspect()),
        objects: e.view.particles.map(p => {
          const o = p.renderObject as THREE.InstancedMesh;
          return o
            ? { visible: o.visible, count: o.count, alpha: o.geometry.getAttribute('particleAlpha')?.getX(0) }
            : null;
        }),
      })),
      attackLine: !!this.endpoints,
      faults: [...this.faults],
      pending: this.pending.length,
    };
  }
  clear() {
    this.epoch++;
    this.cards?.xyz.clear();
    this.shuffleSounds.clear();
    this.counterSoundEpoch++;
    this.onBattleCamera?.(null);
    for (const e of this.effects) e.view.dispose();
    this.effects = [];
    this.pending = [];
    this.chain = [];
    this.resolutionNegates.clear();
    this.pendulumTargets = [];
    this.materialCards = false;
    this.pendulum = false;
    this.previewRunning = false;
    this.cards?.clearActions();
    this.endpoints = undefined;
    this.previewLine = false;
    for (const l of this.lines) l.mesh.visible = false;
  }
  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.clear();
    for (const l of this.lines) {
      l.mesh.removeFromParent();
      l.mesh.geometry.dispose();
      (l.mesh.material as THREE.Material).dispose();
    }
    this.lines = [];
  }
}
