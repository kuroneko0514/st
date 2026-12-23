import { ResourceTextureLoader } from '../resources/ResourceMedia';
/**
 * Master Duel 原生材质与发光着色器矩阵
 * 融合原游戏 2048x2048 原生贴图、PBR 物理着色器与边缘流光脉冲
 */
import * as THREE from 'three';

// 引入原游戏原生贴图 (Webpack asset/inline 编译为 DataURL，保证纯离线环境)
import mat01NearUrl from '../../../assets/textures/mat/Mat_001_01_BaseColor_near.webp?url';
import mat02BaseUrl from '../../../assets/textures/mat/Mat_001_02_BaseColor.webp?url';
import mat03DecoUrl from '../../../assets/textures/mat/Mat_001_03_BaseColor_near.webp?url';

export class DuelMaterials {
  private static textureLoader = new ResourceTextureLoader();

  // 纹理缓存池
  private static cachedNearTexture: THREE.Texture | null = null;
  private static cachedBaseTexture: THREE.Texture | null = null;
  private static cachedDecoTexture: THREE.Texture | null = null;

  public static getNearFloorTexture(): THREE.Texture {
    if (!this.cachedNearTexture) {
      const tex = this.textureLoader.load(mat01NearUrl);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.wrapS = THREE.ClampToEdgeWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.generateMipmaps = true;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.magFilter = THREE.LinearFilter;
      this.cachedNearTexture = tex;
    }
    return this.cachedNearTexture;
  }

  public static getBaseStandTexture(): THREE.Texture {
    if (!this.cachedBaseTexture) {
      const tex = this.textureLoader.load(mat02BaseUrl);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(2, 2);
      this.cachedBaseTexture = tex;
    }
    return this.cachedBaseTexture;
  }

  public static getDecoTexture(): THREE.Texture {
    if (!this.cachedDecoTexture) {
      const tex = this.textureLoader.load(mat03DecoUrl);
      tex.colorSpace = THREE.SRGBColorSpace;
      this.cachedDecoTexture = tex;
    }
    return this.cachedDecoTexture;
  }

  /**
   * 创建我方近端半场 (Near Mat) 真实原生材质
   */
  public static createNearMatMaterial(): THREE.Material {
    const texture = this.getNearFloorTexture();
    return new THREE.MeshStandardMaterial({
      map: texture,
      roughness: 0.58,
      metalness: 0.18,
      bumpMap: texture,
      bumpScale: 0.08,
      color: new THREE.Color(0xffffff),
    });
  }

  /**
   * 创建敌方远端半场 (Far Mat) 真实原生材质
   * 旋转 180 度对称缝合，并略微施加远景微光渐变
   */
  public static createFarMatMaterial(): THREE.Material {
    const texture = this.getNearFloorTexture().clone();
    texture.center.set(0.5, 0.5);
    texture.rotation = Math.PI; // 180度镜像对拼
    texture.needsUpdate = true;

    return new THREE.MeshStandardMaterial({
      map: texture,
      roughness: 0.62,
      metalness: 0.18,
      bumpMap: texture,
      bumpScale: 0.08,
      color: new THREE.Color(0xefefef),
    });
  }

  /**
   * 创建原版石柱与悬浮基座原生材质 (Stand)
   */
  public static createStandMaterial(): THREE.Material {
    const texture = this.getBaseStandTexture();
    return new THREE.MeshStandardMaterial({
      map: texture,
      roughness: 0.72,
      metalness: 0.35,
      color: new THREE.Color(0x8892a0),
    });
  }

  /**
   * 卡格流光轮廓材质 (ShaderMaterial 支持脉冲呼吸与时点高亮)
   */
  public static createZoneBorderMaterial(colorHex: string, intensity = 1.0): THREE.ShaderMaterial {
    const color = new THREE.Color(colorHex);
    return new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: color },
        uTime: { value: 0 },
        uIntensity: { value: intensity },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        uniform float uTime;
        uniform float uIntensity;
        varying vec2 vUv;

        void main() {
          float border = 0.055;
          float corner = 0.22;
          
          float dX = min(vUv.x, 1.0 - vUv.x);
          float dY = min(vUv.y, 1.0 - vUv.y);
          
          bool isEdge = (dX < border || dY < border);
          bool isCorner = (dX < corner && dY < corner);
          
          if (!isEdge && !isCorner) {
            // 格子内部微发光
            float breath = sin(uTime * 2.8) * 0.06 + 0.12;
            gl_FragColor = vec4(uColor, breath * uIntensity);
          } else {
            // 边框强流光脉冲
            float pulse = sin(uTime * 4.0) * 0.18 + 0.82;
            float alpha = isCorner ? 0.95 : 0.72;
            gl_FragColor = vec4(uColor * 1.35, alpha * pulse * uIntensity);
          }
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
  }

  /**
   * 实例化卡格流光轮廓材质 (将 32 个卡格合并为单次 Draw Call)
   */
  public static createInstancedZoneBorderMaterial(): THREE.ShaderMaterial {
    return new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
      },
      vertexShader: `
        attribute vec3 aZoneColor;
        attribute float aZoneIntensity;
        varying vec2 vUv;
        varying vec3 vColor;
        varying float vIntensity;
        void main() {
          vUv = uv;
          vColor = aZoneColor;
          vIntensity = aZoneIntensity;
          gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        varying vec2 vUv;
        varying vec3 vColor;
        varying float vIntensity;

        void main() {
          if (vIntensity <= 0.001) discard;
          float border = 0.055;
          float corner = 0.22;

          float dX = min(vUv.x, 1.0 - vUv.x);
          float dY = min(vUv.y, 1.0 - vUv.y);

          bool isEdge = (dX < border || dY < border);
          bool isCorner = (dX < corner && dY < corner);

          if (!isEdge && !isCorner) {
            float breath = sin(uTime * 2.8) * 0.06 + 0.12;
            gl_FragColor = vec4(vColor, breath * vIntensity);
          } else {
            float pulse = sin(uTime * 4.0) * 0.18 + 0.82;
            float alpha = isCorner ? 0.95 : 0.72;
            gl_FragColor = vec4(vColor * 1.35, alpha * pulse * vIntensity);
          }
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
  }
}
