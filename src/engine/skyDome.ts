import * as THREE from 'three';

export interface SkyDomeUniforms {
  uTopColor: { value: THREE.Color };
  uHorizonColor: { value: THREE.Color };
  uBottomColor: { value: THREE.Color };
  uSunDir: { value: THREE.Vector3 };
  uSunColor: { value: THREE.Color };
  uNightFactor: { value: number };
  [uniform: string]: THREE.IUniform;
}

export interface SkyDomeHandle {
  mesh: THREE.Mesh;
  uniforms: SkyDomeUniforms;
  dispose: () => void;
}

const VERTEX_SHADER = `
  varying vec3 vWorldPos;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const FRAGMENT_SHADER = `
  uniform vec3 uTopColor;
  uniform vec3 uHorizonColor;
  uniform vec3 uBottomColor;
  uniform vec3 uSunDir;
  uniform vec3 uSunColor;
  uniform float uNightFactor;
  varying vec3 vWorldPos;

  float hash(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  void main() {
    vec3 dir = normalize(vWorldPos);
    float h = dir.y;
    vec3 col;
    if (h >= 0.0) {
      float t = pow(clamp(h, 0.0, 1.0), 0.55);
      col = mix(uHorizonColor, uTopColor, t);
    } else {
      col = mix(uHorizonColor, uBottomColor, clamp(-h * 4.0, 0.0, 1.0));
    }

    // Sun halo & disk glow
    float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
    float halo = pow(sunDot, 12.0) * 0.38 + pow(sunDot, 180.0) * 0.9;
    col += uSunColor * halo * (1.0 - uNightFactor * 0.88);

    // Subtle stars at night
    if (uNightFactor > 0.25 && h > 0.06) {
      vec3 cell = floor(dir * 210.0);
      float rnd = hash(cell);
      if (rnd > 0.994) {
        float star = smoothstep(0.994, 0.999, rnd) * uNightFactor * smoothstep(0.06, 0.35, h);
        col += vec3(0.9, 0.94, 1.0) * star * 0.85;
      }
    }

    gl_FragColor = vec4(col, 1.0);
  }
`;

export function createSkyDome(): SkyDomeHandle {
  const uniforms: SkyDomeUniforms = {
    uTopColor: { value: new THREE.Color(0x2d6bc4) },
    uHorizonColor: { value: new THREE.Color(0xbcd9f5) },
    uBottomColor: { value: new THREE.Color(0x4a5568) },
    uSunDir: { value: new THREE.Vector3(0.4, 0.7, -0.5).normalize() },
    uSunColor: { value: new THREE.Color(0xfff5dd) },
    uNightFactor: { value: 0.0 },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
  });

  const geometry = new THREE.SphereGeometry(720, 32, 24);
  const mesh = new THREE.Mesh(geometry, material);

  return {
    mesh,
    uniforms,
    dispose: () => {
      geometry.dispose();
      material.dispose();
    },
  };
}
