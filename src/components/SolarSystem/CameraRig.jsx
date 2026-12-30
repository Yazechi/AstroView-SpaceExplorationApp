import { useRef, useEffect } from 'react';
import { useThree, useFrame } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { ALL_BODIES_MAP } from './solarSystemData';

export const DEFAULT_CAMERA_POS = new THREE.Vector3(0, 36, 66);
export const DEFAULT_CAMERA_TARGET = new THREE.Vector3(0, 0, 0);

const CURR_TARGET = new THREE.Vector3();
const MOVE_DELTA = new THREE.Vector3();
const GOAL_CAM = new THREE.Vector3();

function computeFrameDistance(body) {
  if (!body) return 68;
  if (body.id === 'sun') return 14;
  if (body.category === 'probe') return 4.2;
  if (body.category === 'comet') return 5.5;
  if (body.rings?.outerRadius) return body.rings.outerRadius * 2.9;
  const r = body.radius || 0.5;
  if (body.parentId) return Math.max(r * 6.5, 1.35); // Moons
  if (body.category === 'dwarf') return Math.max(r * 6.2, 2.2);
  return Math.max(r * 4.8, 2.8);
}

export default function CameraRig({ selectedId, resetToken, objectMapRef }) {
  const controlsRef = useRef();
  const { camera } = useThree();

  const isFlyingRef = useRef(false);
  const isResettingRef = useRef(false);
  const hasPrevRef = useRef(false);
  const prevTargetRef = useRef(new THREE.Vector3());
  const offsetRef = useRef(new THREE.Vector3(0, 14, 24));

  useEffect(() => {
    if (!selectedId) {
      hasPrevRef.current = false;
      isFlyingRef.current = false;
      return;
    }

    const body = ALL_BODIES_MAP.get(selectedId);
    const obj = objectMapRef.current.get(selectedId);
    const dist = computeFrameDistance(body);

    offsetRef.current.set(dist * 0.72, dist * 0.44, dist * 0.88);
    if (obj) {
      obj.getWorldPosition(prevTargetRef.current);
      hasPrevRef.current = true;
    } else {
      hasPrevRef.current = false;
    }
    isResettingRef.current = false;
    isFlyingRef.current = true;
  }, [selectedId, objectMapRef]);

  useEffect(() => {
    if (resetToken > 0) {
      hasPrevRef.current = false;
      isFlyingRef.current = false;
      isResettingRef.current = true;
    }
  }, [resetToken]);

  useFrame((_, rawDelta) => {
    const controls = controlsRef.current;
    if (!controls) return;
    const delta = Math.min(rawDelta, 0.05);
    const alpha = 1 - Math.exp(-5.0 * delta);

    if (isResettingRef.current) {
      controls.target.lerp(DEFAULT_CAMERA_TARGET, alpha);
      camera.position.lerp(DEFAULT_CAMERA_POS, alpha);
      if (camera.position.distanceTo(DEFAULT_CAMERA_POS) < 0.15) {
        isResettingRef.current = false;
      }
      controls.update();
      return;
    }

    if (!selectedId) return;
    const obj = objectMapRef.current.get(selectedId);
    if (!obj) return;

    obj.getWorldPosition(CURR_TARGET);

    // Carry both camera and target smoothly along with the orbiting body
    if (hasPrevRef.current) {
      MOVE_DELTA.subVectors(CURR_TARGET, prevTargetRef.current);
      camera.position.add(MOVE_DELTA);
      controls.target.add(MOVE_DELTA);
    }
    prevTargetRef.current.copy(CURR_TARGET);
    hasPrevRef.current = true;

    if (isFlyingRef.current) {
      GOAL_CAM.copy(CURR_TARGET).add(offsetRef.current);
      controls.target.lerp(CURR_TARGET, alpha);
      camera.position.lerp(GOAL_CAM, alpha);
      if (camera.position.distanceTo(GOAL_CAM) < 0.08) {
        isFlyingRef.current = false;
      }
    }

    controls.update();
  });

  const selectedBody = selectedId ? ALL_BODIES_MAP.get(selectedId) : null;
  const minDistance = selectedBody
    ? Math.max((selectedBody.radius || 0.2) * 1.9, 0.55)
    : 5;

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enablePan
      enableZoom
      enableRotate
      enableDamping
      dampingFactor={0.06}
      minDistance={minDistance}
      maxDistance={195}
      onStart={() => {
        // User drag or scroll ALWAYS cancels automatic fly-to lerp
        isFlyingRef.current = false;
        isResettingRef.current = false;
      }}
    />
  );
}
