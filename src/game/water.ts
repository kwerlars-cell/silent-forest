import * as THREE from 'three';
import { LAKE_CENTER, LAKE_RADIUS, WATERFALL_POS, WATER_LEVEL } from './constants';

export interface WaterSystem {
  group: THREE.Group;
  update: (time: number, sunDir: THREE.Vector3, dayFactor: number, rain: number) => void;
}

export function createWaterSystem(softGlow: THREE.CanvasTexture): WaterSystem {
  const group = new THREE.Group();

  const uniforms = {
    uTime: { value: 0 },
    uSunDir: { value: new THREE.Vector3(0.5, 0.5, 0.3).normalize() },
    uDayFactor: { value: 1.0 },
    uRain: { value: 0.0 },
  };

  // Lake water shader
  const lakeMat = new THREE.ShaderMaterial({
    transparent: true,
    uniforms,
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vWorldPos;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 pos = position;
        float wave = sin(pos.x * 1.15 + uTime * 1.5) * 0.045 + cos(pos.y * 1.35 + uTime * 1.2) * 0.04;
        pos.z += wave;
        vec4 wp = modelMatrix * vec4(pos, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform float uDayFactor;
      uniform float uRain;
      varying vec3 vWorldPos;
      varying vec2 vUv;

      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float edgeDist = length(p);
        if (edgeDist > 1.0) discard;

        vec3 n = normalize(vec3(
          cos(vWorldPos.x * 1.4 + uTime * 1.6) * 0.09 + sin(vWorldPos.z * 2.6 - uTime * 2.0) * 0.04,
          1.0,
          sin(vWorldPos.z * 1.3 + uTime * 1.3) * 0.09 + cos(vWorldPos.x * 2.4 + uTime * 1.8) * 0.04
        ));

        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float fresnel = pow(1.0 - max(dot(viewDir, n), 0.0), 3.0);

        vec3 deepCol = mix(vec3(0.01, 0.035, 0.055), vec3(0.04, 0.16, 0.21), uDayFactor);
        vec3 shallowCol = mix(vec3(0.03, 0.07, 0.09), vec3(0.11, 0.32, 0.34), uDayFactor);
        vec3 skyRefl = mix(vec3(0.04, 0.06, 0.1), vec3(0.55, 0.72, 0.84), uDayFactor);

        vec3 col = mix(shallowCol, deepCol, smoothstep(0.95, 0.2, edgeDist));
        col = mix(col, skyRefl, fresnel * 0.58);

        // Sun specular
        vec3 halfVec = normalize(normalize(uSunDir) + viewDir);
        float spec = pow(max(dot(n, halfVec), 0.0), 96.0);
        col += vec3(1.0, 0.92, 0.75) * spec * 1.35 * uDayFactor;

        // Subtle shoreline foam
        float foam = smoothstep(0.84, 0.98, edgeDist) * (0.35 + 0.25 * sin(uTime * 2.2 + edgeDist * 18.0));
        col = mix(col, vec3(0.82, 0.90, 0.92), foam * 0.45 * uDayFactor);

        // Rain ripples
        if (uRain > 0.05) {
          vec2 rp = fract(vWorldPos.xz * 0.55) - 0.5;
          float rd = length(rp);
          float ripple = sin(rd * 32.0 - uTime * 9.0) * smoothstep(0.45, 0.05, rd);
          col += vec3(0.6, 0.72, 0.78) * max(ripple, 0.0) * 0.14 * uRain;
        }

        float alpha = mix(0.62, 0.88, smoothstep(1.0, 0.55, edgeDist));
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  const lakeGeo = new THREE.PlaneGeometry(LAKE_RADIUS.x * 2.2, LAKE_RADIUS.z * 2.2, 48, 48);
  const lakeMesh = new THREE.Mesh(lakeGeo, lakeMat);
  lakeMesh.rotation.x = -Math.PI / 2;
  lakeMesh.position.set(LAKE_CENTER.x, WATER_LEVEL, LAKE_CENTER.z);
  group.add(lakeMesh);

  // Waterfall curtain
  const wfUniforms = {
    uTime: { value: 0 },
    uDayFactor: { value: 1.0 },
  };
  const wfMat = new THREE.ShaderMaterial({
    transparent: true,
    side: THREE.DoubleSide,
    uniforms: wfUniforms,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uDayFactor;
      varying vec2 vUv;
      void main() {
        float streak1 = sin(vUv.x * 22.0 + sin(vUv.y * 8.0 - uTime * 5.0)) * 0.5 + 0.5;
        float streak2 = cos(vUv.x * 14.0 - uTime * 1.2 + vUv.y * 12.0 + uTime * 7.5) * 0.5 + 0.5;
        float foam = smoothstep(0.35, 0.9, streak1 * 0.6 + streak2 * 0.4);
        vec3 base = mix(vec3(0.08, 0.15, 0.2), vec3(0.36, 0.58, 0.68), uDayFactor);
        vec3 col = mix(base, vec3(0.92, 0.96, 1.0), foam * 0.72);
        float edge = smoothstep(0.0, 0.18, vUv.x) * smoothstep(1.0, 0.82, vUv.x);
        float bottomFoam = smoothstep(0.28, 0.0, vUv.y);
        col = mix(col, vec3(0.94, 0.97, 1.0), bottomFoam * 0.65);
        gl_FragColor = vec4(col, edge * 0.78);
      }
    `,
  });

  const wfMesh = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 8.8, 8, 16), wfMat);
  wfMesh.position.set(WATERFALL_POS.x + 2.5, WATER_LEVEL + 4.1, WATERFALL_POS.z + 3.2);
  wfMesh.rotation.y = Math.PI * 0.25;
  group.add(wfMesh);

  // Mist sprites at waterfall base
  const mistSprites: THREE.Sprite[] = [];
  for (let i = 0; i < 12; i++) {
    const sMat = new THREE.SpriteMaterial({
      map: softGlow,
      color: 0xdcebf2,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
    });
    const sp = new THREE.Sprite(sMat);
    sp.position.set(
      WATERFALL_POS.x + 2.5 + (Math.random() - 0.5) * 4.5,
      WATER_LEVEL + 0.7 + Math.random() * 1.4,
      WATERFALL_POS.z + 3.8 + (Math.random() - 0.5) * 3.5
    );
    const sc = 2.6 + Math.random() * 2.4;
    sp.scale.set(sc, sc, 1);
    sp.userData = { baseY: sp.position.y, phase: Math.random() * Math.PI * 2, baseScale: sc };
    mistSprites.push(sp);
    group.add(sp);
  }

  return {
    group,
    update(time, sunDir, dayFactor, rain) {
      uniforms.uTime.value = time;
      uniforms.uSunDir.value.copy(sunDir).normalize();
      uniforms.uDayFactor.value = dayFactor;
      uniforms.uRain.value = rain;
      wfUniforms.uTime.value = time;
      wfUniforms.uDayFactor.value = dayFactor;

      for (const sp of mistSprites) {
        const { baseY, phase, baseScale } = sp.userData;
        sp.position.y = baseY + Math.sin(time * 0.9 + phase) * 0.4;
        const s = baseScale * (0.9 + 0.15 * Math.sin(time * 0.7 + phase));
        sp.scale.set(s, s, 1);
        (sp.material as THREE.SpriteMaterial).opacity = (0.14 + 0.12 * dayFactor);
      }
    },
  };
}
