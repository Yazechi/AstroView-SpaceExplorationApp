import { useRef, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { PROBES } from './solarSystemData';
import { recordBodyWorldPosition } from './useSimulationStore';

const EARTH_POS = new THREE.Vector3();
const L2_DIR = new THREE.Vector3();
const PROBE_POS = new THREE.Vector3();

function ProbeBeacon({ probe, simRef, selectedId, showLabels, onSelect, objectMapRef }) {
  const groupRef = useRef();
  const pulseRef = useRef();

  useEffect(() => {
    const map = objectMapRef.current;
    if (groupRef.current) map.set(probe.id, groupRef.current);
    return () => {
      map.delete(probe.id);
    };
  }, [probe.id, objectMapRef]);

  useFrame(({ clock }) => {
    if (!groupRef.current) return;

    if (probe.id === 'jwst') {
      const earthPos = simRef.current.positions.get('earth');
      if (earthPos && earthPos.lengthSq() > 0.01) {
        EARTH_POS.copy(earthPos);
        L2_DIR.copy(earthPos).normalize();
        PROBE_POS.copy(EARTH_POS).addScaledVector(L2_DIR, probe.l2Offset || 2.35);
        groupRef.current.position.copy(PROBE_POS);
        groupRef.current.lookAt(0, 0, 0);
        recordBodyWorldPosition(simRef.current, probe.id, PROBE_POS, {
          distanceAU: 1.01,
          speedKmS: 29.5,
          angleDeg: 0,
        });
      }
    } else if (probe.position) {
      PROBE_POS.set(probe.position[0], probe.position[1], probe.position[2]);
      groupRef.current.position.copy(PROBE_POS);
      recordBodyWorldPosition(simRef.current, probe.id, PROBE_POS, {
        distanceAU: 165,
        speedKmS: 17.0,
        angleDeg: 0,
      });
    }

    if (pulseRef.current) {
      const p = (clock.getElapsedTime() * 0.65) % 1;
      const scale = 1 + p * 2.4;
      pulseRef.current.scale.set(scale, scale, scale);
      pulseRef.current.material.opacity = (1 - p) * 0.55;
    }
  });

  const isSelected = selectedId === probe.id;

  return (
    <group ref={groupRef} name={`probe-${probe.id}`}>
      {/* Silhouette */}
      <group
        onClick={(e) => {
          e.stopPropagation();
          onSelect(probe.id);
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          document.body.style.cursor = 'default';
        }}
      >
        {probe.id === 'jwst' ? (
          <>
            {/* Five-layer sunshield */}
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <boxGeometry args={[0.24, 0.42, 0.03]} />
              <meshStandardMaterial color="#b8c6d8" metalness={0.8} roughness={0.25} />
            </mesh>
            {/* Golden hex mirror */}
            <mesh position={[0, 0.14, 0.04]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.14, 0.14, 0.03, 6]} />
              <meshStandardMaterial
                color="#f5b82e"
                emissive="#a86e00"
                emissiveIntensity={0.4}
                metalness={0.92}
                roughness={0.18}
              />
            </mesh>
          </>
        ) : (
          <>
            {/* Voyager 1 high-gain dish */}
            <mesh rotation={[Math.PI / 2.6, 0, 0]}>
              <coneGeometry args={[0.38, 0.14, 16, 1, true]} />
              <meshStandardMaterial
                color="#e5edf5"
                emissive="#10b981"
                emissiveIntensity={0.35}
                side={THREE.DoubleSide}
                metalness={0.5}
                roughness={0.35}
              />
            </mesh>
            {/* Magnetometer boom */}
            <mesh position={[0, 0, -0.45]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.02, 0.02, 0.9, 6]} />
              <meshStandardMaterial color="#94a3b8" />
            </mesh>
          </>
        )}
      </group>

      {/* Radio beacon pulse ring */}
      <mesh ref={pulseRef} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.34, 0.42, 24]} />
        <meshBasicMaterial
          color={probe.accentColor}
          transparent
          opacity={0.45}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>

      {/* Invisible hit sphere */}
      <mesh
        visible={false}
        onClick={(e) => {
          e.stopPropagation();
          onSelect(probe.id);
        }}
      >
        <sphereGeometry args={[0.75, 12, 12]} />
        <meshBasicMaterial />
      </mesh>

      {showLabels && (
        <Html position={[0, 0.72, 0]} center distanceFactor={52} zIndexRange={[1, 8]} style={{ pointerEvents: 'none' }}>
          <div className={`ss-label ss-label-probe ${isSelected ? 'ss-label-active' : ''}`}>
            {probe.name}
          </div>
        </Html>
      )}
    </group>
  );
}

export default function DeepSpaceProbes({
  simRef,
  selectedId,
  showLabels,
  onSelect,
  objectMapRef,
}) {
  return (
    <group name="deep-space-probes">
      {PROBES.map((probe) => (
        <ProbeBeacon
          key={probe.id}
          probe={probe}
          simRef={simRef}
          selectedId={selectedId}
          showLabels={showLabels}
          onSelect={onSelect}
          objectMapRef={objectMapRef}
        />
      ))}
    </group>
  );
}
