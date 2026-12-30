import { useRef, useMemo, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { SUN_DATA } from './solarSystemData';
import { SUN_SURFACE_VERT, SUN_SURFACE_FRAG, ATMOSPHERE_VERT, ATMOSPHERE_FRAG } from './shaders';
import { buildSunCoronaSprite } from './textureGenerator';
import { recordBodyWorldPosition } from './useSimulationStore';

const ORIGIN = new THREE.Vector3(0, 0, 0);

export default function SunSystem({
  simRef,
  selectedId,
  showLabels,
  onSelect,
  objectMapRef,
}) {
  const groupRef = useRef();
  const sunMeshRef = useRef();
  const coronaRef = useRef();
  const haloRef = useRef();

  const surfaceMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: SUN_SURFACE_VERT,
        fragmentShader: SUN_SURFACE_FRAG,
        uniforms: {
          uTime: { value: 0 },
        },
      }),
    []
  );

  const chromoMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: ATMOSPHERE_VERT,
        fragmentShader: ATMOSPHERE_FRAG,
        uniforms: {
          uColor: { value: new THREE.Color('#ff8c28') },
          uIntensity: { value: 0.72 },
          uSunPos: { value: new THREE.Vector3(0, 0, 0) },
        },
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    []
  );

  const coronaTexture = useMemo(() => buildSunCoronaSprite(), []);

  useEffect(() => {
    const map = objectMapRef.current;
    if (groupRef.current) map.set('sun', groupRef.current);
    return () => {
      map.delete('sun');
      surfaceMat.dispose();
      chromoMat.dispose();
    };
  }, [objectMapRef, surfaceMat, chromoMat]);

  useFrame(() => {
    const t = simRef.current.time;
    if (sunMeshRef.current) {
      sunMeshRef.current.material.uniforms.uTime.value = t;
      sunMeshRef.current.rotation.y = t * SUN_DATA.rotationSpeed;
    }
    const pulse = 1 + Math.sin(t * 0.9) * 0.025;
    if (coronaRef.current) coronaRef.current.scale.set(16.5 * pulse, 16.5 * pulse, 1);
    if (haloRef.current) haloRef.current.scale.set(30 / pulse, 30 / pulse, 1);
    recordBodyWorldPosition(simRef.current, 'sun', ORIGIN, {
      distanceAU: 0,
      speedKmS: 0,
      angleDeg: 0,
    });
  });

  const isSelected = selectedId === 'sun';

  return (
    <group ref={groupRef} name="sun-system">
      {/* Primary light rig: zero decay keeps outer planets & Kuiper belt clearly lit */}
      <pointLight position={[0, 0, 0]} intensity={2.75} decay={0} color="#fff4e0" />
      <ambientLight intensity={0.16} color="#8ba8d8" />
      <hemisphereLight args={['#a9c8ff', '#162033', 0.08]} />

      <group rotation={[0, 0, THREE.MathUtils.degToRad(SUN_DATA.axialTiltDeg)]}>
        <mesh
          ref={sunMeshRef}
          material={surfaceMat}
          onClick={(e) => {
            e.stopPropagation();
            onSelect('sun');
          }}
          onPointerOver={(e) => {
            e.stopPropagation();
            document.body.style.cursor = 'pointer';
          }}
          onPointerOut={() => {
            document.body.style.cursor = 'default';
          }}
        >
          <sphereGeometry args={[SUN_DATA.radius, 64, 48]} />
        </mesh>

        <mesh material={chromoMat} scale={1.07}>
          <sphereGeometry args={[SUN_DATA.radius, 48, 32]} />
        </mesh>
      </group>

      <sprite ref={coronaRef} scale={[16.5, 16.5, 1]}>
        <spriteMaterial
          map={coronaTexture}
          transparent
          opacity={0.72}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          color="#ffb347"
        />
      </sprite>

      <sprite ref={haloRef} scale={[30, 30, 1]}>
        <spriteMaterial
          map={coronaTexture}
          transparent
          opacity={0.19}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          color="#ff942e"
        />
      </sprite>

      {showLabels && (
        <Html
          position={[0, SUN_DATA.radius + 1.35, 0]}
          center
          distanceFactor={58}
          zIndexRange={[1, 8]}
          style={{ pointerEvents: 'none' }}
        >
          <div className={`ss-label ss-label-sun ${isSelected ? 'ss-label-active' : ''}`}>
            Sun
          </div>
        </Html>
      )}
    </group>
  );
}
