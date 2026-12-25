import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export interface LoadedPBR {
  map: THREE.Texture;
  normalMap: THREE.Texture;
  roughnessMap: THREE.Texture;
}

export interface LoadedAssets {
  models: {
    rockMoss: THREE.Group | null;
    fern: THREE.Group | null;
    stump: THREE.Group | null;
    crate: THREE.Group | null;
    bucket: THREE.Group | null;
    lantern: THREE.Group | null;
  };
  pbr: {
    forestFloor: LoadedPBR | null;
    mudLeaves: LoadedPBR | null;
    riverPebbles: LoadedPBR | null;
    cliffSide: LoadedPBR | null;
    planks: LoadedPBR | null;
    bark: LoadedPBR | null;
  };
}

function configureTex(tex: THREE.Texture, repeatX: number, repeatY: number, isColor: boolean): THREE.Texture {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 8;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  return tex;
}

export async function loadAllGameAssets(
  onProgress?: (pct: number, label: string) => void
): Promise<LoadedAssets> {
  const gltfLoader = new GLTFLoader();
  const texLoader = new THREE.TextureLoader();

  const totalSteps = 12;
  let done = 0;
  const tick = (label: string) => {
    done++;
    onProgress?.(Math.min(100, Math.round((done / totalSteps) * 100)), label);
  };

  const loadModel = (url: string, label: string): Promise<THREE.Group | null> =>
    new Promise((resolve) => {
      gltfLoader.load(
        url,
        (gltf) => {
          gltf.scene.traverse((obj) => {
            if ((obj as THREE.Mesh).isMesh) {
              const m = obj as THREE.Mesh;
              m.castShadow = true;
              m.receiveShadow = true;
            }
          });
          tick(label);
          resolve(gltf.scene);
        },
        undefined,
        () => {
          tick(label);
          resolve(null);
        }
      );
    });

  const loadTex = (url: string, isColor: boolean, rx: number, ry: number): Promise<THREE.Texture | null> =>
    new Promise((resolve) => {
      texLoader.load(
        url,
        (t) => resolve(configureTex(t, rx, ry, isColor)),
        undefined,
        () => resolve(null)
      );
    });

  const loadPBR = async (id: string, label: string, rx = 1, ry = 1): Promise<LoadedPBR | null> => {
    const [map, normalMap, roughnessMap] = await Promise.all([
      loadTex(`/assets/textures/${id}/diff.jpg`, true, rx, ry),
      loadTex(`/assets/textures/${id}/nor_gl.jpg`, false, rx, ry),
      loadTex(`/assets/textures/${id}/rough.jpg`, false, rx, ry),
    ]);
    tick(label);
    if (!map || !normalMap || !roughnessMap) return null;
    return { map, normalMap, roughnessMap };
  };

  const [
    rockMoss,
    fern,
    stump,
    crate,
    bucket,
    lantern,
    forestFloor,
    mudLeaves,
    riverPebbles,
    cliffSide,
    planks,
    bark,
  ] = await Promise.all([
    loadModel('/assets/models/rock_moss_set_01/rock_moss_set_01_1k.gltf', 'تحميل الصخور المغطاة بالطحالب'),
    loadModel('/assets/models/fern_02/fern_02_1k.gltf', 'تحميل نباتات السرخس'),
    loadModel('/assets/models/tree_stump_01/tree_stump_01_1k.gltf', 'تحميل جذوع الأشجار'),
    loadModel('/assets/models/wooden_crate_02/wooden_crate_02_1k.gltf', 'تحميل الصناديق الخشبية'),
    loadModel('/assets/models/wooden_bucket_01/wooden_bucket_01_1k.gltf', 'تحميل الدلو الخشبي'),
    loadModel('/assets/models/wooden_lantern_01/wooden_lantern_01_1k.gltf', 'تحميل الفانوس'),
    loadPBR('forest_floor', 'تحميل خامة أرضية الغابة', 14, 14),
    loadPBR('brown_mud_leaves_01', 'تحميل خامة التربة والأوراق', 14, 14),
    loadPBR('dry_river_pebbles', 'تحميل خامة الحصى', 14, 14),
    loadPBR('cliff_side', 'تحميل خامة المنحدرات الصخرية', 12, 12),
    loadPBR('weathered_planks', 'تحميل خامة الألواح الخشبية', 2, 2),
    loadPBR('bark_brown_02', 'تحميل خامة لحاء الأشجار', 1.5, 4),
  ]);

  return {
    models: { rockMoss, fern, stump, crate, bucket, lantern },
    pbr: { forestFloor, mudLeaves, riverPebbles, cliffSide, planks, bark },
  };
}
