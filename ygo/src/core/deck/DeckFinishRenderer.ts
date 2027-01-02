import { resourceFetch, resourceObjectURL } from '../resources/ResourceLoader';
import { finishShader, type FinishMaterial, type TextureRecord } from './DeckFinishShader';
import { cardFinishMaterial, type FinishCatalog } from './DeckFinishMaterial';
import { rasterDeckCard } from './DeckCardRaster';
import type { Card } from './DeckEditorModel';
import type { CardFinish } from './SourceCardFinish';

const identityMatrix = [1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1];
type FinishAssets = {
  material: FinishMaterial;
  pipeline: Pipeline;
  face: WebGLTexture;
  name: WebGLTexture;
  textures: Map<string, WebGLTexture>;
};
type View = FinishAssets & {
  canvas: HTMLCanvasElement;
  bindings?: ReturnType<typeof finishBindings>;
};
type Slot = {
  canvas: HTMLCanvasElement;
  source: () => SVGSVGElement;
  card: Card;
  finish: CardFinish;
  variant: string;
  key: string;
  setError: (failed: boolean) => void;
  visible: boolean;
  shared?: SharedFinish;
};
type SharedFinish = { slots: Set<Slot>; controller: AbortController; assets?: FinishAssets };
type Pipeline = { program: WebGLProgram; buffers: { key: string; data: Float32Array; location: WebGLUniformLocation | null }[] };
function finishBindings(m: FinishMaterial, pipeline: Pipeline) {
  const clock = [0, 0, 0, 0];
  const writes: { buffer: Pipeline['buffers'][number]; value: number[]; offset: number; count: number }[] = [];
  const globals:Record<string,number[]>={
    unity_MatrixVP:identityMatrix,unity_ObjectToWorld:identityMatrix,unity_WorldToObject:identityMatrix,unity_MatrixV:identityMatrix,
    unity_WorldTransformParams:[0,0,0,1], _TimeParameters:clock,
    _GlobalMipBias:[0,0],_MainLightPosition:[0,0,-1,0],_MainLightColor:[1,1,1,1],
    _WorldSpaceCameraPos:[0,0,-10],unity_OrthoParams:[1,1,0,1],_isFade:[0],
    _CardExtensionNormal_TexelSize:[1/724,1/175,724,175],
  };

  for(const [stageName,stage] of Object.entries(m.form.passes[0].stages)) {
    const prefix=stageName==='progVertex'?'vs':'ps';
    for(const field of stage.uniform_bindings) {
      const buffer=pipeline.buffers.find(b=>b.key===`${prefix}cb${field.buffer}`);
      if (!buffer) continue;
      const value=globals[field.name] ?? (field.name in m.floats ? [m.floats[field.name]] : m.colors[field.name] ?? m.form.defaults[field.name]);
      if(!value) throw Error(`卡面程序缺少原始输入 ${field.name}`);
      const offset = field.offset / 4;
      // DXBC keeps only used registers: WorldToObject retains three rows of a 4x4 matrix.
      const count = Math.min(field.kind === 'matrix' ? 16 : field.width!, buffer.data.length - offset);
      if (!Number.isInteger(offset) || offset < 0 || !Number.isInteger(count) || count < 0 || value.length < count)
        throw Error(`Invalid finish binding ${buffer.key} / ${field.name}`);
      writes.push({ buffer, value, offset, count });
    }
  }
  return { clock, writes };
}

/** One context per editor lifetime; 90 library cards never create 90 WebGL contexts. */
export class DeckFinishRenderer {
  private surface = document.createElement('canvas');
  private gl: WebGL2RenderingContext;
  private slots = new Map<HTMLCanvasElement, Slot>();
  private views = new Map<Slot, View>();
  private sharedFinishes = new Map<string, SharedFinish>();
  private pipelines = new Map<string, Pipeline>();
  private textures = new Map<string, Promise<WebGLTexture>>();
  private loadedTextures = new Set<WebGLTexture>();
  private whiteTexture?: WebGLTexture;
  private catalog?: Promise<FinishCatalog>;
  private observer: IntersectionObserver;
  private frame = 0;
  private vertexBuffer: WebGLBuffer;
  private contextLost = false;
  private generation = 0;
  private createVertexBuffer() {
    const gl = this.gl;
    const buffer = gl.createBuffer();
    if (!buffer) throw Error('无法创建卡面顶点缓冲');
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, -1,1, 1,-1, 1,1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
    return buffer;
  }
  private onContextLost = (event: Event) => {
    event.preventDefault();
    this.contextLost = true;
    this.generation++;
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    for (const slot of this.slots.values()) this.leave(slot);
    this.pipelines.clear();
    this.textures.clear();
    this.loadedTextures.clear();
    this.whiteTexture = undefined;
  };
  private onContextRestored = () => {
    if (this.disposed || !this.contextLost) return;
    try {
      this.vertexBuffer = this.createVertexBuffer();
      this.contextLost = false;
      this.lastTime = 0;
      for (const slot of this.slots.values()) if (slot.visible) this.enter(slot);
    } catch (error) {
      console.error('[DeckFinish] WebGL 恢复失败', error);
      for (const slot of this.slots.values()) if (slot.visible) slot.setError(true);
    }
  };
  private disposed = false;
  private lastTime = 0;
  private base: string;
  constructor(base: string) {
    this.base = base;
    const gl = this.surface.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false });
    if (!gl) throw Error('卡面处理需要 WebGL2');
    this.gl = gl;
    this.vertexBuffer = this.createVertexBuffer();
    this.surface.addEventListener('webglcontextlost', this.onContextLost);
    this.surface.addEventListener('webglcontextrestored', this.onContextRestored);
    const minIntersection = 0.001;
    this.observer = new IntersectionObserver(entries => {
      const visibility = new Map<Slot, boolean>();
      for (const entry of entries) {
        const slot = this.slots.get(entry.target as HTMLCanvasElement);
        if (slot) visibility.set(slot, entry.isIntersecting && entry.intersectionRatio >= minIntersection);
      }
      const leaving: Slot[] = [];
      for (const [slot, visible] of visibility) {
        if (slot.visible === visible) continue;
        slot.visible = visible;
        if (visible) this.enter(slot);
        else leaving.push(slot);
      }
      // Reuse an existing pair when scrolling swaps copies in the same observer batch.
      for (const slot of leaving) this.leave(slot);
    }, { threshold: minIntersection });
  }
  private loadCatalog(): Promise<FinishCatalog> {
    if (!this.catalog) {
      this.catalog = resourceFetch(`${this.base}/finish/programs.json`)
        .then(response => {
          if (!response.ok) throw Error(`卡面程序加载失败 ${response.status}`);
          return response.json();
        })
        .catch(cause => {
          this.catalog = undefined;
          throw cause;
        });
    }
    return this.catalog;
  }
  private upload(image: TexImageSource, record?: TextureRecord): WebGLTexture {
    const gl = this.gl, texture = gl.createTexture();
    if (!texture) throw Error('无法分配卡面纹理');
    try {
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
      // Original ProjectSettings.m_ActiveColorSpace=0 (Gamma): no automatic sRGB decode/encode.
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, image);
      const mip = record ? record.mipCount > 1 : false;
      const nearest = record?.settings.m_FilterMode === 0;
      const minFilter = mip
        ? (nearest ? gl.NEAREST_MIPMAP_NEAREST : gl.LINEAR_MIPMAP_LINEAR)
        : (nearest ? gl.NEAREST : gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, minFilter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, nearest ? gl.NEAREST : gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, record?.settings.m_WrapU === 0 ? gl.REPEAT : gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, record?.settings.m_WrapV === 0 ? gl.REPEAT : gl.CLAMP_TO_EDGE);
      if (mip) gl.generateMipmap(gl.TEXTURE_2D);
      const error = gl.getError();
      if (error !== gl.NO_ERROR) throw Error(`无法上传卡面纹理（WebGL ${error}）`);
      return texture;
    } catch (cause) {
      gl.deleteTexture(texture);
      throw cause;
    }
  }
  private loadTexture(record: TextureRecord): Promise<WebGLTexture> {
    const key = record.path;
    let pending = this.textures.get(key);
    if (!pending) {
      const generation = this.generation;
      pending = resourceObjectURL(`${this.base}/finish/${key}`)
        .then(url => new Promise<HTMLImageElement>((resolve, reject) => {
          const img = new Image();
          img.crossOrigin = 'anonymous';
          img.onload = () => resolve(img);
          img.onerror = () => reject(Error(`无法读取卡面纹理 ${key}`));
          img.src = url;
        }))
        .then(img => {
          if (this.disposed || generation !== this.generation) throw Error('卡面渲染上下文已失效');
          const texture = this.upload(img, record);
          this.loadedTextures.add(texture);
          return texture;
        })
        .catch(cause => {
          if (this.textures.get(key) === pending) this.textures.delete(key);
          throw cause;
        });
      this.textures.set(key,pending);
    }
    return pending;
  }
  private pipeline(material: FinishMaterial): Pipeline {
    const vertexSource = finishShader(material, true);
    const fragmentSource = finishShader(material, false);
    const layout = Object.entries(material.form.passes[0].stages).map(([name, stage]) =>
      [name, material.form.programs[stage.program_index].buffers, stage.uniform_bindings]);
    const kind = JSON.stringify([vertexSource, fragmentSource, layout]);
    const previous = this.pipelines.get(kind);
    if (previous) return previous;
    const gl = this.gl;
    const program = gl.createProgram();
    if (!program) throw Error('无法创建卡面程序');
    try {
      for (const vertex of [true, false]) {
        const shader = gl.createShader(vertex ? gl.VERTEX_SHADER : gl.FRAGMENT_SHADER);
        if (!shader) throw Error('无法创建卡面着色器');
        try {
          gl.shaderSource(shader, vertex ? vertexSource : fragmentSource);
          gl.compileShader(shader);
          if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(`原始卡面程序编译失败：${gl.getShaderInfoLog(shader)}`);
          gl.attachShader(program, shader);
        } finally {
          gl.deleteShader(shader);
        }
      }
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(`原始卡面程序链接失败：${gl.getProgramInfoLog(program)}`);
      const buffers: Pipeline['buffers'] = [];
      for (const [stageName, stage] of Object.entries(material.form.passes[0].stages)) {
        const definition = material.form.programs[stage.program_index];
        const prefix = stageName === 'progVertex' ? 'vs' : 'ps';
        for (const [slot, size] of Object.entries(definition.buffers)) {
          const key = `${prefix}cb${slot}`;
          buffers.push({ key, data: new Float32Array(size * 4), location: gl.getUniformLocation(program, `${key}[0]`) });
        }
      }
      const result = { program, buffers };
      this.pipelines.set(kind, result);
      return result;
    } catch (cause) {
      gl.deleteProgram(program);
      throw cause;
    }
  }

  observe(
    canvas: HTMLCanvasElement,
    source: Slot['source'],
    card: Card,
    finish: CardFinish,
    setError: Slot['setError'],
    variant = '',
  ) {
    this.unobserve(canvas);
    const key = variant ? `${card.id}:${finish}:${variant}` : `${card.id}:${finish}`;
    const slot: Slot = { canvas, source, card, finish, variant, setError, key, visible: false };
    this.slots.set(canvas, slot);
    this.observer.observe(canvas);
    return () => {
      if (this.slots.get(canvas) === slot) this.unobserve(canvas);
    };
  }

  private unobserve(canvas: HTMLCanvasElement) {
    const slot = this.slots.get(canvas);
    if (!slot) return;
    this.observer.unobserve(canvas);
    this.slots.delete(canvas);
    this.leave(slot);
  }

  private enter(slot: Slot) {
    if (this.contextLost || this.disposed) return;
    slot.setError(false);
    const existing = this.sharedFinishes.get(slot.key);
    if (existing) {
      slot.shared = existing;
      existing.slots.add(slot);
      if (existing.assets) this.activate(slot, existing.assets);
      return;
    }

    const shared: SharedFinish = { slots: new Set([slot]), controller: new AbortController() };
    this.sharedFinishes.set(slot.key, shared);
    slot.shared = shared;
    const generation = this.generation;
    void this.prepare(slot.card, slot.finish, shared, slot.variant).then(assets => {
      if (shared.controller.signal.aborted) {
        if (generation === this.generation) this.releaseAssets(assets);
        return;
      }
      shared.assets = assets;
      for (const current of shared.slots) this.activate(current, assets);
    }, cause => {
      const signal = shared.controller.signal;
      if (generation !== this.generation) return;
      if (!signal.aborted || cause !== signal.reason) console.error('[DeckFinish] Could not prepare card finish', cause);
      if (signal.aborted) return;
      for (const current of shared.slots) {
        current.setError(true);
        this.leave(current);
      }
    });
  }

  private async prepare(card: Card, finish: CardFinish, shared: SharedFinish, variant = ''): Promise<FinishAssets> {
    const signal = shared.controller.signal;
    const catalog = await this.loadCatalog();
    signal.throwIfAborted();
    const material = cardFinishMaterial(catalog, card, finish, { fullCustomArt: variant === 'diy-full' });
    const textures = new Map<string, WebGLTexture>();
    await Promise.all(Object.entries(material.textures).filter(([key]) => key !== '_CardExtensionNormal')
      .map(async ([key, record]) => textures.set(key, await this.loadTexture(record))));
    signal.throwIfAborted();
    const raster = await rasterDeckCard(() => shared.slots.values().next().value!.source(), signal);
    signal.throwIfAborted();
    if (!this.whiteTexture) {
      const white = document.createElement('canvas');
      white.width = white.height = 1;
      const context = white.getContext('2d')!;
      context.fillStyle = 'white';
      context.fillRect(0, 0, 1, 1);
      this.whiteTexture = this.upload(white);
      this.loadedTextures.add(this.whiteTexture);
    }
    textures.set('_CardExtensionMask', this.whiteTexture);
    const pipeline = this.pipeline(material);
    const face = this.upload(raster.face);
    try {
      return { material, pipeline, textures, face, name: this.upload(raster.name) };
    } catch (cause) {
      this.gl.deleteTexture(face);
      throw cause;
    }
  }

  private activate(slot: Slot, assets: FinishAssets) {
    const view: View = { canvas: slot.canvas, ...assets };
    try {
      this.draw(view, performance.now() / 1000);
      this.views.set(slot, view);
      if (!this.frame) this.frame = requestAnimationFrame(this.tick);
    } catch (cause) {
      this.failDraw(slot, cause);
    }
  }

  private failDraw(slot: Slot, cause: unknown) {
    console.error('[DeckFinish] Could not draw card finish', cause);
    slot.setError(true);
    this.leave(slot);
  }

  private releaseAssets(assets: FinishAssets) {
    this.gl.deleteTexture(assets.face);
    this.gl.deleteTexture(assets.name);
  }

  private leave(slot: Slot) {
    this.views.delete(slot);
    slot.canvas.dataset.finishReady = 'false';
    if (slot.canvas.width || slot.canvas.height) slot.canvas.width = slot.canvas.height = 0;
    const shared = slot.shared;
    if (shared) {
      slot.shared = undefined;
      shared.slots.delete(slot);
      if (!shared.slots.size) {
        shared.controller.abort();
        this.sharedFinishes.delete(slot.key);
        if (!this.contextLost && shared.assets) this.releaseAssets(shared.assets);
      }
    }
    if (!this.views.size) { cancelAnimationFrame(this.frame);this.frame=0; }
  }
  private draw(view: View, time: number) {
    const gl = this.gl, m = view.material;
    const pipeline = view.pipeline ??= this.pipeline(m);
    const rect=view.canvas.getBoundingClientRect(); if (!rect.width || !rect.height) return;
    const width=Math.min(724,Math.max(64,Math.round(rect.width*devicePixelRatio))), height=Math.round(width*1054/724);
    if (this.surface.width!==width||this.surface.height!==height) {this.surface.width=width;this.surface.height=height;}
    if (view.canvas.width!==width||view.canvas.height!==height) {view.canvas.width=width;view.canvas.height=height;}
    gl.viewport(0,0,width,height); gl.useProgram(pipeline.program); gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);
    gl.uniform2f(gl.getUniformLocation(pipeline.program,'viewport'),width,height);
    const { clock, writes } = view.bindings ??= finishBindings(m, pipeline);
    clock[0] = time;
    clock[1] = Math.sin(time);
    clock[2] = Math.cos(time);
    for (const buffer of pipeline.buffers) buffer.data.fill(0);
    for (const { buffer, value, offset, count } of writes)
      for (let i = 0; i < count; i++) buffer.data[offset + i] = value[i];
    for (const buffer of pipeline.buffers) gl.uniform4fv(buffer.location,buffer.data);
    const stage=m.form.passes[0].stages.progFragment;
    for(const texture of stage.textures) {
      const value=texture.name==='_MainTex'?view.face:texture.name==='_CardExtensionNormal'?view.name:view.textures.get(texture.name);
      if(!value) throw Error(`卡面程序缺少原始纹理 ${texture.name}`);
      gl.activeTexture(gl.TEXTURE0+texture.index);gl.bindTexture(gl.TEXTURE_2D,value);
      gl.uniform1i(gl.getUniformLocation(pipeline.program,`sourceTexture${texture.index}`),texture.index);
    }
    gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.drawArrays(gl.TRIANGLES,0,6);
    const target=view.canvas.getContext('2d')!;target.clearRect(0,0,width,height);target.drawImage(this.surface,0,0);
    view.canvas.dataset.finishReady='true';
  }
  private tick=(now:number)=>{
    this.frame=0;if(this.disposed||this.contextLost||!this.views.size)return;
    if(now-this.lastTime>=33&&!document.hidden) {
      this.lastTime=now;
      for (const [slot, view] of this.views) {
        try { this.draw(view, now / 1000); }
        catch (cause) { this.failDraw(slot, cause); }
      }
    }
    if(this.views.size)this.frame=requestAnimationFrame(this.tick);
  };
  dispose() {
    if (this.disposed) return;
    this.surface.removeEventListener('webglcontextlost', this.onContextLost);
    this.surface.removeEventListener('webglcontextrestored', this.onContextRestored);
    this.disposed=true;cancelAnimationFrame(this.frame);this.observer.disconnect();
    for (const canvas of this.slots.keys()) this.unobserve(canvas);
    for(const pipeline of this.pipelines.values())this.gl.deleteProgram(pipeline.program);
    for (const texture of this.loadedTextures) this.gl.deleteTexture(texture);
    this.loadedTextures.clear();
    this.textures.clear();
    if (this.contextLost) return;
    this.gl.deleteBuffer(this.vertexBuffer);this.gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
}
