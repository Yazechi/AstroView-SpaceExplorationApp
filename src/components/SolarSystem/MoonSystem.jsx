import { useRef, useMemo, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import OrbitPath from './OrbitPath';
import { getOrbitalPosition } from './orbitalMath';
import { getPlanetTextures } from './textureGenerator';
import { ATMOSPHERE_VERT, ATMOSPHERE_FRAG } from './shaders';
import { recordBodyWorldPosition } from './useSimulationStore';

const WORLD_POS = new THREE.Vector3();
const LOCAL_POS = new THREE.Vector3();

export default function MoonSystem({
  moon,
  simRef,
  selectedId,
  showOrbits,
  showLabel,
  onSelect,
  objectMapRef,
  sharedSphereGeo,
}) {
  const moonGroupRef = useRef();
  const moonMeshRef = useRef();

  const textures = useMemo(() => getPlanetTextures(moon.textureType), [moon.textureType]);

  const atmoMat = useMemo(() => {
    if (!moon.atmosphereColor) return null;
    return new THREE.ShaderMaterial({
      vertexShader: ATMOSPHERE_VERT,
      fragmentShader: ATMOSPHERE_FRAG,
      uniforms: {
        uColor: { value: new THREE.Color(moon.atmosphereColor) },
        uIntensity: { value: moon.atmosphereIntensity || 0.7 },
        uSunPos: { value: new THREE.Vector3(0, 0, 0) },
      },
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
  }, [moon.atmosphereColor, moon.atmosphereIntensity]);

  useEffect(() => {
    const map = objectMapRef.current;
    if (moonGroupRef.current) map.set(moon.id, moonGroupRef.current);
    return () => {
      map.delete(moon.id);
      if (atmoMat) atmoMat.dispose();
    };
  }, [moon.id, objectMapRef, atmoMat]);

  useFrame(() => {
    if (!moonGroupRef.current || !moonMeshRef.current) return;
    const E = getOrbitalPosition(moon, simRef.current.time, LOCAL_POS, true);
    moonGroupRef.current.position.copy(LOCAL_POS);

    if (moon.tidallyLocked) {
      moonMeshRef.current.rotation.y = Math.atan2(-LOCAL_POS.x, -LOCAL_POS.z);
    } else {
      moonMeshRef.current.rotation.y = simRef.current.time * 0.9;
    }

    moonGroupRef.current.getWorldPosition(WORLD_POS);
    const angleDeg = (((E * 180) / Math.PI) % 360 + 360) % 360;
    recordBodyWorldPosition(simRef.current, moon.id, WORLD_POS, {
      distanceAU: 0,
      speedKmS: 0,
      angleDeg,
    });
  });

  const isSelected = selectedId === moon.id;
  const scale = moon.scale
    ? [moon.radius * moon.scale[0], moon.radius * moon.scale[1], moon.radius * moon.scale[2]]
    : [moon.radius, moon.radius, moon.radius];

  const hitRadius = Math.max(moon.radius * 1.9, 0.14);

  return (
    <group name={`moon-orbit-${moon.id}`}>
      {showOrbits && (
        <OrbitPath
          orbit={moon}
          color={isSelected ? moon.accentColor : '#8ba3c4'}
          opacity={isSelected ? 0.65 : 0.17}
          segments={72}
          isSelected={isSelected}
        />
      )}

      <group ref={moonGroupRef}>
        <mesh
          ref={moonMeshRef}
          geometry={sharedSphereGeo}
          scale={scale}
        >
          <meshStandardMaterial
            map={textures.map}
            bumpMap={textures.bumpMap || undefined}
            bumpScale={textures.bumpMap ? 0.04 : 0}
            roughness={moon.atmosphereColor ? 0.9 : 0.86}
            metalness={0.02}
            emissive={isSelected ? moon.accentColor : '#000000'}
            emissiveIntensity={isSelected ? 0.28 : 0}
          />
        </mesh>

        {atmoMat && (
          <mesh geometry={sharedSphereGeo} scale={moon.radius * 1.11} material={atmoMat} />
        )}

        {/* Generous invisible hit sphere for easy clicking */}
        <mesh
          geometry={sharedSphereGeo}
          scale={hitRadius}
          visible={false}
          onClick={(e) => {
            e.stopPropagation();
            onSelect(moon.id);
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

        {showLabel && (
          <Html
            position={[0, moon.radius + 0.18, 0]}
            center
            zIndexRange={[1, 8]}
            style={{ pointerEvents: 'none' }}
          >
            <div className={`ss-label ss-label-moon ${isSelected ? 'ss-label-active' : ''}`}>
              {moon.name}
            </div>
          </Html>
        )}
      </group>
    </group>
  );
}
