import * as THREE from 'three';

/**
 * Exact satellite & photographic footprint of Mug-Tepa Fortress (Qalai Mugteppa), Istaravshan.
 * Scale: 1 Three.js unit = 1 meter. +X = East, -X = West, -Z = North, +Z = South.
 *
 * Key clearances & axes:
 * - Southern wall: SW (-22, 49) to SE (25, 44.5)
 * - Peshtak main gate centered at (-1.8, 46.8) -> aligned straight North-South with Amphitheater
 * - Vehicle tunnel opening at (+13.5, 45.2) cleanly embedded in the southern wall
 * - Amphitheater centered at (-1.8, -4.5) with radius 19.2m -> generous >=3.2m grass & walkway clearance from Eastern wall (x = 24.5)
 */

const BASE_CORNERS: Array<[number, number, number]> = [
  [-22, 49, 6],   // SW corner
  [25, 44.5, 10], // SE rounded corner
  [24, -52, 11],  // NE corner
  [12, -64, 9],   // Northern apex
  [-59, -7, 8],   // Western corner
];

function buildSubdividedPerimeter(
  corners: Array<[number, number, number]>,
  arcSteps = 6,
  maxSegLen = 2.8
): Array<[number, number]> {
  const rough: Array<[number, number]> = [];
  const n = corners.length;

  for (let i = 0; i < n; i++) {
    const prev = corners[(i - 1 + n) % n];
    const curr = corners[i];
    const next = corners[(i + 1) % n];

    const v1x = prev[0] - curr[0];
    const v1z = prev[1] - curr[1];
    const v2x = next[0] - curr[0];
    const v2z = next[1] - curr[1];

    const len1 = Math.hypot(v1x, v1z);
    const len2 = Math.hypot(v2x, v2z);
    const r = Math.min(curr[2], len1 * 0.36, len2 * 0.36);

    const p1x = curr[0] + (v1x / len1) * r;
    const p1z = curr[1] + (v1z / len1) * r;
    const p2x = curr[0] + (v2x / len2) * r;
    const p2z = curr[1] + (v2z / len2) * r;

    for (let s = 0; s <= arcSteps; s++) {
      const t = s / arcSteps;
      const omt = 1 - t;
      const bx = omt * omt * p1x + 2 * omt * t * curr[0] + t * t * p2x;
      const bz = omt * omt * p1z + 2 * omt * t * curr[1] + t * t * p2z;
      rough.push([bx, bz]);
    }
  }

  // Subdivide straight wall spans into <= maxSegLen chunks so Peshtak & tunnel cutouts stay razor-precise
  const dense: Array<[number, number]> = [];
  for (let i = 0; i < rough.length; i++) {
    const a = rough[i];
    const b = rough[(i + 1) % rough.length];
    const dist = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const steps = Math.max(1, Math.ceil(dist / maxSegLen));
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      dense.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  }
  return dense;
}

export const FORT_PERIMETER: Array<[number, number]> = buildSubdividedPerimeter(BASE_CORNERS, 6, 2.6);

export const CORNER_BASTION_COORDS: Array<[number, number, number]> = [
  [-22, 48.5, 3.3],    // SW main corner bastion
  [24.6, 43.8, 2.7],   // SE rounded corner bastion
  [24.4, -2.0, 2.2],   // East mid-wall bastion
  [23.2, -51.5, 2.6],  // NE corner bastion
  [12.0, -64.0, 2.6],  // Northern apex bastion
  [-25.0, -35.5, 2.1], // NW mid-wall bastion
  [-58.5, -7.2, 2.7],  // Western corner bastion
  [-41.0, 22.0, 2.1],  // SW mid-wall bastion
];

// Shifted West & scaled slightly to guarantee >=3.2m clearance from the Eastern wall & inner gallery
export const AMPHITHEATER_CENTER: [number, number] = [-1.8, -4.5];
export const AMPHITHEATER_OUTER_R = 19.2;
export const HILL_ELEVATION = 14.0;
export const WESTERN_PAVILION_POS: [number, number] = [-46.5, -5.0];
export const PESHTAK_POS: [number, number] = [-1.8, 46.85];
export const TUNNEL_POS: [number, number] = [13.5, 45.35];

export function isInsidePolygon(x: number, z: number, poly: Array<[number, number]> = FORT_PERIMETER): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0];
    const zi = poly[i][1];
    const xj = poly[j][0];
    const zj = poly[j][1];
    const intersect = zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function distanceToPerimeter(x: number, z: number, poly: Array<[number, number]> = FORT_PERIMETER): number {
  let minDistSq = Infinity;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const ax = poly[j][0];
    const az = poly[j][1];
    const bx = poly[i][0];
    const bz = poly[i][1];
    const abx = bx - ax;
    const abz = bz - az;
    const lenSq = abx * abx + abz * abz;
    const t = lenSq > 0 ? Math.max(0, Math.min(1, ((x - ax) * abx + (z - az) * abz) / lenSq)) : 0;
    const cx = ax + t * abx;
    const cz = az + t * abz;
    const dx = x - cx;
    const dz = z - cz;
    const dSq = dx * dx + dz * dz;
    if (dSq < minDistSq) minDistSq = dSq;
  }
  return Math.sqrt(minDistSq);
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export function groundHeightAt(x: number, z: number): number {
  const inside = isInsidePolygon(x, z, FORT_PERIMETER);
  const edgeDist = distanceToPerimeter(x, z, FORT_PERIMETER);

  // Vehicle tunnel ramp descending smoothly from courtyard (z = 25) through tunnel (z = 45.35) to lower loop (z = 68)
  if (x > 8.8 && x < 18.2 && z >= 25 && z <= 69) {
    const rampMask = 1 - smoothstep(2.9, 4.7, Math.abs(x - TUNNEL_POS[0]));
    const rampT = smoothstep(25, 67, z);
    const rampY = THREE.MathUtils.lerp(HILL_ELEVATION, 0.9, rampT);
    const rawInside = inside ? HILL_ELEVATION : HILL_ELEVATION * (1 - smoothstep(1.5, 22, edgeDist));
    return THREE.MathUtils.lerp(rawInside, rampY, rampMask);
  }

  if (!inside) {
    const eastValleyMask = smoothstep(28, 48, x);
    const westDrop = x < -20 ? -3.8 * smoothstep(-20, -110, x) : 0;
    const northDrop = z < -45 ? -2.8 * smoothstep(-45, -135, z) : 0;
    const baseTerrain =
      (westDrop + northDrop) * (1 - eastValleyMask) +
      Math.sin(x * 0.045) * Math.cos(z * 0.04) * 0.55 * (1 - eastValleyMask);

    // Southern slope with upper esplanade (z=46..54), grassy bank (z=54..66.5) & flat patterned lower plaza (z=67..92)
    if (x > -42 && x < 14 && z >= 45 && z <= 95) {
      if (z <= 54.0) {
        return HILL_ELEVATION - 0.18;
      }
      if (z <= 66.8) {
        const slopeT = smoothstep(54.0, 66.8, z);
        return THREE.MathUtils.lerp(HILL_ELEVATION - 0.18, 5.4, slopeT);
      }
      const plazaFade = 1 - smoothstep(88, 95, z);
      return THREE.MathUtils.lerp(baseTerrain, 0.85, plazaFade);
    }

    const slopeWidth = x > 15 ? 17.5 : x < -10 || z < -25 ? 25.0 : 21.0;
    if (edgeDist >= slopeWidth) {
      const farDist = Math.hypot(x, z);
      if (x < -85 && farDist > 110) {
        return baseTerrain + smoothstep(110, 220, farDist) * (13 + Math.sin(z * 0.035) * 5);
      }
      return baseTerrain;
    }

    const t = 1 - smoothstep(1.2, slopeWidth, edgeDist);
    let profile = Math.pow(t, 0.88);
    if (x > 16 && z > -55 && z < 45) {
      profile += Math.sin(t * Math.PI * 7) * 0.024 * t * (1 - t);
    }
    return baseTerrain + (HILL_ELEVATION - baseTerrain) * profile;
  }

  // Inside the citadel plateau (14.0m)
  const [acx, acz] = AMPHITHEATER_CENTER;
  const rBowl = Math.hypot(x - acx, z - acz);
  if (rBowl < AMPHITHEATER_OUTER_R + 0.5 && edgeDist > 2.2) {
    const bowlT = smoothstep(7.8, AMPHITHEATER_OUTER_R - 0.8, rBowl);
    return THREE.MathUtils.lerp(10.1, HILL_ELEVATION, bowlT);
  }

  return HILL_ELEVATION;
}

/**
 * Exact floor elevation for First-Person Tourist Walk Mode (follows stairs, fan steps, tunnel ramp, and amphitheater bowl).
 */
export function walkableHeightAt(x: number, z: number): number {
  const px = PESHTAK_POS[0];

  // 1. Lower semi-circular fan staircase (centered at (px, 65.7), z >= 65.7, radius <= 11.0)
  const fanDx = x - px;
  const fanDz = z - 65.7;
  const fanR = Math.hypot(fanDx, fanDz);
  if (fanDz >= 0 && fanR <= 11.0) {
    const t = Math.max(0, Math.min(1, (10.8 - fanR) / (10.8 - 3.6)));
    return THREE.MathUtils.lerp(0.95, 5.85, t);
  }

  // 2. Straight upper grey staircase (z = 54.0..66.2, width = 7.2)
  if (Math.abs(x - px) <= 3.7 && z >= 54.0 && z <= 66.2) {
    const t = (66.2 - z) / (66.2 - 54.0);
    return THREE.MathUtils.lerp(5.85, HILL_ELEVATION - 0.05, t);
  }

  // 3. Upper stone esplanade right before Peshtak
  if (x >= -21 && x <= 10 && z >= 46.2 && z < 54.0) {
    return HILL_ELEVATION - 0.04;
  }

  // 4. Vehicle tunnel asphalt driveway ramp
  if (Math.abs(x - TUNNEL_POS[0]) <= 3.2 && z >= 25 && z <= 68) {
    const t = smoothstep(25, 67, z);
    return THREE.MathUtils.lerp(HILL_ELEVATION + 0.1, 0.98, t);
  }

  // 5. Lower patterned plaza
  if (x >= -42 && x <= 14 && z >= 66.8 && z <= 92) {
    return 0.98;
  }

  // 6. Inside fortress courtyard, western gazebo podium, & sunken amphitheater tiers + raised northern stage
  if (isInsidePolygon(x, z, FORT_PERIMETER)) {
    const [wpx, wpz] = WESTERN_PAVILION_POS;
    if (Math.abs(x - wpx) < 3.4 && Math.abs(z - wpz) < 3.4) {
      return HILL_ELEVATION + 0.45;
    }

    const [acx, acz] = AMPHITHEATER_CENTER;
    const r = Math.hypot(x - acx, z - acz);
    if (r < AMPHITHEATER_OUTER_R - 0.3) {
      // Raised northern stage & red radial front steps
      if (z < acz - 6.0 && Math.abs(x - acx) < 10.5) {
        if (z < acz - 8.5) return 11.65;
        const st = (acz - 6.0 - z) / 2.5;
        return THREE.MathUtils.lerp(10.45, 11.65, Math.max(0, Math.min(1, st)));
      }
      if (r <= 7.8) return 10.45;
      const t = (r - 7.8) / (AMPHITHEATER_OUTER_R - 0.6 - 7.8);
      return THREE.MathUtils.lerp(10.45, HILL_ELEVATION, Math.max(0, Math.min(1, t)));
    }
    return HILL_ELEVATION + 0.15;
  }

  return groundHeightAt(x, z);
}

/**
 * Resolves 2D player movement against fortress walls, Peshtak portal jambs, tunnel jambs,
 * yellow retaining wall, and amphitheater outer facade so tourists walk realistically through openings.
 */
export function resolveWalkCollision(
  prevX: number,
  prevZ: number,
  nextX: number,
  nextZ: number
): [number, number] {
  let x = THREE.MathUtils.clamp(nextX, -110, 110);
  let z = THREE.MathUtils.clamp(nextZ, -110, 115);

  const px = PESHTAK_POS[0];
  const tx = TUNNEL_POS[0];

  const inPeshtakGate = Math.abs(x - px) < 2.15 && z > 39 && z < 50;
  const inVehicleTunnel = Math.abs(x - tx) < 2.65 && z > 38 && z < 52;

  // 1. Fortress perimeter wall collision
  const edgeDist = distanceToPerimeter(x, z, FORT_PERIMETER);
  if (edgeDist < 2.0 && !inPeshtakGate && !inVehicleTunnel) {
    const altXDist = distanceToPerimeter(x, prevZ, FORT_PERIMETER);
    const altZDist = distanceToPerimeter(prevX, z, FORT_PERIMETER);
    if (altXDist >= 2.0) {
      z = prevZ;
    } else if (altZDist >= 2.0) {
      x = prevX;
    } else {
      x = prevX;
      z = prevZ;
    }
  }

  // 2. Yellow-ochre retaining wall collision at z ~ 66.5
  const inStairMouth = Math.abs(x - px) < 3.6;
  const inTunnelExit = Math.abs(x - tx) < 3.4;
  if (x > -40 && x < 18.5 && z > 65.2 && z < 67.6 && !inStairMouth && !inTunnelExit) {
    z = prevZ >= 67.6 ? 67.6 : 65.2;
  }

  // 3. Amphitheater outer curved wall (walkable through central southern portal)
  const [acx, acz] = AMPHITHEATER_CENTER;
  const rAmph = Math.hypot(x - acx, z - acz);
  const aAmph = Math.atan2(z - acz, x - acx);
  const inSouthPortal = Math.abs(x - acx) < 1.5 && z > acz + 12;
  const isNorthStageWall = z < acz - 15 && Math.abs(x - acx) < 12.5;
  const isSouthArc = aAmph > Math.PI * 0.14 && aAmph < Math.PI * 0.86;
  if (
    rAmph > AMPHITHEATER_OUTER_R - 1.5 &&
    rAmph < AMPHITHEATER_OUTER_R + 1.3 &&
    (isSouthArc || isNorthStageWall) &&
    !inSouthPortal
  ) {
    return [prevX, prevZ];
  }

  // 4. Western Gazebo corner piers only (open-sided pavilion so tourists can walk inside!)
  const [wpx, wpz] = WESTERN_PAVILION_POS;
  for (const sx of [-2.4, 2.4]) {
    for (const sz of [-2.4, 2.4]) {
      if (Math.hypot(x - (wpx + sx), z - (wpz + sz)) < 0.75) {
        return [prevX, prevZ];
      }
    }
  }

  return [x, z];
}

export function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}
