<template>
  <span class="source-profile">
    <img v-if="(snapshot || !ready) && !iconFailed" ref="image" :key="snapshotURL || frame"
      :src="snapshotURL || resourceImageURL(icon)" alt="" @error="imageError" />
    <canvas v-if="!snapshot && !plain" ref="canvas" v-show="ready" aria-label="原版头像边框"></canvas>
    <span v-if="error" class="profile-error" :title="error">!</span>
  </span>
</template>

<script lang="ts">
import { resourceImageURL, ResourceTextureLoader } from '../core/resources/ResourceMedia';
import { assetURL } from '../core/resources/ResourceConfig';
import { ref, onMounted, onBeforeUnmount, watch } from 'vue';
import * as THREE from 'three';
import { CardModelLibrary } from '../core/cards/CardModelLibrary';
import { sourceGraveProgram, updateSourceGraveScene } from '../core/renderer/SourceGraveMaterial';

const icon = assetURL('duel-ui/Addressables/Icon/ProfileIcon/SD/ProfileIcon1010001_L.png');
const snapshots = new Map<string, Promise<string>>();
let snapshotQueue: Promise<unknown> = Promise.resolve();
const inputs = (time: number) => ({
  vectors: {
    _GlobalMipBias: new THREE.Vector4(0, 1, 0, 0),
    _TimeParameters: new THREE.Vector4(time, Math.sin(time), Math.cos(time), 0),
  },
  matrices: {},
  textures: {},
});

function createAvatarScene(canvas: HTMLCanvasElement) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, premultipliedAlpha: false });
  renderer.setSize(256, 256, false);
  renderer.setClearColor(0, 0);
  const geometry = new THREE.PlaneGeometry(2, 2);
  geometry.setAttribute('sourceColor', new THREE.Float32BufferAttribute(Array(4).fill([1, 1, 1, 1]).flat(), 4));
  const uv = geometry.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));
  const library = new CardModelLibrary(assetURL('duel-presentation'), undefined, 0, 'frames.json');
  const scene = new THREE.Scene(), camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 10);
  camera.position.z = 1;
  let material: THREE.ShaderMaterial | undefined, textures: THREE.Texture[] = [];
  let disposed = false, revision = 0;

  function releaseFrame() {
    material?.dispose();
    material = undefined;
    for (const texture of textures) texture.dispose();
    textures = [];
    scene.clear();
  }
  return {
    async load(frame: string) {
      const request = ++revision;
      releaseFrame();
      await library.load();
      if (disposed || request !== revision) return false;
      const key = library.document.frames?.[frame];
      if (!key) throw Error('Unpackaged original frame ' + frame);
      const loader = new ResourceTextureLoader();
      const loaded = await Promise.allSettled([
        loader.loadAsync(icon), loader.loadAsync(assetURL(`duel-presentation/ProfileFrame${frame}_L.png`)),
      ]);
      const available = loaded.flatMap(result => result.status === 'fulfilled' ? [result.value] : []);
      let installed = false;
      try {
        if (disposed || request !== revision) return false;
        const failed = loaded.find(result => result.status === 'rejected');
        if (failed?.status === 'rejected') throw failed.reason;
        const [face, border] = available;
        for (const texture of available) {
          texture.colorSpace = THREE.NoColorSpace;
          texture.flipY = false;
          texture.generateMipmaps = false;
          texture.minFilter = texture.magFilter = THREE.LinearFilter;
          texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
          texture.needsUpdate = true;
        }
        const next = library.material(key, inputs(0), false, false, undefined, {
          _MainTex: face, _ProfileFrameTex: border,
        }) as THREE.ShaderMaterial;
        try {
          const form = sourceGraveProgram(next.userData.sourceShaderFormKey)!;
          for (const stage of Object.values(form.passes[0].stages))
            for (const sampler of stage.textures) {
              if (sampler.name === '_MainTex') next.uniforms['sourceTexture' + sampler.index].value = face;
              if (sampler.name === '_ProfileFrameTex') next.uniforms['sourceTexture' + sampler.index].value = border;
            }
          next.depthTest = false;
          next.depthWrite = false;
          material = next;
          textures = available;
          scene.add(new THREE.Mesh(geometry, next));
          installed = true;
          return true;
        } catch (error) {
          next.dispose();
          throw error;
        }
      } finally {
        if (!installed) for (const texture of available) texture.dispose();
      }
    },
    draw(now: number) {
      if (material) updateSourceGraveScene(material, inputs(now / 1000));
      renderer.render(scene, camera);
    },
    dispose() {
      disposed = true;
      revision++;
      releaseFrame();
      geometry.dispose();
      library.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}

function avatarSnapshot(frame: string) {
  let snapshot = snapshots.get(frame);
  if (snapshot) snapshots.delete(frame);
  else {
    snapshot = snapshotQueue.then(async () => {
      const canvas = document.createElement('canvas');
      const scene = createAvatarScene(canvas);
      try {
        await scene.load(frame);
        scene.draw(0);
        return canvas.toDataURL();
      } finally {
        scene.dispose();
      }
    }).catch(error => {
      if (snapshots.get(frame) === snapshot) snapshots.delete(frame);
      console.warn('[SourceAvatar] Log avatar snapshot unavailable', frame, error);
      return '';
    });
    snapshotQueue = snapshot;
  }
  snapshots.set(frame, snapshot);
  if (snapshots.size > 12) snapshots.delete(snapshots.keys().next().value!);
  return snapshot;
}
</script>

<script setup lang="ts">
const props = withDefaults(defineProps<{ frame?: string; snapshot?: boolean; plain?: boolean; active?: boolean; fps?: number }>(), { frame: '1031001', snapshot: false, active: true, fps: 0 });
const canvas = ref<HTMLCanvasElement | null>(null), snapshotURL = ref(''), ready = ref(false), error = ref('');
const image = ref<HTMLImageElement>(), iconFailed = ref(false);
function imageError(event: Event) {
  if (event.currentTarget !== image.value) return;
  if (snapshotURL.value) {
    snapshots.delete(props.frame);
    snapshotURL.value = '';
  } else iconFailed.value = true;
}
let scene: ReturnType<typeof createAvatarScene> | undefined, animation: number | undefined, revision = 0, disposed = false;

function stopDrawing() {
  if (animation !== undefined) cancelAnimationFrame(animation);
  animation = undefined;
}
function releaseScene() {
  stopDrawing();
  scene?.dispose();
  scene = undefined;
}
function startDrawing() {
  if (animation !== undefined || props.active === false || !ready.value || !scene || disposed) return;
  let last = -Infinity;
  const draw = (now: number) => {
    animation = undefined;
    if (!scene || disposed || props.active === false || !ready.value) return;
    if (!props.fps || now - last >= 1000 / props.fps - 0.5) {
      scene.draw(now);
      last = now;
    }
    animation = requestAnimationFrame(draw);
  };
  animation = requestAnimationFrame(draw);
}
watch(() => props.active, active => active ? startDrawing() : stopDrawing());
async function updateFrame() {
  const request = ++revision;
  stopDrawing();
  ready.value = iconFailed.value = false;
  snapshotURL.value = error.value = '';
  try {
    if (props.plain) { releaseScene(); return; }
    if (props.snapshot) {
      releaseScene();
      const url = await avatarSnapshot(props.frame);
      if (!disposed && request === revision && url) {
        iconFailed.value = false;
        snapshotURL.value = url;
      }
      return;
    }
    if (!scene) scene = createAvatarScene(canvas.value!);
    if (!await scene.load(props.frame) || disposed || request !== revision) return;
    scene.draw(0);
    ready.value = true;
    startDrawing();
  } catch (cause) {
    if (disposed || request !== revision) return;
    error.value = String(cause);
    console.error('[SourceAvatar]', cause);
  }
}
onMounted(updateFrame);
watch([() => props.frame, () => props.snapshot, () => props.plain], updateFrame, { flush: 'post' });
onBeforeUnmount(() => {
  disposed = true;
  revision++;
  releaseScene();
});
</script>
<style scoped>
.source-profile {
  position: absolute;
  inset: 0;
  display: block;
}
.source-profile canvas,
.source-profile img {
  width: 100%;
  height: 100%;
  object-fit: contain;
}
.profile-error {
  position: absolute;
  right: 0;
  top: 0;
  color: #f88;
}
</style>
