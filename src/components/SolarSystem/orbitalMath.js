// Zero-allocation 3D Keplerian orbital mechanics solver and telemetry utilities.
import * as THREE from 'three';

const DEG2RAD = Math.PI / 180;
const TWO_PI = Math.PI * 2;
const EARTH_PERIOD_DAYS = 365.256;
const MOON_PERIOD_DAYS = 27.3217;
// Base orbital speed at 1x speed:
// - Earth completes 1 full orbit in 32s (exponent 0.55)
// - Moon completes 1 full orbit in 5.5s (exponent 0.45)
const EARTH_BASE_SIM_PERIOD_SEC = 32.0;
const MOON_BASE_SIM_PERIOD_SEC = 5.5;
const EARTH_MEAN_SPEED_KMS = 29.7847; // Used with vis-viva equation

/**
 * Solve Kepler's equation M = E - e * sin(E) for eccentric anomaly E
 * using Newton-Raphson iterations. Allocation-free.
 */
export function solveKepler(M, e) {
  // Normalize M into [-PI, PI] for rapid convergence
  let m = M % TWO_PI;
  if (m > Math.PI) m -= TWO_PI;
  if (m < -Math.PI) m += TWO_PI;

  // Smart initial guess for high eccentricity
  let E = e > 0.8 ? (m < 0 ? -Math.PI * 0.75 : Math.PI * 0.75) : m + e * Math.sin(m);

  for (let i = 0; i < 6; i++) {
    const f = E - e * Math.sin(E) - m;
    const fp = 1 - e * Math.cos(E);
    const delta = f / (fp || 1e-6);
    E -= delta;
    if (Math.abs(delta) < 1e-6) break;
  }
  return E;
}

/**
 * Compressed mean motion (rad/s) for planets, dwarf planets, and comets.
 * Ensures inner AND outer bodies are visibly moving immediately at 1x speed.
 */
export function getMeanMotion(periodDays, periodOverrideSec = null) {
  if (periodOverrideSec) {
    return TWO_PI / periodOverrideSec;
  }
  const simPeriod =
    EARTH_BASE_SIM_PERIOD_SEC * Math.pow(periodDays / EARTH_PERIOD_DAYS, 0.55);
  return TWO_PI / simPeriod;
}

/**
 * Compressed mean motion (rad/s) for planetary & dwarf-planet moons.
 */
export function getMoonMeanMotion(periodDays) {
  const simPeriod =
    MOON_BASE_SIM_PERIOD_SEC * Math.pow(Math.max(periodDays, 0.25) / MOON_PERIOD_DAYS, 0.45);
  return TWO_PI / simPeriod;
}

/**
 * Compute 3D position on a Keplerian ellipse in Three.js Y-up coordinates
 * (ecliptic plane is XZ, +Y is ecliptic north).
 * Writes directly into `out` (THREE.Vector3) to guarantee zero heap allocations.
 */
export function getOrbitalPositionFromAnomaly(orbit, eccentricAnomaly, out) {
  const a = orbit.semiMajorAxis;
  const e = orbit.eccentricity || 0;
  const b = a * Math.sqrt(Math.max(0, 1 - e * e));

  // Position in perifocal plane (focus at origin)
  const xp = a * (Math.cos(eccentricAnomaly) - e);
  const zp = b * Math.sin(eccentricAnomaly);

  const w = (orbit.argPeriapsisDeg || 0) * DEG2RAD;
  const inc = (orbit.inclinationDeg || 0) * DEG2RAD;
  const lan = (orbit.lonAscNodeDeg || 0) * DEG2RAD;

  const cosW = Math.cos(w);
  const sinW = Math.sin(w);
  const cosI = Math.cos(inc);
  const sinI = Math.sin(inc);
  const cosO = Math.cos(lan);
  const sinO = Math.sin(lan);

  // Rotate by argument of periapsis around Y
  const x1 = xp * cosW - zp * sinW;
  const z1 = xp * sinW + zp * cosW;

  // Rotate by inclination around X (tilting out of XZ ecliptic into Y)
  const y2 = z1 * sinI;
  const z2 = z1 * cosI;

  // Rotate by longitude of ascending node around Y
  const x3 = x1 * cosO - z2 * sinO;
  const z3 = x1 * sinO + z2 * cosO;

  out.set(x3, y2, z3);
  return out;
}

/**
 * Compute 3D position at simulation time `simTime` (seconds).
 * Optionally writes current true/eccentric radius ratio into `meta` if provided.
 */
export function getOrbitalPosition(orbit, simTime, out, isMoon = false) {
  const n = isMoon
    ? getMoonMeanMotion(orbit.periodDays)
    : getMeanMotion(orbit.periodDays, orbit.periodOverrideSec);
  const M0 = (orbit.meanAnomalyDeg || 0) * DEG2RAD;
  const M = M0 + n * simTime;
  const E = solveKepler(M, orbit.eccentricity || 0);
  getOrbitalPositionFromAnomaly(orbit, E, out);
  return E;
}

/**
 * Sample closed orbital ellipse vertices for OrbitPath rendering.
 */
export function getOrbitPoints(orbit, segments = 160) {
  const pts = [];
  for (let i = 0; i < segments; i++) {
    const E = (i / segments) * TWO_PI;
    const v = new THREE.Vector3();
    getOrbitalPositionFromAnomaly(orbit, E, v);
    pts.push(v);
  }
  return pts;
}

/**
 * Real-world heliocentric distance (AU) given eccentric anomaly E and orbit.
 */
export function getRealDistanceAU(orbit, eccentricAnomaly) {
  const aAU = orbit.realAU || 1;
  const e = orbit.eccentricity || 0;
  return aAU * (1 - e * Math.cos(eccentricAnomaly));
}

/**
 * Vis-viva instantaneous orbital speed (km/s) around the Sun:
 * v = v_earth * sqrt(2/r - 1/a)
 */
export function getVisVivaSpeedKmS(semiMajorAU, currentRadiusAU) {
  const a = Math.max(semiMajorAU, 0.05);
  const r = Math.max(currentRadiusAU, 0.05);
  const val = Math.max(0, 2 / r - 1 / a);
  return EARTH_MEAN_SPEED_KMS * Math.sqrt(val);
}

/**
 * Remap RingGeometry UVs radially (u = 0 at inner edge, u = 1 at outer edge)
 * so 1D radial textures render crisp concentric rings without planar distortion.
 */
export function remapRingUVs(geometry, innerRadius, outerRadius) {
  const pos = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  const span = Math.max(outerRadius - innerRadius, 1e-5);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const r = Math.hypot(x, y);
    const u = Math.min(1, Math.max(0, (r - innerRadius) / span));
    uv.setXY(i, u, 0.5);
  }
  uv.needsUpdate = true;
}

const EPOCH_MS = Date.UTC(2025, 0, 1);

/**
 * Convert simulated seconds (where 32s = 1 Earth year at 1x) into a formatted UTC date string.
 */
export function formatSimulatedDate(simTimeSec) {
  const yearsElapsed = simTimeSec / EARTH_BASE_SIM_PERIOD_SEC;
  const ms = EPOCH_MS + yearsElapsed * EARTH_PERIOD_DAYS * 86400 * 1000;
  const d = new Date(ms);
  const year = d.getUTCFullYear();
  const month = d.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' });
  const day = String(d.getUTCDate()).padStart(2, '0');
  return {
    dateLabel: `${year} ${month} ${day}`,
    yearsElapsed,
  };
}
