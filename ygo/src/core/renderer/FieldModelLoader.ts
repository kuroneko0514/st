/// <reference path="../../env.d.ts" />
import { ResourceTextureLoader } from '../resources/ResourceMedia';
import { resourceFetch } from '../resources/ResourceLoader';
import { assetURL } from "../resources/ResourceConfig";
/**
 * MDPro3 决斗场通用 3D 模型装配引擎 (FieldModelLoader)
 * 使用原始 local TRS、Mesh 对象标识和独立 near/far 层级装配场地
 * 支持全部 48 款决斗场主题动态切换与资产加载
 */
import * as THREE from 'three';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import { damageAnimationPlayer } from '../animation/DamageAnimationPlayer';
import { normalizeUnityObjFaces } from './UnityObj';
import { OriginalFieldRuntime } from '../animation/OriginalFieldRuntime';
import type { OriginalFieldDocument } from '../animation/OriginalFieldRuntime';
import { fieldSoundPlayer } from '../audio/FieldSoundPlayer';
import * as fieldMaterials from './SourceMaterial';
import type { SourceMaterialRule } from './SourceMaterial';
import { sourceFieldProgram } from './SourceFieldMaterial';
import { sourceFogProgram } from './SourceFogMaterial';
import { ensureNativeFieldPrograms, nativeFieldBinding } from './SourceNativeFieldMaterial';
import * as graveMaterials from './SourceGraveMaterial';
import sourceRenderQueues from '../../../assets/data/source_field_render_queues.json' with {type:'json'};
import * as fieldQueues from './SourceRenderQueue';
import { SourceParticles } from './SourceParticles';
import type { SourceParticle } from './SourceParticles';
import { assembleSourceFieldHierarchy } from './SourceFieldHierarchy';

// 内联天球模型与贴图 (确保离线环境下 100% 即刻呈现天幕星空)
import celestialSphereObj from '../../../assets/models/CelestialSphere_c001.obj?raw';
import celestialSphereUrl from '../../../assets/textures/mat/CelestialSphere_c001.webp?url';

// 内联默认基准场地 Mat_001 (森林) 装配规则与节点树，作为开箱即用兜底
import defaultMat01NearFullNodes from '../../../assets/mats/Mat_001/near_nodes_full.json';
import defaultMat01FarFullNodes from '../../../assets/mats/Mat_001/far_nodes_full.json';
import defaultMat01Rules from '../../../assets/mats/Mat_001/material_rules.json';

const staticUvFields = new Set(['Mat_016', 'Mat_019', 'Mat_022', 'Mat_038', 'Mat_040', 'Mat_042']);
const tangentFields = new Set(['Mat_024', 'Mat_025', 'Mat_038', 'Mat_040']);
type TangentRows = Record<string, { vertexCount: number; tangent: number[] }>;

async function fieldTangents(mat: string, side: string): Promise<TangentRows | undefined> {
  if (!tangentFields.has(mat)) return;
  const data = await import(
    /* webpackChunkName: "field-static-tangents" */ '../../../assets/data/source_field_static_tangents.json',
    { with: { type: 'json' } }
  );
  const rows = (data.default as Record<string, Record<string, TangentRows>>)[mat]?.[side];
  if (!rows) throw new Error(`Missing field tangent table: ${mat}/${side}`);
  return rows;
}

function attachFieldTangents(geometry: THREE.BufferGeometry, mesh: string, rows?: TangentRows) {
  if (!rows) return; // Older tangent profiles already carry nativeTangent in their geometry.
  const id = mesh.match(/_(-?\d+)$/)?.[1];
  const row = id && rows[id];
  if (!row || row.vertexCount !== geometry.getAttribute('position').count || row.tangent.length !== row.vertexCount * 4)
    throw new Error(`Missing or mismatched field tangents: ${mesh}`);
  if (geometry.hasAttribute('nativeTangent')) return;
  if (!row.tangent.every(Number.isFinite)) throw new Error(`Non-finite field tangents: ${mesh}`);
  geometry.setAttribute('nativeTangent', new THREE.Float32BufferAttribute(row.tangent, 4));
}
type ExtraUV = { vertexCount: number; uv0?: number[]; uv1?: number[]; uv2?: number[] };
type UVTable = Record<string, Record<string, Record<string, ExtraUV>>>;

async function staticFieldUVs(matId: string, side: string) {
  if (!staticUvFields.has(matId)) return;
  const data = await import(
    /* webpackChunkName: "field-static-uvs" */ '../../../assets/data/source_field_static_uvs.json',
    { with: { type: 'json' } }
  );
  const records = (data.default as UVTable)[matId]?.[side];
  if (!records) throw new Error(`Missing static UV table: ${matId}/${side}`);
  return records;
}

function attachFieldUVs(geometry: THREE.BufferGeometry, node: FieldNodeInfo, table?: Record<string, ExtraUV>) {
  if (!table) return;
  // Unity PathIDs are signed 64-bit values. Never pass them through Number.
  const id = node.mesh_source?.path_id ?? node.geometry?.match(/_(-?\d+)\.geometry\.json$/)?.[1];
  if (!id) throw new Error(`Missing UV mesh identity: ${node.path}`);
  const entry = table[id];
  if (!entry) return; // No additional UVs on this source mesh.
  const count = geometry.getAttribute('position').count;
  if (entry.vertexCount !== count) throw new Error(`Static UV vertex count differs: ${node.path}`);
  for (const channel of ['uv0', 'uv1', 'uv2'] as const) {
    const values = entry[channel];
    if (!values) continue;
    const attribute = channel === 'uv0' ? 'uv' : channel === 'uv1' ? 'nativeUv1' : 'nativeUv2';
    if (geometry.hasAttribute(attribute)) continue;
    if (values.length !== count * 2 || !values.every(Number.isFinite))
      throw new Error(`Invalid ${channel}: ${node.path}`);
    geometry.setAttribute(attribute, new THREE.Float32BufferAttribute(values, 2));
  }
}

export interface FieldNodeInfo {
  name: string;
  path?: string;
  source_object_id?: string;
  parent_source_object_id?: string | null;
  position: [number, number, number];
  rotation: [number, number, number, number]; // [x, y, z, w] 四元数
  scale: [number, number, number];
  mesh: string | null;
  materials: Array<string | null>;
  mesh_name?: string | null;
  mesh_source?: { path_id: string; resolved_assets_file: string | null } | null;
  active_self?: boolean;
  renderer_enabled?: boolean | null;
  skin?: string;
  geometry?: string;
  bones?: Array<string | null>;
  phase_type?: 'environment' | 'floor_intact' | 'crack_light' | 'crack_heavy' | 'collapse' | 'crack_base';
}

export interface MaterialRule {
  material_name: string;
  main_texture: string | null;
  bump_texture: string | null;
  mask_texture: string | null;
  emission_texture: string | null;
  is_transparent: boolean;
  alpha_cutoff: number;
  roughness: number;
  metalness: number;
  uv_scale: [number, number];
  uv_offset: [number, number];
}

// A half-field holds its theme reference until every parallel asset load settles.
async function allFieldAssets<T>(pending: Promise<T>[]): Promise<T[]> {
  const results = await Promise.allSettled(pending);
  return results.map(result => {
    if (result.status === 'rejected') throw result.reason;
    return result.value;
  });
}

export class FieldModelLoader {
  private static instance: FieldModelLoader;

  private objLoader = new OBJLoader();
  private textureLoader = new ResourceTextureLoader();

  // 几何体与模型缓存池 (避免同类零件如拱门/立柱重复解析)
  private modelCache = new Map<string, THREE.Group>();
  private modelLoading = new Map<string, Promise<THREE.Group>>();
  // 材质缓存池 (基于 theme + matName)
  private materialCache = new Map<string, THREE.Material>();
  // 纹理缓存池 (基于 textureUrl)
  private textureCache = new Map<string, THREE.Texture>();
  // 规则与节点树缓存池
  private rulesCache = new Map<string, Record<string, MaterialRule>>();
  private nearNodesCache = new Map<string, FieldNodeInfo[]>();
  private farNodesCache = new Map<string, FieldNodeInfo[]>();
  private damageAnimationPlayer = damageAnimationPlayer;
  private skinCache = new Map<string, Promise<{ geometry: THREE.BufferGeometry; inverses: THREE.Matrix4[] }>>();
  private originalDocuments = new Map<string, Promise<OriginalFieldDocument>>();
  private assetUsers = new Map<string, number>();
  private ruleIds = new WeakMap<object, number>();
  private nextRuleId = 0;

  // 资产存放基准路径 (默认自适应酒馆/开发服务根路径)
  private assetBasePath = assetURL('mats');

  constructor(private readonly signal?: AbortSignal) {
    if (signal) this.textureLoader.setSignal(signal);
  }

  private async readJSON(response: Response) {
    const text = await response.text();
    this.signal?.throwIfAborted();
    const value = JSON.parse(text);
    this.signal?.throwIfAborted();
    return value;
  }

  public static getInstance(): FieldModelLoader {
    if (!this.instance) {
      this.instance = new FieldModelLoader();
    }
    return this.instance;
  }

  /**
   * 配置资产基准路径 (供生产/测试环境灵活适配)
   */
  public setAssetBasePath(path: string): void {
    this.assetBasePath = path.replace(/\/+$/, '');
  }

  /**
   * 获取当前资产基准路径
   */
  public getAssetBasePath(): string {
    return this.assetBasePath;
  }

  /**
   * 加载天球穹顶 (CelestialSphere_c001)
   * 缩放 7.0，自发光星空，DoubleSide 逆向光栅化，彻底根除死黑虚空
   */
  public loadCelestialSphere(): THREE.Object3D {
    const skyTex = this.textureLoader.load(celestialSphereUrl);
    skyTex.colorSpace = THREE.SRGBColorSpace;
    skyTex.wrapS = THREE.RepeatWrapping;
    skyTex.wrapT = THREE.RepeatWrapping;

    const skyMaterial = new THREE.MeshBasicMaterial({
      map: skyTex,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    const sphereGroup = this.objLoader.parse(celestialSphereObj);
    sphereGroup.name = 'CelestialSphere_c001';
    // 原模型为向下延展的碗形半球穹顶，无需翻转；适当扩大半径并上抬包围整座决斗场视锥
    sphereGroup.rotation.x = 0;
    sphereGroup.scale.set(8.5, 8.5, 8.5);
    sphereGroup.position.set(0, 50, -10);

    sphereGroup.traverse(child => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        mesh.material = skyMaterial;
      }
    });

    return sphereGroup;
  }

  /**
   * 根据 material_rules.json 映射规则生成 Three.js 物理材质
   * 严格遵循规范白皮书：
   * - 漫反射贴图必须强制 sRGB 色彩空间
   * - 保持 Three.js flipY = true 默认值
   * - 启用 RepeatWrapping 平铺包裹
   * - 针对雾气、魂光、植物分级处理透明度与混合模式
   */
  public createMaterialFromRule(
    matName: string,
    rules: Record<string, MaterialRule>,
    themePath: string,
  ): THREE.Material {
    let ruleId = this.ruleIds.get(rules);
    if (ruleId === undefined) {
      ruleId = ++this.nextRuleId;
      this.ruleIds.set(rules, ruleId);
    }
    const cacheKey = `${themePath}_${matName}_${ruleId}`;
    if (this.materialCache.has(cacheKey)) {
      return this.materialCache.get(cacheKey)!;
    }
    const source = rules[matName] as unknown as SourceMaterialRule | undefined;
    if (source?.shader && source.render_state) {
      const program = source.native_field ?? (/\/Mat_00[12]$/.test(themePath) ? sourceFieldProgram(source) : undefined);
      let texture: THREE.Texture | null = null;
      let alphaMap: THREE.Texture | null = null;
      if (!program) {
        const maps = fieldMaterials.fallbackMaps(source, rules as unknown as Record<string, SourceMaterialRule>);
        const load = (entry: SourceMaterialRule['textures'][string], colorSpace: THREE.ColorSpace) => {
          const map = this.textureLoader.load(`${themePath}/textures/${entry.texture}`);
          map.userData.preserveColorSpace = true;
          map.colorSpace = colorSpace;
          map.wrapS = map.wrapT = THREE.RepeatWrapping;
          map.repeat.fromArray(entry.scale);
          map.offset.fromArray(entry.offset);
          return map;
        };
        if (maps.map) texture = load(maps.map, sourceFogProgram(source) ? THREE.NoColorSpace : THREE.SRGBColorSpace);
        if (maps.alphaMap) alphaMap = load(maps.alphaMap, THREE.NoColorSpace);
      }
      const textures: Record<string, THREE.Texture> = {};
      if (program)
        for (const [property, entry] of Object.entries(source.textures)) {
          if (source.native_field?.particle_mip_property === property) continue;
          const map = this.textureLoader.load(`${themePath}/textures/${entry.texture}`);
          const settings = program.texture_settings[entry.texture];
          // Source programs run in the inspected Gamma project. Texture data
          // (including serialized Linear masks) must reach them without an
          // extra sRGB decode; see source_field_color_contract.json.
          map.userData.preserveColorSpace = true;
          map.colorSpace = THREE.NoColorSpace;
          const wrapping = [THREE.RepeatWrapping, THREE.ClampToEdgeWrapping, THREE.MirroredRepeatWrapping] as const;
          map.wrapS = wrapping[settings?.settings.m_WrapU ?? 0];
          map.wrapT = wrapping[settings?.settings.m_WrapV ?? 0];
          // Enable hardware trilinear mipmapping + preset anisotropy in live gameplay so 70-degree
          // oblique field textures stay smooth without minification aliasing; offline parity mode
          // preserves single-mip sampling.
          const fastFieldMip = graveMaterials.getSourceFastTextureSampling() && settings?.settings.m_FilterMode !== 0;
          map.generateMipmaps = fastFieldMip || (settings?.mip_count ?? 1) > 1;
          map.magFilter = settings?.settings.m_FilterMode === 0 ? THREE.NearestFilter : THREE.LinearFilter;
          map.minFilter = map.generateMipmaps ? THREE.LinearMipmapLinearFilter : map.magFilter;
          map.anisotropy = fastFieldMip ? graveMaterials.getSourceAnisotropy()
            : Math.min(graveMaterials.getSourceAnisotropy(), settings?.settings.m_Aniso ?? 1);
          textures[property] = map;
        }
      // The targeted GPU programs apply raw source UVs; do not apply a second
      // guessed UV scroll or bake material ST into their vertex input.
      const material = fieldMaterials.sourceMaterial(source, texture, textures);
      if (alphaMap && material instanceof THREE.MeshBasicMaterial) material.alphaMap = alphaMap;
      this.materialCache.set(cacheKey, material);
      return material;
    }

    // 容错匹配：如果请求的是 _far 材质但在 rules 库中未直接命中，自动回退查找 _near 材质
    let rule = rules[matName];
    if (!rule && matName.includes('_far')) {
      rule = rules[matName.replace('_far', '_near')];
    }
    if (!rule && matName.includes('_near')) {
      rule = rules[matName.replace('_near', '_far')];
    }

    // 未命中贴图规则时，回退到高质感石材质感，绝不白屏崩溃
    if (!rule || !rule.main_texture) {
      const fallback = new THREE.MeshStandardMaterial({
        color: 0x8892a0,
        roughness: 0.6,
        metalness: 0.1,
      });
      this.materialCache.set(cacheKey, fallback);
      return fallback;
    }

    // 1. 加载漫反射贴图 (严格强制 sRGB 颜色空间并开启 分档各向异性过滤)
    const textureUrl = `${themePath}/textures/${rule.main_texture}`;
    let texture = this.textureCache.get(textureUrl);
    if (!texture) {
      texture = this.textureLoader.load(textureUrl);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.wrapS = THREE.RepeatWrapping;
      texture.wrapT = THREE.RepeatWrapping;
      // 开启最大各向异性过滤，彻底根除 70 度俯视斜切角下地面与石块贴图被 Mipmap 糊化的问题
      texture.anisotropy = graveMaterials.getSourceAnisotropy();
      texture.minFilter = THREE.LinearMipmapLinearFilter;
      texture.magFilter = THREE.LinearFilter;
      this.textureCache.set(textureUrl, texture);
    }

    // 2. 处理 UV 缩放与偏移 (仅当规则非默认 [1, 1] 时微调)
    if (rule.uv_scale && (rule.uv_scale[0] !== 1.0 || rule.uv_scale[1] !== 1.0)) {
      texture = texture.clone();
      texture.repeat.set(rule.uv_scale[0], rule.uv_scale[1]);
    }
    if (rule.uv_offset && (rule.uv_offset[0] !== 0.0 || rule.uv_offset[1] !== 0.0)) {
      texture.offset.set(rule.uv_offset[0], rule.uv_offset[1]);
    }

    // 3. 构建材质 (分流雾气、魂光与普通 PBR)
    const lowerMat = matName.toLowerCase();

    // 雾气 (fog01 / fxm_BG_fog) 严格对齐原版 Unity ShaderGraph fxs_BG_fog_01
    // 原版使用深暗蓝夜色 _Color01: (0.094, 0.067, 0.220)，绝非纯白漫反射遮光布
    if (lowerMat.includes('fog')) {
      const fogMat = new THREE.MeshBasicMaterial({
        map: texture,
        color: new THREE.Color(0.094, 0.067, 0.22),
        transparent: true,
        opacity: 0.08,
        depthWrite: false,
        side: THREE.FrontSide,
      });
      fogMat.userData.uvScrollSpeed = new THREE.Vector2(0.012, 0.004);
      this.materialCache.set(cacheKey, fogMat);
      return fogMat;
    }

    // 魂光粒子 (soul01 / fxm_BG_soul)
    if (lowerMat.includes('soul')) {
      const soulMat = new THREE.MeshBasicMaterial({
        map: texture,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      });
      soulMat.userData.uvScrollSpeed = new THREE.Vector2(0.018, 0.015);
      this.materialCache.set(cacheKey, soulMat);
      return soulMat;
    }

    // 4. 构建 PBR 标准材质 (草叶、石台面、神殿建筑)
    const isAlpha = rule.is_transparent || lowerMat.includes('alpha');
    const isPillerOrArch = lowerMat.includes('02') || lowerMat.includes('piller') || lowerMat.includes('arch');
    const matOptions: THREE.MeshStandardMaterialParameters = {
      map: texture,
      roughness: isPillerOrArch ? 0.42 : (rule.roughness ?? (lowerMat.includes('grass') ? 0.85 : 0.7)),
      metalness: isPillerOrArch ? 0.1 : (rule.metalness ?? 0.05),
      color: isPillerOrArch ? new THREE.Color(0xdbe4ef) : new THREE.Color(0xffffff),
      // 开启双面渲染，杜绝任何拱廊未封底断面及 X 轴镜像下的背面剔除穿帮
      side: THREE.DoubleSide,
    };

    if (isAlpha) {
      matOptions.transparent = true;
      if (rule.alpha_cutoff !== undefined && rule.alpha_cutoff > 0) {
        matOptions.alphaTest = rule.alpha_cutoff;
        matOptions.depthWrite = true;
      } else if (
        rule.alpha_cutoff === 0 ||
        lowerMat.includes('light') ||
        lowerMat.includes('beam') ||
        lowerMat.includes('glow')
      ) {
        // 柔和光束/窗光/特效：平滑 Alpha 混合，关闭深度写入避免方块穿帮
        matOptions.alphaTest = 0;
        matOptions.depthWrite = false;
      } else {
        matOptions.alphaTest = 0.45;
        matOptions.depthWrite = true;
      }
    }

    const mat = new THREE.MeshStandardMaterial(matOptions);
    if (
      lowerMat.includes('lava') ||
      lowerMat.includes('magma') ||
      lowerMat.includes('water') ||
      lowerMat.includes('stream') ||
      lowerMat.includes('flow') ||
      lowerMat.includes('smoke')
    ) {
      mat.userData.uvScrollSpeed = new THREE.Vector2(0.0, 0.02);
    }
    this.materialCache.set(cacheKey, mat);
    return mat;
  }

  /**
   * 加载指定 OBJ 网格模型并进行几何缓存
   */
  private async loadModelMesh(meshName: string, themePath: string, optional = false): Promise<THREE.Group> {
    const modelUrl = `${themePath}/models/${meshName}.obj`;
    const cached = this.modelCache.get(modelUrl);
    if (cached) return cached;
    let pending = this.modelLoading.get(modelUrl);
    if (!pending) {
      pending = resourceFetch(modelUrl, { signal: this.signal }).then(async response => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const text = await response.text();
        this.signal?.throwIfAborted();
        const group = this.objLoader.parse(normalizeUnityObjFaces(text));
        if (!group.children.some(child => (child as THREE.Mesh).isMesh &&
            (child as THREE.Mesh).geometry.getAttribute('position')?.count >= 3))
          throw Error('OBJ contains no triangles');
        this.modelCache.set(modelUrl, group);
        return group;
      }).finally(() => this.modelLoading.delete(modelUrl));
      this.modelLoading.set(modelUrl, pending);
    }
    try {
      return await pending;
    } catch (error) {
      if (!optional) throw new Error(`Failed to load required field mesh: ${modelUrl}`, { cause: error });
      console.warn(`[FieldModelLoader] Skipping optional decoration ${modelUrl}`, error);
      return new THREE.Group();
    }
  }

  /**
   * 获取材质规则字典
   */
  public async getMaterialRules(matId: string, side: 'near' | 'far' = 'near'): Promise<Record<string, MaterialRule>> {
    const key = `${matId}:${side}`;
    if (this.rulesCache.has(key)) {
      return this.rulesCache.get(key)!;
    }
    const themePath = `${this.assetBasePath}/${matId}`;
    let fallback = false;
    let rules: Record<string, MaterialRule>;
    try {
      {
        const resp = await resourceFetch(`${themePath}/source_materials_${side}.json`, { signal: this.signal });
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        rules = await this.readJSON(resp);
      }
    } catch (error) {
      this.signal?.throwIfAborted();
      console.warn(`[FieldModelLoader] Failed to fetch material_rules for ${matId}, using default rules.`, error);
      fallback = true;
      rules = structuredClone(defaultMat01Rules) as unknown as Record<string, MaterialRule>;
    }
    if (!/^Mat_00[12]$/.test(matId)) {
      await ensureNativeFieldPrograms();
    }
    for (const [name, rule] of Object.entries(rules)) {
      const queue=(sourceRenderQueues as Record<string,number>)[`${matId}/${side}/${name}`];
      if (queue!==undefined) (rule as unknown as SourceMaterialRule).render_queue=queue;
      const binding = nativeFieldBinding(matId, side, name);
      if (binding && binding.shader === (rule as unknown as SourceMaterialRule).shader)
        (rule as unknown as SourceMaterialRule).native_field = binding;
    }
    if (!fallback) this.rulesCache.set(key, rules);
    return rules;
  }

  /**
   * 获取近端节点树 (Near Nodes)
   */
  public async getNearNodes(matId: string): Promise<FieldNodeInfo[]> {
    if (this.nearNodesCache.has(matId)) {
      return this.nearNodesCache.get(matId)!;
    }
    const themePath = `${this.assetBasePath}/${matId}`;
    let nodes: FieldNodeInfo[];
    if (matId === 'Mat_001') {
      nodes = defaultMat01NearFullNodes as unknown as FieldNodeInfo[];
    } else {
      const response = await resourceFetch(`${themePath}/near_nodes_full.json`, { signal: this.signal });
      if (!response.ok) throw new Error(`Missing full near hierarchy for ${matId}: HTTP ${response.status}`);
      nodes = await this.readJSON(response);
    }
    this.nearNodesCache.set(matId, nodes);
    return nodes;
  }

  /**
   * 获取远端节点树 (Far Nodes)
   */
  public async getFarNodes(matId: string): Promise<FieldNodeInfo[]> {
    if (this.farNodesCache.has(matId)) {
      return this.farNodesCache.get(matId)!;
    }
    const themePath = `${this.assetBasePath}/${matId}`;
    let nodes: FieldNodeInfo[];
    if (matId === 'Mat_001') {
      nodes = defaultMat01FarFullNodes as unknown as FieldNodeInfo[];
    } else {
      const response = await resourceFetch(`${themePath}/far_nodes_full.json`, { signal: this.signal });
      if (!response.ok) throw new Error(`Missing full far hierarchy for ${matId}: HTTP ${response.status}`);
      nodes = await this.readJSON(response);
    }
    this.farNodesCache.set(matId, nodes);
    return nodes;
  }

  /**
   * 校准 floor_default 等带编号的通配网格名称
   */
  private resolveTargetMesh(mesh: string, name: string): string {
    if (mesh === 'floor_default') {
      const cleanName = name.toLowerCase().trim();
      if (cleanName === 'floor_default') {
        return 'floor_default_floor_default';
      } else if (cleanName === 'floor_default 1') {
        return 'floor_default_floor_default_1';
      } else if (cleanName === 'floor_default 2') {
        return 'floor_default_floor_default_2';
      } else if (cleanName === 'floor_default 3') {
        return 'floor_default_floor_default_3';
      } else if (cleanName === 'floor_default 4') {
        return 'floor_default_floor_default_4';
      }
    }
    return mesh;
  }

  /**
   * Build the exported Unity hierarchy instead of flattening every object into
   * the half-field root. AnimationClip bindings store local transforms, so a
   * flattened object receives its parent's local Y offset as a world offset
   * (the classic "field flies into the sky" failure at P2/P3).
   */
  private async loadHierarchicalHalf(matId: string, side: 'near' | 'far'): Promise<THREE.Group> {
    const themePath = `${this.assetBasePath}/${matId}`;
    const materialRules = await this.getMaterialRules(matId, side);
    const loadedNodes = side === 'near' ? await this.getNearNodes(matId) : await this.getFarNodes(matId);
    // 保留完整 Unity 层级，供场地本体 AnimationClip 以原始路径寻址。
    // M07188/tap2 按源骨架和源点击显隐装配，独立于 Mate 桌宠。
    const nodes = loadedNodes;
    if (!nodes.length) throw new Error(`Empty full hierarchy: ${matId}:${side}`);

    const halfGroup = new THREE.Group();
    halfGroup.name = `${matId}_${side}_assembly`;
    halfGroup.userData = { matId, side };

    const ownedMaterials = new Set<THREE.Material>();
    halfGroup.userData.ownedMaterials = ownedMaterials;
    halfGroup.userData.sourceParticles = [];
    halfGroup.userData.assetPath = themePath;
    this.assetUsers.set(themePath, (this.assetUsers.get(themePath) ?? 0) + 1);
    try {
      await this.buildFieldHalf(halfGroup, nodes, materialRules, themePath, ownedMaterials);
      return halfGroup;
    } catch (error) {
      this.cancelFieldAnimation(halfGroup);
      throw error;
    }
  }

  private async buildFieldHalf(
    halfGroup: THREE.Group,
    nodes: FieldNodeInfo[],
    materialRules: Record<string, MaterialRule>,
    themePath: string,
    ownedMaterials: Set<THREE.Material>,
  ): Promise<void> {
    const { matId, side } = halfGroup.userData;
    const [extraUVs, tangents] = await Promise.all([staticFieldUVs(matId, side), fieldTangents(matId, side)]);
    const assetRoot = nodes.map(node => node.path?.split('/')[0]).find(Boolean);
    const animationPath = (node: FieldNodeInfo): string => {
      const rawPath = node.path || node.name;
      const parts = rawPath.split('/').filter(Boolean);
      if (assetRoot && parts[0] === assetRoot) return parts.slice(1).join('/');
      return rawPath;
    };

    const pending = nodes.map(async node => {
      const path = animationPath(node);
      let nodeObject: THREE.Object3D;
      let visualObject: THREE.Object3D | null = null;
      let materials: THREE.Material[] = [];

      if (node.mesh) {
        const isDefaultActive = true;
        const lowerName = node.name.toLowerCase();
        materials =
          node.materials && node.materials.length > 0
            ? node.materials.map(name => this.createMaterialFromRule(name ?? 'Lit', materialRules, themePath))
            : [
                this.createMaterialFromRule(
                  (node.mesh_name ?? node.mesh) === 'stoneDebri01' ? 'fxm_bg_stone_001_b' : 'Lit',
                  materialRules,
                  themePath,
                ),
              ];
        const targetMesh = node.mesh_source ? node.mesh : this.resolveTargetMesh(node.mesh, node.name);
        if (node.skin) {
          const skin = await this.loadSkin(`${themePath}/models/${node.skin}`);
          attachFieldUVs(skin.geometry, node, extraUVs);
          const mesh = new THREE.SkinnedMesh(skin.geometry, materials);
          mesh.userData.sourceBoneInverses = skin.inverses;
          mesh.frustumCulled = false;
          visualObject = new THREE.Group();
          visualObject.add(mesh);
        } else if (node.geometry) {
          const source = await this.loadSkin(`${themePath}/models/${node.geometry}`);
          visualObject = new THREE.Group();
          attachFieldUVs(source.geometry, node, extraUVs);
          if (materials.some(m => m.userData.requiresStaticSourceTangent))
            attachFieldTangents(source.geometry, node.mesh, tangents);
          visualObject.add(new THREE.Mesh(source.geometry, materials));
        } else {
          // Only explicitly decorative debris can be absent. Unknown meshes may carry the board.
          const optional = (node.mesh_name ?? node.mesh) === 'stoneDebri01';
          visualObject = (await this.loadModelMesh(targetMesh, themePath, optional)).clone(true);
        }
        if (materials.some(material => material.userData.requiresStaticSourceTangent)) {
          if (node.skin || !node.geometry) throw new Error(`Source tangent material requires static source geometry: ${node.name}`);
          visualObject.traverse(object => {
            if ((object as THREE.Mesh).isMesh && !(object as THREE.Mesh).geometry.getAttribute('nativeTangent'))
              throw new Error(`Missing source tangent data: ${node.name}`);
          });
        }
        // Identity-addressed files are untouched UnityPy OBJs (X-reflected).
        // Undo that reflection ONLY on the visual child, keeping every Unity
        // node and animation in the same raw local basis. DuelBoardRoot applies
        // the single scene-wide Unity -> Three reflection as before.
        if (node.mesh_source && !node.skin && !node.geometry) visualObject.scale.x = -1;
        nodeObject = new THREE.Bone();
        nodeObject.name = node.name;
        visualObject.name = `${node.name}__visual`;
        nodeObject.add(visualObject);

        let phaseType = node.phase_type;
        if (!phaseType) {
          if (lowerName.includes('floor_default')) phaseType = 'floor_intact';
          else if (lowerName.includes('anim_01')) phaseType = 'crack_light';
          else if (lowerName.includes('anim_02') || lowerName.includes('anim_03')) phaseType = 'crack_heavy';
          else if (lowerName.includes('anim_04') || lowerName.includes('duplicate')) phaseType = 'collapse';
          else if (lowerName.includes('floor_destroy')) phaseType = 'crack_base';
          else phaseType = 'environment';
        }

        visualObject.visible = isDefaultActive && node.renderer_enabled !== false;
        nodeObject.visible = node.active_self !== false;
        nodeObject.userData = {
          name: node.name,
          animationPath: path,
          phaseType,
          basePosY: node.position[1],
          visualObject,
          renderingAllowed: isDefaultActive,
          isUnityNode: true,
        };
      } else {
        nodeObject = new THREE.Bone();
        nodeObject.name = node.name;
        nodeObject.visible = node.active_self !== false;
        nodeObject.userData = {
          name: node.name,
          animationPath: path,
          phaseType: 'environment',
          basePosY: node.position[1],
          isUnityNode: true,
        };
      }

      nodeObject.position.fromArray(node.position);
      nodeObject.quaternion.set(node.rotation[0], node.rotation[1], node.rotation[2], node.rotation[3]);
      nodeObject.scale.set(node.scale[0], node.scale[1], node.scale[2]);

      if (materials.length > 0) {
        materials = materials.map(material => {
          const clone = material.clone();
          ownedMaterials.add(clone);
          const base = material as THREE.ShaderMaterial,
            shader = clone as THREE.ShaderMaterial;
          if (base.uniforms?.sourceMap) shader.uniforms.sourceMap.value = base.uniforms.sourceMap.value;
          for (const [name, uniform] of Object.entries(base.uniforms ?? {}))
            if ((uniform.value as THREE.Texture)?.isTexture) shader.uniforms[name].value = uniform.value;
          return clone;
        });
        if (node.skin || node.geometry) fieldQueues.assignFieldGroups(visualObject!, materials);
        let meshIndex = 0;
        visualObject?.traverse(child => {
          if (!(child as THREE.Mesh).isMesh) return;
          const mesh = child as THREE.Mesh;
          if (mesh.geometry.attributes.color) mesh.geometry.setAttribute('nativeColor', mesh.geometry.attributes.color);
          const submeshIndex = Number(mesh.name.match(/_(\d+)$/)?.[1] ?? meshIndex);
          if (!node.skin && !node.geometry) mesh.material = materials[submeshIndex] ?? materials[materials.length - 1];
          fieldQueues.applySourceRenderQueue(mesh);
          for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material])
            fieldMaterials.bindFieldVertexInputs(mesh.geometry, material);
          mesh.castShadow = false;
          mesh.receiveShadow = false;
          meshIndex += 1;
        });
      }
      if (materials.length) fieldMaterials.bindMaterialProperties(nodeObject, materials);

      return nodeObject;
    });
    const objects = await allFieldAssets(pending);
    const { byId: objectById, byPath: fullObjectByPath } = assembleSourceFieldHierarchy(nodes, objects, halfGroup);
    const objectByPath = new Map([...fullObjectByPath].map(([path, object]) => [animationPath({name: path, path} as FieldNodeInfo), object]));

    halfGroup.updateMatrixWorld(true);
    for (const node of nodes)
      if (node.skin) {
        const object = node.source_object_id ? objectById.get(node.source_object_id)! : objectByPath.get(animationPath(node))!;
        const parts = object.userData.visualObject.children as THREE.SkinnedMesh[];
        const bones = (node.bones ?? []).map(path => objectByPath.get(path?.split('/').slice(1).join('/') ?? ''));
        if (bones.some(bone => !bone)) throw new Error(`Missing source bone: ${node.path}`);
        const skeleton = new THREE.Skeleton(bones as THREE.Bone[], parts[0].userData.sourceBoneInverses);
        for (const part of parts) part.bind(skeleton, new THREE.Matrix4());
      }
    this.damageAnimationPlayer.rememberRestPose(halfGroup);
    const key = `${themePath}:${side}`;
    let document = this.originalDocuments.get(key);
    if (!document) {
      document = resourceFetch(`${themePath}/field_animations_${side}.json`, { signal: this.signal }).then(response => {
        if (!response.ok) throw new Error(`Original Animator document missing: ${key}`);
        return this.readJSON(response) as Promise<OriginalFieldDocument>;
      });
      this.originalDocuments.set(key, document);
      const request = document;
      void request.catch(() => {
        if (this.originalDocuments.get(key) === request) this.originalDocuments.delete(key);
      });
      if (this.originalDocuments.size > 4) this.originalDocuments.delete(this.originalDocuments.keys().next().value!);
    }
    const runtime = new OriginalFieldRuntime(halfGroup, await document, (name, volume) => {
      void fieldSoundPlayer.playSound(name, volume, () => !runtime.isDisposed);
    });
    halfGroup.userData.originalRuntime = runtime;
    const soundId = runtime.managerName.match(/Mat_(\d+)/i)?.[1];
    await fieldSoundPlayer.preload([
      `SE_FIELD_MAT${soundId}_TAP`,
      `SE_FIELD_MAT${soundId}_TAP_P`,
      `SE_FIELD_MAT${soundId}_TAP_R`,
    ], this.signal);
    this.signal?.throwIfAborted();
    const particleResponse = await resourceFetch(`${themePath}/particles_${side}.json`, { signal: this.signal });
    if (!particleResponse.ok) throw new Error(`Original particle document missing: ${matId}:${side}`);
    const descriptors = (await this.readJSON(particleResponse)) as SourceParticle[];
    halfGroup.userData.sourceParticles = await allFieldAssets(
      descriptors
        .filter(source => source.renderer?.m_Enabled)
        .map(async source => {
          const object = source.source_object_id ? objectById.get(source.source_object_id) : objectByPath.get(source.path.split('/').slice(1).join('/'));
          if (!object) throw new Error(`Original particle node missing: ${source.path}`);
          const sharedGeometry = source.renderer.m_RenderMode === 4 && source.mesh;
          const geometry = sharedGeometry
            ? (await this.loadSkin(`${themePath}/models/${source.mesh}.geometry.json`)).geometry
            : new THREE.PlaneGeometry(1, 1);
          const base = this.createMaterialFromRule(source.materials[0] ?? 'Lit', materialRules, themePath);
          if (base.userData.requiresParticleSourceTangent && sharedGeometry)
            attachFieldTangents(geometry, sharedGeometry, tangents);
          const material = base.clone();
          ownedMaterials.add(material);
          if ((base as THREE.ShaderMaterial).uniforms?.sourceMap)
            (material as THREE.ShaderMaterial).uniforms.sourceMap.value = (
              base as THREE.ShaderMaterial
            ).uniforms.sourceMap.value;
          for (const [name, uniform] of Object.entries((base as THREE.ShaderMaterial).uniforms ?? {}))
            if ((uniform.value as THREE.Texture)?.isTexture)
              (material as THREE.ShaderMaterial).uniforms[name].value = uniform.value;
          fieldMaterials.bindMaterialProperties(object, [material]);
          try {
            const particle = new SourceParticles(object, halfGroup, source, geometry, material);
            ownedMaterials.delete(material); // The particle owns its base material.
            halfGroup.userData.sourceParticles.push(particle);
            return particle;
          } catch (error) {
            if (!sharedGeometry) geometry.dispose();
            throw error;
          }
        }),
    );
  }

  private loadSkin(url: string) {
    let pending = this.skinCache.get(url);
    if (!pending) {
      pending = resourceFetch(url, { signal: this.signal }).then(async response => {
        if (!response.ok) throw new Error(`Source skinned mesh missing: ${url}`);
        const data = await this.readJSON(response);
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(data.position, 3));
        if (data.normal.length) geometry.setAttribute('normal', new THREE.Float32BufferAttribute(data.normal, 3));
        if (data.uv.length) geometry.setAttribute('uv', new THREE.Float32BufferAttribute(data.uv, 2));
        if (data.color?.length) geometry.setAttribute('color', new THREE.Float32BufferAttribute(data.color, 4));
        if (data.tangent?.length) geometry.setAttribute('nativeTangent', new THREE.Float32BufferAttribute(data.tangent, 4));
        if (data.skinIndex.length)
          geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(data.skinIndex, 4));
        if (data.skinWeight.length)
          geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(data.skinWeight, 4));
        geometry.setIndex(data.index);
        for (const group of data.groups) geometry.addGroup(group.start, group.count, group.materialIndex);
        if (!data.normal.length) geometry.computeVertexNormals();
        return { geometry, inverses: data.bindPoses.map((array: number[]) => new THREE.Matrix4().fromArray(array)) };
      });
      this.skinCache.set(url, pending);
      const request = pending;
      void request.catch(() => {
        if (this.skinCache.get(url) === request) this.skinCache.delete(url);
      });
    }
    return pending;
  }

  public triggerOriginal(group: THREE.Group, trigger: string): void {
    (group.userData.originalRuntime as OriginalFieldRuntime | undefined)?.trigger(trigger);
  }

  public tapOriginal(group: THREE.Group): boolean {
    return (group.userData.originalRuntime as OriginalFieldRuntime | undefined)?.tap() ?? false;
  }

  public updateOriginal(group: THREE.Group, delta: number, camera: THREE.Camera): void {
    (group.userData.originalRuntime as OriginalFieldRuntime | undefined)?.update(delta);
    group.updateMatrixWorld(true);
    for (const particles of group.userData.sourceParticles ?? []) particles.update(delta, camera);
  }

  /**
   * 装配我方近端半场 (Near Mat)
   * 100% 独立于远端，可自由装配任意主题
   */
  public async loadNearHalf(matId: string = 'Mat_001'): Promise<THREE.Group> {
    return this.loadHierarchicalHalf(matId, 'near');
  }

  /**
   * 装配对方远端半场 (Far Mat)
   * 使用该主题独立 far_nodes_full.json，不将缺失远端伪装成近端镜像
   */
  public async loadFarHalf(matId: string = 'Mat_001'): Promise<THREE.Group> {
    return this.loadHierarchicalHalf(matId, 'far');
  }

  /**
   * 成对获取双方半场 (Near 与 Far 独立装配)
   */
  public async loadDualMats(
    nearId: string = 'Mat_001',
    farId: string = 'Mat_001',
  ): Promise<{ nearGroup: THREE.Group; farGroup: THREE.Group }> {
    const [near, far] = await Promise.allSettled([this.loadNearHalf(nearId), this.loadFarHalf(farId)]);
    if (near.status === 'fulfilled' && far.status === 'fulfilled') {
      return { nearGroup: near.value, farGroup: far.value };
    }
    if (near.status === 'fulfilled') this.cancelFieldAnimation(near.value);
    if (far.status === 'fulfilled') this.cancelFieldAnimation(far.value);
    if (near.status === 'rejected') throw near.reason;
    if (far.status === 'rejected') throw far.reason;
    throw Error('Field halves did not load');
  }

  /**
   * 通用场地装配主入口 (双半场同主题快捷方式)
   */
  public async loadMatTheme(matId: string = 'Mat_001'): Promise<THREE.Group> {
    const duelFieldGroup = new THREE.Group();
    duelFieldGroup.name = `DuelField_${matId}`;
    const { nearGroup, farGroup } = await this.loadDualMats(matId, matId);
    duelFieldGroup.add(nearGroup);
    duelFieldGroup.add(farGroup);
    return duelFieldGroup;
  }

  public cancelDamageAnimation(group: THREE.Group): void {
    this.damageAnimationPlayer.cancel(group);
  }

  /**
   * Geometry swaps are driven by the original absolute local clip transforms.
   * All floor pieces/submeshes retain their renderer flags: a name such as
   * anim_01 or a submesh suffix _1 is not a phase/visibility declaration.
   */
  public async applyFieldPhase(group: THREE.Group, phase: 1 | 2 | 3 | 4, animate: boolean = true): Promise<void> {
    const previous = (group.userData.requestedDamagePhase ?? 1) as 1 | 2 | 3 | 4;
    group.userData.requestedDamagePhase = phase;
    const runtime = group.userData.originalRuntime as OriginalFieldRuntime | undefined;
    if (runtime) {
      if (!animate || phase <= previous) runtime.seekPhase(phase);
      else for (let next = previous + 1; next <= phase; next++) runtime.trigger(`DamagePhase${next - 1}ToPhase${next}`);
      return;
    }
    this.damageAnimationPlayer.setAssetBasePath(this.assetBasePath);
    await this.damageAnimationPlayer.setPhase(
      group,
      group.userData.matId,
      group.userData.side,
      previous,
      phase,
      animate,
      true,
    );
  }

  /**
   * 播放场地本体的开场动画，并进入该场地自己的常驻循环。
   */
  public async initializeFieldAnimation(
    group: THREE.Group,
    phase: 1 | 2 | 3 | 4 = 1,
    playStart = true,
  ): Promise<boolean> {
    const runtime = group.userData.originalRuntime as OriginalFieldRuntime | undefined;
    if (runtime) {
      if (phase !== 1) runtime.seekPhase(phase);
      else if (playStart) runtime.trigger('StartToPhase1');
      return true;
    }
    this.damageAnimationPlayer.setAssetBasePath(this.assetBasePath);
    if (playStart) {
      return this.damageAnimationPlayer.playFieldAnimation(
        group,
        group.userData?.matId ?? 'Mat_001',
        group.userData?.side ?? 'near',
        'start',
        phase,
      );
    }
    return this.damageAnimationPlayer.startFieldIdle(
      group,
      group.userData?.matId ?? 'Mat_001',
      group.userData?.side ?? 'near',
      phase,
    );
  }

  /**
   * 播放场地本体的普通受击动画，不触碰 M07188/tap2 挂件。
   */
  public async playFieldDamageAnimation(group: THREE.Group, phase: 1 | 2 | 3 | 4): Promise<boolean> {
    if (group.userData.originalRuntime) {
      this.triggerOriginal(group, 'PhaseToDamagePhaseAll');
      return true;
    }
    this.damageAnimationPlayer.setAssetBasePath(this.assetBasePath);
    return this.damageAnimationPlayer.playFieldAnimation(
      group,
      group.userData?.matId ?? 'Mat_001',
      group.userData?.side ?? 'near',
      'damage',
      phase,
    );
  }

  /**
   * 播放场地本体的 TapAll/TapPhase* 动画。
   */
  public async playFieldTapAnimation(group: THREE.Group, side: 'near' | 'far', phase: 1 | 2 | 3 | 4): Promise<boolean> {
    if (group.userData.originalRuntime) return this.tapOriginal(group);
    this.damageAnimationPlayer.setAssetBasePath(this.assetBasePath);
    return this.damageAnimationPlayer.playFieldAnimation(group, group.userData?.matId ?? 'Mat_001', side, 'tap', phase);
  }

  public cancelFieldAnimation(group: THREE.Group): void {
    if (group.userData.resourcesReleased) return;
    group.userData.resourcesReleased = true;
    (group.userData.originalRuntime as OriginalFieldRuntime | undefined)?.dispose();
    for (const particles of group.userData.sourceParticles ?? []) particles.dispose();
    this.damageAnimationPlayer.cancelFieldAnimations(group);
    const materials = new Set<THREE.Material>(group.userData.ownedMaterials);
    const skeletons = new Set<THREE.Skeleton>();
    group.traverse(object => {
      if (object instanceof THREE.SkinnedMesh && object.skeleton) skeletons.add(object.skeleton);
      if ((object as THREE.Mesh).isMesh)
        for (const material of Array.isArray((object as THREE.Mesh).material)
          ? ((object as THREE.Mesh).material as THREE.Material[])
          : [(object as THREE.Mesh).material as THREE.Material])
          materials.add(material);
    });
    for (const skeleton of skeletons) skeleton.dispose();
    for (const material of materials) material.dispose();
    group.userData.ownedMaterials?.clear();
    const path = group.userData.assetPath as string | undefined;
    if (!path) return;
    const remaining = (this.assetUsers.get(path) ?? 1) - 1;
    if (remaining > 0) {
      this.assetUsers.set(path, remaining);
      return;
    }
    this.assetUsers.delete(path);
    const modelGeometries = new Set<THREE.BufferGeometry>();
    const modelMaterials = new Set<THREE.Material>();
    for (const [key, model] of this.modelCache) {
      if (!key.startsWith(path + '/models/')) continue;
      this.modelCache.delete(key);
      model.traverse(object => {
        const renderable = object as THREE.Mesh;
        if (renderable.geometry) modelGeometries.add(renderable.geometry);
        if (renderable.material)
          for (const material of Array.isArray(renderable.material) ? renderable.material : [renderable.material])
            modelMaterials.add(material);
      });
    }
    for (const geometry of modelGeometries) geometry.dispose();
    for (const material of modelMaterials) material.dispose();
    for (const [key, pending] of this.skinCache)
      if (key.startsWith(path + '/')) {
        this.skinCache.delete(key);
        void pending.then(asset => asset.geometry.dispose(), error =>
          console.warn('[FieldModelLoader] Skinned geometry unavailable during release', error));
      }
    const textures = new Set<THREE.Texture>();
    for (const [key, texture] of this.textureCache) {
      if (!key.startsWith(path + '/textures/')) continue;
      this.textureCache.delete(key);
      textures.add(texture);
    }
    for (const [key, material] of this.materialCache)
      if (key.startsWith(path + '_')) {
        const texture =
          (material as THREE.MeshBasicMaterial).map ?? (material as THREE.ShaderMaterial).uniforms?.sourceMap?.value;
        if (texture) textures.add(texture);
        const alphaMap = (material as THREE.MeshBasicMaterial).alphaMap;
        if (alphaMap) textures.add(alphaMap);
        for (const uniform of Object.values((material as THREE.ShaderMaterial).uniforms ?? {}))
          if ((uniform.value as THREE.Texture)?.isTexture && !(uniform.value as THREE.DepthTexture).isDepthTexture)
            textures.add(uniform.value as THREE.Texture);
        material.dispose();
        this.materialCache.delete(key);
      }
    // Built-ins and their sampler variants are owned by the native material.
    for (const texture of textures) if (!texture.userData.nativeBuiltin) texture.dispose();
    for (const key of this.originalDocuments.keys()) if (key.startsWith(path + ':')) this.originalDocuments.delete(key);
    const mat = group.userData.matId as string;
    this.nearNodesCache.delete(mat);
    this.farNodesCache.delete(mat);
    this.rulesCache.delete(`${mat}:near`);
    this.rulesCache.delete(`${mat}:far`);
  }

  /** Release any cached GPU resources left behind by cancelled or failed scene loads. */
  public dispose(): void {
    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();
    const textures = new Set<THREE.Texture>();
    const collectModel = (model: THREE.Group) => {
      model.traverse(object => {
        const renderable = object as THREE.Mesh;
        if (renderable.geometry) geometries.add(renderable.geometry);
        if (renderable.material)
          for (const material of Array.isArray(renderable.material) ? renderable.material : [renderable.material])
            if (material) materials.add(material);
      });
    };
    for (const model of this.modelCache.values()) collectModel(model);
    this.modelCache.clear();
    for (const pending of this.modelLoading.values()) {
      void pending.then(model => {
        const lateGeoms = new Set<THREE.BufferGeometry>();
        const lateMats = new Set<THREE.Material>();
        model.traverse(object => {
          const renderable = object as THREE.Mesh;
          if (renderable.geometry) lateGeoms.add(renderable.geometry);
          if (renderable.material)
            for (const m of Array.isArray(renderable.material) ? renderable.material : [renderable.material])
              if (m) lateMats.add(m);
        });
        for (const g of lateGeoms) g.dispose();
        for (const m of lateMats) m.dispose();
      }, () => {});
    }
    this.modelLoading.clear();
    for (const pending of this.skinCache.values()) {
      void pending.then(asset => asset.geometry.dispose(), () => {});
    }
    this.skinCache.clear();
    for (const texture of this.textureCache.values()) textures.add(texture);
    this.textureCache.clear();
    for (const material of this.materialCache.values()) {
      const texture =
        (material as THREE.MeshBasicMaterial).map ?? (material as THREE.ShaderMaterial).uniforms?.sourceMap?.value;
      if (texture) textures.add(texture);
      const alphaMap = (material as THREE.MeshBasicMaterial).alphaMap;
      if (alphaMap) textures.add(alphaMap);
      for (const uniform of Object.values((material as THREE.ShaderMaterial).uniforms ?? {}))
        if ((uniform.value as THREE.Texture)?.isTexture && !(uniform.value as THREE.DepthTexture).isDepthTexture)
          textures.add(uniform.value as THREE.Texture);
      materials.add(material);
    }
    this.materialCache.clear();
    for (const geometry of geometries) geometry.dispose();
    for (const material of materials) material.dispose();
    for (const texture of textures) if (!texture.userData?.nativeBuiltin) texture.dispose();
    this.originalDocuments.clear();
    this.nearNodesCache.clear();
    this.farNodesCache.clear();
    this.rulesCache.clear();
    this.assetUsers.clear();
  }
}
