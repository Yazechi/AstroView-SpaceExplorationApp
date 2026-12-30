import { useRef, useMemo, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import OrbitPath from './OrbitPath';
import MoonSystem from './MoonSystem';
import {
  getOrbitalPosition,
  getRealDistanceAU,
  getVisVivaSpeedKmS,
  remapRingUVs,
} from './orbitalMath';
import {
  getPlanetTextures,
  buildEarthClouds,
  buildRingTexture,
} from './textureGenerator';
import { ATMOSPHERE_VERT, ATMOSPHERE_FRAG } from './shaders';
import { recordBodyWorldPosition } from './useSimulationStore';

const LOCAL_POS = new THREE.Vector3();
const WORLD_POS = new THREE.Vector3();

function PlanetRings({ rings }) {
  const ringGeo = useMemo(() => {
    const geo = new THREE.RingGeometry(rings.innerRadius, rings.outerRadius, 96, 1);
    remapRingUVs(geo, rings.innerRadius, rings.outerRadius);
    return geo;
  }, [rings.innerRadius, rings.outerRadius]);

  const ringTex = useMemo(() => buildRingTexture(rings.type || 'faint'), [rings.type]);

  useEffect(() => {
    return () => {
      ringGeo.dispose();
    };
  }, [ringGeo]);

  return (
    <mesh geometry={ringGeo} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <meshStandardMaterial
        map={ringTex}
        color={rings.color || '#ffffff'}
        transparent
        opacity={rings.opacity ?? 0.85}
        side={THREE.DoubleSide}
        roughness={0.82}
        metalness={0.05}
        depthWrite={false}
      />
    </mesh>
  );
}

export default function PlanetSystem({
  body,
  simRef,
  selectedId,
  showOrbits,
  showLabels,
  showMoons,
  onSelect,
  objectMapRef,
  sharedPlanetGeo,
  sharedMoonGeo,
  isDwarf = false,
}) {
  const orbitGroupRef = useRef();
  const bodyMeshRef = useRef();
  const cloudsRef = useRef();

  const textures = useMemo(() => getPlanetTextures(body.textureType), [body.textureType]);
  const cloudTex = useMemo(() => (body.hasClouds ? buildEarthClouds() : null), [body.hasClouds]);

  const atmoMat = useMemo(() => {
    if (!body.atmosphereColor) return null;
    return new THREE.ShaderMaterial({
      vertexShader: ATMOSPHERE_VERT,
      fragmentShader: ATMOSPHERE_FRAG,
      uniforms: {
        uColor: { value: new THREE.Color(body.atmosphereColor) },
        uIntensity: { value: body.atmosphereIntensity || 0.5 },
        uSunPos: { value: new THREE.Vector3(0, 0, 0) },
      },
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
  }, [body.atmosphereColor, body.atmosphereIntensity]);

  useEffect(() => {
    const map = objectMapRef.current;
    if (orbitGroupRef.current) map.set(body.id, orbitGroupRef.current);
    return () => {
      map.delete(body.id);
      if (atmoMat) atmoMat.dispose();
    };
  }, [body.id, objectMapRef, atmoMat]);

  useFrame(() => {
    if (!orbitGroupRef.current) return;
    const t = simRef.current.time;
    const E = getOrbitalPosition(body, t, LOCAL_POS, false);
    orbitGroupRef.current.position.copy(LOCAL_POS);

    if (bodyMeshRef.current) {
      bodyMeshRef.current.rotation.y = t * (body.spinSpeed || 0.4) * (body.spinDir || 1);
    }
    if (cloudsRef.current) {
      cloudsRef.current.rotation.y = t * ((body.spinSpeed || 0.5) + 0.14);
    }

    orbitGroupRef.current.getWorldPosition(WORLD_POS);
    const rAU = getRealDistanceAU(body, E);
    const speedKmS = getVisVivaSpeedKmS(body.realAU || 1, rAU);
    const angleDeg = (((E * 180) / Math.PI) % 360 + 360) % 360;
    recordBodyWorldPosition(simRef.current, body.id, WORLD_POS, {
      distanceAU: rAU,
      speedKmS,
      angleDeg,
    });
  });

  const isSelected = selectedId === body.id;
  const hasSelectedMoon = body.moons?.some((m) => m.id === selectedId);
  const showChildMoonLabels = showLabels && (isSelected || hasSelectedMoon);
  const tiltRad = THREE.MathUtils.degToRad(body.axialTiltDeg || 0);
  const bodyScale = body.scale
    ? [body.radius * body.scale[0], body.radius * body.scale[1], body.radius * body.scale[2]]
    : [body.radius, body.radius, body.radius];
  const hitRadius = Math.max(body.radius * 1.45, 0.45);

  return (
    <group name={`system-${body.id}`}>
      {showOrbits && (
        <OrbitPath
          orbit={body}
          color={isSelected ? body.accentColor : isDwarf ? '#7389a6' : '#5878a3'}
          opacity={isSelected ? 0.85 : isDwarf ? 0.18 : 0.3}
          segments={isDwarf ? 180 : 192}
          isSelected={isSelected}
        />
      )}

      <group ref={orbitGroupRef}>
        {/* FIXED axial tilt group: rings & atmosphere stay locked to tilt and NEVER wobble */}
        <group rotation={[0, 0, tiltRad]}>
          <mesh
            ref={bodyMeshRef}
            geometry={sharedPlanetGeo}
            scale={bodyScale}
          >
            <meshStandardMaterial
              map={textures.map}
              bumpMap={textures.bumpMap || undefined}
              bumpScale={textures.bumpMap ? 0.045 : 0}
              roughnessMap={textures.roughnessMap || undefined}
              roughness={textures.roughnessMap ? 1.0 : body.category === 'planet' ? 0.78 : 0.88}
              metalness={0.04}
              emissive={isSelected ? body.accentColor : '#000000'}
              emissiveIntensity={isSelected ? 0.2 : 0}
            />
          </mesh>

          {cloudTex && (
            <mesh ref={cloudsRef} geometry={sharedPlanetGeo} scale={body.radius * 1.022}>
              <meshStandardMaterial
                map={cloudTex}
                transparent
                opacity={0.78}
                depthWrite={false}
                roughness={0.9}
              />
            </mesh>
          )}

          {atmoMat && (
            <mesh geometry={sharedPlanetGeo} scale={body.radius * 1.085} material={atmoMat} />
          )}

          {body.rings && <PlanetRings rings={body.rings} />}
        </group>

        {/* Invisible hit target for effortless clicking on smaller planets & dwarfs */}
        <mesh
          geometry={sharedPlanetGeo}
          scale={hitRadius}
          visible={false}
          onClick={(e) => {
            e.stopPropagation();
            onSelect(body.id);
          }}
          onPointerOver={(e) => {
            e.stopPropagation();
            document.body.style.cursor = 'pointer';
          }}
          onPointerOut={() => {
            document.body.style.cursor = 'default';
          }}
        >
          <meshBasicMaterial />
        </mesh>

        {/* Moons orbit inside equatorial plane (exceptions handle their own inclination) */}
        {showMoons && body.moons && body.moons.length > 0 && (
          <group rotation={[0, 0, body.id === 'earth' ? 0 : tiltRad]}>
            {body.moons.map((moon) => (
              <MoonSystem
                key={moon.id}
                moon={moon}
                simRef={simRef}
                selectedId={selectedId}
                showOrbits={showOrbits}
                showLabel={showChildMoonLabels}
                onSelect={onSelect}
                objectMapRef={objectMapRef}
                sharedSphereGeo={sharedMoonGeo}
              />
            ))}
          </group>
        )}

        {showLabels && (
          <Html
            position={[0, body.radius + (isDwarf ? 0.55 : 0.78), 0]}
            center
            distanceFactor={isDwarf ? 48 : 56}
            zIndexRange={[1, 8]}
            style={{ pointerEvents: 'none' }}
          >
            <div
              className={`ss-label ${isDwarf ? 'ss-label-dwarf' : ''} ${
                isSelected ? 'ss-label-active' : ''
              }`}
            >
              {body.name}
            </div>
          </Html>
        )}
      </group>
    </group>
  );
}
