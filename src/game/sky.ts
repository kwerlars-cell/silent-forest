import * as THREE from 'three';

export interface SkySystem {
  mesh: THREE.Mesh;
  update: (time: number, sunDir: THREE.Vector3, dayFactor: number, overcast: number) => void;
}

export function createSkySystem(): SkySystem {
  const uniforms = {
    uTime: { value: 0 },
    uSunDir: { value: new THREE.Vector3(0.5, 0.45, 0.3).normalize() },
    uDayFactor: { value: 1.0 },
    uOvercast: { value: 0.0 },
  };

  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform float uDayFactor;
      uniform float uOvercast;
      varying vec3 vDir;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash(i);
        float b = hash(i + vec2(1.0, 0.0));
        float c = hash(i + vec2(0.0, 1.0));
        float d = hash(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }
      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p *= 2.05;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, 0.0, 1.0);

        // Day / Dusk / Night sky palette
        vec3 dayZenith = vec3(0.18, 0.42, 0.72);
        vec3 dayHorizon = vec3(0.66, 0.78, 0.86);
        vec3 duskHorizon = vec3(0.92, 0.48, 0.24);
        vec3 nightZenith = vec3(0.015, 0.028, 0.065);
        vec3 nightHorizon = vec3(0.045, 0.068, 0.11);

        float dusk = smoothstep(0.0, 0.35, uDayFactor) * (1.0 - smoothstep(0.35, 0.82, uDayFactor));
        vec3 zenith = mix(nightZenith, dayZenith, uDayFactor);
        vec3 horizon = mix(nightHorizon, dayHorizon, uDayFactor);
        horizon = mix(horizon, duskHorizon, dusk * 0.8);

        // Overcast greying
        vec3 cloudGrey = mix(vec3(0.08, 0.09, 0.11), vec3(0.56, 0.60, 0.63), uDayFactor);
        zenith = mix(zenith, cloudGrey * 0.78, uOvercast * 0.75);
        horizon = mix(horizon, cloudGrey, uOvercast * 0.7);

        vec3 col = mix(horizon, zenith, pow(h, 0.55));

        // Sun glow & disc
        float sunAmt = max(dot(d, normalize(uSunDir)), 0.0);
        float sunHalo = pow(sunAmt, 10.0) * 0.42 * (1.0 - uOvercast * 0.7);
        float sunDisc = smoothstep(0.9965, 0.999, sunAmt) * (1.0 - uOvercast * 0.85);
        vec3 sunColor = mix(vec3(1.0, 0.55, 0.25), vec3(1.0, 0.95, 0.82), smoothstep(0.05, 0.45, uSunDir.y));
        col += sunColor * (sunHalo + sunDisc * 1.45) * smoothstep(0.02, 0.2, uDayFactor + 0.1);

        // Moon & twinkling stars at night
        float night = 1.0 - smoothstep(0.08, 0.45, uDayFactor);
        if (night > 0.01 && d.y > 0.02) {
          vec3 moonDir = normalize(-uSunDir);
          float moonAmt = max(dot(d, moonDir), 0.0);
          col += vec3(0.75, 0.84, 1.0) * (pow(moonAmt, 42.0) * 0.35 + smoothstep(0.998, 0.9993, moonAmt) * 0.85) * night * (1.0 - uOvercast * 0.8);

          vec2 starUv = d.xz / (d.y + 0.25) * 90.0;
          float s = hash(floor(starUv));
          float twinkle = 0.65 + 0.35 * sin(uTime * 2.5 + s * 60.0);
          if (s > 0.9945) {
            col += vec3(0.9, 0.95, 1.0) * night * twinkle * (1.0 - uOvercast * 0.95) * smoothstep(0.02, 0.25, d.y);
          }
        }

        // Moving clouds
        if (d.y > 0.03) {
          vec2 cuv = d.xz / (d.y + 0.22) * 1.8 + vec2(uTime * 0.008, uTime * 0.004);
          float c = fbm(cuv);
          float thresh = mix(0.56, 0.34, uOvercast);
          float cloudMask = smoothstep(thresh, thresh + 0.24, c) * smoothstep(0.03, 0.22, d.y);
          vec3 cLit = mix(vec3(0.14, 0.17, 0.23), vec3(0.96, 0.95, 0.92), uDayFactor);
          cLit = mix(cLit, vec3(0.95, 0.62, 0.42), dusk * 0.45);
          cLit = mix(cLit, cloudGrey * 0.85, uOvercast * 0.65);
          col = mix(col, cLit, cloudMask * mix(0.58, 0.88, uOvercast));
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const mesh = new THREE.Mesh(new THREE.SphereGeometry(180, 32, 20), mat);
  mesh.frustumCulled = false;

  return {
    mesh,
    update(time, sunDir, dayFactor, overcast) {
      uniforms.uTime.value = time;
      uniforms.uSunDir.value.copy(sunDir).normalize();
      uniforms.uDayFactor.value = dayFactor;
      uniforms.uOvercast.value = overcast;
    },
  };
}
