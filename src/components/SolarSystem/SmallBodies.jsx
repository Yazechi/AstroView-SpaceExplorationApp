import { useRef, useMemo, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import OrbitPath from './OrbitPath';
import { COMETS } from './solarSystemData';
import { BELT_VERT, BELT_FRAG, COMET_TAIL_VERT, COMET_TAIL_FRAG } from './shaders';
import { getOrbitalPosition, getRealDistanceAU, getVisVivaSpeedKmS } from './orbitalMath';
import { buildComaSprite } from './textureGenerator';
import { recordBodyWorldPosition } from './useSimulationStore';

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function GPUBelt({
  count,
  innerRadius,
  outerRadius,
  ySpread,
  minScale,
  maxScale,
  palette,
  baseSpeed,
  seed,
  simRef,
  name,
}) {
  const { geometry, material } = useMemo(() => {
    const rng = mulberry32(seed);
    const baseGeo = new THREE.IcosahedronGeometry(1, 0);
    const instGeo = new THREE.InstancedBufferGeometry();
    instGeo.index = baseGeo.index;
    instGeo.attributes.position = baseGeo.attributes.position;
    instGeo.attributes.normal = baseGeo.attributes.normal;
    instGeo.instanceCount = count;

    // Bake per-instance scale directly by transforming vertex positions? Better: use instanceMatrix!
    const orbits = new Float32Array(count * 4);
    const colors = new Float32Array(count * 3);
    const spins = new Float32Array(count);
    const mat4 = new THREE.Matrix4();
    const dummy = new THREE.Object3D();
    const parsedPalette = palette.map((hex) => new THREE.Color(hex));

    for (let i = 0; i < count; i++) {
      const t = rng();
      const radius = innerRadius + Math.pow(t, 0.92) * (outerRadius - innerRadius);
      const angle0 = rng() * Math.PI * 2;
      const yOffset = (rng() - 0.5) * 2 * ySpread * (0.4 + rng() * 0.6);
      // Kepler-like inner-faster-than-outer differential angular speed
      const speed = baseSpeed * Math.pow(innerRadius / radius, 1.15);

      orbits[i * 4 + 0] = radius;
      orbits[i * 4 + 1] = angle0;
      orbits[i * 4 + 2] = yOffset;
      orbits[i * 4 + 3] = speed;

      const c = parsedPalette[Math.floor(rng() * parsedPalette.length)];
      const shade = 0.72 + rng() * 0.48;
      colors[i * 3 + 0] = c.r * shade;
      colors[i * 3 + 1] = c.g * shade;
      colors[i * 3 + 2] = c.b * shade;

      spins[i] = (rng() - 0.5) * 1.4;

      const s = minScale + Math.pow(rng(), 2.1) * (maxScale - minScale);
      dummy.position.set(0, 0, 0);
      dummy.rotation.set(rng() * Math.PI, rng() * Math.PI, rng() * Math.PI);
      dummy.scale.set(
        s * (0.65 + rng() * 0.7),
        s * (0.55 + rng() * 0.65),
        s * (0.65 + rng() * 0.7)
      );
      dummy.updateMatrix();
      mat4.copy(dummy.matrix);
      // Pack scale/rot directly into instanceMatrix attribute isn't used in BELT_VERT;
      // scale vertex positions via a simpler attribute instead!
      void mat4;
    }

    // Add per-instance scale attribute and override vertex shader cleanly
    const scales = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const s = minScale + Math.pow(rng(), 2.1) * (maxScale - minScale);
      scales[i * 3 + 0] = s * (0.7 + rng() * 0.65);
      scales[i * 3 + 1] = s * (0.55 + rng() * 0.6);
      scales[i * 3 + 2] = s * (0.7 + rng() * 0.65);
    }

    instGeo.setAttribute('aOrbit', new THREE.InstancedBufferAttribute(orbits, 4));
    instGeo.setAttribute('aColor', new THREE.InstancedBufferAttribute(colors, 3));
    instGeo.setAttribute('aSpin', new THREE.InstancedBufferAttribute(spins, 1));
    instGeo.setAttribute('aScale', new THREE.InstancedBufferAttribute(scales, 3));

    baseGeo.dispose();

    const scaledVert = BELT_VERT
      .replace('attribute float aSpin;', 'attribute float aSpin;\n  attribute vec3 aScale;')
      .replace('vec3 p = position;', 'vec3 p = position * aScale;');

    const mat = new THREE.ShaderMaterial({
      vertexShader: scaledVert,
      fragmentShader: BELT_FRAG,
      uniforms: {
        uTime: { value: 0 },
      },
    });

    return { geometry: instGeo, material: mat };
  }, [count, innerRadius, outerRadius, ySpread, minScale, maxScale, palette, baseSpeed, seed]);

  const meshRef = useRef();

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  useFrame(() => {
    if (meshRef.current) {
      meshRef.current.material.uniforms.uTime.value = simRef.current.time;
    }
  });

  return <mesh ref={meshRef} name={name} geometry={geometry} material={material} frustumCulled={false} />;
}

const COMET_POS = new THREE.Vector3();
const COMET_NEXT = new THREE.Vector3();
const AWAY_DIR = new THREE.Vector3();
const DUST_DIR = new THREE.Vector3();
const VEL_DIR = new THREE.Vector3();
const NEG_Y = new THREE.Vector3(0, -1, 0);

function CometBody({
  comet,
  simRef,
  selectedId,
  showOrbits,
  showLabels,
  onSelect,
  objectMapRef,
  comaTexture,
}) {
  const groupRef = useRef();
  const ionTailRef = useRef();
  const dustTailRef = useRef();
  const comaRef = useRef();

  const { ionGeo, dustGeo, ionMat, dustMat } = useMemo(() => {
    // Tip sits at y = 0 (far end), base sits at y = 1 (near coma head)
    // Shift geometry so y=0 is head and y=-1 is tip pointing along NEG_Y
    const iGeo = new THREE.ConeGeometry(0.11, 1.0, 12, 1, true);
    iGeo.translate(0, -0.5, 0);

    const dGeo = new THREE.ConeGeometry(0.28, 1.0, 14, 1, true);
    dGeo.translate(0, -0.5, 0);

    const iMat = new THREE.ShaderMaterial({
      vertexShader: COMET_TAIL_VERT,
      fragmentShader: COMET_TAIL_FRAG,
      uniforms: {
        uColor: { value: new THREE.Color(comet.ionColor) },
        uOpacity: { value: 0.55 },
      },
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    const dMat = new THREE.ShaderMaterial({
      vertexShader: COMET_TAIL_VERT,
      fragmentShader: COMET_TAIL_FRAG,
      uniforms: {
        uColor: { value: new THREE.Color(comet.dustColor) },
        uOpacity: { value: 0.35 },
      },
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    return { ionGeo: iGeo, dustGeo: dGeo, ionMat: iMat, dustMat: dMat };
  }, [comet.ionColor, comet.dustColor]);

  useEffect(() => {
    const map = objectMapRef.current;
    if (groupRef.current) map.set(comet.id, groupRef.current);
    return () => {
      map.delete(comet.id);
      ionGeo.dispose();
      dustGeo.dispose();
      ionMat.dispose();
      dustMat.dispose();
    };
  }, [comet.id, objectMapRef, ionGeo, dustGeo, ionMat, dustMat]);

  useFrame(() => {
    if (!groupRef.current) return;
    const t = simRef.current.time;
    const E = getOrbitalPosition(comet, t, COMET_POS, false);
    getOrbitalPosition(comet, t + 0.08, COMET_NEXT, false);
    groupRef.current.position.copy(COMET_POS);

    const dist = Math.max(COMET_POS.length(), 1.0);
    // Tail blazes brightly near perihelion (< 22 units) and gently fades farther out
    const activity = THREE.MathUtils.clamp((38 - dist) / 28, 0.14, 1.0);

    // Ion tail points STRICTLY away from the Sun
    AWAY_DIR.copy(COMET_POS).normalize();
    if (ionTailRef.current) {
      ionTailRef.current.quaternion.setFromUnitVectors(NEG_Y, AWAY_DIR);
      const len = (2.6 + activity * 9.5) * (comet.tailScale || 1);
      ionTailRef.current.scale.set(0.8 + activity * 0.5, len, 0.8 + activity * 0.5);
      ionTailRef.current.material.uniforms.uOpacity.value = 0.2 + activity * 0.58;
    }

    // Dust tail lags slightly opposite orbital velocity
    VEL_DIR.subVectors(COMET_NEXT, COMET_POS);
    if (VEL_DIR.lengthSq() > 1e-8) VEL_DIR.normalize();
    DUST_DIR.copy(AWAY_DIR).addScaledVector(VEL_DIR, -0.26).normalize();
    if (dustTailRef.current) {
      dustTailRef.current.quaternion.setFromUnitVectors(NEG_Y, DUST_DIR);
      const len = (1.8 + activity * 6.8) * (comet.tailScale || 1);
      dustTailRef.current.scale.set(0.9 + activity * 0.9, len, 0.9 + activity * 0.9);
      dustTailRef.current.material.uniforms.uOpacity.value = 0.12 + activity * 0.36;
    }

    if (comaRef.current) {
      const s = (0.75 + activity * 0.9) * (comet.tailScale || 1);
      comaRef.current.scale.set(s, s, 1);
    }

    const rAU = getRealDistanceAU(comet, E);
    const speedKmS = getVisVivaSpeedKmS(comet.realAU, rAU);
    const angleDeg = (((E * 180) / Math.PI) % 360 + 360) % 360;
    recordBodyWorldPosition(simRef.current, comet.id, COMET_POS, {
      distanceAU: rAU,
      speedKmS,
      angleDeg,
    });
  });

  const isSelected = selectedId === comet.id;

  return (
    <group name={`comet-${comet.id}`}>
      {showOrbits && (
        <OrbitPath
          orbit={comet}
          color={isSelected ? '#66d4ff' : '#3a84a8'}
          opacity={isSelected ? 0.72 : 0.22}
          segments={220}
          isSelected={isSelected}
        />
      )}

      <group ref={groupRef}>
        <mesh
          onClick={(e) => {
            e.stopPropagation();
            onSelect(comet.id);
          }}
          onPointerOver={(e) => {
            e.stopPropagation();
            document.body.style.cursor = 'pointer';
          }}
          onPointerOut={() => {
            document.body.style.cursor = 'default';
          }}
        >
          <icosahedronGeometry args={[comet.radius, 0]} />
          <meshStandardMaterial color="#b9d0e0" roughness={0.85} emissive={isSelected ? '#52c8ff' : '#0b2238'} emissiveIntensity={0.5} />
        </mesh>

        <sprite ref={comaRef} scale={[1.1, 1.1, 1]}>
          <spriteMaterial
            map={comaTexture}
            transparent
            opacity={0.78}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </sprite>

        <mesh ref={ionTailRef} geometry={ionGeo} material={ionMat} />
        <mesh ref={dustTailRef} geometry={dustGeo} material={dustMat} />

        {showLabels && (
          <Html position={[0, 0.75, 0]} center distanceFactor={55} zIndexRange={[1, 8]} style={{ pointerEvents: 'none' }}>
            <div className={`ss-label ss-label-comet ${isSelected ? 'ss-label-active' : ''}`}>
              {comet.name}
            </div>
          </Html>
        )}
      </group>
    </group>
  );
}

const ASTEROID_PALETTE = ['#6e6a64', '#8b8176', '#585552', '#a09182'];
const KUIPER_PALETTE = ['#8095ad', '#a9bacd', '#627387', '#9c8f84'];

export default function SmallBodies({
  simRef,
  layers,
  selectedId,
  onSelect,
  objectMapRef,
}) {
  const comaTexture = useMemo(() => buildComaSprite(), []);

  return (
    <group name="small-bodies">
      {layers.asteroids && (
        <GPUBelt
          name="main-asteroid-belt"
          count={1200}
          innerRadius={18.3}
          outerRadius={23.6}
          ySpread={1.05}
          minScale={0.055}
          maxScale={0.14}
          palette={ASTEROID_PALETTE}
          baseSpeed={0.115}
          seed={1337}
          simRef={simRef}
        />
      )}

      {layers.kuiper && (
        <GPUBelt
          name="kuiper-belt"
          count={1200}
          innerRadius={59.5}
          outerRadius={78.5}
          ySpread={3.6}
          minScale={0.075}
          maxScale={0.19}
          palette={KUIPER_PALETTE}
          baseSpeed={0.017}
          seed={4242}
          simRef={simRef}
        />
      )}

      {layers.comets &&
        COMETS.map((comet) => (
          <CometBody
            key={comet.id}
            comet={comet}
            simRef={simRef}
            selectedId={selectedId}
            showOrbits={layers.orbits}
            showLabels={layers.labels}
            onSelect={onSelect}
            objectMapRef={objectMapRef}
            comaTexture={comaTexture}
          />
        ))}
    </group>
  );
}
