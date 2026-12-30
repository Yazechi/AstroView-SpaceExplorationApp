// Shared mutable simulation store so useFrame loops NEVER trigger React setState.
import * as THREE from 'three';

export function createSimulationState() {
  return {
    time: 0,
    playing: true,
    speed: 1,
    // Mutable world-position vectors updated every frame (zero allocations)
    positions: new Map(),
    // Frame deltas for smooth camera tracking of moving bodies
    deltas: new Map(),
    // Latest telemetry snapshot per body ID (read by HUD at 10 Hz throttle)
    telemetry: new Map(),
    // Temporary reusable vectors
    tempPrev: new THREE.Vector3(),
  };
}

export function ensureBodyVector(map, id) {
  let vec = map.get(id);
  if (!vec) {
    vec = new THREE.Vector3();
    map.set(id, vec);
  }
  return vec;
}

export function recordBodyWorldPosition(sim, id, worldPos, extraTelemetry = null) {
  const pos = ensureBodyVector(sim.positions, id);
  const delta = ensureBodyVector(sim.deltas, id);
  delta.subVectors(worldPos, pos);
  pos.copy(worldPos);

  if (extraTelemetry) {
    let entry = sim.telemetry.get(id);
    if (!entry) {
      entry = {
        distanceAU: 0,
        speedKmS: 0,
        angleDeg: 0,
      };
      sim.telemetry.set(id, entry);
    }
    entry.distanceAU = extraTelemetry.distanceAU;
    entry.speedKmS = extraTelemetry.speedKmS;
    entry.angleDeg = extraTelemetry.angleDeg;
  }
}
