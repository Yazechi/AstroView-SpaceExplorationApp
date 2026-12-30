import { useMemo, useEffect } from 'react';
import { Stars } from '@react-three/drei';
import * as THREE from 'three';
import { MILKY_WAY_VERT, MILKY_WAY_FRAG } from './shaders';

export default function SpaceBackground() {
  const milkyWayMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: MILKY_WAY_VERT,
        fragmentShader: MILKY_WAY_FRAG,
        side: THREE.BackSide,
        depthWrite: false,
      }),
    []
  );

  useEffect(() => {
    return () => milkyWayMat.dispose();
  }, [milkyWayMat]);

  return (
    <group name="space-background">
      <mesh material={milkyWayMat} renderOrder={-10}>
        <sphereGeometry args={[320, 48, 32]} />
      </mesh>
      <Stars radius={175} depth={80} count={4200} factor={4.2} saturation={0.18} fade speed={0.25} />
      <Stars radius={95} depth={40} count={800} factor={2.2} saturation={0.35} fade speed={0.1} />
    </group>
  );
}
