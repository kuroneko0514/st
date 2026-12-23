import type * as THREE from 'three';

/** Recording-only program inventory. Reads JS renderer metadata, never GL status. */
export class DuelProgramProfile {
  private active = false;
  private started = 0;
  private seen = new Set<number>();
  private events: Array<Record<string, unknown>> = [];
  begin(active: boolean, renderer: THREE.WebGLRenderer) {
    if (active && !this.active) {
      this.started = performance.now(); this.events = [];
      this.seen = new Set((renderer.info.programs ?? []).map(p => p.id));
    }
    if (!active && this.active) this.seen.clear();
    this.active = active;
  }
  measure<T>(renderer: THREE.WebGLRenderer, scene: THREE.Scene, draw: () => T): T {
    if (!this.active || this.events.length >= 128) return draw();
    const started = performance.now();
    try { return draw(); }
    finally {
      const milliseconds = performance.now() - started;
      const programs = (renderer.info.programs ?? []).filter(p => !this.seen.has(p.id));
      for (const program of programs) this.seen.add(program.id);
      if ((programs.length || milliseconds >= 50) && this.events.length < 128) {
        const ids = new Set(programs.map(p => p.id)), materials: Array<Record<string, unknown>> = [];
        scene.traverseVisible(object => {
          const mesh = object as THREE.Mesh; if (!mesh.isMesh) return;
          for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
            if (!material || materials.length >= 64) continue;
            const program = (renderer.properties.get(material) as { currentProgram?: { id: number } }).currentProgram;
            if (!program || !ids.has(program.id)) continue;
            const defines = (material as THREE.ShaderMaterial).defines;
            materials.push({ mesh: mesh.name, material: material.name, type: material.type, program: program.id,
              form: material.userData.sourceShaderFormKey, skinned: !!(mesh as THREE.SkinnedMesh).isSkinnedMesh,
              transparent: material.transparent, alphaToCoverage: material.alphaToCoverage,
              alphaTest: material.alphaTest, side: material.side, defines: defines && { ...defines } });
          }
        });
        this.events.push({ atMs: started - this.started, milliseconds, newPrograms: [...ids], materials });
      }
    }
  }
  inspect() { return { events: [...this.events] }; }
}
