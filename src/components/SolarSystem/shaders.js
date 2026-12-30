// Custom GLSL shaders for AstroView's 3D Solar System.
// Aesthetic: Outer Space Observatory — realistic warm Sun, crisp cyan/ice atmospheric scattering,
// deep blue-slate Milky Way band (no purple/violet).

export const SUN_SURFACE_VERT = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vWorldPos;
  varying vec3 vLocalPos;

  void main() {
    vLocalPos = normalize(position);
    vNormal = normalize(normalMatrix * normal);
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

export const SUN_SURFACE_FRAG = /* glsl */ `
  uniform float uTime;
  varying vec3 vNormal;
  varying vec3 vWorldPos;
  varying vec3 vLocalPos;

  float hash31(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
  }

  float noise3(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);

    return mix(
      mix(
        mix(hash31(i + vec3(0,0,0)), hash31(i + vec3(1,0,0)), f.x),
        mix(hash31(i + vec3(0,1,0)), hash31(i + vec3(1,1,0)), f.x),
        f.y
      ),
      mix(
        mix(hash31(i + vec3(0,0,1)), hash31(i + vec3(1,0,1)), f.x),
        mix(hash31(i + vec3(0,1,1)), hash31(i + vec3(1,1,1)), f.x),
        f.y
      ),
      f.z
    );
  }

  float fbm(vec3 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 5; i++) {
      v += a * noise3(p);
      p = p * 2.07 + vec3(13.1, 7.7, 5.3);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 flow = vec3(uTime * 0.06, -uTime * 0.03, uTime * 0.045);
    float warp = fbm(vLocalPos * 4.5 + flow);
    float gran = fbm(vLocalPos * 9.5 - flow * 1.2 + warp * 1.4);
    float spots = smoothstep(0.69, 0.80, fbm(vLocalPos * 3.8 + vec3(-uTime * 0.02)));

    // Palette: deep solar orange-red -> golden amber -> blazing cream-white
    vec3 cDark = vec3(0.55, 0.14, 0.02);
    vec3 cMid = vec3(0.98, 0.52, 0.08);
    vec3 cBright = vec3(1.0, 0.84, 0.42);
    vec3 cHot = vec3(1.0, 0.97, 0.86);

    float intensity = clamp(gran * 1.2 + warp * 0.35 - 0.18, 0.0, 1.0);
    vec3 col = mix(cDark, cMid, smoothstep(0.0, 0.42, intensity));
    col = mix(col, cBright, smoothstep(0.36, 0.74, intensity));
    col = mix(col, cHot, smoothstep(0.72, 1.0, intensity));

    // Cooler darker sunspots
    col = mix(col, cDark * 0.45, spots * 0.72);

    // Physical Fresnel limb darkening + subtle chromosphere edge fire
    vec3 viewDir = normalize(cameraPosition - vWorldPos);
    vec3 worldNormal = normalize(vWorldPos);
    float mu = clamp(dot(worldNormal, viewDir), 0.0, 1.0);
    float limb = pow(mu, 0.52);
    float rim = pow(1.0 - mu, 3.5);

    col *= (0.48 + 0.78 * limb);
    col += vec3(1.0, 0.42, 0.08) * rim * 0.65;

    gl_FragColor = vec4(col, 1.0);
  }
`;

export const ATMOSPHERE_VERT = /* glsl */ `
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;

  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

export const ATMOSPHERE_FRAG = /* glsl */ `
  uniform vec3 uColor;
  uniform float uIntensity;
  uniform vec3 uSunPos;

  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;

  void main() {
    vec3 viewDir = normalize(cameraPosition - vWorldPos);
    vec3 sunDir = normalize(uSunPos - vWorldPos);
    vec3 n = normalize(vWorldNormal);

    float ndv = clamp(dot(n, viewDir), 0.0, 1.0);
    float fresnel = pow(1.0 - ndv, 3.0);

    // Day-side weighted terminator scattering
    float ndl = dot(n, sunDir);
    float dayFactor = smoothstep(-0.35, 0.55, ndl);
    float scatter = 0.14 + 0.86 * dayFactor;

    float alpha = fresnel * uIntensity * scatter;
    gl_FragColor = vec4(uColor * (1.0 + fresnel * 0.35), clamp(alpha, 0.0, 0.92));
  }
`;

export const BELT_VERT = /* glsl */ `
  uniform float uTime;
  attribute vec4 aOrbit;   // x: radius, y: angle0, z: yOffset, w: angularSpeed
  attribute vec3 aColor;
  attribute float aSpin;

  varying vec3 vColor;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;

  void main() {
    float angle = aOrbit.y + aOrbit.w * uTime;
    float spin = aSpin * uTime;

    // Slight gentle tumbling per asteroid/ice chunk
    float cs = cos(spin);
    float ss = sin(spin);
    vec3 p = position;
    p.xz = mat2(cs, -ss, ss, cs) * p.xz;
    p.yz = mat2(cs, -ss, ss, cs) * p.yz;

    vec3 n = normal;
    n.xz = mat2(cs, -ss, ss, cs) * n.xz;
    n.yz = mat2(cs, -ss, ss, cs) * n.yz;

    vec3 center = vec3(
      cos(angle) * aOrbit.x,
      aOrbit.z + sin(angle * 2.0 + aOrbit.y) * 0.06,
      sin(angle) * aOrbit.x
    );

    vec4 wp = vec4(p + center, 1.0);
    vWorldPos = wp.xyz;
    vWorldNormal = normalize(n);
    vColor = aColor;

    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

export const BELT_FRAG = /* glsl */ `
  varying vec3 vColor;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;

  void main() {
    vec3 sunDir = normalize(-vWorldPos);
    float diff = max(dot(normalize(vWorldNormal), sunDir), 0.0);
    vec3 col = vColor * (0.18 + 0.95 * diff);
    gl_FragColor = vec4(col, 1.0);
  }
`;

export const MILKY_WAY_VERT = /* glsl */ `
  varying vec3 vDir;

  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const MILKY_WAY_FRAG = /* glsl */ `
  varying vec3 vDir;

  float hash31(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
  }

  float noise3(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(
        mix(hash31(i + vec3(0,0,0)), hash31(i + vec3(1,0,0)), f.x),
        mix(hash31(i + vec3(0,1,0)), hash31(i + vec3(1,1,0)), f.x),
        f.y
      ),
      mix(
        mix(hash31(i + vec3(0,0,1)), hash31(i + vec3(1,0,1)), f.x),
        mix(hash31(i + vec3(0,1,1)), hash31(i + vec3(1,1,1)), f.x),
        f.y
      ),
      f.z
    );
  }

  float fbm(vec3 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise3(p);
      p *= 2.15;
      a *= 0.5;
    }
    return v;
  }

  void main() {
    // Tilt galactic plane ~60 degrees relative to ecliptic
    vec3 gDir = normalize(vec3(
      vDir.x * 0.86 - vDir.y * 0.5,
      vDir.x * 0.5 + vDir.y * 0.86,
      vDir.z
    ));

    float band = exp(-abs(gDir.y) * 5.2);
    float n1 = fbm(gDir * 3.8);
    float n2 = fbm(gDir * 8.5 + vec3(4.2, 1.9, -2.1));
    float dust = smoothstep(0.38, 0.72, n2) * band;

    // Deep void #03050a + cool ice-blue/slate nebula clouds + subtle warm galactic bulge
    vec3 base = vec3(0.012, 0.020, 0.042);
    vec3 blueSlate = vec3(0.075, 0.135, 0.235);
    vec3 iceCore = vec3(0.18, 0.26, 0.36);
    vec3 warmBulge = vec3(0.28, 0.22, 0.14);

    float coreMask = exp(-length(gDir - vec3(0.25, 0.0, -0.96)) * 2.2) * band;

    vec3 col = base;
    col += blueSlate * band * (0.25 + 0.85 * n1);
    col += iceCore * band * pow(max(0.0, n1 - 0.35), 1.6) * 0.9;
    col += warmBulge * coreMask * 0.42;
    col *= (1.0 - dust * 0.58);

    gl_FragColor = vec4(col, 1.0);
  }
`;

export const COMET_TAIL_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const COMET_TAIL_FRAG = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  varying vec2 vUv;

  void main() {
    // vUv.y runs from 0 (tip/tail end) to 1 (near coma head)
    float along = smoothstep(0.0, 0.85, vUv.y);
    float fadeHead = smoothstep(1.0, 0.92, vUv.y);
    float alpha = along * along * fadeHead * uOpacity;
    gl_FragColor = vec4(uColor, clamp(alpha, 0.0, 0.92));
  }
`;
