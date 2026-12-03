import * as THREE from 'three';
import {
  AMPHITHEATER_CENTER,
  AMPHITHEATER_OUTER_R,
  CORNER_BASTION_COORDS,
  FORT_PERIMETER,
  HILL_ELEVATION,
  PESHTAK_POS,
  TUNNEL_POS,
  WESTERN_PAVILION_POS,
  seededRandom,
} from './footprint';
import {
  createArchedWindowTextures,
  createArenaMosaicTextures,
  createBrickPbrTextures,
  createCarvedWalnutTextures,
  createCheckeredPromenadeTextures,
  createGoldDomeTextures,
  createStagePanelTextures,
  createStonePaverTextures,
  createTravertineTextures,
} from './textures';

export interface FortressBuildResult {
  group: THREE.Group;
  nightSpotLights: THREE.SpotLight[];
  nightAccentLights: THREE.PointLight[];
  disposables: Array<{ dispose: () => void }>;
}

function createPointedArchPath(width: number, height: number): THREE.Path {
  const hw = width * 0.5;
  const springY = height * 0.56;
  const path = new THREE.Path();
  path.moveTo(-hw, 0);
  path.lineTo(-hw, springY);
  path.quadraticCurveTo(-hw * 0.88, height * 0.84, 0, height);
  path.quadraticCurveTo(hw * 0.88, height * 0.84, hw, springY);
  path.lineTo(hw, 0);
  return path;
}

function buildCurvedCanopy(
  centerX: number,
  centerZ: number,
  innerR: number,
  outerR: number,
  baseY: number,
  startAngle: number,
  endAngle: number,
  canopyMat: THREE.Material,
  disposables: Array<{ dispose: () => void }>
): THREE.Mesh {
  const radialSegs = 28;
  const shape = new THREE.Shape();
  for (let i = 0; i <= radialSegs; i++) {
    const a = THREE.MathUtils.lerp(startAngle, endAngle, i / radialSegs);
    const px = Math.cos(a) * outerR;
    const pz = Math.sin(a) * outerR;
    if (i === 0) shape.moveTo(px, -pz);
    else shape.lineTo(px, -pz);
  }
  for (let i = radialSegs; i >= 0; i--) {
    const a = THREE.MathUtils.lerp(startAngle, endAngle, i / radialSegs);
    const px = Math.cos(a) * innerR;
    const pz = Math.sin(a) * innerR;
    shape.lineTo(px, -pz);
  }
  shape.closePath();

  const roofGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.34,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.08,
    bevelSegments: 2,
  });
  roofGeo.rotateX(-Math.PI / 2);

  const pos = roofGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    const t = Math.max(0, Math.min(1, (r - innerR) / (outerR - innerR)));
    pos.setY(i, pos.getY(i) + (1 - t) * 1.15);
  }
  roofGeo.computeVertexNormals();

  const mesh = new THREE.Mesh(roofGeo, canopyMat);
  mesh.position.set(centerX, baseY, centerZ);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  disposables.push(roofGeo);
  return mesh;
}

function createWalkwayStrip(
  x1: number,
  z1: number,
  x2: number,
  z2: number,
  width: number,
  material: THREE.Material,
  yOffset = 0.05
): { mesh: THREE.Mesh; geo: THREE.BoxGeometry } {
  const dx = x2 - x1;
  const dz = z2 - z1;
  const len = Math.hypot(dx, dz);
  const angle = Math.atan2(dx, dz);
  const geo = new THREE.BoxGeometry(width, 0.16, len + width * 0.35);
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.set((x1 + x2) * 0.5, HILL_ELEVATION + yOffset, (z1 + z2) * 0.5);
  mesh.rotation.y = angle;
  mesh.receiveShadow = true;
  return { mesh, geo };
}

export function buildFortress(maxAnisotropy: number): FortressBuildResult {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const nightSpotLights: THREE.SpotLight[] = [];
  const nightAccentLights: THREE.PointLight[] = [];

  const brickTex = createBrickPbrTextures(maxAnisotropy, 4, 2);
  const portalBrickTex = createBrickPbrTextures(maxAnisotropy, 2, 3);
  const goldDomeTex = createGoldDomeTextures(maxAnisotropy);
  const walnutTex = createCarvedWalnutTextures(maxAnisotropy);
  const travertineTex = createTravertineTextures(maxAnisotropy, 8, 2);
  const stoneTex = createStonePaverTextures(maxAnisotropy, 10, 10);
  const checkeredTex = createCheckeredPromenadeTextures(maxAnisotropy, 2, 7);
  const windowTex = createArchedWindowTextures(maxAnisotropy);
  const arenaMosaicTex = createArenaMosaicTextures(maxAnisotropy);
  const stagePanelTex = createStagePanelTextures(maxAnisotropy, 2, 2);

  disposables.push(
    brickTex.map,
    brickTex.bumpMap!,
    brickTex.roughnessMap!,
    portalBrickTex.map,
    portalBrickTex.bumpMap!,
    portalBrickTex.roughnessMap!,
    goldDomeTex.map,
    goldDomeTex.bumpMap!,
    walnutTex.map,
    walnutTex.bumpMap!,
    travertineTex.map,
    travertineTex.bumpMap!,
    stoneTex.map,
    stoneTex.bumpMap!,
    stoneTex.roughnessMap!,
    checkeredTex.map,
    checkeredTex.bumpMap!,
    windowTex.map,
    windowTex.roughnessMap!,
    arenaMosaicTex.map,
    arenaMosaicTex.bumpMap!,
    stagePanelTex.map,
    stagePanelTex.bumpMap!
  );

  // Materials
  const brickMat = new THREE.MeshStandardMaterial({
    map: brickTex.map,
    bumpMap: brickTex.bumpMap,
    bumpScale: 0.028,
    roughnessMap: brickTex.roughnessMap,
    roughness: 0.86,
  });
  const portalBrickMat = new THREE.MeshStandardMaterial({
    map: portalBrickTex.map,
    bumpMap: portalBrickTex.bumpMap,
    bumpScale: 0.028,
    roughnessMap: portalBrickTex.roughnessMap,
    roughness: 0.85,
  });
  const goldDomeMat = new THREE.MeshStandardMaterial({
    map: goldDomeTex.map,
    bumpMap: goldDomeTex.bumpMap,
    bumpScale: 0.045,
    roughness: 0.25,
    metalness: 0.86,
  });
  const walnutMat = new THREE.MeshStandardMaterial({
    map: walnutTex.map,
    bumpMap: walnutTex.bumpMap,
    bumpScale: 0.03,
    roughness: 0.72,
  });
  const creamFacadeMat = new THREE.MeshStandardMaterial({
    map: travertineTex.map,
    bumpMap: travertineTex.bumpMap,
    bumpScale: 0.015,
    roughness: 0.76,
    color: 0xe8dfd0,
  });
  const whiteTrimMat = new THREE.MeshStandardMaterial({
    color: 0xf4f1eb,
    roughness: 0.62,
  });
  const stonePaverMat = new THREE.MeshStandardMaterial({
    map: stoneTex.map,
    bumpMap: stoneTex.bumpMap,
    bumpScale: 0.025,
    roughnessMap: stoneTex.roughnessMap,
    roughness: 0.85,
    color: 0xd4ccbd,
  });
  const checkeredPromMat = new THREE.MeshStandardMaterial({
    map: checkeredTex.map,
    bumpMap: checkeredTex.bumpMap,
    bumpScale: 0.02,
    roughness: 0.78,
  });
  const terracottaRedMat = new THREE.MeshStandardMaterial({
    color: 0xa44b39,
    roughness: 0.82,
  });
  const benchWoodMat = new THREE.MeshStandardMaterial({
    color: 0xb7884e,
    roughness: 0.72,
  });
  const canopyRoofMat = new THREE.MeshStandardMaterial({
    color: 0x8ca6be,
    roughness: 0.42,
    metalness: 0.28,
  });
  const archWindowMat = new THREE.MeshStandardMaterial({
    map: windowTex.map,
    roughnessMap: windowTex.roughnessMap,
    roughness: 0.24,
    metalness: 0.35,
  });
  const arenaFloorMat = new THREE.MeshStandardMaterial({
    map: arenaMosaicTex.map,
    bumpMap: arenaMosaicTex.bumpMap,
    bumpScale: 0.02,
    roughness: 0.76,
  });
  const stagePanelMat = new THREE.MeshStandardMaterial({
    map: stagePanelTex.map,
    bumpMap: stagePanelTex.bumpMap,
    bumpScale: 0.03,
    roughness: 0.68,
  });
  const darkSlitMat = new THREE.MeshStandardMaterial({
    color: 0x3b2c1d,
    roughness: 0.95,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x24282d,
    roughness: 0.45,
    metalness: 0.78,
  });
  const lanternBulbMat = new THREE.MeshStandardMaterial({
    color: 0xfff0cc,
    emissive: 0xffc668,
    emissiveIntensity: 0.65,
    roughness: 0.25,
  });

  disposables.push(
    brickMat,
    portalBrickMat,
    goldDomeMat,
    walnutMat,
    creamFacadeMat,
    whiteTrimMat,
    stonePaverMat,
    checkeredPromMat,
    terracottaRedMat,
    benchWoodMat,
    canopyRoofMat,
    archWindowMat,
    arenaFloorMat,
    stagePanelMat,
    darkSlitMat,
    ironMat,
    lanternBulbMat
  );

  // =========================================================================
  // 1. TALL FORTRESS WALLS & DETAILED INNER COVERED GALLERY (Arches + Lanterns)
  // =========================================================================
  const wallBaseY = HILL_ELEVATION - 3.4;
  const wallTopY = HILL_ELEVATION + 7.2;
  const wallHeight = wallTopY - wallBaseY;

  const merlonTransforms: THREE.Matrix4[] = [];
  const slitTransforms: THREE.Matrix4[] = [];
  const galleryColTransforms: THREE.Matrix4[] = [];
  const galleryArchTransforms: THREE.Matrix4[] = [];
  const galleryNicheTransforms: THREE.Matrix4[] = [];
  const galleryLampTransforms: THREE.Matrix4[] = [];
  const dummy = new THREE.Object3D();

  const nPts = FORT_PERIMETER.length;
  for (let i = 0; i < nPts; i++) {
    const [ax, az] = FORT_PERIMETER[i];
    const [bx, bz] = FORT_PERIMETER[(i + 1) % nPts];
    const mx = (ax + bx) * 0.5;
    const mz = (az + bz) * 0.5;

    const dx = bx - ax;
    const dz = bz - az;
    const segLen = Math.hypot(dx, dz);
    if (segLen < 0.15) continue;

    const angle = Math.atan2(dx, dz);
    let nx = dz / segLen;
    let nz = -dx / segLen;
    if (nx * (mx + 12) + nz * (mz + 8) < 0) {
      nx = -nx;
      nz = -nz;
    }

    const isPeshtakOpening = mz > 40 && Math.abs(mx - PESHTAK_POS[0]) < 4.4;
    const isTunnelOpening = mz > 40 && Math.abs(mx - TUNNEL_POS[0]) < 3.1;

    if (!isPeshtakOpening) {
      if (isTunnelOpening) {
        const bridgeBase = HILL_ELEVATION + 4.3;
        const bridgeH = wallTopY - bridgeBase;
        const bridgeGeo = new THREE.BoxGeometry(2.35, bridgeH, segLen + 1.0);
        const bridgeMesh = new THREE.Mesh(bridgeGeo, brickMat);
        bridgeMesh.position.set(mx, bridgeBase + bridgeH * 0.5, mz);
        bridgeMesh.rotation.y = angle;
        bridgeMesh.castShadow = true;
        bridgeMesh.receiveShadow = true;
        group.add(bridgeMesh);
        disposables.push(bridgeGeo);
      } else {
        const wallProfile = new THREE.Shape();
        wallProfile.moveTo(-1.35, 0);
        wallProfile.lineTo(1.35, 0);
        wallProfile.lineTo(0.88, wallHeight);
        wallProfile.lineTo(-0.88, wallHeight);
        wallProfile.closePath();

        const segGeo = new THREE.ExtrudeGeometry(wallProfile, {
          depth: segLen + 0.85,
          bevelEnabled: false,
        });
        segGeo.translate(0, 0, -(segLen + 0.85) * 0.5);
        const wallSeg = new THREE.Mesh(segGeo, brickMat);
        wallSeg.position.set(mx, wallBaseY, mz);
        wallSeg.rotation.y = angle;
        wallSeg.castShadow = true;
        wallSeg.receiveShadow = true;
        group.add(wallSeg);
        disposables.push(segGeo);
      }

      const mCount = Math.max(1, Math.floor(segLen / 1.5));
      for (let m = 0; m < mCount; m++) {
        const t = (m + 0.5) / mCount - 0.5;
        const px = mx + (dx / segLen) * (t * segLen) + nx * 0.55;
        const pz = mz + (dz / segLen) * (t * segLen) + nz * 0.55;
        dummy.position.set(px, wallTopY + 0.52, pz);
        dummy.rotation.set(0, angle, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        merlonTransforms.push(dummy.matrix.clone());
      }

      const sCount = Math.max(1, Math.floor(segLen / 2.8));
      for (let s = 0; s < sCount; s++) {
        const t = (s + 0.5) / sCount - 0.5;
        const sx = mx + (dx / segLen) * (t * segLen) + nx * 0.95;
        const sz = mz + (dz / segLen) * (t * segLen) + nz * 0.95;
        dummy.position.set(sx, wallTopY - 1.35, sz);
        dummy.rotation.set(0, angle, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        slitTransforms.push(dummy.matrix.clone());
      }
    }

    // Inner Perimeter Covered Gallery: paved floor strip, white roof, cream colonnade arches, recessed wall niches & lanterns
    if (!isPeshtakOpening && !isTunnelOpening) {
      const gx = mx - nx * 2.55;
      const gz = mz - nz * 2.55;
      const roofGeo = new THREE.BoxGeometry(3.2, 0.34, segLen + 1.1);
      const roofMesh = new THREE.Mesh(roofGeo, whiteTrimMat);
      roofMesh.position.set(gx, HILL_ELEVATION + 4.45, gz);
      roofMesh.rotation.y = angle;
      roofMesh.castShadow = true;
      roofMesh.receiveShadow = true;
      group.add(roofMesh);

      const walkGeo = new THREE.BoxGeometry(3.2, 0.16, segLen + 1.1);
      const walkMesh = new THREE.Mesh(walkGeo, stonePaverMat);
      walkMesh.position.set(gx, HILL_ELEVATION + 0.05, gz);
      walkMesh.rotation.y = angle;
      walkMesh.receiveShadow = true;
      group.add(walkMesh);
      disposables.push(roofGeo, walkGeo);

      const cCount = Math.max(1, Math.floor(segLen / 3.4));
      for (let c = 0; c < cCount; c++) {
        const t = (c + 0.5) / cCount - 0.5;
        const cx = mx + (dx / segLen) * (t * segLen) - nx * 3.85;
        const cz = mz + (dz / segLen) * (t * segLen) - nz * 3.85;
        dummy.position.set(cx, HILL_ELEVATION + 2.2, cz);
        dummy.rotation.set(0, angle, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        galleryColTransforms.push(dummy.matrix.clone());

        // Inner arched lintel cap connecting gallery bays
        dummy.position.set(cx, HILL_ELEVATION + 3.95, cz);
        dummy.updateMatrix();
        galleryArchTransforms.push(dummy.matrix.clone());

        // Recessed pointed brick niche & warm lantern on inner face of perimeter wall
        const wnx = mx + (dx / segLen) * (t * segLen) - nx * 1.1;
        const wnz = mz + (dz / segLen) * (t * segLen) - nz * 1.1;
        dummy.position.set(wnx, HILL_ELEVATION + 2.1, wnz);
        dummy.rotation.set(0, angle, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        galleryNicheTransforms.push(dummy.matrix.clone());

        if ((i + c) % 3 === 0) {
          dummy.position.set(wnx - nx * 0.18, HILL_ELEVATION + 3.15, wnz - nz * 0.18);
          dummy.updateMatrix();
          galleryLampTransforms.push(dummy.matrix.clone());
        }
      }
    }
  }

  // Solid brick cheek walls framing the rectangular vehicle tunnel
  const tunnelCheekGeo = new THREE.BoxGeometry(1.1, 11.2, 4.4);
  for (const side of [-1, 1]) {
    const tc = new THREE.Mesh(tunnelCheekGeo, brickMat);
    tc.position.set(TUNNEL_POS[0] + side * 3.45, HILL_ELEVATION + 1.4, TUNNEL_POS[1] - 0.2);
    tc.rotation.y = 0.095;
    tc.castShadow = true;
    tc.receiveShadow = true;
    group.add(tc);
  }
  disposables.push(tunnelCheekGeo);

  const merlonGeo = new THREE.BoxGeometry(0.55, 1.05, 0.92);
  const merlonInst = new THREE.InstancedMesh(merlonGeo, brickMat, merlonTransforms.length);
  merlonInst.castShadow = true;
  merlonInst.receiveShadow = true;
  merlonTransforms.forEach((m, i) => merlonInst.setMatrixAt(i, m));
  merlonInst.instanceMatrix.needsUpdate = true;
  group.add(merlonInst);

  const slitGeo = new THREE.BoxGeometry(0.14, 1.05, 0.24);
  const slitInst = new THREE.InstancedMesh(slitGeo, darkSlitMat, slitTransforms.length);
  slitTransforms.forEach((m, i) => slitInst.setMatrixAt(i, m));
  slitInst.instanceMatrix.needsUpdate = true;
  group.add(slitInst);

  const gColGeo = new THREE.CylinderGeometry(0.18, 0.22, 4.4, 10);
  const gColInst = new THREE.InstancedMesh(gColGeo, whiteTrimMat, galleryColTransforms.length);
  gColInst.castShadow = true;
  galleryColTransforms.forEach((m, i) => gColInst.setMatrixAt(i, m));
  gColInst.instanceMatrix.needsUpdate = true;
  group.add(gColInst);

  const gArchGeo = new THREE.BoxGeometry(0.45, 0.72, 3.3);
  const gArchInst = new THREE.InstancedMesh(gArchGeo, creamFacadeMat, galleryArchTransforms.length);
  galleryArchTransforms.forEach((m, i) => gArchInst.setMatrixAt(i, m));
  gArchInst.instanceMatrix.needsUpdate = true;
  group.add(gArchInst);

  const gNicheGeo = new THREE.BoxGeometry(0.22, 2.5, 1.55);
  const gNicheInst = new THREE.InstancedMesh(gNicheGeo, darkSlitMat, galleryNicheTransforms.length);
  galleryNicheTransforms.forEach((m, i) => gNicheInst.setMatrixAt(i, m));
  gNicheInst.instanceMatrix.needsUpdate = true;
  group.add(gNicheInst);

  const gLampGeo = new THREE.SphereGeometry(0.18, 8, 6);
  const gLampInst = new THREE.InstancedMesh(gLampGeo, lanternBulbMat, galleryLampTransforms.length);
  galleryLampTransforms.forEach((m, i) => gLampInst.setMatrixAt(i, m));
  gLampInst.instanceMatrix.needsUpdate = true;
  group.add(gLampInst);

  disposables.push(merlonGeo, slitGeo, gColGeo, gArchGeo, gNicheGeo, gLampGeo);

  // =========================================================================
  // 2. SMOOTH CYLINDRICAL CORNER & MID-WALL BASTION TOWERS
  // =========================================================================
  const towerMerlonGeo = new THREE.BoxGeometry(0.5, 0.95, 0.82);
  for (const [bx, bz, br] of CORNER_BASTION_COORDS) {
    const tH = wallHeight + 1.5;
    const tGeo = new THREE.CylinderGeometry(br * 0.92, br * 1.06, tH, 24);
    const tMesh = new THREE.Mesh(tGeo, brickMat);
    tMesh.position.set(bx, wallBaseY + tH * 0.5, bz);
    tMesh.castShadow = true;
    tMesh.receiveShadow = true;
    group.add(tMesh);

    const capGeo = new THREE.CylinderGeometry(br * 0.91, br * 0.91, 0.25, 22);
    const capMesh = new THREE.Mesh(capGeo, brickMat);
    capMesh.position.set(bx, wallBaseY + tH + 0.05, bz);
    group.add(capMesh);

    const mRing = Math.max(8, Math.round((2 * Math.PI * br) / 1.5));
    for (let k = 0; k < mRing; k++) {
      const a = (k / mRing) * Math.PI * 2;
      const mMesh = new THREE.Mesh(towerMerlonGeo, brickMat);
      mMesh.position.set(
        bx + Math.cos(a) * (br * 0.84),
        wallBaseY + tH + 0.5,
        bz + Math.sin(a) * (br * 0.84)
      );
      mMesh.rotation.y = -a;
      mMesh.castShadow = true;
      group.add(mMesh);
    }
    disposables.push(tGeo, capGeo);
  }
  disposables.push(towerMerlonGeo);

  // =========================================================================
  // 3. MAIN SOUTHERN GATE (PESHTAK) WITH 6 UPPER WINDOWS & GOLD DOMES
  // =========================================================================
  const peshtak = new THREE.Group();
  peshtak.position.set(PESHTAK_POS[0], HILL_ELEVATION, PESHTAK_POS[1] - 0.15);
  peshtak.rotation.y = 0.095;

  const pW = 10.6;
  const pH = 12.2;
  const pD = 3.5;

  const peshtakShape = new THREE.Shape();
  peshtakShape.moveTo(-pW * 0.5, -2.5);
  peshtakShape.lineTo(pW * 0.5, -2.5);
  peshtakShape.lineTo(pW * 0.5, pH);
  peshtakShape.lineTo(-pW * 0.5, pH);
  peshtakShape.closePath();
  peshtakShape.holes.push(createPointedArchPath(5.4, 7.6));

  const peshtakGeo = new THREE.ExtrudeGeometry(peshtakShape, {
    depth: pD,
    bevelEnabled: true,
    bevelThickness: 0.12,
    bevelSize: 0.1,
    bevelSegments: 2,
  });
  peshtakGeo.translate(0, 0, -pD * 0.5);
  const peshtakMesh = new THREE.Mesh(peshtakGeo, portalBrickMat);
  peshtakMesh.castShadow = true;
  peshtakMesh.receiveShadow = true;
  peshtak.add(peshtakMesh);
  disposables.push(peshtakGeo);

  const iwanBackShape = new THREE.Shape();
  iwanBackShape.moveTo(-3.0, 0);
  iwanBackShape.lineTo(3.0, 0);
  iwanBackShape.lineTo(3.0, 7.8);
  iwanBackShape.lineTo(-3.0, 7.8);
  iwanBackShape.closePath();
  iwanBackShape.holes.push(createPointedArchPath(3.8, 5.2));
  const iwanBackGeo = new THREE.ExtrudeGeometry(iwanBackShape, { depth: 0.6, bevelEnabled: false });
  iwanBackGeo.translate(0, 0, -0.3);
  const iwanBack = new THREE.Mesh(iwanBackGeo, brickMat);
  iwanBack.position.z = -0.35;
  peshtak.add(iwanBack);

  const leafGeo = new THREE.BoxGeometry(1.75, 4.7, 0.18);
  for (const side of [-1, 1]) {
    const leaf = new THREE.Mesh(leafGeo, walnutMat);
    leaf.position.set(side * 1.85, 2.35, -1.25);
    leaf.rotation.y = side * 1.1;
    peshtak.add(leaf);
  }
  disposables.push(iwanBackGeo, leafGeo);

  const ledgeGeo = new THREE.BoxGeometry(pW + 0.35, 0.28, pD + 0.35);
  const midLedge = new THREE.Mesh(ledgeGeo, portalBrickMat);
  midLedge.position.y = 8.1;
  const topLedge = new THREE.Mesh(ledgeGeo, portalBrickMat);
  topLedge.position.y = pH - 0.15;
  peshtak.add(midLedge, topLedge);

  const winFrameGeo = new THREE.BoxGeometry(0.88, 1.55, 0.38);
  const winVoidGeo = new THREE.BoxGeometry(0.62, 1.28, 0.42);
  for (let w = 0; w < 6; w++) {
    const wx = -3.3 + w * 1.32;
    const wf = new THREE.Mesh(winFrameGeo, portalBrickMat);
    wf.position.set(wx, 9.65, pD * 0.5 - 0.05);
    const wv = new THREE.Mesh(winVoidGeo, darkSlitMat);
    wv.position.set(wx, 9.62, pD * 0.5 + 0.02);
    peshtak.add(wf, wv);
  }
  disposables.push(ledgeGeo, winFrameGeo, winVoidGeo);

  const pMerlonGeo = new THREE.BoxGeometry(0.55, 0.72, 0.55);
  for (let m = 0; m < 8; m++) {
    const pm = new THREE.Mesh(pMerlonGeo, portalBrickMat);
    pm.position.set(-4.2 + m * 1.2, pH + 0.36, pD * 0.4);
    peshtak.add(pm);
  }
  disposables.push(pMerlonGeo);

  const guldastaGeo = new THREE.CylinderGeometry(0.85, 0.98, pH + 4.4, 16);
  const gCollarGeo = new THREE.CylinderGeometry(0.98, 0.86, 0.55, 16);
  const gDomeGeo = new THREE.SphereGeometry(0.98, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.62);
  const spireGeo = new THREE.ConeGeometry(0.08, 1.35, 8);
  for (const side of [-1, 1]) {
    const gx = side * (pW * 0.5 + 0.38);
    const gz = pD * 0.32;
    const shaft = new THREE.Mesh(guldastaGeo, portalBrickMat);
    shaft.position.set(gx, (pH + 4.4) * 0.5 - 2.0, gz);
    shaft.castShadow = true;
    peshtak.add(shaft);

    const collar = new THREE.Mesh(gCollarGeo, portalBrickMat);
    collar.position.set(gx, pH + 2.4, gz);
    peshtak.add(collar);

    const gDome = new THREE.Mesh(gDomeGeo, goldDomeMat);
    gDome.scale.set(1, 1.22, 1);
    gDome.position.set(gx, pH + 2.95, gz);
    gDome.castShadow = true;
    peshtak.add(gDome);

    const spire = new THREE.Mesh(spireGeo, goldDomeMat);
    spire.position.set(gx, pH + 4.65, gz);
    peshtak.add(spire);
  }
  disposables.push(guldastaGeo, gCollarGeo, gDomeGeo, spireGeo);

  const ghSideGeo = new THREE.BoxGeometry(3.4, 9.8, 5.8);
  for (const side of [-1, 1]) {
    const ghSide = new THREE.Mesh(ghSideGeo, portalBrickMat);
    ghSide.position.set(side * 3.7, 4.9, -4.4);
    ghSide.castShadow = true;
    ghSide.receiveShadow = true;
    peshtak.add(ghSide);
  }
  const ghRoofGeo = new THREE.BoxGeometry(10.8, 4.4, 5.8);
  const ghRoof = new THREE.Mesh(ghRoofGeo, portalBrickMat);
  ghRoof.position.set(0, 7.6, -4.4);
  ghRoof.castShadow = true;
  peshtak.add(ghRoof);

  const mainDrumGeo = new THREE.CylinderGeometry(3.35, 3.55, 1.8, 22);
  const mainDrum = new THREE.Mesh(mainDrumGeo, portalBrickMat);
  mainDrum.position.set(0, 10.6, -4.2);
  peshtak.add(mainDrum);

  const mainDomeGeo = new THREE.SphereGeometry(3.45, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.58);
  const mainDome = new THREE.Mesh(mainDomeGeo, goldDomeMat);
  mainDome.scale.set(1, 1.08, 1);
  mainDome.position.set(0, 11.4, -4.2);
  mainDome.castShadow = true;
  peshtak.add(mainDome);

  const mainSpireGeo = new THREE.ConeGeometry(0.14, 1.8, 8);
  const mainSpire = new THREE.Mesh(mainSpireGeo, goldDomeMat);
  mainSpire.position.set(0, 15.6, -4.2);
  peshtak.add(mainSpire);
  disposables.push(ghSideGeo, ghRoofGeo, mainDrumGeo, mainDomeGeo, mainSpireGeo);

  for (const side of [-1, 1]) {
    const spot = new THREE.SpotLight(0xffb563, 0, 62, Math.PI * 0.24, 0.5, 1.3);
    spot.position.set(side * 8.5, 2.2, 12.0);
    spot.target.position.set(side * 1.4, 8.5, 0.5);
    peshtak.add(spot, spot.target);
    nightSpotLights.push(spot);
  }
  group.add(peshtak);

  // =========================================================================
  // 4. HIGH-DETAIL AMPHITHEATER EXTERIOR & INTERIOR (Photos e6a201fa & 7892cc6d)
  // =========================================================================
  const [acx, acz] = AMPHITHEATER_CENTER; // [-1.8, -4.5], outerR = 19.2
  const amphGroup = new THREE.Group();
  const stageY = 10.4;
  const rimY = HILL_ELEVATION + 0.15;

  // 4a. Central Circular Arena with Geometric Tajik Mosaic Floor & White Colonnaded Dwarf Parapet
  const arenaFloorGeo = new THREE.CylinderGeometry(7.7, 7.8, 0.4, 42);
  const arenaFloor = new THREE.Mesh(arenaFloorGeo, arenaFloorMat);
  arenaFloor.position.set(acx, stageY - 0.02, acz);
  arenaFloor.receiveShadow = true;
  amphGroup.add(arenaFloor);
  disposables.push(arenaFloorGeo);

  // White colonnaded dwarf parapet wall around the arena circle (with gaps for aisles & northern stage steps)
  const arenaBalGeo = new THREE.CylinderGeometry(0.05, 0.06, 0.72, 6);
  const arenaRailTransforms: THREE.Matrix4[] = [];
  for (let i = 0; i < 84; i++) {
    const a = (i / 84) * Math.PI * 2;
    // Leave wide opening on North side (-PI/2 +- 0.55) for curved red stage steps
    if (a > -Math.PI * 0.5 - 0.55 && a < -Math.PI * 0.5 + 0.55) continue;
    // Leave small aisle entry gaps every 36 deg
    if (i % 9 === 0) continue;
    dummy.position.set(acx + Math.cos(a) * 7.55, stageY + 0.55, acz + Math.sin(a) * 7.55);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    arenaRailTransforms.push(dummy.matrix.clone());
  }
  const arenaBalInst = new THREE.InstancedMesh(arenaBalGeo, whiteTrimMat, arenaRailTransforms.length);
  arenaRailTransforms.forEach((m, i) => arenaBalInst.setMatrixAt(i, m));
  arenaBalInst.instanceMatrix.needsUpdate = true;
  amphGroup.add(arenaBalInst);

  // Curved top rail ring around arena (open on North stage sector)
  const arenaCapShape = new THREE.Shape();
  arenaCapShape.absarc(0, 0, 7.68, -Math.PI * 0.5 + 0.52, Math.PI * 1.5 - 0.52, false);
  arenaCapShape.absarc(0, 0, 7.42, Math.PI * 1.5 - 0.52, -Math.PI * 0.5 + 0.52, true);
  arenaCapShape.closePath();
  const arenaCapGeo = new THREE.ExtrudeGeometry(arenaCapShape, { depth: 0.14, bevelEnabled: false, curveSegments: 36 });
  arenaCapGeo.rotateX(-Math.PI / 2);
  const arenaCap = new THREE.Mesh(arenaCapGeo, whiteTrimMat);
  arenaCap.position.set(acx, stageY + 0.88, acz);
  amphGroup.add(arenaCap);
  disposables.push(arenaBalGeo, arenaCapGeo);

  // 4b. Concentric Stone Seating Tiers, Radial Terracotta Aisles, Handrails & Instanced Stadium Benches
  const numTiers = 9;
  const seatTransforms: THREE.Matrix4[] = [];
  const seatColors: THREE.Color[] = [];
  const aisleStepTransforms: THREE.Matrix4[] = [];
  const handrailTransforms: THREE.Matrix4[] = [];

  for (let i = 0; i < numTiers; i++) {
    const frac = i / (numTiers - 1);
    const rIn = 7.9 + frac * 9.8;
    const rOut = rIn + 1.16;
    const tierY = THREE.MathUtils.lerp(stageY + 0.38, rimY - 0.18, frac);
    const tierH = tierY - (stageY - 0.45);

    const ringShape = new THREE.Shape();
    ringShape.absarc(0, 0, rOut, 0, Math.PI * 2, false);
    const holePath = new THREE.Path();
    holePath.absarc(0, 0, rIn, 0, Math.PI * 2, true);
    ringShape.holes.push(holePath);

    const ringGeo = new THREE.ExtrudeGeometry(ringShape, {
      depth: tierH,
      bevelEnabled: false,
      curveSegments: 40,
    });
    ringGeo.rotateX(-Math.PI / 2);

    const tierMesh = new THREE.Mesh(ringGeo, i % 2 === 0 ? creamFacadeMat : stonePaverMat);
    tierMesh.position.set(acx, stageY - 0.45, acz);
    tierMesh.receiveShadow = true;
    amphGroup.add(tierMesh);
    disposables.push(ringGeo);

    // Populate radial seating wedges (skipping the Northern stage opening & radial aisle wedges)
    const totalWedges = 10;
    for (let w = 0; w < totalWedges; w++) {
      const aAisle = (w / totalWedges) * Math.PI * 2;
      // Skip stage opening on North (-PI/2)
      const normA = Math.atan2(Math.sin(aAisle + Math.PI * 0.5), Math.cos(aAisle + Math.PI * 0.5));
      if (Math.abs(normA) < 0.55) continue;

      // Red terracotta stepped aisle tread at wedge boundary
      const midR = (rIn + rOut) * 0.5;
      dummy.position.set(acx + Math.cos(aAisle) * midR, tierY + 0.03, acz + Math.sin(aAisle) * midR);
      dummy.rotation.set(0, -aAisle + Math.PI * 0.5, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      aisleStepTransforms.push(dummy.matrix.clone());

      if (i % 2 === 1) {
        dummy.position.set(acx + Math.cos(aAisle) * midR, tierY + 0.48, acz + Math.sin(aAisle) * midR);
        dummy.updateMatrix();
        handrailTransforms.push(dummy.matrix.clone());
      }

      // Fill seating wedge between aAisle and next aisle with curved stadium bench seats
      const nextAisle = ((w + 1) / totalWedges) * Math.PI * 2;
      const midWedge = (aAisle + nextAisle) * 0.5;
      const normW = Math.atan2(Math.sin(midWedge + Math.PI * 0.5), Math.cos(midWedge + Math.PI * 0.5));
      if (Math.abs(normW) < 0.58) continue;

      const seatSpan = nextAisle - aAisle - 0.14;
      const seatsInArc = Math.max(3, Math.floor((midR * seatSpan) / 1.15));
      for (let s = 0; s < seatsInArc; s++) {
        const sa = aAisle + 0.07 + ((s + 0.5) / seatsInArc) * seatSpan;
        dummy.position.set(acx + Math.cos(sa) * midR, tierY + 0.2, acz + Math.sin(sa) * midR);
        dummy.rotation.set(0, -sa + Math.PI * 0.5, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        seatTransforms.push(dummy.matrix.clone());

        // Rich wooden/terracotta/slate-blue stadium row palette
        const col = new THREE.Color();
        if (i % 3 === 0) col.setHex(0xc99c5e); // golden timber bench
        else if (i % 3 === 1) col.setHex(0xa85546); // warm terracotta seat
        else col.setHex(0x6c889c); // muted blue-grey seat
        seatColors.push(col);
      }
    }
  }

  const aisleGeo = new THREE.BoxGeometry(1.15, 0.12, 1.25);
  const aisleInst = new THREE.InstancedMesh(aisleGeo, terracottaRedMat, aisleStepTransforms.length);
  aisleStepTransforms.forEach((m, i) => aisleInst.setMatrixAt(i, m));
  aisleInst.instanceMatrix.needsUpdate = true;
  amphGroup.add(aisleInst);

  const railPostGeo = new THREE.CylinderGeometry(0.035, 0.035, 0.85, 6);
  const railPostInst = new THREE.InstancedMesh(railPostGeo, whiteTrimMat, handrailTransforms.length);
  handrailTransforms.forEach((m, i) => railPostInst.setMatrixAt(i, m));
  railPostInst.instanceMatrix.needsUpdate = true;
  amphGroup.add(railPostInst);

  const seatGeo = new THREE.BoxGeometry(0.88, 0.34, 0.58);
  const seatMat = new THREE.MeshStandardMaterial({ roughness: 0.65 });
  const seatInst = new THREE.InstancedMesh(seatGeo, seatMat, seatTransforms.length);
  seatInst.castShadow = true;
  seatInst.receiveShadow = true;
  seatTransforms.forEach((m, i) => {
    seatInst.setMatrixAt(i, m);
    seatInst.setColorAt(i, seatColors[i]);
  });
  seatInst.instanceMatrix.needsUpdate = true;
  if (seatInst.instanceColor) seatInst.instanceColor.needsUpdate = true;
  amphGroup.add(seatInst);
  disposables.push(aisleGeo, railPostGeo, seatGeo, seatMat);

  // 4c. Raised Northern Performance Stage, Curved Red Front Stairs & Grand Stage Pavilion (Photo 7892cc6d!)
  const stageDeckY = 11.65;
  // Curved terracotta-red steps descending from North stage into the arena circle
  for (let s = 0; s < 5; s++) {
    const r = 10.6 - s * 0.55;
    const stepGeo = new THREE.CylinderGeometry(r, r + 0.15, 0.28, 22, 1, false, Math.PI * 0.72, Math.PI * 0.56);
    const stepMesh = new THREE.Mesh(stepGeo, terracottaRedMat);
    stepMesh.position.set(acx, stageY + 0.15 + (4 - s) * 0.25, acz - 16.5);
    stepMesh.receiveShadow = true;
    amphGroup.add(stepMesh);
    disposables.push(stepGeo);
  }

  // Raised Stage Platform Deck
  const stDeckGeo = new THREE.BoxGeometry(19.5, 1.35, 9.2);
  const stDeck = new THREE.Mesh(stDeckGeo, terracottaRedMat);
  stDeck.position.set(acx, stageY + 0.62, acz - 12.6);
  stDeck.receiveShadow = true;
  amphGroup.add(stDeck);

  // Grand Northern Stage Pavilion Back Wall with Terracotta-Rose Ornamental Girikh Panels & Backstage Arches
  const stBackGeo = new THREE.BoxGeometry(23.5, 8.6, 5.2);
  const stBack = new THREE.Mesh(stBackGeo, creamFacadeMat);
  stBack.position.set(acx, HILL_ELEVATION + 4.3, acz - 18.8);
  stBack.castShadow = true;
  stBack.receiveShadow = true;
  amphGroup.add(stBack);

  const prosceniumPanelGeo = new THREE.BoxGeometry(17.5, 5.8, 0.24);
  const prosceniumPanel = new THREE.Mesh(prosceniumPanelGeo, stagePanelMat);
  prosceniumPanel.position.set(acx, stageDeckY + 3.2, acz - 16.15);
  amphGroup.add(prosceniumPanel);

  // Backstage arched doorways left & right on stage wall + tall slender stage canopy columns
  const bsArchGeo = new THREE.BoxGeometry(2.1, 3.8, 0.4);
  const stColGeo = new THREE.CylinderGeometry(0.18, 0.22, 8.2, 10);
  for (const side of [-1, 1]) {
    const bsDoor = new THREE.Mesh(bsArchGeo, walnutMat);
    bsDoor.position.set(acx + side * 7.6, stageDeckY + 1.9, acz - 16.0);
    amphGroup.add(bsDoor);

    const wingGeo = new THREE.BoxGeometry(6.8, 7.6, 4.6);
    const wing = new THREE.Mesh(wingGeo, creamFacadeMat);
    wing.position.set(acx + side * 13.8, HILL_ELEVATION + 3.8, acz - 14.8);
    wing.rotation.y = side * -0.42;
    wing.castShadow = true;
    amphGroup.add(wing);
    disposables.push(wingGeo);
  }
  for (let c = 0; c < 6; c++) {
    const sx = acx - 9.2 + c * 3.68;
    const sc = new THREE.Mesh(stColGeo, whiteTrimMat);
    sc.position.set(sx, stageDeckY + 4.2, acz - 11.4);
    sc.castShadow = true;
    amphGroup.add(sc);
  }
  disposables.push(stDeckGeo, stBackGeo, prosceniumPanelGeo, bsArchGeo, stColGeo);

  // Northern Stage Canopy Roof
  const northBlueRoof = buildCurvedCanopy(
    acx,
    acz,
    11.8,
    20.6,
    HILL_ELEVATION + 8.55,
    -Math.PI * 0.80,
    -Math.PI * 0.20,
    canopyRoofMat,
    disposables
  );
  amphGroup.add(northBlueRoof);

  // Warm Stage Floodlights (bright at dusk/night, subtle highlight during day)
  const stageSpot = new THREE.SpotLight(0xffcf87, 0, 45, Math.PI * 0.35, 0.55, 1.2);
  stageSpot.position.set(acx, stageDeckY + 7.5, acz - 10.5);
  stageSpot.target.position.set(acx, stageDeckY + 1.0, acz - 14.5);
  amphGroup.add(stageSpot, stageSpot.target);
  nightSpotLights.push(stageSpot);

  // 4d. Detailed Two-Story Amphitheater Exterior Facade (Photo e6a201fa!)
  const southStart = Math.PI * 0.17;
  const southEnd = Math.PI * 0.83;
  const facadeRadius = AMPHITHEATER_OUTER_R; // 19.2

  for (const [sA, eA] of [
    [southStart, Math.PI * 0.455],
    [Math.PI * 0.545, southEnd],
  ] as Array<[number, number]>) {
    const gfArcShape = new THREE.Shape();
    gfArcShape.absarc(0, 0, facadeRadius + 0.55, sA, eA, false);
    gfArcShape.absarc(0, 0, facadeRadius - 1.1, eA, sA, true);
    gfArcShape.closePath();
    const gfWallGeo = new THREE.ExtrudeGeometry(gfArcShape, {
      depth: 4.5,
      bevelEnabled: false,
      curveSegments: 18,
    });
    gfWallGeo.rotateX(-Math.PI / 2);
    const gfWall = new THREE.Mesh(gfWallGeo, creamFacadeMat);
    gfWall.position.set(acx, HILL_ELEVATION, acz);
    gfWall.castShadow = true;
    gfWall.receiveShadow = true;
    amphGroup.add(gfWall);
    disposables.push(gfWallGeo);
  }

  // Ground-floor Recessed Arched Mullioned Windows, Pilasters & Archivolts + 2nd-floor Classical Columns & Balusters
  const bayCount = 12;
  const winBodyGeo = new THREE.BoxGeometry(1.75, 2.3, 0.24);
  const winArchGeo = new THREE.CylinderGeometry(0.875, 0.875, 0.24, 14, 1, false, 0, Math.PI);
  winArchGeo.rotateX(Math.PI / 2);
  const archivoltGeo = new THREE.TorusGeometry(0.92, 0.09, 8, 14, Math.PI);
  const sillGeo = new THREE.BoxGeometry(2.1, 0.16, 0.34);
  const pilasterGeo = new THREE.BoxGeometry(0.36, 4.4, 0.34);

  const col2Geo = new THREE.CylinderGeometry(0.17, 0.21, 3.85, 12);
  const colCapGeo = new THREE.BoxGeometry(0.56, 0.24, 0.56);

  const balusterTransforms: THREE.Matrix4[] = [];
  const dentilTransforms: THREE.Matrix4[] = [];

  for (let b = 0; b <= bayCount; b++) {
    const a = THREE.MathUtils.lerp(southStart + 0.04, southEnd - 0.04, b / bayCount);
    const wx = acx + Math.cos(a) * (facadeRadius + 0.52);
    const wz = acz + Math.sin(a) * (facadeRadius + 0.52);
    const rot = -a + Math.PI * 0.5;

    // Classical pilaster on ground floor between bays
    const pil = new THREE.Mesh(pilasterGeo, whiteTrimMat);
    pil.position.set(wx, HILL_ELEVATION + 2.2, wz);
    pil.rotation.y = rot;
    amphGroup.add(pil);

    // 2nd floor classical column with plinth base & capital
    const colBase = new THREE.Mesh(colCapGeo, whiteTrimMat);
    colBase.position.set(wx, HILL_ELEVATION + 4.72, wz);
    colBase.rotation.y = rot;
    const col2 = new THREE.Mesh(col2Geo, whiteTrimMat);
    col2.position.set(wx, HILL_ELEVATION + 6.72, wz);
    col2.castShadow = true;
    const colCap = new THREE.Mesh(colCapGeo, whiteTrimMat);
    colCap.position.set(wx, HILL_ELEVATION + 8.52, wz);
    colCap.rotation.y = rot;
    amphGroup.add(colBase, col2, colCap);

    // Ground floor recessed mullioned arched window in each bay (except central portal)
    if (Math.abs(a - Math.PI * 0.5) > 0.17 && b < bayCount) {
      const midA = THREE.MathUtils.lerp(southStart + 0.04, southEnd - 0.04, (b + 0.5) / bayCount);
      const ax = acx + Math.cos(midA) * (facadeRadius + 0.52);
      const az = acz + Math.sin(midA) * (facadeRadius + 0.52);
      const mRot = -midA + Math.PI * 0.5;

      const wBody = new THREE.Mesh(winBodyGeo, archWindowMat);
      wBody.position.set(ax, HILL_ELEVATION + 1.8, az);
      wBody.rotation.y = mRot;

      const wTop = new THREE.Mesh(winArchGeo, archWindowMat);
      wTop.position.set(ax, HILL_ELEVATION + 2.95, az);
      wTop.rotation.y = mRot;

      const archMold = new THREE.Mesh(archivoltGeo, whiteTrimMat);
      archMold.position.set(ax, HILL_ELEVATION + 2.95, az);
      archMold.rotation.y = mRot;

      const sill = new THREE.Mesh(sillGeo, whiteTrimMat);
      sill.position.set(ax, HILL_ELEVATION + 0.62, az);
      sill.rotation.y = mRot;

      amphGroup.add(wBody, wTop, archMold, sill);
    }
  }
  disposables.push(winBodyGeo, winArchGeo, archivoltGeo, sillGeo, pilasterGeo, col2Geo, colCapGeo);

  // Continuous 2nd-floor Balcony Deck, Turned White Balusters & Top Handrail + Dentil Cornice
  const balR = facadeRadius + 0.68;
  const balCount = 128;
  for (let i = 0; i <= balCount; i++) {
    const a = THREE.MathUtils.lerp(southStart + 0.01, southEnd - 0.01, i / balCount);
    if (Math.abs(a - Math.PI * 0.5) < 0.145) continue; // Gap for central portal facade
    dummy.position.set(acx + Math.cos(a) * balR, HILL_ELEVATION + 5.05, acz + Math.sin(a) * balR);
    dummy.rotation.set(0, -a + Math.PI * 0.5, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    balusterTransforms.push(dummy.matrix.clone());
  }
  const balGeo = new THREE.CylinderGeometry(0.055, 0.068, 0.92, 6);
  const balInst = new THREE.InstancedMesh(balGeo, whiteTrimMat, balusterTransforms.length);
  balusterTransforms.forEach((m, i) => balInst.setMatrixAt(i, m));
  balInst.instanceMatrix.needsUpdate = true;
  amphGroup.add(balInst);

  // Balcony floor slab & top rail ring
  const balDeckShape = new THREE.Shape();
  balDeckShape.absarc(0, 0, facadeRadius + 0.85, southStart, southEnd, false);
  balDeckShape.absarc(0, 0, facadeRadius - 1.1, southEnd, southStart, true);
  balDeckShape.closePath();
  const balDeckGeo = new THREE.ExtrudeGeometry(balDeckShape, { depth: 0.25, bevelEnabled: false, curveSegments: 30 });
  balDeckGeo.rotateX(-Math.PI / 2);
  const balDeck = new THREE.Mesh(balDeckGeo, whiteTrimMat);
  balDeck.position.set(acx, HILL_ELEVATION + 4.45, acz);
  amphGroup.add(balDeck);

  const railShape = new THREE.Shape();
  railShape.absarc(0, 0, balR + 0.12, southStart, southEnd, false);
  railShape.absarc(0, 0, balR - 0.12, southEnd, southStart, true);
  railShape.closePath();
  const railGeo = new THREE.ExtrudeGeometry(railShape, { depth: 0.14, bevelEnabled: false, curveSegments: 30 });
  railGeo.rotateX(-Math.PI / 2);
  const topRail = new THREE.Mesh(railGeo, whiteTrimMat);
  topRail.position.set(acx, HILL_ELEVATION + 5.48, acz);
  amphGroup.add(topRail);

  // Upper Entablature & Instanced Roofline Dentils (Photo e6a201fa top!)
  const entabArcShape = new THREE.Shape();
  entabArcShape.absarc(0, 0, facadeRadius + 0.85, southStart - 0.02, southEnd + 0.02, false);
  entabArcShape.absarc(0, 0, facadeRadius - 0.4, southEnd + 0.02, southStart - 0.02, true);
  entabArcShape.closePath();
  const entabArcGeo = new THREE.ExtrudeGeometry(entabArcShape, {
    depth: 0.92,
    bevelEnabled: false,
    curveSegments: 30,
  });
  entabArcGeo.rotateX(-Math.PI / 2);
  const entabArc = new THREE.Mesh(entabArcGeo, whiteTrimMat);
  entabArc.position.set(acx, HILL_ELEVATION + 8.55, acz);
  entabArc.castShadow = true;
  amphGroup.add(entabArc);

  const dentilCount = 74;
  for (let i = 0; i <= dentilCount; i++) {
    const a = THREE.MathUtils.lerp(southStart - 0.01, southEnd + 0.01, i / dentilCount);
    dummy.position.set(
      acx + Math.cos(a) * (facadeRadius + 0.9),
      HILL_ELEVATION + 9.0,
      acz + Math.sin(a) * (facadeRadius + 0.9)
    );
    dummy.rotation.set(0, -a + Math.PI * 0.5, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    dentilTransforms.push(dummy.matrix.clone());
  }
  const dentilGeo = new THREE.BoxGeometry(0.18, 0.24, 0.18);
  const dentilInst = new THREE.InstancedMesh(dentilGeo, creamFacadeMat, dentilTransforms.length);
  dentilTransforms.forEach((m, i) => dentilInst.setMatrixAt(i, m));
  dentilInst.instanceMatrix.needsUpdate = true;
  amphGroup.add(dentilInst);

  disposables.push(balGeo, balDeckGeo, railGeo, entabArcGeo, dentilGeo);

  // Central Pointed-Arch Entrance Portal + Flanking Lancet Window Wings (Photo e6a201fa center!)
  const amphPortalGroup = new THREE.Group();
  amphPortalGroup.position.set(acx, HILL_ELEVATION, acz + facadeRadius + 0.72);
  const apShape = new THREE.Shape();
  apShape.moveTo(-2.7, 0);
  apShape.lineTo(2.7, 0);
  apShape.lineTo(2.7, 8.75);
  apShape.lineTo(-2.7, 8.75);
  apShape.closePath();
  apShape.holes.push(createPointedArchPath(2.9, 5.2));
  const apGeo = new THREE.ExtrudeGeometry(apShape, { depth: 2.0, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.06 });
  apGeo.translate(0, 0, -1.0);
  const apMesh = new THREE.Mesh(apGeo, creamFacadeMat);
  apMesh.castShadow = true;
  apMesh.receiveShadow = true;
  amphPortalGroup.add(apMesh);

  // Decorative cornice header on central portal + flanking recessed side lancet wings
  const apCrownGeo = new THREE.BoxGeometry(5.8, 0.45, 2.25);
  const apCrown = new THREE.Mesh(apCrownGeo, whiteTrimMat);
  apCrown.position.set(0, 8.8, 0);
  amphPortalGroup.add(apCrown);

  const sideWingGeo = new THREE.BoxGeometry(1.9, 6.2, 1.5);
  const lancetWinGeo = new THREE.BoxGeometry(0.95, 2.8, 0.2);
  for (const side of [-1, 1]) {
    const sw = new THREE.Mesh(sideWingGeo, creamFacadeMat);
    sw.position.set(side * 3.5, 3.1, -0.35);
    sw.castShadow = true;
    const lw = new THREE.Mesh(lancetWinGeo, archWindowMat);
    lw.position.set(side * 3.5, 2.75, 0.42);
    amphPortalGroup.add(sw, lw);
  }

  const apLeafGeo = new THREE.BoxGeometry(1.38, 4.4, 0.18);
  for (const side of [-1, 1]) {
    const leaf = new THREE.Mesh(apLeafGeo, walnutMat);
    leaf.position.set(side * 1.48, 2.2, -1.05);
    leaf.rotation.y = side * 1.15;
    amphPortalGroup.add(leaf);
  }
  amphGroup.add(amphPortalGroup);
  disposables.push(apGeo, apCrownGeo, sideWingGeo, lancetWinGeo, apLeafGeo);

  // Symmetrical Exterior Curved Staircases rising on Left & Right ends to 2nd Floor Terrace (Photo e6a201fa sides!)
  const extStepGeo = new THREE.BoxGeometry(2.1, 0.34, 0.85);
  for (const side of [-1, 1]) {
    const baseAngle = side === -1 ? southEnd + 0.04 : southStart - 0.04;
    const stairSteps = 14;
    for (let s = 0; s < stairSteps; s++) {
      const t = s / (stairSteps - 1);
      const a = baseAngle + side * (t * -0.28);
      const rStair = facadeRadius + 1.4;
      const sx = acx + Math.cos(a) * rStair;
      const sz = acz + Math.sin(a) * rStair;
      const sy = THREE.MathUtils.lerp(HILL_ELEVATION + 0.2, HILL_ELEVATION + 4.45, t);
      const stepMesh = new THREE.Mesh(extStepGeo, whiteTrimMat);
      stepMesh.position.set(sx, sy - 0.15, sz);
      stepMesh.rotation.y = -a + Math.PI * 0.5;
      stepMesh.castShadow = true;
      stepMesh.receiveShadow = true;
      amphGroup.add(stepMesh);
    }
  }
  disposables.push(extStepGeo);

  // Light-Blue Curved Roof Over Southern Seating Arc & Colonnade
  const southBlueRoof = buildCurvedCanopy(
    acx,
    acz,
    13.2,
    facadeRadius + 1.0,
    HILL_ELEVATION + 9.45,
    southStart - 0.02,
    southEnd + 0.02,
    canopyRoofMat,
    disposables
  );
  amphGroup.add(southBlueRoof);

  // Open East & West Rim Balustrades + 4 Tall Square-Framed Rim Arches (visible in Photo 7892cc6d left!)
  for (const [sA, eA] of [
    [-Math.PI * 0.17, southStart],
    [southEnd, Math.PI * 1.17],
  ] as Array<[number, number]>) {
    const rimArc = new THREE.Shape();
    rimArc.absarc(0, 0, facadeRadius + 0.25, sA, eA, false);
    rimArc.absarc(0, 0, facadeRadius - 0.45, eA, sA, true);
    rimArc.closePath();
    const rArcGeo = new THREE.ExtrudeGeometry(rimArc, { depth: 1.35, bevelEnabled: false, curveSegments: 16 });
    rArcGeo.rotateX(-Math.PI / 2);
    const rArcMesh = new THREE.Mesh(rArcGeo, creamFacadeMat);
    rArcMesh.position.set(acx, HILL_ELEVATION, acz);
    rArcMesh.castShadow = true;
    amphGroup.add(rArcMesh);
    disposables.push(rArcGeo);
  }

  const rimPortalShape = new THREE.Shape();
  rimPortalShape.moveTo(-1.8, 0);
  rimPortalShape.lineTo(1.8, 0);
  rimPortalShape.lineTo(1.8, 4.6);
  rimPortalShape.lineTo(-1.8, 4.6);
  rimPortalShape.closePath();
  rimPortalShape.holes.push(createPointedArchPath(2.4, 3.6));
  const rimPortalGeo = new THREE.ExtrudeGeometry(rimPortalShape, { depth: 0.7, bevelEnabled: false });
  rimPortalGeo.translate(0, 0, -0.35);

  for (const rAng of [Math.PI * 0.94, Math.PI * 1.07, -Math.PI * 0.07, Math.PI * 0.06]) {
    const rp = new THREE.Mesh(rimPortalGeo, creamFacadeMat);
    rp.position.set(
      acx + Math.cos(rAng) * (facadeRadius - 0.1),
      HILL_ELEVATION + 1.2,
      acz + Math.sin(rAng) * (facadeRadius - 0.1)
    );
    rp.rotation.y = -rAng + Math.PI * 0.5;
    rp.castShadow = true;
    amphGroup.add(rp);
  }
  disposables.push(rimPortalGeo);

  const stageLight = new THREE.PointLight(0xffe1ae, 0, 56, 1.4);
  stageLight.position.set(acx, stageY + 9, acz);
  amphGroup.add(stageLight);
  nightAccentLights.push(stageLight);
  group.add(amphGroup);

  // =========================================================================
  // 5. RICH INTERIOR COURTYARD, PROMENADE ROSE GARDENS, WESTERN GAZEBO & RING PLANTERS
  // =========================================================================
  const courtyardGroup = new THREE.Group();
  const px = PESHTAK_POS[0];

  // Checkered Axial Promenade + Raised Stone Curbs
  const promStartZ = PESHTAK_POS[1] - 3.2;
  const promEndZ = acz + facadeRadius + 1.1;
  const promLen = promStartZ - promEndZ;
  const promCenterZ = (promStartZ + promEndZ) * 0.5;

  const promGeo = new THREE.BoxGeometry(5.6, 0.18, promLen);
  const promMesh = new THREE.Mesh(promGeo, checkeredPromMat);
  promMesh.position.set(px, HILL_ELEVATION + 0.08, promCenterZ);
  promMesh.receiveShadow = true;
  courtyardGroup.add(promMesh);

  const curbGeo = new THREE.BoxGeometry(0.32, 0.28, promLen);
  for (const side of [-1, 1]) {
    const curb = new THREE.Mesh(curbGeo, stonePaverMat);
    curb.position.set(px + side * 2.95, HILL_ELEVATION + 0.14, promCenterZ);
    curb.receiveShadow = true;
    courtyardGroup.add(curb);
  }
  disposables.push(promGeo, curbGeo);

  // Paved Courtyard Walkways
  const southWallPath = createWalkwayStrip(-17, 42.8, 11, 41.2, 2.4, stonePaverMat);
  const eastPerimeterPath = createWalkwayStrip(
    acx + facadeRadius + 1.8,
    20,
    acx + facadeRadius + 1.6,
    -26,
    2.4,
    stonePaverMat
  );
  const ewPath = createWalkwayStrip(
    acx - AMPHITHEATER_OUTER_R - 0.5,
    acz,
    WESTERN_PAVILION_POS[0],
    WESTERN_PAVILION_POS[1],
    2.6,
    stonePaverMat
  );
  const nwDiag = createWalkwayStrip(
    WESTERN_PAVILION_POS[0] + 3.5,
    WESTERN_PAVILION_POS[1] - 3.5,
    4,
    -47,
    2.2,
    stonePaverMat
  );
  const swDiag = createWalkwayStrip(
    WESTERN_PAVILION_POS[0] + 3.5,
    WESTERN_PAVILION_POS[1] + 3.5,
    -2,
    37,
    2.2,
    stonePaverMat
  );
  courtyardGroup.add(southWallPath.mesh, eastPerimeterPath.mesh, ewPath.mesh, nwDiag.mesh, swDiag.mesh);
  disposables.push(southWallPath.geo, eastPerimeterPath.geo, ewPath.geo, nwDiag.geo, swDiag.geo);

  // 3 Detailed Circular Ring Planter Plazas (curb, blooming rose island, cypress/shrub, & bench)
  const ringPlazaGeo = new THREE.CylinderGeometry(4.2, 4.2, 0.18, 24);
  const ringCurbGeo = new THREE.TorusGeometry(2.15, 0.22, 8, 24);
  ringCurbGeo.rotateX(Math.PI / 2);
  const ringSoilGeo = new THREE.CylinderGeometry(2.1, 2.1, 0.26, 20);
  const soilMat = new THREE.MeshStandardMaterial({ color: 0x3b4d24, roughness: 0.92 });
  disposables.push(ringPlazaGeo, ringCurbGeo, ringSoilGeo, soilMat);

  const ringLocations: Array<[number, number]> = [
    [-26.5, -21.5],
    [-26.5, 13.5],
    [-29.5, -2.5],
  ];
  for (const [rx, rz] of ringLocations) {
    const rMesh = new THREE.Mesh(ringPlazaGeo, stonePaverMat);
    rMesh.position.set(rx, HILL_ELEVATION + 0.08, rz);
    rMesh.receiveShadow = true;
    const rCurb = new THREE.Mesh(ringCurbGeo, whiteTrimMat);
    rCurb.position.set(rx, HILL_ELEVATION + 0.24, rz);
    const rBed = new THREE.Mesh(ringSoilGeo, soilMat);
    rBed.position.set(rx, HILL_ELEVATION + 0.2, rz);
    courtyardGroup.add(rMesh, rCurb, rBed);
  }

  // Open-Sided Western Corner Gazebo Pavilion with Pointed Arches, Balustrades & Ribbed Blue Dome + Gold Finial
  const [wpx, wpz] = WESTERN_PAVILION_POS;
  const gazebo = new THREE.Group();
  gazebo.position.set(wpx, HILL_ELEVATION, wpz);

  const step1Geo = new THREE.BoxGeometry(7.2, 0.22, 7.2);
  const step2Geo = new THREE.BoxGeometry(6.4, 0.25, 6.4);
  const s1 = new THREE.Mesh(step1Geo, stonePaverMat);
  s1.position.y = 0.11;
  const s2 = new THREE.Mesh(step2Geo, creamFacadeMat);
  s2.position.y = 0.34;
  gazebo.add(s1, s2);

  // 4 Open-Sided Pointed Arch Facade Walls (East face open to walk inside!)
  const gazWallShape = new THREE.Shape();
  gazWallShape.moveTo(-2.7, 0);
  gazWallShape.lineTo(2.7, 0);
  gazWallShape.lineTo(2.7, 4.3);
  gazWallShape.lineTo(-2.7, 4.3);
  gazWallShape.closePath();
  gazWallShape.holes.push(createPointedArchPath(3.6, 3.4));
  const gazWallGeo = new THREE.ExtrudeGeometry(gazWallShape, { depth: 0.45, bevelEnabled: false });
  gazWallGeo.translate(0, 0, -0.225);

  const gazRailGeo = new THREE.BoxGeometry(3.8, 0.72, 0.22);
  for (let side = 0; side < 4; side++) {
    const rot = (side * Math.PI) / 2;
    const gw = new THREE.Mesh(gazWallGeo, creamFacadeMat);
    gw.position.set(Math.sin(rot) * 2.5, 0.45, Math.cos(rot) * 2.5);
    gw.rotation.y = rot;
    gw.castShadow = true;
    gazebo.add(gw);

    // Leave East archway (side === 1 -> +X) open as entrance!
    if (side !== 1) {
      const rail = new THREE.Mesh(gazRailGeo, whiteTrimMat);
      rail.position.set(Math.sin(rot) * 2.5, 0.85, Math.cos(rot) * 2.5);
      rail.rotation.y = rot;
      gazebo.add(rail);
    }
  }

  const gazRoofSlabGeo = new THREE.BoxGeometry(5.8, 0.42, 5.8);
  const gazRoofSlab = new THREE.Mesh(gazRoofSlabGeo, whiteTrimMat);
  gazRoofSlab.position.y = 4.95;
  gazebo.add(gazRoofSlab);

  const gazDrumGeo = new THREE.CylinderGeometry(1.95, 2.15, 0.85, 8);
  const gazDrum = new THREE.Mesh(gazDrumGeo, creamFacadeMat);
  gazDrum.position.y = 5.55;
  gazebo.add(gazDrum);

  const gazDomeGeo = new THREE.SphereGeometry(2.05, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.58);
  const gazDome = new THREE.Mesh(gazDomeGeo, canopyRoofMat);
  gazDome.position.y = 5.95;
  gazDome.castShadow = true;
  gazebo.add(gazDome);

  const gazFinialGeo = new THREE.ConeGeometry(0.12, 0.95, 8);
  const gazFinial = new THREE.Mesh(gazFinialGeo, goldDomeMat);
  gazFinial.position.y = 8.25;
  gazebo.add(gazFinial);

  const pavLight = new THREE.PointLight(0xffcb80, 0, 26, 1.6);
  pavLight.position.set(0, 3.6, 0);
  gazebo.add(pavLight);
  nightAccentLights.push(pavLight);
  courtyardGroup.add(gazebo);
  disposables.push(step1Geo, step2Geo, gazWallGeo, gazRailGeo, gazRoofSlabGeo, gazDrumGeo, gazDomeGeo, gazFinialGeo);

  // Wooden Park Benches along Promenade & Western Ring Plazas
  const benchGeo = new THREE.BoxGeometry(1.85, 0.14, 0.56);
  const benchBackGeo = new THREE.BoxGeometry(1.85, 0.42, 0.1);
  const benchLegGeo = new THREE.BoxGeometry(0.1, 0.45, 0.52);

  const addParkBench = (bx: number, bz: number, rotY: number) => {
    const bGroup = new THREE.Group();
    bGroup.position.set(bx, HILL_ELEVATION + 0.12, bz);
    bGroup.rotation.y = rotY;
    const seat = new THREE.Mesh(benchGeo, benchWoodMat);
    seat.position.y = 0.45;
    seat.castShadow = true;
    const back = new THREE.Mesh(benchBackGeo, benchWoodMat);
    back.position.set(0, 0.75, -0.22);
    back.rotation.x = -0.15;
    for (const lx of [-0.75, 0.75]) {
      const leg = new THREE.Mesh(benchLegGeo, ironMat);
      leg.position.set(lx, 0.22, 0);
      bGroup.add(leg);
    }
    bGroup.add(seat, back);
    courtyardGroup.add(bGroup);
  };

  for (const bz of [23.5, 31.5, 39.0]) {
    addParkBench(px - 3.65, bz, Math.PI * 0.5);
    addParkBench(px + 3.65, bz, -Math.PI * 0.5);
  }
  for (const [rx, rz] of ringLocations) {
    addParkBench(rx + 3.3, rz, -Math.PI * 0.5);
    addParkBench(rx - 3.3, rz, Math.PI * 0.5);
  }
  disposables.push(benchGeo, benchBackGeo, benchLegGeo);

  // Vintage Wrought-Iron Streetlamps along Promenade & Courtyard Ring Plazas
  const lampPostGeo = new THREE.CylinderGeometry(0.06, 0.11, 3.6, 8);
  const lampArmGeo = new THREE.BoxGeometry(0.9, 0.07, 0.07);
  const lampGlobeGeo = new THREE.SphereGeometry(0.2, 10, 8);

  const addGardenLamp = (lx: number, lz: number, addLight = false) => {
    const post = new THREE.Mesh(lampPostGeo, ironMat);
    post.position.set(lx, HILL_ELEVATION + 1.85, lz);
    post.castShadow = true;
    const arm = new THREE.Mesh(lampArmGeo, ironMat);
    arm.position.set(lx, HILL_ELEVATION + 3.5, lz);
    const g1 = new THREE.Mesh(lampGlobeGeo, lanternBulbMat);
    g1.position.set(lx - 0.42, HILL_ELEVATION + 3.68, lz);
    const g2 = new THREE.Mesh(lampGlobeGeo, lanternBulbMat);
    g2.position.set(lx + 0.42, HILL_ELEVATION + 3.68, lz);
    courtyardGroup.add(post, arm, g1, g2);

    if (addLight) {
      const pl = new THREE.PointLight(0xffbe63, 0, 18, 1.8);
      pl.position.set(lx, HILL_ELEVATION + 3.8, lz);
      courtyardGroup.add(pl);
      nightAccentLights.push(pl);
    }
  };

  for (const lz of [20.5, 28.5, 36.5]) {
    addGardenLamp(px - 3.35, lz, lz === 28.5);
    addGardenLamp(px + 3.35, lz, lz === 28.5);
  }
  for (const [rx, rz] of ringLocations) {
    addGardenLamp(rx, rz + 3.4, false);
  }
  disposables.push(lampPostGeo, lampArmGeo, lampGlobeGeo);

  // Lush Trimmed Hedges, Conical Thujas, Courtyard Trees & Blooming Red/Pink Rose Beds
  const rand = seededRandom(8842);
  const thujaGeo = new THREE.ConeGeometry(0.74, 2.75, 9);
  const thujaMat = new THREE.MeshStandardMaterial({ color: 0x2f5621, roughness: 0.88 });
  const bushGeo = new THREE.DodecahedronGeometry(0.68, 1);
  const bushMat = new THREE.MeshStandardMaterial({ color: 0x3b6327, roughness: 0.9 });
  const roseGeo = new THREE.SphereGeometry(0.18, 6, 5);
  const roseMat = new THREE.MeshStandardMaterial({ roughness: 0.72 });

  const thujaSpots: Array<[number, number]> = [
    [px - 4.4, 19.5],
    [px + 4.4, 19.5],
    [px - 5.1, 24.0],
    [px + 5.1, 24.0],
    [px - 4.6, 28.5],
    [px + 4.6, 28.5],
    [px - 5.1, 33.0],
    [px + 5.1, 33.0],
    [px - 4.5, 38.0],
    [px + 4.5, 38.0],
    [-26.5, -21.5],
    [-26.5, 13.5],
    [-29.5, -2.5],
    [-36, -12],
    [-36, 2],
  ];
  const thujaInst = new THREE.InstancedMesh(thujaGeo, thujaMat, thujaSpots.length);
  thujaInst.castShadow = true;
  thujaSpots.forEach(([sx, sz], idx) => {
    const s = 0.82 + rand() * 0.42;
    dummy.position.set(sx, HILL_ELEVATION + 1.32 * s, sz);
    dummy.rotation.set(0, rand() * Math.PI, 0);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    thujaInst.setMatrixAt(idx, dummy.matrix);
  });
  thujaInst.instanceMatrix.needsUpdate = true;
  courtyardGroup.add(thujaInst);

  // Dense Green Garden Shrubs & Hedges framing promenade, ring planters, and courtyard lawns
  const bushSpots: Array<[number, number]> = [];
  for (let z = 18; z <= 40; z += 1.8) {
    bushSpots.push([px - 4.0 + (rand() - 0.5) * 0.6, z]);
    bushSpots.push([px + 4.0 + (rand() - 0.5) * 0.6, z]);
  }
  for (const [rx, rz] of ringLocations) {
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * Math.PI * 2;
      bushSpots.push([rx + Math.cos(a) * 1.25, rz + Math.sin(a) * 1.25]);
    }
  }
  // Additional landscaped courtyard clumps in N, NW, SW, and E lawn pockets
  for (let i = 0; i < 40; i++) {
    const bx = -44 + rand() * 62;
    const bz = -48 + rand() * 84;
    if (Math.hypot(bx - acx, bz - acz) < AMPHITHEATER_OUTER_R + 2.5) continue;
    if (Math.abs(bx - px) < 7 && bz > 14) continue;
    if (bx > 7 && bz > 22) continue; // Keep vehicle tunnel courtyard entry open
    bushSpots.push([bx, bz]);
  }
  const bushInst = new THREE.InstancedMesh(bushGeo, bushMat, bushSpots.length);
  bushInst.castShadow = true;
  bushInst.receiveShadow = true;
  bushSpots.forEach(([bx, bz], idx) => {
    const s = 0.65 + rand() * 0.55;
    dummy.position.set(bx, HILL_ELEVATION + 0.45 * s, bz);
    dummy.rotation.set(0, rand() * Math.PI, 0);
    dummy.scale.set(s * 1.2, s * 0.85, s * 1.2);
    dummy.updateMatrix();
    bushInst.setMatrixAt(idx, dummy.matrix);
  });
  bushInst.instanceMatrix.needsUpdate = true;
  courtyardGroup.add(bushInst);

  // 160 Blooming Crimson & Pink Rose Blossoms across promenade & circular planter beds
  const roseTransforms: THREE.Matrix4[] = [];
  const roseColors: THREE.Color[] = [];
  for (let i = 0; i < 160; i++) {
    let rx = 0;
    let rz = 0;
    if (i < 115) {
      const side = i % 2 === 0 ? -1 : 1;
      rx = px + side * (3.35 + rand() * 2.5);
      rz = 17.5 + rand() * 22.5;
    } else {
      const ring = ringLocations[i % ringLocations.length];
      const a = rand() * Math.PI * 2;
      const rr = 0.6 + rand() * 1.3;
      rx = ring[0] + Math.cos(a) * rr;
      rz = ring[1] + Math.sin(a) * rr;
    }
    dummy.position.set(rx, HILL_ELEVATION + 0.52 + rand() * 0.38, rz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    roseTransforms.push(dummy.matrix.clone());
    const col = new THREE.Color();
    col.setHex(i % 3 === 0 ? 0xe05878 : 0xb8252b); // Red & bright pink roses
    roseColors.push(col);
  }
  const roseInst = new THREE.InstancedMesh(roseGeo, roseMat, roseTransforms.length);
  roseTransforms.forEach((m, i) => {
    roseInst.setMatrixAt(i, m);
    roseInst.setColorAt(i, roseColors[i]);
  });
  roseInst.instanceMatrix.needsUpdate = true;
  if (roseInst.instanceColor) roseInst.instanceColor.needsUpdate = true;
  courtyardGroup.add(roseInst);

  disposables.push(thujaGeo, thujaMat, bushGeo, bushMat, roseGeo, roseMat);

  group.add(courtyardGroup);

  return {
    group,
    nightSpotLights,
    nightAccentLights,
    disposables,
  };
}
