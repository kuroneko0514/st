import { deferredResource } from '../resources/DeferredResource';
import * as THREE from 'three';
import { MeshBatcher } from '../../../vendor/spine/node_modules/@esotericsoftware/spine-threejs/dist/MeshBatcher.js';
import { SkeletonMesh } from '../../../vendor/spine/node_modules/@esotericsoftware/spine-threejs/dist/SkeletonMesh.js';
import { AtlasAttachmentLoader, SkeletonJson, TextureAtlas, Texture, Physics } from '../../../vendor/spine/node_modules/@esotericsoftware/spine-core/dist/index.js';
import type { CardModelLibrary, CardModelView } from '../cards/CardModelLibrary';

// Pinned official spine-threejs 4.2 implementation exposes this JavaScript
// method but marks it private in its declarations. Its exact bytes and the
// native update ordering are recorded in exodia-spine/source.json.
interface SourceSpineGeometryRuntime { updateGeometry(): void }

type Definition = { node: string; scale: number; defaultMix: number; skeleton: { tintBlack: number; zSpacing: number };
  tracks: Array<{ animation: string; trackIndex: number; clip: { m_Start: number; m_Duration: number; m_ClipIn: number; m_TimeScale: number };
    template: { loop: number; alpha: number; customDuration: number; attachmentThreshold: number; eventThreshold: number; drawOrderThreshold: number; holdPrevious: number; endMixOutDuration: number } }>;
  bones: Array<{ path: string; tree: { mode: number; boneName: string; overrideAlpha: number; position: number; rotation: number; scale: number; zPosition: number; parentReference: {m_PathID: string} } }> };

/** Atlas references are borrowed. The original P4027 native material owns all
 * texture/sampler/color behavior; Spine supplies only animated vertex geometry. */
class BorrowedSpineTexture extends Texture {
  constructor(readonly texture: THREE.Texture) { super(texture.image); }
  setFilters() {} setWraps() {} dispose() {}
}

// Reattaching to a view must not treat a previous actor's live batch as
// the serialized geometry that should be restored on teardown.
const liveActors = new WeakMap<THREE.Mesh, () => void>();

export class SourceExodiaSpine {
  readonly ready: Promise<void>;
  private definition!: Definition;
  private data!: ReturnType<SkeletonJson['readSkeletonData']>;
  private atlas!: TextureAtlas;
  constructor(library: CardModelLibrary) {
    const base = library.base + '/exodia-spine/';
    this.ready = deferredResource(() => Promise.all([library.load(), library.io.document(base+'source.json'), library.io.document(base+'skeleton.json'), library.io.document(base+'atlas.json')])
      .then(([,definition,json,atlas]) => {
        this.definition=definition as Definition;
        this.atlas=new TextureAtlas((atlas as {text:string}).text);
        const prefab=library.document.prefabs.SummonSpecialWin4027;
        const node=prefab.nodes.find(n=>'path' in n && n.path===this.definition.node)!;
        const renderer=prefab.renderers.find(r=>r.node.endsWith(node.id))!;
        const image=library.document.materials[renderer.materials[0]].textures._MainTex.image.path;
        if(this.atlas.pages.length!==1)throw Error('Exodia source expects its exact single atlas page');
        this.atlas.pages[0].setTexture(new BorrowedSpineTexture(library.textures.get(image)!));
        const reader=new SkeletonJson(new AtlasAttachmentLoader(this.atlas));reader.scale=this.definition.scale;
        this.data=reader.readSkeletonData(json);
      }));
  }
  attach(view: CardModelView) {
    if(!this.data)throw Error('Original Exodia Spine actor not loaded');
    const definition=this.definition;
    const nodeRecord=view.prefab.nodes.find(n=>'path' in n && n.path===definition.node)!;
    const node=view.objects.get(nodeRecord.id) ?? [...view.objects.values()].find(n=>n.userData.sourceObjectId?.endsWith(nodeRecord.id))!;
    const staticMesh=node.userData.visualObject as THREE.Mesh;
    liveActors.get(staticMesh)?.();
    const sourceGeometry=staticMesh.geometry;
    const material=(Array.isArray(staticMesh.material)?staticMesh.material[0]:staticMesh.material) as THREE.ShaderMaterial;
    const originalTexture=material.uniforms.sourceTexture0.value as THREE.Texture;
    const override=definition.bones.filter(b=>b.tree.mode===1);
    if(override.length!==1 || override[0].tree.parentReference.m_PathID!=='0' || override[0].tree.overrideAlpha!==1)
      throw Error('Unadapted original Exodia SkeletonUtility override');
    const boneRecord=view.prefab.nodes.find(n=>'path' in n && n.path===override[0].path)!;
    const utility=view.objects.get(boneRecord.id) ?? [...view.objects.values()].find(n=>n.userData.sourceObjectId?.endsWith(boneRecord.id))!;
    const follows=definition.bones.filter(b=>b.tree.mode===0).map(source=>{const record=view.prefab.nodes.find(n=>'path' in n && n.path===source.path)!;return {source:source.tree,node:view.objects.get(record.id) ?? [...view.objects.values()].find(n=>n.userData.sourceObjectId?.endsWith(record.id))!};});
    // UnityPy's Texture2D.image exports a vertically flipped display PNG.
    // Unity's atlas.FlipV UVs remain untouched; reverse that export row flip
    // during this actor's upload, without changing the shared library texture.
    const nativeTexture=originalTexture.clone();nativeTexture.flipY=true;nativeTexture.needsUpdate=true;
    let spineMesh: SkeletonMesh | undefined;
    let disposed = false;
    const dispose = () => {
      if (disposed) return;
      disposed = true;
      liveActors.delete(staticMesh);
      material.removeEventListener('dispose', dispose);
      staticMesh.geometry = sourceGeometry;
      material.uniforms.sourceTexture0.value = originalTexture;
      nativeTexture.dispose();
      spineMesh?.dispose();
    };
    try {
      const mesh=new SkeletonMesh({skeletonData:this.data,twoColorTint:!!definition.skeleton.tintBlack,
        materialFactory:parameters=>new THREE.MeshBasicMaterial(parameters)});
      spineMesh=mesh;
      mesh.name='OriginalExodiaSpine';mesh.zOffset=definition.skeleton.zSpacing;
      mesh.state.data.defaultMix=definition.defaultMix;
      if(mesh.skeleton.slots.some(slot=>slot.data.blendMode!==0))throw Error('Exodia source single native material requires normal slots');
      const liveBatches=()=>mesh.children.filter((child):child is MeshBatcher=>child instanceof MeshBatcher && child.geometry.drawRange.count>0);
      const tracks=[...definition.tracks].sort((a,b)=>a.clip.m_Start-b.clip.m_Start);
      let clock=0,index=-1,ended=false;
      const start=(i:number)=>{const t=tracks[i];if(t.template.customDuration)throw Error('Unadapted Exodia custom Spine mix');
        const e=mesh.state.setAnimation(t.trackIndex,t.animation,!!t.template.loop);e.trackTime=t.clip.m_ClipIn;
        e.timeScale=t.clip.m_TimeScale;e.alpha=t.template.alpha;e.eventThreshold=t.template.eventThreshold;
        e.mixAttachmentThreshold=t.template.attachmentThreshold;e.mixDrawOrderThreshold=t.template.drawOrderThreshold;e.holdPrevious=!!t.template.holdPrevious;index=i;};
      const pose=(time:number)=>{
        if (disposed || !Number.isFinite(time) || time < 0) return;
        const dt=Math.max(0,time-clock);
        if(time<clock){mesh.state.clearTracks();mesh.skeleton.setToSetupPose();index=-1;clock=0;ended=false;}
        if(index<0)start(0);
        for(let i=index+1;i<tracks.length;i++)if(tracks[i].clip.m_Start<=time){mesh.state.update(tracks[i].clip.m_Start-clock);clock=tracks[i].clip.m_Start;ended=false;start(i);}
        const t=tracks[index],end=t.clip.m_Start+t.clip.m_Duration;
        if(!ended&&time>=end){mesh.state.update(Math.max(0,end-clock));clock=end;mesh.state.setEmptyAnimation(t.trackIndex,t.template.endMixOutDuration);ended=true;}
        mesh.state.update(Math.max(0,time-clock));clock=time;mesh.skeleton.update(dt);mesh.state.apply(mesh.skeleton);
        // Original SkeletonUtilityBone Override runs after AnimationState.Apply,
        // before world transforms. PositionScale is 1 for SkeletonRenderer.
        const bone=mesh.skeleton.findBone(override[0].tree.boneName)!;
        if(override[0].tree.position){bone.x=utility.position.x;bone.y=utility.position.y;}
        if(override[0].tree.rotation){const z=new THREE.Euler().setFromQuaternion(utility.quaternion,'YXZ').z*180/Math.PI;bone.rotation=(z+360)%360;bone.arotation=bone.rotation;}
        if(override[0].tree.scale){bone.scaleX=utility.scale.x;bone.scaleY=utility.scale.y;}
        mesh.skeleton.updateWorldTransform(Physics.pose);
        for(const follow of follows){const b=mesh.skeleton.findBone(follow.source.boneName)!;
          if(follow.source.position)follow.node.position.set(b.ax,b.ay,follow.source.zPosition?0:follow.node.position.z);
          if(follow.source.rotation)follow.node.quaternion.setFromAxisAngle(new THREE.Vector3(0,0,1),b.arotation*Math.PI/180);
          if(follow.source.scale)follow.node.scale.set(b.ascaleX,b.ascaleY,1);
        }
        mesh.skeleton.updateWorldTransform(Physics.update);
        (mesh as unknown as SourceSpineGeometryRuntime).updateGeometry();
        const batches=liveBatches();
        if(batches.length!==1)throw Error('Original Exodia expects one live atlas geometry batch');
        // Keep the exact source renderer/material/Timeline setters. Only replace
        // the frozen serialized atlas mesh with the official runtime's live mesh.
        const geometry=batches[0].geometry,uv=geometry.getAttribute('uv');
        const last=Math.max(...geometry.index!.array.slice(0,geometry.drawRange.count));
        // Original SpineAtlasAsset.GetAtlas calls atlas.FlipV. The official JS
        // runtime keeps atlas V downward; the existing native material needs the
        // Unity UVs. Exact cached mesh UV comparison is within 6.2e-8 after flip.
        for(let i=0;i<=last;i++)uv.setY(i,1-uv.getY(i));uv.needsUpdate=true;
        batches[0].geometry.deleteAttribute('normal'); // original addNormals=0
        staticMesh.geometry=batches[0].geometry;
      };
      pose(0);
      material.uniforms.sourceTexture0.value=nativeTexture;
      liveActors.set(staticMesh, dispose);
      material.addEventListener('dispose', dispose);
      const update = (time: number) => {
        try { pose(time); }
        catch (error) { dispose(); throw error; }
      };
      return {update,inspect:()=>({revision:'exodia-spine42-native-uv-png-upload-v2',textureFlipY:nativeTexture.flipY,libraryTextureFlipY:originalTexture.flipY,nativeMaterial:'Shader Graphs/SummonColorShader',sourceColor:'native forward vertex/fragment omit COLOR; original P4027 material uniforms retained',
        uvPrefix:Array.from({length:Math.min(4,staticMesh.geometry.getAttribute('uv').count)},(_,i)=>[staticMesh.geometry.getAttribute('uv').getX(i),staticMesh.geometry.getAttribute('uv').getY(i)]),
        positionPrefix:Array.from({length:Math.min(4,staticMesh.geometry.getAttribute('position').count)},(_,i)=>[staticMesh.geometry.getAttribute('position').getX(i),staticMesh.geometry.getAttribute('position').getY(i)]),animation:tracks[index]?.animation,time:clock,trackTime:mesh.state.getCurrent(0)?.trackTime,
        bones:mesh.skeleton.bones.length,slots:mesh.skeleton.slots.length,batches:liveBatches().length,
        vertices:liveBatches().reduce((n,b)=>n+Math.max(...b.geometry.index!.array.slice(0,b.geometry.drawRange.count))+1,0),root:{x:mesh.skeleton.bones[0].x,y:mesh.skeleton.bones[0].y}}),
        dispose};
    } catch (error) {
      dispose();
      throw error;
    }
  }
}
