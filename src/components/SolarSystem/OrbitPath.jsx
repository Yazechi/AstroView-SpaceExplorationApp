import { useMemo, useEffect } from 'react';
import * as THREE from 'three';
import { getOrbitPoints } from './orbitalMath';

export default function OrbitPath({
  orbit,
  color = '#5b7ba8',
  opacity = 0.28,
  segments = 160,
  isSelected = false,
}) {
  const lineObject = useMemo(() => {
    const pts = getOrbitPoints(orbit, segments);
    const geometry = new THREE.BufferGeometry().setFromPoints(pts);
    const material = new THREE.LineBasicMaterial({
      color,
      transparent: true,
      opacity: isSelected ? Math.min(0.95, opacity * 2.4 + 0.25) : opacity,
      depthWrite: false,
    });
    return new THREE.LineLoop(geometry, material);
  }, [orbit, color, opacity, segments, isSelected]);

  useEffect(() => {
    return () => {
      lineObject.geometry.dispose();
      lineObject.material.dispose();
    };
  }, [lineObject]);

  return <primitive object={lineObject} />;
}
