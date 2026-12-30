// Deterministic seeded procedural texture generator using seamless 3D spherical noise.
// Zero external asset URLs, zero equirectangular seams, proper sRGB/NoColorSpace tagging.
import * as THREE from 'three';

const textureCache = new Map();

function hashString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Fast seeded 3D lattice value noise -> naturally seamless on unit sphere!
function createNoise3D(seed) {
  const rng = mulberry32(seed);
  const size = 32;
  const mask = size - 1;
  const table = new Float32Array(size * size * size);
  for (let i = 0; i < table.length; i++) table[i] = rng();

  const sample = (x, y, z) => {
    const ix = x & mask;
    const iy = y & mask;
    const iz = z & mask;
    return table[(iz << 10) | (iy << 5) | ix];
  };

  const smooth = (t) => t * t * (3 - 2 * t);

  const noise = (x, y, z) => {
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const z0 = Math.floor(z);
    const fx = smooth(x - x0);
    const fy = smooth(y - y0);
    const fz = smooth(z - z0);

    const n000 = sample(x0, y0, z0);
    const n100 = sample(x0 + 1, y0, z0);
    const n010 = sample(x0, y0 + 1, z0);
    const n110 = sample(x0 + 1, y0 + 1, z0);
    const n001 = sample(x0, y0, z0 + 1);
    const n101 = sample(x0 + 1, y0, z0 + 1);
    const n011 = sample(x0, y0 + 1, z0 + 1);
    const n111 = sample(x0 + 1, y0 + 1, z0 + 1);

    const nx00 = n000 + (n100 - n000) * fx;
    const nx10 = n010 + (n110 - n010) * fx;
    const nx01 = n001 + (n101 - n001) * fx;
    const nx11 = n011 + (n111 - n011) * fx;

    const nxy0 = nx00 + (nx10 - nx00) * fy;
    const nxy1 = nx01 + (nx11 - nx01) * fy;

    return nxy0 + (nxy1 - nxy0) * fz;
  };

  const fbm = (x, y, z, octaves = 4) => {
    let val = 0;
    let amp = 0.5;
    let freq = 1;
    let norm = 0;
    for (let i = 0; i < octaves; i++) {
      val += amp * noise(x * freq, y * freq, z * freq);
      norm += amp;
      amp *= 0.5;
      freq *= 2.04;
    }
    return val / norm;
  };

  return { noise, fbm };
}

function clampByte(v) {
  return v < 0 ? 0 : v > 255 ? 255 : v | 0;
}

function mixColor(a, b, t) {
  const k = t < 0 ? 0 : t > 1 ? 1 : t;
  return [
    a[0] + (b[0] - a[0]) * k,
    a[1] + (b[1] - a[1]) * k,
    a[2] + (b[2] - a[2]) * k,
  ];
}

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function makeCanvas(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return canvas;
}

function finalizeTexture(canvas, isColor = true, repeat = false) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = 4;
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
  } else {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
  }
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generate a list of craters positioned on unit sphere for realistic rocky/icy worlds.
 */
function generateCraters(seed, count, minR = 0.04, maxR = 0.24) {
  const rng = mulberry32(seed);
  const craters = [];
  for (let i = 0; i < count; i++) {
    const z = rng() * 2 - 1;
    const phi = rng() * Math.PI * 2;
    const sinT = Math.sqrt(Math.max(0, 1 - z * z));
    craters.push({
      x: sinT * Math.cos(phi),
      y: z,
      z: sinT * Math.sin(phi),
      r: minR + Math.pow(rng(), 2.2) * (maxR - minR),
      depth: 0.35 + rng() * 0.65,
      bright: rng() > 0.78,
    });
  }
  return craters;
}

function sampleCraters(sx, sy, sz, craters) {
  let height = 0;
  let ejecta = 0;
  for (let i = 0; i < craters.length; i++) {
    const c = craters[i];
    const dx = sx - c.x;
    const dy = sy - c.y;
    const dz = sz - c.z;
    const d2 = dx * dx + dy * dy + dz * dz;
    const outer = c.r * 1.45;
    if (d2 > outer * outer) continue;
    const d = Math.sqrt(d2) / c.r;
    if (d < 0.78) {
      const bowl = (1 - (d / 0.78) * (d / 0.78));
      height -= bowl * 0.55 * c.depth;
    } else if (d < 1.15) {
      const rim = Math.sin(((d - 0.78) / 0.37) * Math.PI);
      height += rim * 0.28 * c.depth;
      if (c.bright) ejecta += rim * 0.25;
    } else if (c.bright) {
      const ray = 1 - (d - 1.15) / 0.3;
      ejecta += Math.max(0, ray) * 0.14;
    }
  }
  return { height, ejecta };
}

/**
 * Iterate over an equirectangular canvas and call writer(sx, sy, sz, u, v, idx, data, bumpData).
 */
function buildEquirectangular({
  width = 512,
  height = 256,
  hasBump = false,
  hasRoughness = false,
  writer,
}) {
  const cCanvas = makeCanvas(width, height);
  const cCtx = cCanvas.getContext('2d');
  const cImg = cCtx.createImageData(width, height);
  const cData = cImg.data;

  let bCanvas = null;
  let bCtx = null;
  let bImg = null;
  let bData = null;
  if (hasBump) {
    bCanvas = makeCanvas(width, height);
    bCtx = bCanvas.getContext('2d');
    bImg = bCtx.createImageData(width, height);
    bData = bImg.data;
  }

  let rCanvas = null;
  let rCtx = null;
  let rImg = null;
  let rData = null;
  if (hasRoughness) {
    rCanvas = makeCanvas(width, height);
    rCtx = rCanvas.getContext('2d');
    rImg = rCtx.createImageData(width, height);
    rData = rImg.data;
  }

  for (let py = 0; py < height; py++) {
    const v = (py + 0.5) / height;
    const lat = (v - 0.5) * Math.PI; // -PI/2 .. +PI/2
    const cosLat = Math.cos(lat);
    const sy = Math.sin(lat);

    for (let px = 0; px < width; px++) {
      const u = (px + 0.5) / width;
      const lon = u * Math.PI * 2;
      const sx = cosLat * Math.cos(lon);
      const sz = cosLat * Math.sin(lon);
      const idx = (py * width + px) * 4;

      writer(sx, sy, sz, u, v, idx, cData, bData, rData);
    }
  }

  cCtx.putImageData(cImg, 0, 0);
  const result = {
    map: finalizeTexture(cCanvas, true),
    bumpMap: null,
    roughnessMap: null,
  };

  if (hasBump) {
    bCtx.putImageData(bImg, 0, 0);
    result.bumpMap = finalizeTexture(bCanvas, false);
  }
  if (hasRoughness) {
    rCtx.putImageData(rImg, 0, 0);
    result.roughnessMap = finalizeTexture(rCanvas, false);
  }
  return result;
}

function buildSunCoronaSprite() {
  const key = 'sprite:sun-corona';
  if (textureCache.has(key)) return textureCache.get(key);
  const size = 256;
  const canvas = makeCanvas(size, size);
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const grad = ctx.createRadialGradient(cx, cx, size * 0.08, cx, cx, cx);
  grad.addColorStop(0.0, 'rgba(255, 244, 210, 0.92)');
  grad.addColorStop(0.22, 'rgba(255, 185, 72, 0.55)');
  grad.addColorStop(0.48, 'rgba(245, 130, 32, 0.20)');
  grad.addColorStop(0.75, 'rgba(210, 88, 16, 0.05)');
  grad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = finalizeTexture(canvas, true);
  textureCache.set(key, tex);
  return tex;
}

function buildComaSprite() {
  const key = 'sprite:coma';
  if (textureCache.has(key)) return textureCache.get(key);
  const size = 128;
  const canvas = makeCanvas(size, size);
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const grad = ctx.createRadialGradient(cx, cx, 0, cx, cx, cx);
  grad.addColorStop(0.0, 'rgba(235, 250, 255, 1.0)');
  grad.addColorStop(0.24, 'rgba(130, 220, 255, 0.65)');
  grad.addColorStop(0.58, 'rgba(62, 168, 232, 0.16)');
  grad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = finalizeTexture(canvas, true);
  textureCache.set(key, tex);
  return tex;
}

function buildRingTexture(type) {
  const key = `ring:${type}`;
  if (textureCache.has(key)) return textureCache.get(key);
  const width = 512;
  const height = 16;
  const canvas = makeCanvas(width, height);
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(width, height);
  const data = img.data;
  const rng = mulberry32(hashString(key));

  for (let x = 0; x < width; x++) {
    const t = x / (width - 1); // 0 = inner edge, 1 = outer edge
    let r = 210;
    let g = 190;
    let b = 152;
    let a = 0;

    if (type === 'saturn') {
      // C ring (0..0.20) subtle smoky
      // B ring (0.20..0.58) bright, dense ivory-gold bands
      // Cassini Division (0.58..0.66) crisp dark gap!
      // A ring (0.66..0.92) cooler champagne with Encke gap (0.85..0.865)
      // F ring (0.95..0.97) narrow wispy ringlet
      const fine =
        0.5 +
        0.24 * Math.sin(t * 210) +
        0.14 * Math.sin(t * 480 + 1.2) +
        0.12 * (rng() - 0.5);

      if (t < 0.04) {
        a = smoothstep(0.0, 0.04, t) * 0.16;
        [r, g, b] = [148, 138, 126];
      } else if (t < 0.2) {
        a = 0.18 + fine * 0.18;
        [r, g, b] = [165, 152, 136];
      } else if (t < 0.58) {
        a = 0.62 + fine * 0.34;
        const c = mixColor([198, 174, 138], [238, 224, 192], fine);
        [r, g, b] = c;
      } else if (t < 0.655) {
        // Cassini Division
        const edge = Math.min(smoothstep(0.58, 0.595, t), smoothstep(0.655, 0.64, t));
        a = (1 - edge) * 0.45 + 0.05;
        [r, g, b] = [95, 88, 82];
      } else if (t < 0.925) {
        // Encke gap
        if (t > 0.85 && t < 0.866) {
          a = 0.07;
        } else {
          a = 0.42 + fine * 0.26;
        }
        const c = mixColor([178, 166, 148], [218, 206, 184], fine);
        [r, g, b] = c;
      } else if (t > 0.955 && t < 0.975) {
        a = 0.32;
        [r, g, b] = [212, 202, 186];
      } else {
        a = 0.0;
      }
    } else if (type === 'uranus') {
      const band1 = Math.exp(-Math.pow((t - 0.2) / 0.035, 2));
      const band2 = Math.exp(-Math.pow((t - 0.46) / 0.04, 2));
      const band3 = Math.exp(-Math.pow((t - 0.72) / 0.03, 2));
      const epsilon = Math.exp(-Math.pow((t - 0.9) / 0.045, 2)) * 1.4;
      a = Math.min(0.85, (band1 + band2 + band3) * 0.55 + epsilon * 0.7);
      [r, g, b] = [148, 214, 228];
    } else {
      const fade = Math.sin(t * Math.PI);
      const ripple = 0.65 + 0.35 * Math.sin(t * 42);
      a = fade * ripple * 0.55;
      [r, g, b] = [196, 206, 218];
    }

    for (let y = 0; y < height; y++) {
      const idx = (y * width + x) * 4;
      data[idx] = clampByte(r);
      data[idx + 1] = clampByte(g);
      data[idx + 2] = clampByte(b);
      data[idx + 3] = clampByte(a * 255);
    }
  }

  ctx.putImageData(img, 0, 0);
  const tex = finalizeTexture(canvas, true);
  textureCache.set(key, tex);
  return tex;
}

function buildEarthClouds() {
  const key = 'clouds:earth';
  if (textureCache.has(key)) return textureCache.get(key);
  const n = createNoise3D(hashString(key));
  const res = buildEquirectangular({
    width: 512,
    height: 256,
    writer(sx, sy, sz, _u, _v, idx, cData) {
      const swirl = n.fbm(sx * 2.2, sy * 2.2, sz * 2.2, 4);
      const clouds = n.fbm(sx * 3.8 + swirl * 1.3, sy * 4.5, sz * 3.8 - swirl * 1.1, 5);
      const alpha = smoothstep(0.51, 0.74, clouds) * 0.88;
      cData[idx] = 244;
      cData[idx + 1] = 248;
      cData[idx + 2] = 255;
      cData[idx + 3] = clampByte(alpha * 255);
    },
  });
  textureCache.set(key, res.map);
  return res.map;
}

export function getPlanetTextures(type) {
  const key = `body:${type}`;
  if (textureCache.has(key)) return textureCache.get(key);

  const seed = hashString(key);
  const n = createNoise3D(seed);
  const n2 = createNoise3D(seed ^ 0x9e3779b9);

  let result;

  switch (type) {
    case 'mercury': {
      const craters = generateCraters(seed + 7, 58, 0.04, 0.22);
      result = buildEquirectangular({
        width: 512,
        height: 256,
        hasBump: true,
        writer(sx, sy, sz, _u, _v, idx, cData, bData) {
          const base = n.fbm(sx * 4.0, sy * 4.0, sz * 4.0, 5);
          const cr = sampleCraters(sx, sy, sz, craters);
          const h = base * 0.65 + 0.35 + cr.height;
          let col = mixColor([96, 92, 88], [176, 168, 158], smoothstep(0.2, 0.9, h));
          col = mixColor(col, [214, 208, 198], cr.ejecta * 0.7);
          cData[idx] = clampByte(col[0]);
          cData[idx + 1] = clampByte(col[1]);
          cData[idx + 2] = clampByte(col[2]);
          cData[idx + 3] = 255;
          const bv = clampByte(h * 220);
          bData[idx] = bData[idx + 1] = bData[idx + 2] = bv;
          bData[idx + 3] = 255;
        },
      });
      break;
    }

    case 'venus': {
      result = buildEquirectangular({
        width: 512,
        height: 256,
        writer(sx, sy, sz, _u, _v, idx, cData) {
          const swirl = n.fbm(sx * 2.2, sy * 3.8, sz * 2.2, 4);
          const band = n2.fbm(sx * 3.1 + swirl * 1.4, sy * 7.2, sz * 3.1 - swirl * 1.2, 5);
          const latShift = Math.abs(sy) * 0.25;
          let col = mixColor([178, 134, 78], [236, 208, 152], smoothstep(0.2, 0.85, band + latShift));
          col = mixColor(col, [244, 224, 184], smoothstep(0.68, 0.95, swirl) * 0.55);
          cData[idx] = clampByte(col[0]);
          cData[idx + 1] = clampByte(col[1]);
          cData[idx + 2] = clampByte(col[2]);
          cData[idx + 3] = 255;
        },
      });
      break;
    }

    case 'earth': {
      result = buildEquirectangular({
        width: 512,
        height: 256,
        hasBump: true,
        hasRoughness: true,
        writer(sx, sy, sz, _u, _v, idx, cData, bData, rData) {
          const cont = n.fbm(sx * 2.35, sy * 2.15, sz * 2.35, 5);
          const detail = n2.fbm(sx * 7.5, sy * 7.5, sz * 7.5, 4);
          const elev = cont * 0.82 + detail * 0.26;
          const polar = Math.abs(sy);
          const iceMask = smoothstep(0.76, 0.91, polar + detail * 0.14);

          let col;
          let bump = 110;
          let rough = 120;

          if (iceMask > 0.5) {
            col = mixColor([215, 228, 240], [245, 250, 255], detail);
            bump = 135;
            rough = 185;
          } else if (elev < 0.54) {
            // Deep ocean to shallow turquoise shelf
            const depth = smoothstep(0.32, 0.54, elev);
            col = mixColor([10, 32, 74], [24, 96, 152], depth);
            col = mixColor(col, [52, 146, 178], smoothstep(0.49, 0.54, elev));
            bump = 90;
            rough = 68; // Smooth reflective water
          } else {
            const land = (elev - 0.54) / 0.46;
            const arid = smoothstep(0.15, 0.5, 1 - Math.abs(polar - 0.36) * 3.5) * detail;
            col = mixColor([42, 108, 56], [76, 134, 66], smoothstep(0.0, 0.45, land));
            col = mixColor(col, [186, 162, 114], smoothstep(0.28, 0.68, arid));
            col = mixColor(col, [122, 108, 92], smoothstep(0.55, 0.82, land));
            col = mixColor(col, [232, 236, 242], smoothstep(0.78, 0.98, land));
            bump = clampByte(130 + land * 125);
            rough = 218; // Matte land
          }

          cData[idx] = clampByte(col[0]);
          cData[idx + 1] = clampByte(col[1]);
          cData[idx + 2] = clampByte(col[2]);
          cData[idx + 3] = 255;

          bData[idx] = bData[idx + 1] = bData[idx + 2] = clampByte(bump);
          bData[idx + 3] = 255;

          rData[idx] = rData[idx + 1] = rData[idx + 2] = clampByte(rough);
          rData[idx + 3] = 255;
        },
      });
      break;
    }

    case 'mars': {
      const craters = generateCraters(seed + 19, 34, 0.04, 0.16);
      result = buildEquirectangular({
        width: 512,
        height: 256,
        hasBump: true,
        writer(sx, sy, sz, u, _v, idx, cData, bData) {
          const macro = n.fbm(sx * 2.8, sy * 2.8, sz * 2.8, 5);
          const fine = n2.fbm(sx * 8.0, sy * 8.0, sz * 8.0, 3);
          const cr = sampleCraters(sx, sy, sz, craters);

          // Subtle Valles Marineris canyon slash near equator
          const canyonMask =
            Math.exp(-Math.pow((sy + 0.08) / 0.032, 2)) *
            Math.exp(-Math.pow((u - 0.34) / 0.095, 2));

          const polarCap = smoothstep(0.84, 0.94, Math.abs(sy) + fine * 0.08);
          let col = mixColor([118, 52, 34], [208, 108, 66], smoothstep(0.28, 0.78, macro));
          col = mixColor(col, [78, 42, 34], smoothstep(0.62, 0.88, fine) * 0.42 + canyonMask * 0.65);
          col = mixColor(col, [240, 234, 228], polarCap);

          cData[idx] = clampByte(col[0]);
          cData[idx + 1] = clampByte(col[1]);
          cData[idx + 2] = clampByte(col[2]);
          cData[idx + 3] = 255;

          const bv = clampByte((macro * 0.6 + fine * 0.25 + cr.height - canyonMask * 0.45) * 235 + 35);
          bData[idx] = bData[idx + 1] = bData[idx + 2] = bv;
          bData[idx + 3] = 255;
        },
      });
      break;
    }

    case 'jupiter': {
      result = buildEquirectangular({
        width: 512,
        height: 256,
        writer(sx, sy, sz, u, v, idx, cData) {
          const turb = n.fbm(sx * 4.5, sy * 9.0, sz * 4.5, 4);
          const lat = sy + (turb - 0.5) * 0.09;
          const bands =
            Math.sin(lat * 26) * 0.35 +
            Math.sin(lat * 52 + 0.9) * 0.18 +
            Math.cos(lat * 13) * 0.28;
          const t = smoothstep(-0.75, 0.75, bands);
          let col = mixColor([154, 106, 72], [234, 218, 192], t);
          col = mixColor(col, [186, 128, 86], smoothstep(0.35, 0.75, n2.fbm(sx * 6, sy * 12, sz * 6, 3)) * 0.42);

          // Darker polar hoods
          col = mixColor(col, [104, 98, 92], smoothstep(0.7, 0.98, Math.abs(sy)) * 0.65);

          // Great Red Spot around southern tropical belt
          const du = ((u - 0.58 + 1.5) % 1) - 0.5;
          const dv = v - 0.625;
          const grsDist = Math.sqrt((du / 0.068) ** 2 + (dv / 0.042) ** 2);
          if (grsDist < 1.25) {
            const swirlAmt = smoothstep(1.25, 0.15, grsDist);
            const ring = 0.5 + 0.5 * Math.sin(grsDist * 10 + turb * 3);
            const spotCol = mixColor([178, 74, 48], [224, 126, 76], ring);
            col = mixColor(col, spotCol, swirlAmt * 0.92);
          }

          cData[idx] = clampByte(col[0]);
          cData[idx + 1] = clampByte(col[1]);
          cData[idx + 2] = clampByte(col[2]);
          cData[idx + 3] = 255;
        },
      });
      break;
    }

    case 'saturn': {
      result = buildEquirectangular({
        width: 512,
        height: 256,
        writer(sx, sy, sz, _u, _v, idx, cData) {
          const turb = n.fbm(sx * 3.0, sy * 8.0, sz * 3.0, 3);
          const lat = sy + (turb - 0.5) * 0.032;
          const band = 0.5 + 0.34 * Math.sin(lat * 28) + 0.16 * Math.cos(lat * 54);
          let col = mixColor([192, 166, 122], [238, 224, 186], band);
          // Subtle warm-sage polar darkening
          col = mixColor(col, [128, 126, 108], smoothstep(0.72, 0.98, Math.abs(sy)) * 0.62);
          cData[idx] = clampByte(col[0]);
          cData[idx + 1] = clampByte(col[1]);
          cData[idx + 2] = clampByte(col[2]);
          cData[idx + 3] = 255;
        },
      });
      break;
    }

    case 'uranus': {
      result = buildEquirectangular({
        width: 512,
        height: 256,
        writer(sx, sy, sz, _u, _v, idx, cData) {
          const haze = n.fbm(sx * 2.5, sy * 6.0, sz * 2.5, 3);
          const band = 0.5 + 0.5 * Math.sin(sy * 12 + haze * 0.5);
          let col = mixColor([118, 198, 212], [176, 232, 240], band * 0.55 + haze * 0.3);
          col = mixColor(col, [196, 240, 246], smoothstep(0.65, 0.98, sy) * 0.4);
          cData[idx] = clampByte(col[0]);
          cData[idx + 1] = clampByte(col[1]);
          cData[idx + 2] = clampByte(col[2]);
          cData[idx + 3] = 255;
        },
      });
      break;
    }

    case 'neptune': {
      result = buildEquirectangular({
        width: 512,
        height: 256,
        writer(sx, sy, sz, u, v, idx, cData) {
          const turb = n.fbm(sx * 3.8, sy * 7.5, sz * 3.8, 4);
          const band = 0.5 + 0.5 * Math.sin((sy + (turb - 0.5) * 0.05) * 20);
          let col = mixColor([36, 74, 178], [76, 132, 232], band * 0.5 + turb * 0.35);

          // High methane cirrus streaks
          const streak = smoothstep(0.68, 0.85, n2.fbm(sx * 2.2, sy * 16.0, sz * 2.2, 3));
          col = mixColor(col, [190, 224, 252], streak * 0.45);

          // Great Dark Spot
          const du = ((u - 0.42 + 1.5) % 1) - 0.5;
          const dv = v - 0.6;
          const gds = Math.sqrt((du / 0.055) ** 2 + (dv / 0.036) ** 2);
          if (gds < 1.0) {
            col = mixColor(col, [22, 42, 112], smoothstep(1.0, 0.15, gds) * 0.78);
          }

          cData[idx] = clampByte(col[0]);
          cData[idx + 1] = clampByte(col[1]);
          cData[idx + 2] = clampByte(col[2]);
          cData[idx + 3] = 255;
        },
      });
      break;
    }

    case 'moon': {
      const craters = generateCraters(seed + 3, 62, 0.035, 0.2);
      result = buildEquirectangular({
        width: 512,
        height: 256,
        hasBump: true,
        writer(sx, sy, sz, _u, _v, idx, cData, bData) {
          const maria = n.fbm(sx * 2.5, sy * 2.5, sz * 2.5, 4);
          const fine = n2.fbm(sx * 9.0, sy * 9.0, sz * 9.0, 3);
          const cr = sampleCraters(sx, sy, sz, craters);
          const isMare = smoothstep(0.46, 0.34, maria);
          let col = mixColor([184, 186, 190], [108, 110, 116], isMare);
          col = mixColor(col, [218, 220, 224], cr.ejecta * 0.75 + (fine - 0.5) * 0.22);
          cData[idx] = clampByte(col[0]);
          cData[idx + 1] = clampByte(col[1]);
          cData[idx + 2] = clampByte(col[2]);
          cData[idx + 3] = 255;
          const bv = clampByte((fine * 0.4 + 0.45 + cr.height) * 210);
          bData[idx] = bData[idx + 1] = bData[idx + 2] = bv;
          bData[idx + 3] = 255;
        },
      });
      break;
    }

    case 'io': {
      result = buildEquirectangular({
        width: 256,
        height: 128,
        writer(sx, sy, sz, _u, _v, idx, cData) {
          const base = n.fbm(sx * 4.0, sy * 4.0, sz * 4.0, 4);
          const spot = n2.fbm(sx * 9.5, sy * 9.5, sz * 9.5, 3);
          let col = mixColor([206, 152, 46], [244, 228, 92], base);
          col = mixColor(col, [238, 118, 36], smoothstep(0.62, 0.85, spot) * 0.65);
          col = mixColor(col, [38, 30, 26], smoothstep(0.79, 0.92, spot) * 0.9);
          cData[idx] = clampByte(col[0]);
          cData[idx + 1] = clampByte(col[1]);
          cData[idx + 2] = clampByte(col[2]);
          cData[idx + 3] = 255;
        },
      });
      break;
    }

    case 'europa': {
      result = buildEquirectangular({
        width: 256,
        height: 128,
        writer(sx, sy, sz, _u, _v, idx, cData) {
          const base = n.fbm(sx * 3.5, sy * 3.5, sz * 3.5, 4);
          const ridgeA = Math.abs(Math.sin((sx * 6 + sy * 4 + sz * 5 + base * 2.2) * 3.5));
          const ridgeB = Math.abs(Math.sin((sx * 4 - sy * 7 + sz * 3 - base * 1.8) * 3.2));
          const lineae = smoothstep(0.08, 0.0, Math.min(ridgeA, ridgeB));
          let col = mixColor([210, 214, 218], [238, 244, 248], base);
          col = mixColor(col, [168, 112, 82], lineae * 0.82);
          cData[idx] = clampByte(col[0]);
          cData[idx + 1] = clampByte(col[1]);
          cData[idx + 2] = clampByte(col[2]);
          cData[idx + 3] = 255;
        },
      });
      break;
    }

    case 'titan': {
      result = buildEquirectangular({
        width: 256,
        height: 128,
        writer(sx, sy, sz, _u, _v, idx, cData) {
          const haze = n.fbm(sx * 2.5, sy * 5.0, sz * 2.5, 3);
          let col = mixColor([196, 134, 52], [238, 178, 88], haze);
          col = mixColor(col, [166, 112, 46], smoothstep(0.65, 0.98, Math.abs(sy)) * 0.35);
          cData[idx] = clampByte(col[0]);
          cData[idx + 1] = clampByte(col[1]);
          cData[idx + 2] = clampByte(col[2]);
          cData[idx + 3] = 255;
        },
      });
      break;
    }

    case 'iapetus': {
      result = buildEquirectangular({
        width: 256,
        height: 128,
        writer(sx, sy, sz, _u, _v, idx, cData) {
          const edge = n.fbm(sx * 4.5, sy * 4.5, sz * 4.5, 4);
          const walnut = smoothstep(-0.18, 0.24, sx + (edge - 0.5) * 0.42);
          const col = mixColor([222, 224, 228], [68, 48, 36], walnut);
          cData[idx] = clampByte(col[0]);
          cData[idx + 1] = clampByte(col[1]);
          cData[idx + 2] = clampByte(col[2]);
          cData[idx + 3] = 255;
        },
      });
      break;
    }

    case 'enceladus': {
      result = buildEquirectangular({
        width: 256,
        height: 128,
        writer(sx, sy, sz, _u, _v, idx, cData) {
          const base = n.fbm(sx * 4.0, sy * 4.0, sz * 4.0, 3);
          const stripes =
            smoothstep(-0.62, -0.92, sy) *
            smoothstep(0.14, 0.0, Math.abs(Math.sin((sx * 8 + sz * 6 + base) * 3.2)));
          let col = mixColor([220, 232, 240], [248, 252, 255], base);
          col = mixColor(col, [96, 178, 224], stripes * 0.85);
          cData[idx] = clampByte(col[0]);
          cData[idx + 1] = clampByte(col[1]);
          cData[idx + 2] = clampByte(col[2]);
          cData[idx + 3] = 255;
        },
      });
      break;
    }

    case 'pluto': {
      result = buildEquirectangular({
        width: 256,
        height: 128,
        writer(sx, sy, sz, u, v, idx, cData) {
          const base = n.fbm(sx * 3.4, sy * 3.4, sz * 3.4, 4);
          let col = mixColor([124, 78, 56], [216, 190, 162], base);

          // Heart-shaped Sputnik Planitia
          const du = ((u - 0.5 + 1.5) % 1) - 0.5;
          const dv = v - 0.5;
          const leftLobe = Math.hypot((du + 0.04) / 0.062, (dv + 0.015) / 0.092);
          const rightLobe = Math.hypot((du - 0.036) / 0.06, (dv + 0.015) / 0.088);
          const tip = Math.hypot(du / 0.072, (dv - 0.068) / 0.072);
          const heart = Math.min(leftLobe, rightLobe, tip);
          col = mixColor(col, [242, 234, 222], smoothstep(1.08, 0.72, heart) * 0.92);

          cData[idx] = clampByte(col[0]);
          cData[idx + 1] = clampByte(col[1]);
          cData[idx + 2] = clampByte(col[2]);
          cData[idx + 3] = 255;
        },
      });
      break;
    }

    case 'charon': {
      const craters = generateCraters(seed + 13, 24, 0.05, 0.2);
      result = buildEquirectangular({
        width: 256,
        height: 128,
        writer(sx, sy, sz, _u, _v, idx, cData) {
          const base = n.fbm(sx * 4.0, sy * 4.0, sz * 4.0, 4);
          const cr = sampleCraters(sx, sy, sz, craters);
          const mordor = smoothstep(0.6, 0.92, sy + base * 0.14);
          let col = mixColor([128, 126, 128], [186, 184, 182], base + cr.height * 0.25);
          col = mixColor(col, [118, 66, 52], mordor * 0.85);
          cData[idx] = clampByte(col[0]);
          cData[idx + 1] = clampByte(col[1]);
          cData[idx + 2] = clampByte(col[2]);
          cData[idx + 3] = 255;
        },
      });
      break;
    }

    case 'ceres': {
      const craters = generateCraters(seed + 29, 40, 0.04, 0.18);
      result = buildEquirectangular({
        width: 256,
        height: 128,
        hasBump: true,
        writer(sx, sy, sz, u, v, idx, cData, bData) {
          const base = n.fbm(sx * 4.5, sy * 4.5, sz * 4.5, 4);
          const cr = sampleCraters(sx, sy, sz, craters);
          let col = mixColor([92, 96, 102], [148, 152, 158], base + cr.height * 0.3);

          // Bright Occator crater sodium carbonate spots
          const occator = Math.hypot(u - 0.54, v - 0.44);
          const spot = smoothstep(0.032, 0.008, occator);
          col = mixColor(col, [242, 248, 255], spot * 0.95);

          cData[idx] = clampByte(col[0]);
          cData[idx + 1] = clampByte(col[1]);
          cData[idx + 2] = clampByte(col[2]);
          cData[idx + 3] = 255;
          const bv = clampByte((base * 0.5 + 0.4 + cr.height) * 215);
          bData[idx] = bData[idx + 1] = bData[idx + 2] = bv;
          bData[idx + 3] = 255;
        },
      });
      break;
    }

    case 'triton': {
      result = buildEquirectangular({
        width: 256,
        height: 128,
        writer(sx, sy, sz, _u, _v, idx, cData) {
          const cantaloupe = n.fbm(sx * 7.5, sy * 7.5, sz * 7.5, 4);
          const streak = smoothstep(0.7, 0.88, n2.fbm(sx * 5.0, sy * 10.0, sz * 5.0, 3));
          let col = mixColor([186, 162, 164], [228, 214, 212], cantaloupe);
          col = mixColor(col, [98, 92, 96], streak * smoothstep(-0.1, -0.8, sy) * 0.55);
          cData[idx] = clampByte(col[0]);
          cData[idx + 1] = clampByte(col[1]);
          cData[idx + 2] = clampByte(col[2]);
          cData[idx + 3] = 255;
        },
      });
      break;
    }

    default: {
      // Palette table for remaining icy/rocky moons and dwarf planets
      const palettes = {
        phobos: [[76, 68, 60], [134, 120, 108], 34],
        deimos: [[86, 78, 70], [148, 136, 124], 20],
        amalthea: [[124, 62, 48], [192, 114, 86], 24],
        ganymede: [[112, 106, 98], [192, 186, 174], 38],
        callisto: [[74, 68, 64], [148, 138, 128], 54],
        mimas: [[148, 154, 162], [210, 216, 222], 32],
        tethys: [[164, 172, 182], [224, 232, 238], 28],
        dione: [[154, 162, 170], [224, 230, 236], 30],
        rhea: [[148, 154, 160], [214, 220, 226], 36],
        miranda: [[138, 148, 158], [210, 218, 228], 28],
        ariel: [[168, 178, 188], [224, 232, 240], 22],
        umbriel: [[88, 94, 104], [148, 154, 164], 34],
        titania: [[144, 148, 154], [208, 212, 218], 30],
        oberon: [[124, 118, 122], [186, 180, 182], 34],
        proteus: [[92, 96, 106], [156, 160, 170], 30],
        nereid: [[116, 128, 144], [184, 196, 210], 26],
        nix: [[154, 158, 166], [216, 220, 228], 18],
        hydra: [[172, 178, 186], [230, 236, 244], 18],
        haumea: [[182, 186, 192], [234, 238, 244], 16],
        makemake: [[144, 88, 62], [214, 148, 112], 18],
        eris: [[192, 202, 214], [240, 246, 252], 20],
      };

      const [cLow, cHigh, craterCount] = palettes[type] || [
        [130, 136, 146],
        [200, 206, 214],
        28,
      ];
      const craters = generateCraters(seed + 11, craterCount, 0.05, 0.2);

      result = buildEquirectangular({
        width: 256,
        height: 128,
        writer(sx, sy, sz, u, v, idx, cData) {
          const base = n.fbm(sx * 4.2, sy * 4.2, sz * 4.2, 4);
          const cr = sampleCraters(sx, sy, sz, craters);
          let col = mixColor(cLow, cHigh, base + cr.height * 0.35);
          col = mixColor(col, [242, 244, 248], cr.ejecta * 0.6);

          // Special subtle red spot on Haumea
          if (type === 'haumea') {
            const spot = Math.hypot(u - 0.36, v - 0.48);
            col = mixColor(col, [142, 74, 62], smoothstep(0.11, 0.03, spot) * 0.68);
          }

          cData[idx] = clampByte(col[0]);
          cData[idx + 1] = clampByte(col[1]);
          cData[idx + 2] = clampByte(col[2]);
          cData[idx + 3] = 255;
        },
      });
      break;
    }
  }

  textureCache.set(key, result);
  return result;
}

export { buildSunCoronaSprite, buildComaSprite, buildRingTexture, buildEarthClouds };
