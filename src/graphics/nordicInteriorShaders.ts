import * as THREE from 'three';

/**
 * Bespoke Wave 11 Copenhagen Interior Shaders:
 *  1. FireplaceEmberGLSL — Animated glowing birch hearth embers + soft flame radiance
 *  2. NordicSunShaftGLSL — Volumetric angled golden sunbeams streaming through atelier mullions
 */

export const FIREPLACE_EMBER_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vLocalPos;

  void main() {
    vUv = uv;
    vLocalPos = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const FIREPLACE_EMBER_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uIntensity;
  uniform vec3 uEmberCoreColor;
  uniform vec3 uFlameOuterColor;

  varying vec2 vUv;
  varying vec3 vLocalPos;

  float hash21(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 34.53);
    return fract(p.x * p.y);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
      mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbm3(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 3; i++) {
      v += a * vnoise(p);
      p = p * 2.1 + vec2(1.7, -2.3);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec2 uv = vUv;
    float t = uTime * 1.8;

    // Horizontal hearth arch mask (strongest across the stacked birch logs)
    float horiz = 1.0 - smoothstep(0.18, 0.48, abs(uv.x - 0.5));
    float emberBed = smoothstep(0.48, 0.02, uv.y) * horiz;

    // Rising gentle Scandinavian bio-fire / birch flame tongues
    vec2 flowUv = vec2(uv.x * 5.2, uv.y * 3.2 - t * 1.15);
    float n1 = fbm3(flowUv);
    float n2 = fbm3(vec2(uv.x * 9.5 + 3.1, uv.y * 5.4 - t * 1.75));
    float flameShape = horiz * pow(max(0.0, 1.0 - uv.y * 1.08), 1.2);
    float tongue = smoothstep(0.18, 0.72, flameShape * (0.62 + n1 * 0.75 + n2 * 0.35));

    // Breathing glowing coal bed
    float pulse = 0.82 + 0.18 * sin(uTime * 3.1 + n1 * 4.5);
    float core = clamp(emberBed * (0.65 + n2 * 0.55) + tongue * 0.95, 0.0, 1.25);

    vec3 col = mix(uFlameOuterColor, uEmberCoreColor, smoothstep(0.22, 0.92, core));
    col *= (1.05 + uIntensity * 1.85) * pulse;

    float alpha = clamp((emberBed * 0.92 + tongue * 0.9) * (0.48 + uIntensity * 0.56), 0.0, 0.98);
    if (alpha < 0.02) discard;

    gl_FragColor = vec4(col, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function createFireplaceEmberMaterial(): THREE.ShaderMaterial {
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    vertexShader: FIREPLACE_EMBER_VERTEX_SHADER,
    fragmentShader: FIREPLACE_EMBER_FRAGMENT_SHADER,
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 0.75 },
      uEmberCoreColor: { value: new THREE.Color('#fff2c4') },
      uFlameOuterColor: { value: new THREE.Color('#f06824') },
    },
  });
  mat.userData.tvtCustomShader = 'FireplaceEmberGLSL';
  return mat;
}

export const NORDIC_SUNSHAFT_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;

  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

export const NORDIC_SUNSHAFT_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform vec3 uSunColor;
  uniform float uOpacity;

  varying vec2 vUv;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;

  void main() {
    // Soft longitudinal decay from window pane (vUv.y = 1) down to oak floor (vUv.y = 0)
    float lengthFade = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.72, vUv.y);
    float edgeFeather = sin(vUv.x * 3.14159265);
    edgeFeather = pow(max(edgeFeather, 0.0), 1.45);

    // Subtle floating Nordic dust motes & volumetric light bands
    float band = 0.84 + 0.16 * sin(vUv.x * 18.0 + vUv.y * 4.0 + uTime * 0.35);
    float mote = 0.92 + 0.08 * sin(vWorldPos.x * 7.5 + uTime * 0.9) * cos(vWorldPos.y * 8.2 - uTime * 0.6);

    // Gentle grazing attenuation so planes never show hard billboard edges
    vec3 V = normalize(cameraPosition - vWorldPos);
    float viewSoft = 0.45 + 0.55 * abs(dot(normalize(vWorldNormal), V));

    float alpha = lengthFade * edgeFeather * band * mote * viewSoft * uOpacity;
    if (alpha < 0.004) discard;

    vec3 col = uSunColor * (1.12 + 0.22 * vUv.y);
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.42));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function createNordicSunShaftMaterial(): THREE.ShaderMaterial {
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    vertexShader: NORDIC_SUNSHAFT_VERTEX_SHADER,
    fragmentShader: NORDIC_SUNSHAFT_FRAGMENT_SHADER,
    uniforms: {
      uTime: { value: 0 },
      uSunColor: { value: new THREE.Color('#ffcb8a') },
      uOpacity: { value: 0.24 },
    },
  });
  mat.userData.tvtCustomShader = 'VolumetricSunShaftGLSL';
  return mat;
}
