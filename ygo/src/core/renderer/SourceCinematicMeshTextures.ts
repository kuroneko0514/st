import * as THREE from 'three';
import type { CardModelView } from '../cards/CardModelLibrary';
import { sourceGraveProgram } from './SourceGraveMaterial';

const actors=new Set(['SummonPendulum01','SummonPendulumScaleSet','Attack_m04998_Anim01',
  'Attack_m04998_mesh01','Attack_m04998_Anim02','Attack_m04998Punch','Attack_m4998_AnimOp01']);
/** Only new native MeshRenderer/SMR UVs. UnityPy Texture2D.image flips PNG rows;
 * undo that at upload. Sprites, particles and existing card face/back adapters
 * have their own coordinate contracts and never pass through this consumer. */
export class SourceCinematicMeshTextures {
  private owned:Array<{material:THREE.ShaderMaterial;uniform:string;original:THREE.Texture;texture:THREE.Texture;node:string;image:string}>=[];
  constructor(view:CardModelView){
    if(!actors.has(view.name))return;
    if(view.library.manifest!=='cinematics-28.json.gz')throw Error('Native cinematic texture adapter requires the restored source package');
    try {
      this.apply(view);
    } catch (error) {
      this.dispose();
      throw error;
    }
  }
  private apply(view:CardModelView){
    for(const renderer of view.prefab.renderers){
      const node=view.objects.get(renderer.node)!;
      if(renderer.card_front || /^CardModel_/.test(node.name))continue;
      const mesh=node.userData.visualObject as THREE.Mesh;
      const materials=Array.isArray(mesh.material)?mesh.material:[mesh.material];
      for(let i=0;i<materials.length;i++){
        const material=materials[i];if(!(material instanceof THREE.ShaderMaterial))continue;
        const record=view.library.document.materials[renderer.materials[i]],form=sourceGraveProgram(record.form_key)!;
        for(const stage of Object.values(form.passes[0].stages))for(const input of stage.textures){
          const image=record.textures[input.name]?.image.path,uniform='sourceTexture'+input.index;
          if(!image || input.dimension!==2 || this.owned.some(v=>v.material===material&&v.uniform===uniform))continue;
          const original=material.uniforms[uniform]?.value as THREE.Texture;
          if(!original || original!==view.library.textures.get(image) || original.flipY)continue; // Runtime replacements retain their explicit contract.
          const texture=original.clone();texture.flipY=true;texture.needsUpdate=true;
          material.uniforms[uniform].value=texture;
          this.owned.push({material,uniform,original,texture,node:node.name,image});
        }
      }
    }
  }
  inspect(){return this.owned.map(v=>({node:v.node,material:v.material.name,image:v.image,flipY:v.texture.flipY,sharedFlipY:v.original.flipY}));}
  dispose(){
    for(const entry of this.owned.splice(0)){
      const uniform=entry.material.uniforms[entry.uniform];
      if(uniform?.value===entry.texture)uniform.value=entry.original;
      entry.texture.dispose();
    }
  }
}
