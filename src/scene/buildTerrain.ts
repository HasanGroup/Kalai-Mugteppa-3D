import * as THREE from 'three';
import {
  FORT_PERIMETER,
  HILL_ELEVATION,
  PESHTAK_POS,
  TUNNEL_POS,
  groundHeightAt,
  isInsidePolygon,
  seededRandom,
} from './footprint';
import {
  createAsphaltTextures,
  createBrickPbrTextures,
  createEarthDetailTexture,
  createRadialPlazaTextures,
  createStonePaverTextures,
  createTravertineTextures,
} from './textures';

export interface TerrainBuildResult {
  group: THREE.Group;
  lanternGlowMaterial: THREE.MeshStandardMaterial;
  nightPointLights: THREE.PointLight[];
  disposables: Array<{ dispose: () => void }>;
}

function buildAsphaltRibbon(
  points: Array<[number, number]>,
  width: number,
  yOffset: number,
  material: THREE.Material,
  samplesPerSeg = 6
): THREE.Mesh {
  const curvePts = points.map(([x, z]) => new THREE.Vector3(x, 0, z));
  const curve = new THREE.CatmullRomCurve3(curvePts, false, 'centripetal', 0.25);
  const totalSamples = points.length * samplesPerSeg;
  const sampled = curve.getPoints(totalSamples);

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const hw = width * 0.5;
  let distAcc = 0;

  for (let i = 0; i < sampled.length; i++) {
    const p = sampled[i];
    const pNext = sampled[Math.min(i + 1, sampled.length - 1)];
    const pPrev = sampled[Math.max(i - 1, 0)];
    const tx = pNext.x - pPrev.x;
    const tz = pNext.z - pPrev.z;
    const len = Math.hypot(tx, tz) || 1;
    const nx = -tz / len;
    const nz = tx / len;

    if (i > 0) {
      distAcc += Math.hypot(p.x - sampled[i - 1].x, p.z - sampled[i - 1].z);
    }

    const lx = p.x - nx * hw;
    const lz = p.z - nz * hw;
    const rx = p.x + nx * hw;
    const rz = p.z + nz * hw;

    const ly = groundHeightAt(lx, lz) + yOffset;
    const ry = groundHeightAt(rx, rz) + yOffset;

    positions.push(lx, ly, lz, rx, ry, rz);
    uvs.push(0, distAcc * 0.12, 1, distAcc * 0.12);

    if (i < sampled.length - 1) {
      const base = i * 2;
      indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const mesh = new THREE.Mesh(geo, material);
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Builds a terrain-grounded wall strip from (x1,z1)->(x2,z2) with custom top heights yTop1->yTop2
 * and bottom embedded deeply below groundHeightAt so it never floats on slopes.
 */
function buildGroundedRetainingWall(
  x1: number,
  z1: number,
  yTop1: number,
  x2: number,
  z2: number,
  yTop2: number,
  thickness: number,
  mat: THREE.Material,
  baseMat: THREE.Material,
  group: THREE.Group,
  disposables: Array<{ dispose: () => void }>
) {
  const segs = 8;
  const hw = thickness * 0.5;
  const dx = x2 - x1;
  const dz = z2 - z1;
  const len = Math.hypot(dx, dz) || 1;
  const nx = -dz / len;
  const nz = dx / len;

  for (let i = 0; i < segs; i++) {
    const t0 = i / segs;
    const t1 = (i + 1) / segs;
    const mx = THREE.MathUtils.lerp(x1, x2, (t0 + t1) * 0.5);
    const mz = THREE.MathUtils.lerp(z1, z2, (t0 + t1) * 0.5);
    const segLen = len / segs + 0.15;
    const topY = THREE.MathUtils.lerp(yTop1, yTop2, (t0 + t1) * 0.5);
    const botY = groundHeightAt(mx, mz) - 0.9;
    const h = Math.max(1.2, topY - botY);
    const ang = Math.atan2(dx, dz);

    const wGeo = new THREE.BoxGeometry(thickness, h, segLen);
    const wMesh = new THREE.Mesh(wGeo, mat);
    wMesh.position.set(mx, botY + h * 0.5, mz);
    wMesh.rotation.y = ang;
    wMesh.castShadow = true;
    wMesh.receiveShadow = true;
    group.add(wMesh);

    const pH = 1.1;
    const pGeo = new THREE.BoxGeometry(thickness + 0.28, pH, segLen);
    const pMesh = new THREE.Mesh(pGeo, baseMat);
    pMesh.position.set(mx + nx * 0.02, botY + pH * 0.5 + 0.45, mz + nz * 0.02);
    pMesh.rotation.y = ang;
    pMesh.receiveShadow = true;
    group.add(pMesh);

    disposables.push(wGeo, pGeo);
  }
  void hw;
}

export function buildTerrain(maxAnisotropy: number): TerrainBuildResult {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const nightPointLights: THREE.PointLight[] = [];

  const earthDetailTex = createEarthDetailTexture(maxAnisotropy);
  const stoneTex = createStonePaverTextures(maxAnisotropy, 12, 6);
  const plazaPatternTex = createRadialPlazaTextures(maxAnisotropy, 1, 1);
  const asphaltTex = createAsphaltTextures(maxAnisotropy, 2, 16);
  const travertineTex = createTravertineTextures(maxAnisotropy, 6, 3);
  const brickTex = createBrickPbrTextures(maxAnisotropy, 3, 2);

  disposables.push(
    earthDetailTex,
    stoneTex.map,
    stoneTex.bumpMap!,
    stoneTex.roughnessMap!,
    plazaPatternTex.map,
    plazaPatternTex.bumpMap!,
    asphaltTex.map,
    asphaltTex.bumpMap!,
    travertineTex.map,
    travertineTex.bumpMap!,
    brickTex.map,
    brickTex.bumpMap!,
    brickTex.roughnessMap!
  );

  // 1. Expansive Terrain Mesh (580m x 580m)
  const terrainGeo = new THREE.PlaneGeometry(580, 580, 184, 184);
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.attributes.position;
  const colors = new Float32Array(posAttr.count * 3);
  const _c = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const y = groundHeightAt(x, z);
    posAttr.setY(i, y);

    const inside = isInsidePolygon(x, z, FORT_PERIMETER);
    const n1 = Math.sin(x * 0.13 + z * 0.09) * 0.5 + 0.5;
    const n2 = Math.cos(x * 0.05 - z * 0.07) * 0.5 + 0.5;

    if (inside) {
      if (y < 13.5) {
        _c.setRGB(0.68, 0.64, 0.56);
      } else if (z > 12 && Math.abs(x - PESHTAK_POS[0]) < 15) {
        _c.setRGB(0.24 + n1 * 0.04, 0.36 + n1 * 0.05, 0.15);
      } else {
        _c.setRGB(0.45 + n1 * 0.07, 0.44 + n2 * 0.06, 0.28 + n1 * 0.04);
      }
    } else if (x > 16 && x < 44 && z > -55 && z < 52 && y > 0.3) {
      const stripe = Math.sin(y * 2.3) * 0.045;
      _c.setRGB(0.49 + stripe, 0.44 + stripe, 0.29);
    } else if (z >= 52 && z <= 67 && x > -42 && x < 11) {
      _c.setRGB(0.36 + n1 * 0.06, 0.41 + n2 * 0.05, 0.21);
    } else if (x > 42 && x < 84 && z > -75 && z < 110) {
      _c.setRGB(0.42 + n1 * 0.05, 0.41 + n2 * 0.04, 0.28);
    } else if (y > 0.35 && (x < 16 || z > 42 || z < -50)) {
      const soilBlend = n1 * 0.6 + n2 * 0.25;
      _c.setRGB(
        THREE.MathUtils.lerp(0.48, 0.64, soilBlend),
        THREE.MathUtils.lerp(0.43, 0.54, soilBlend),
        THREE.MathUtils.lerp(0.28, 0.37, soilBlend)
      );
    } else {
      const dryMix = n1 * 0.6 + n2 * 0.3;
      _c.setRGB(
        THREE.MathUtils.lerp(0.44, 0.58, dryMix),
        THREE.MathUtils.lerp(0.41, 0.49, dryMix),
        THREE.MathUtils.lerp(0.27, 0.34, dryMix)
      );
    }

    colors[i * 3] = _c.r;
    colors[i * 3 + 1] = _c.g;
    colors[i * 3 + 2] = _c.b;
  }

  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: earthDetailTex,
    roughness: 0.94,
    metalness: 0.0,
  });
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);
  disposables.push(terrainGeo, terrainMat);

  // Materials
  const plazaMat = new THREE.MeshStandardMaterial({
    map: plazaPatternTex.map,
    bumpMap: plazaPatternTex.bumpMap,
    bumpScale: 0.025,
    roughness: 0.84,
  });
  const stoneMat = new THREE.MeshStandardMaterial({
    map: stoneTex.map,
    bumpMap: stoneTex.bumpMap,
    bumpScale: 0.025,
    roughnessMap: stoneTex.roughnessMap,
    roughness: 0.84,
    color: 0xbcb8b0,
  });
  const yellowRetainingMat = new THREE.MeshStandardMaterial({
    color: 0xd99e24,
    roughness: 0.78,
  });
  const rubbleBaseMat = new THREE.MeshStandardMaterial({
    color: 0x7a7165,
    roughness: 0.92,
  });
  const travertineMat = new THREE.MeshStandardMaterial({
    map: travertineTex.map,
    bumpMap: travertineTex.bumpMap,
    bumpScale: 0.02,
    roughness: 0.78,
    color: 0xd4ccb9,
  });
  const asphaltMat = new THREE.MeshStandardMaterial({
    map: asphaltTex.map,
    bumpMap: asphaltTex.bumpMap,
    bumpScale: 0.025,
    roughness: 0.9,
    metalness: 0.04,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x2a2e33,
    roughness: 0.45,
    metalness: 0.72,
  });
  const lanternGlowMaterial = new THREE.MeshStandardMaterial({
    color: 0xffe4b0,
    emissive: 0xffb355,
    emissiveIntensity: 0.25,
    roughness: 0.25,
  });
  disposables.push(
    plazaMat,
    stoneMat,
    yellowRetainingMat,
    rubbleBaseMat,
    travertineMat,
    asphaltMat,
    darkMetalMat,
    lanternGlowMaterial
  );

  // 2. LOWER PATTERNED PLAZA — Large Concentric Radial Granite Stone Medallions
  const plazaShape = new THREE.Shape();
  plazaShape.moveTo(-42, -66.5);
  plazaShape.lineTo(10.5, -66.5);
  plazaShape.lineTo(12.5, -80);
  plazaShape.lineTo(1, -91.5);
  plazaShape.lineTo(-34, -90);
  plazaShape.closePath();

  const plazaGeo = new THREE.ExtrudeGeometry(plazaShape, { depth: 0.55, bevelEnabled: false });
  plazaGeo.rotateX(-Math.PI / 2);
  // Large-scale world UVs -> ~16m diameter concentric radial stone patterns across plaza!
  const pUv = plazaGeo.attributes.uv;
  const pPos = plazaGeo.attributes.position;
  for (let i = 0; i < pUv.count; i++) {
    pUv.setXY(i, (pPos.getX(i) + 22) * 0.036, (pPos.getZ(i) + 79) * 0.04);
  }
  const plazaMesh = new THREE.Mesh(plazaGeo, plazaMat);
  plazaMesh.position.y = 0.42;
  plazaMesh.receiveShadow = true;
  group.add(plazaMesh);
  disposables.push(plazaGeo);

  // 3. GROUNDED YELLOW-OCHRE RETAINING WALL TERRACE (ZERO FLOATING BARS!)
  const px = PESHTAK_POS[0]; // -1.8
  const tx = TUNNEL_POS[0];  // 13.5
  const retZ = 66.4;

  // Left horizontal retaining wall (-39.5 -> -8.4)
  buildGroundedRetainingWall(-39.5, retZ, 5.95, px - 6.6, retZ, 5.95, 0.85, yellowRetainingMat, rubbleBaseMat, group, disposables);
  // Segment between fan stairs right cheek and tunnel driveway left edge (+4.8 -> +9.9)
  buildGroundedRetainingWall(px + 6.6, retZ, 5.95, tx - 3.6, retZ, 5.95, 0.85, yellowRetainingMat, rubbleBaseMat, group, disposables);
  // Clean grounded retaining pier east of tunnel driveway (does NOT cross asphalt loop!)
  buildGroundedRetainingWall(tx + 3.6, retZ, 5.95, tx + 7.2, retZ, 4.8, 0.85, yellowRetainingMat, rubbleBaseMat, group, disposables);
  // Sloped SW diagonal wing grounded smoothly up to SW corner
  buildGroundedRetainingWall(-39.5, retZ, 5.95, -31.5, 50.0, 13.8, 0.85, yellowRetainingMat, rubbleBaseMat, group, disposables);

  // Curved yellow-ochre retaining cheek wings flanking fan staircase
  for (const side of [-1, 1]) {
    const arcShape = new THREE.Shape();
    const a0 = side === -1 ? Math.PI * 0.68 : Math.PI * 0.02;
    const a1 = side === -1 ? Math.PI * 0.98 : Math.PI * 0.32;
    arcShape.absarc(0, 0, 10.4, a0, a1, false);
    arcShape.absarc(0, 0, 9.55, a1, a0, true);
    arcShape.closePath();

    const cheekCurveGeo = new THREE.ExtrudeGeometry(arcShape, { depth: 5.0, bevelEnabled: false, curveSegments: 16 });
    cheekCurveGeo.rotateX(-Math.PI / 2);
    const cheekCurve = new THREE.Mesh(cheekCurveGeo, yellowRetainingMat);
    cheekCurve.position.set(px, 0.55, retZ - 1.4);
    cheekCurve.castShadow = true;
    cheekCurve.receiveShadow = true;
    group.add(cheekCurve);
    disposables.push(cheekCurveGeo);
  }

  // 4. FAN-SHAPED LOWER STAIRCASE + STRAIGHT UPPER FLIGHT + UPPER ESPLANADE
  const fanSteps = 14;
  for (let i = 0; i < fanSteps; i++) {
    const t = i / (fanSteps - 1);
    const r = THREE.MathUtils.lerp(10.8, 3.8, t);
    const stepY = THREE.MathUtils.lerp(1.05, 5.85, t);
    const fanGeo = new THREE.CylinderGeometry(r, r + 0.15, 0.42, 26, 1, false, -Math.PI * 0.5, Math.PI);
    const fanMesh = new THREE.Mesh(fanGeo, stoneMat);
    fanMesh.position.set(px, stepY - 0.15, retZ - 0.7);
    fanMesh.castShadow = true;
    fanMesh.receiveShadow = true;
    group.add(fanMesh);
    disposables.push(fanGeo);
  }

  const upperCount = 24;
  const upperStepGeo = new THREE.BoxGeometry(7.2, 0.45, 0.72);
  const upperInst = new THREE.InstancedMesh(upperStepGeo, stoneMat, upperCount);
  upperInst.castShadow = true;
  upperInst.receiveShadow = true;
  const dummy = new THREE.Object3D();
  for (let i = 0; i < upperCount; i++) {
    const t = i / (upperCount - 1);
    dummy.position.set(
      px,
      THREE.MathUtils.lerp(5.85, HILL_ELEVATION - 0.12, t),
      THREE.MathUtils.lerp(66.2, 54.2, t)
    );
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    upperInst.setMatrixAt(i, dummy.matrix);
  }
  upperInst.instanceMatrix.needsUpdate = true;
  group.add(upperInst);
  disposables.push(upperStepGeo);

  // Upper Stone Esplanade Terrace directly in front of southern wall & Peshtak
  const espGeo = new THREE.BoxGeometry(31.5, 0.45, 8.0);
  const espMesh = new THREE.Mesh(espGeo, stoneMat);
  espMesh.position.set(-7.5, HILL_ELEVATION - 0.24, 50.3);
  espMesh.receiveShadow = true;
  group.add(espMesh);
  disposables.push(espGeo);

  // Staircase lamps
  const lampPositions: Array<[number, number, number]> = [
    [px - 4.0, HILL_ELEVATION, 54.2],
    [px + 4.0, HILL_ELEVATION, 54.2],
    [px - 4.0, 6.0, 66.0],
    [px + 4.0, 6.0, 66.0],
  ];
  const poleGeo = new THREE.CylinderGeometry(0.08, 0.12, 2.7, 8);
  const globeGeo = new THREE.SphereGeometry(0.22, 10, 8);
  for (let i = 0; i < lampPositions.length; i++) {
    const [lx, ly, lz] = lampPositions[i];
    const pole = new THREE.Mesh(poleGeo, darkMetalMat);
    pole.position.set(lx, ly + 1.35, lz);
    group.add(pole);

    const globe = new THREE.Mesh(globeGeo, lanternGlowMaterial);
    globe.position.set(lx, ly + 2.8, lz);
    group.add(globe);

    if (i % 2 === 0) {
      const pl = new THREE.PointLight(0xffb454, 0, 20, 1.8);
      pl.position.set(lx, ly + 3.0, lz);
      group.add(pl);
      nightPointLights.push(pl);
    }
  }
  disposables.push(poleGeo, globeGeo);

  // 5. ASPHALT ROAD NETWORK + VEHICLE TUNNEL RAMP + TEARDROP TURNAROUND LOOP
  const tunnelDriveway = buildAsphaltRibbon(
    [
      [tx, 25],
      [tx, 45.35],
      [tx, 56],
      [tx, 66.5],
      [tx + 1.2, 72],
    ],
    6.2,
    0.14,
    asphaltMat,
    6
  );
  group.add(tunnelDriveway);
  disposables.push(tunnelDriveway.geometry);

  const oktyabrRoad = buildAsphaltRibbon(
    [
      [74, -145],
      [76, -65],
      [78, 6],
      [81, 65],
      [84, 145],
    ],
    10.5,
    0.1,
    asphaltMat,
    4
  );
  group.add(oktyabrRoad);
  disposables.push(oktyabrRoad.geometry);

  // Routed cleanly south of z = 68 when joining tunnel exit
  const accessRoad = buildAsphaltRibbon(
    [
      [78, 6],
      [54, 10],
      [42, 14],
      [40, 34],
      [39, 54],
      [36, 67],
      [21, 69.5],
      [14.2, 73.5],
      [18, 86],
      [26, 94],
      [34, 86],
      [37, 72],
      [36, 67],
    ],
    6.4,
    0.12,
    asphaltMat,
    6
  );
  group.add(accessRoad);
  disposables.push(accessRoad.geometry);

  const nwRoad = buildAsphaltRibbon(
    [
      [-125, 45],
      [-115, -5],
      [-102, -48],
      [-76, -86],
      [-32, -104],
      [14, -108],
      [74, -108],
    ],
    5.8,
    0.14,
    asphaltMat,
    6
  );
  const swStreet = buildAsphaltRibbon(
    [
      [-65, 145],
      [-55, 110],
      [-48, 84],
      [-28, 76],
    ],
    4.6,
    0.12,
    asphaltMat,
    5
  );
  group.add(nwRoad, swStreet);
  disposables.push(nwRoad.geometry, swStreet.geometry);

  // 6. DETAILED TAJIK RESIDENTIAL HOUSES & TOWN BUILDINGS (Pitched/Hipped Roofs + Courtyard Walls)
  const creamWallMat = new THREE.MeshStandardMaterial({ color: 0xe6dfd3, roughness: 0.85 });
  const warmWallMat = new THREE.MeshStandardMaterial({ color: 0xd5c2a6, roughness: 0.88 });
  const courtyardWallMat = new THREE.MeshStandardMaterial({ color: 0xc9b493, roughness: 0.92 });
  const windowBandMat = new THREE.MeshStandardMaterial({ color: 0x4b5c6b, roughness: 0.35, metalness: 0.4 });
  const hotelRoofMat = new THREE.MeshStandardMaterial({ color: 0x1d5b3a, roughness: 0.58, metalness: 0.15 });
  const redRoofMat = new THREE.MeshStandardMaterial({ color: 0x8f4335, roughness: 0.65, metalness: 0.12 });
  const slateRoofMat = new THREE.MeshStandardMaterial({ color: 0x62707d, roughness: 0.62, metalness: 0.22 });
  const blueRoofMat = new THREE.MeshStandardMaterial({ color: 0x4b7799, roughness: 0.58, metalness: 0.2 });
  disposables.push(
    creamWallMat,
    warmWallMat,
    courtyardWallMat,
    windowBandMat,
    hotelRoofMat,
    redRoofMat,
    slateRoofMat,
    blueRoofMat
  );

  // Hepci Hotel (3-story building + green hipped roof + framed lawns)
  const hY = groundHeightAt(56, -16);
  const hBodyGeo = new THREE.BoxGeometry(11.5, 8.2, 22);
  const hBody = new THREE.Mesh(hBodyGeo, creamWallMat);
  hBody.position.set(56, hY + 4.1, -16);
  hBody.rotation.y = 0.12;
  hBody.castShadow = true;
  hBody.receiveShadow = true;
  group.add(hBody);

  const hRoofGeo = new THREE.ConeGeometry(13.6, 3.8, 4);
  hRoofGeo.rotateY(Math.PI / 4);
  const hRoof = new THREE.Mesh(hRoofGeo, hotelRoofMat);
  hRoof.scale.set(0.76, 1, 1.34);
  hRoof.position.set(56, hY + 10.0, -16);
  hRoof.rotation.y = 0.12;
  hRoof.castShadow = true;
  group.add(hRoof);
  disposables.push(hBodyGeo, hRoofGeo);

  const unitBoxGeo = new THREE.BoxGeometry(1, 1, 1);
  const unitHipRoofGeo = new THREE.ConeGeometry(0.76, 0.42, 4);
  unitHipRoofGeo.rotateY(Math.PI / 4);

  const addTajikHouse = (
    x: number,
    z: number,
    w: number,
    h: number,
    d: number,
    rot: number,
    roofType: 'red' | 'slate' | 'blue' | 'green',
    hasCourtyard = true
  ) => {
    const gy = groundHeightAt(x, z);
    const house = new THREE.Group();
    house.position.set(x, gy - 0.25, z);
    house.rotation.y = rot;

    const wallMat = roofType === 'red' ? warmWallMat : creamWallMat;
    const roofMat =
      roofType === 'red'
        ? redRoofMat
        : roofType === 'green'
        ? hotelRoofMat
        : roofType === 'blue'
        ? blueRoofMat
        : slateRoofMat;

    // Main residential wing
    const body = new THREE.Mesh(unitBoxGeo, wallMat);
    body.scale.set(w, h, d);
    body.position.set(0, h * 0.5, 0);
    body.castShadow = true;
    body.receiveShadow = true;
    house.add(body);

    // Subtle dark window strip
    const winStrip = new THREE.Mesh(unitBoxGeo, windowBandMat);
    winStrip.scale.set(w + 0.08, h * 0.26, d * 0.72);
    winStrip.position.set(0, h * 0.62, 0);
    house.add(winStrip);

    // Overhanging pitched hipped roof
    const roof = new THREE.Mesh(unitHipRoofGeo, roofMat);
    roof.scale.set(w * 1.12, h * 0.95, d * 1.12);
    roof.position.set(0, h + h * 0.18, 0);
    roof.castShadow = true;
    house.add(roof);

    // Side L-annex wing & perimeter courtyard wall (duval) for authentic Tajik mahalla look
    if (hasCourtyard) {
      const annex = new THREE.Mesh(unitBoxGeo, wallMat);
      annex.scale.set(w * 0.45, h * 0.78, d * 0.65);
      annex.position.set(w * 0.55, h * 0.39, d * 0.32);
      annex.castShadow = true;
      house.add(annex);

      const annexRoof = new THREE.Mesh(unitHipRoofGeo, roofMat);
      annexRoof.scale.set(w * 0.52, h * 0.65, d * 0.72);
      annexRoof.position.set(w * 0.55, h * 0.88, d * 0.32);
      annexRoof.castShadow = true;
      house.add(annexRoof);

      const yardW = w * 1.1;
      const yardD = d * 0.85;
      const duvalF = new THREE.Mesh(unitBoxGeo, courtyardWallMat);
      duvalF.scale.set(yardW, 1.9, 0.35);
      duvalF.position.set(w * 0.15, 0.95, -yardD * 0.58);
      const duvalS = new THREE.Mesh(unitBoxGeo, courtyardWallMat);
      duvalS.scale.set(0.35, 1.9, yardD);
      duvalS.position.set(w * 0.7, 0.95, -yardD * 0.1);
      house.add(duvalF, duvalS);
    }

    group.add(house);
  };

  const urbanSpecs: Array<{
    x: number;
    z: number;
    w: number;
    h: number;
    d: number;
    rot: number;
    roof: 'red' | 'slate' | 'blue' | 'green';
    yard?: boolean;
  }> = [
    // East / NE town & commercial blocks along ul. Oktyabrskaya
    { x: 56, z: -48, w: 12, h: 5.8, d: 17, rot: 0.1, roof: 'slate', yard: false },
    { x: 58, z: -86, w: 14, h: 6.0, d: 18, rot: 0.08, roof: 'blue', yard: false },
    { x: 56, z: 72, w: 14, h: 5.2, d: 15, rot: 0.05, roof: 'red', yard: true },
    { x: 102, z: -82, w: 15, h: 5.6, d: 18, rot: 0.1, roof: 'red', yard: true },
    { x: 104, z: -50, w: 15, h: 6.2, d: 18, rot: 0.08, roof: 'green', yard: true },
    { x: 105, z: -22, w: 13, h: 5.6, d: 16, rot: 0.08, roof: 'slate', yard: true },
    { x: 110, z: 8, w: 17, h: 6.8, d: 24, rot: 0.08, roof: 'blue', yard: false },
    { x: 108, z: 42, w: 15, h: 5.6, d: 19, rot: 0.06, roof: 'red', yard: true },
    { x: 106, z: 76, w: 15, h: 5.8, d: 18, rot: 0.08, roof: 'slate', yard: true },
    { x: 112, z: 108, w: 16, h: 5.4, d: 19, rot: 0.08, roof: 'red', yard: true },
    // Dense Tajik mahalla residential houses around SW, West, and North slopes
    { x: -102, z: 68, w: 10, h: 4.2, d: 8.5, rot: -0.45, roof: 'red', yard: true },
    { x: -94, z: 84, w: 10, h: 4.1, d: 9.0, rot: -0.3, roof: 'slate', yard: true },
    { x: -78, z: 96, w: 11, h: 4.3, d: 8.5, rot: -0.25, roof: 'blue', yard: true },
    { x: -64, z: 108, w: 10, h: 4.2, d: 8.5, rot: 0.2, roof: 'green', yard: true },
    { x: -46, z: 98, w: 11, h: 4.3, d: 9.0, rot: 0.15, roof: 'red', yard: true },
    { x: -34, z: 114, w: 11, h: 4.2, d: 8.5, rot: -0.1, roof: 'slate', yard: true },
    { x: -108, z: 108, w: 12, h: 4.4, d: 9.5, rot: -0.2, roof: 'red', yard: true },
    { x: -82, z: 124, w: 11, h: 4.2, d: 9.0, rot: 0.1, roof: 'blue', yard: true },
    { x: -95, z: 16, w: 10, h: 4.2, d: 8.5, rot: 0.4, roof: 'slate', yard: true },
    { x: -96, z: -20, w: 11, h: 4.3, d: 8.5, rot: 0.5, roof: 'red', yard: true },
    { x: -82, z: -56, w: 10, h: 4.2, d: 8.5, rot: 0.65, roof: 'blue', yard: true },
    { x: -58, z: -84, w: 11, h: 4.3, d: 9.0, rot: 0.45, roof: 'red', yard: true },
    { x: -36, z: -124, w: 11, h: 4.4, d: 9.0, rot: 0.2, roof: 'green', yard: true },
    { x: -12, z: -116, w: 11, h: 4.3, d: 8.5, rot: 0.1, roof: 'slate', yard: true },
    { x: 14, z: -126, w: 12, h: 4.3, d: 9.0, rot: 0.08, roof: 'blue', yard: true },
    { x: 38, z: -122, w: 11, h: 4.4, d: 9.5, rot: -0.1, roof: 'red', yard: true },
  ];

  for (const b of urbanSpecs) {
    addTajikHouse(b.x, b.z, b.w, b.h, b.d, b.rot, b.roof, b.yard !== false);
  }
  disposables.push(unitBoxGeo, unitHipRoofGeo);

  // 7. Instanced Trees
  const rand = seededRandom(201809);
  const treeTransforms: Array<{ x: number; y: number; z: number; scale: number; isCypress: boolean }> = [];

  for (let i = 0; i < 185; i++) {
    const ang = rand() * Math.PI * 2;
    const rad = 32 + rand() * 115;
    const tx_ = Math.cos(ang) * rad;
    const tz_ = Math.sin(ang) * rad;

    if (isInsidePolygon(tx_, tz_, FORT_PERIMETER)) continue;
    if (tx_ > -44 && tx_ < 22 && tz_ > 44 && tz_ < 94) continue;
    if (tx_ > 35 && tx_ < 45 && tz_ > 6 && tz_ < 92) continue;
    if (tx_ > 70 && tx_ < 88) continue;
    if (tx_ > 46 && tx_ < 68 && tz_ > -32 && tz_ < 0) continue;

    treeTransforms.push({
      x: tx_,
      y: groundHeightAt(tx_, tz_),
      z: tz_,
      scale: 0.72 + rand() * 0.62,
      isCypress: rand() > 0.65,
    });
  }

  for (let i = 0; i < 38; i++) {
    const tx_ = 47 + rand() * 24;
    const tz_ = 16 + rand() * 44;
    treeTransforms.push({
      x: tx_,
      y: groundHeightAt(tx_, tz_),
      z: tz_,
      scale: 0.85 + rand() * 0.55,
      isCypress: false,
    });
  }

  const cypressList = treeTransforms.filter((t) => t.isCypress);
  const broadList = treeTransforms.filter((t) => !t.isCypress);

  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4b3828, roughness: 0.94 });
  const foliageMat = new THREE.MeshStandardMaterial({ color: 0x3b5028, roughness: 0.88 });
  const cypressMat = new THREE.MeshStandardMaterial({ color: 0x2e4323, roughness: 0.88 });
  disposables.push(trunkMat, foliageMat, cypressMat);

  const trunkGeo = new THREE.CylinderGeometry(0.18, 0.28, 2.2, 6);
  const broadGeo = new THREE.DodecahedronGeometry(1.9, 1);
  const cypressGeo = new THREE.ConeGeometry(1.05, 5.2, 7);

  if (broadList.length > 0) {
    const bTrunks = new THREE.InstancedMesh(trunkGeo, trunkMat, broadList.length);
    const bCrowns = new THREE.InstancedMesh(broadGeo, foliageMat, broadList.length);
    bCrowns.castShadow = true;
    bCrowns.receiveShadow = true;
    broadList.forEach((t, idx) => {
      dummy.position.set(t.x, t.y + 1.0 * t.scale, t.z);
      dummy.rotation.set(0, rand() * Math.PI, 0);
      dummy.scale.set(t.scale, t.scale, t.scale);
      dummy.updateMatrix();
      bTrunks.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(t.x, t.y + 2.85 * t.scale, t.z);
      dummy.scale.set(t.scale * 1.12, t.scale * 0.88, t.scale * 1.12);
      dummy.updateMatrix();
      bCrowns.setMatrixAt(idx, dummy.matrix);
    });
    bTrunks.instanceMatrix.needsUpdate = true;
    bCrowns.instanceMatrix.needsUpdate = true;
    group.add(bTrunks, bCrowns);
  }

  if (cypressList.length > 0) {
    const cTrunks = new THREE.InstancedMesh(trunkGeo, trunkMat, cypressList.length);
    const cCrowns = new THREE.InstancedMesh(cypressGeo, cypressMat, cypressList.length);
    cCrowns.castShadow = true;
    cypressList.forEach((t, idx) => {
      dummy.position.set(t.x, t.y + 0.9 * t.scale, t.z);
      dummy.rotation.set(0, rand() * Math.PI, 0);
      dummy.scale.set(t.scale * 0.8, t.scale, t.scale * 0.8);
      dummy.updateMatrix();
      cTrunks.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(t.x, t.y + 3.4 * t.scale, t.z);
      dummy.scale.set(t.scale, t.scale, t.scale);
      dummy.updateMatrix();
      cCrowns.setMatrixAt(idx, dummy.matrix);
    });
    cTrunks.instanceMatrix.needsUpdate = true;
    cCrowns.instanceMatrix.needsUpdate = true;
    group.add(cTrunks, cCrowns);
  }
  disposables.push(trunkGeo, broadGeo, cypressGeo);

  // 8. Distant Turkestan Range Rolling Hills
  const ridgeGeo = new THREE.CylinderGeometry(280, 440, 56, 48, 4, true);
  const rPos = ridgeGeo.attributes.position;
  for (let i = 0; i < rPos.count; i++) {
    const px_ = rPos.getX(i);
    const py_ = rPos.getY(i);
    const pz_ = rPos.getZ(i);
    if (py_ > 0) {
      const a = Math.atan2(pz_, px_);
      const lift =
        Math.sin(a * 5 + 0.6) * 14 +
        Math.cos(a * 9 - 1.1) * 9 +
        Math.sin(a * 15) * 5;
      rPos.setY(i, py_ + lift + (pz_ < 0 ? 12 : 4));
    }
  }
  ridgeGeo.computeVertexNormals();
  const ridgeMat = new THREE.MeshStandardMaterial({
    color: 0x6f6753,
    roughness: 0.96,
    side: THREE.BackSide,
  });
  const ridgeMesh = new THREE.Mesh(ridgeGeo, ridgeMat);
  ridgeMesh.position.y = 14;
  group.add(ridgeMesh);
  disposables.push(ridgeGeo, ridgeMat);

  return {
    group,
    lanternGlowMaterial,
    nightPointLights,
    disposables,
  };
}
