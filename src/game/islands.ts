import * as THREE from 'three';
import { ISLAND_META, ISLAND_ORDER, type IslandId } from './types';
import type { TexturePack } from './textures';
import {
  buildAtlanteanArch,
  buildBauhausBuilding,
  buildBrazier,
  buildCafeTable,
  buildCoralCluster,
  buildEggPedestal,
  buildHealingFountain,
  buildLighthouse,
  buildMarketStall,
  buildObelisk,
  buildPalmTreeLOD,
  buildSeaBuoy,
  buildSeagull,
  buildSteppedPyramid,
  buildStreetLamp,
  buildTreasureChest,
  makeLevelBadgeSprite,
  type EnemyRole,
} from './models';

export interface CircleCollider {
  x: number; // world X
  z: number; // world Z
  r: number;
}

export interface SquadSpawn {
  squadId: number;
  name: string;
  reqLevel: number;
  center: THREE.Vector3; // world coords
  areaRadius: number;
  ringMat: THREE.MeshBasicMaterial;
  badge: THREE.Sprite;
  members: Array<{
    role: EnemyRole;
    name: string;
    ox: number;
    oz: number;
    maxHp: number;
    dmg: number;
    reward: number;
    xp: number;
  }>;
}

export interface BossSpawn {
  name: string;
  title: string;
  reqLevel: number;
  pos: THREE.Vector3; // world coords
  areaRadius: number;
  maxHp: number;
  dmg: number;
  reward: number;
  xp: number;
  runeMesh: THREE.Mesh;
  badge: THREE.Sprite;
}

export interface InteractableDef {
  id: string;
  island: IslandId;
  kind: 'egg' | 'fountain' | 'chest';
  pos: THREE.Vector3; // world coords
  radius: number;
  chestId?: number;
  opened?: boolean;
  labelFn: () => string;
  chestLid?: THREE.Group;
  chestBeacon?: THREE.Mesh;
}

export interface IslandSector {
  id: IslandId;
  worldX: number;
  worldZ: number;
  playableRadius: number;
  root: THREE.Group;
  landmarkGroup: THREE.Group;
  detailGroup: THREE.Group;
  colliders: CircleCollider[];
  interactables: InteractableDef[];
  squads: SquadSpawn[];
  boss: BossSpawn;
  spawnPoint: THREE.Vector3; // world coords
  flags: THREE.Mesh[];
  fronds: THREE.Group[];
  lods: THREE.LOD[];
  gulls: Array<{ group: THREE.Group; lWing: THREE.Mesh; rWing: THREE.Mesh; radius: number; height: number; speed: number; phase: number }>;
  flames: THREE.Mesh[];
  lighthouseBeam: THREE.Group;
  eggMesh: THREE.Mesh;
  eggRing: THREE.Mesh;
  fountainCrystal: THREE.Mesh;
  fountainDroplets: THREE.Mesh[];
  ambientColors: {
    sky: number;
    fog: number;
    fogDensity: number;
    sunColor: number;
    sunIntensity: number;
    hemiSky: number;
    hemiGround: number;
    shallowWater: number;
    deepWater: number;
  };
}

export interface ArchipelagoBuildResult {
  root: THREE.Group;
  sectors: Record<IslandId, IslandSector>;
  buoys: Array<{ group: THREE.Group; baseY: number; phase: number }>;
  clouds: Array<{ group: THREE.Group; speed: number; radius: number; angle: number; height: number }>;
}

function addRoundedRocks(group: THREE.Group, radius: number, count: number, color: number) {
  const geo = new THREE.SphereGeometry(1.0, 9, 7);
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.9 });
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.receiveShadow = true;
  const dummy = new THREE.Object3D();
  const c = new THREE.Color(color);
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.08;
    const nx = Math.cos(a);
    const nz = Math.sin(a);
    // Keep wide harbor pier opening on north side
    if (Math.abs(nx) < 0.16 && nz < -0.5) {
      dummy.position.set(0, -40, 0);
      dummy.scale.setScalar(0.01);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      continue;
    }
    const rr = radius + (Math.random() - 0.5) * 7.5;
    dummy.position.set(nx * rr, -0.4 + Math.random() * 0.5, nz * rr);
    dummy.scale.set(2.4 + Math.random() * 3.0, 1.0 + Math.random() * 1.4, 2.2 + Math.random() * 2.8);
    dummy.rotation.set(0, Math.random() * 6, 0);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    mesh.setColorAt(i, c.clone().offsetHSL(0, 0, (Math.random() - 0.5) * 0.14));
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.computeBoundingSphere();
  group.add(mesh);
}

function addRoundedBushes(group: THREE.Group, spots: Array<[number, number]>, colorA: number, colorB: number) {
  const geo = new THREE.SphereGeometry(1.1, 10, 8);
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 });
  const mesh = new THREE.InstancedMesh(geo, mat, spots.length * 3);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  const dummy = new THREE.Object3D();
  const cA = new THREE.Color(colorA);
  const cB = new THREE.Color(colorB);
  let idx = 0;
  spots.forEach(([x, z]) => {
    for (let k = 0; k < 3; k++) {
      dummy.position.set(x + (k - 1) * 1.1, 0.72 + (k === 1 ? 0.25 : 0), z + (Math.random() - 0.5) * 0.85);
      dummy.scale.set(0.95 + Math.random() * 0.45, 0.68 + Math.random() * 0.3, 0.95 + Math.random() * 0.45);
      dummy.updateMatrix();
      mesh.setMatrixAt(idx, dummy.matrix);
      mesh.setColorAt(idx, k % 2 === 0 ? cA : cB);
      idx++;
    }
  });
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.computeBoundingSphere();
  group.add(mesh);
}

function addCampCircle(
  detailGroup: THREE.Group,
  tex: TexturePack,
  lx: number,
  lz: number,
  reqLevel: number,
  squadName: string,
  flames: THREE.Mesh[],
  radius = 18.0,
): { ringMat: THREE.MeshBasicMaterial; badge: THREE.Sprite } {
  const ringMat = new THREE.MeshBasicMaterial({
    color: reqLevel <= 1 ? 0x22c55e : 0xef4444,
    transparent: true,
    opacity: 0.65,
    depthWrite: false,
  });
  const ring = new THREE.Mesh(new THREE.RingGeometry(radius - 0.9, radius + 0.2, 64).rotateX(-Math.PI / 2), ringMat);
  ring.position.set(lx, 0.64, lz);
  detailGroup.add(ring);

  const areaFill = new THREE.Mesh(
    new THREE.CircleGeometry(radius - 0.9, 64).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0x0f172a, transparent: true, opacity: 0.14, depthWrite: false }),
  );
  areaFill.position.set(lx, 0.62, lz);
  detailGroup.add(areaFill);

  const br = buildBrazier();
  br.group.position.set(lx, 0.55, lz);
  br.group.scale.setScalar(1.0);
  detailGroup.add(br.group);
  flames.push(br.flame);

  const badge = makeLevelBadgeSprite(
    `LV ${reqLevel}+`,
    squadName,
    reqLevel <= 1 ? 'rgba(6, 78, 59, 0.88)' : 'rgba(127, 29, 29, 0.88)',
    reqLevel <= 1 ? '#34d399' : '#f87171',
  );
  badge.scale.set(7.2, 2.5, 1);
  badge.position.set(lx, 8.2, lz);
  detailGroup.add(badge);

  // Smooth round stone marker posts outlining the street/district boundary
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.4, 0.55, 2.2, 12),
      new THREE.MeshStandardMaterial({ map: tex.marble, roughness: 0.65 }),
    );
    post.position.set(lx + Math.cos(a) * radius, 0.9, lz + Math.sin(a) * radius);
    detailGroup.add(post);
  }

  return { ringMat, badge };
}

function buildOneIsland(
  id: IslandId,
  tex: TexturePack,
  chestsOpened: number[],
): IslandSector {
  const meta = ISLAND_META[id];
  const wx = meta.worldX;
  const wz = meta.worldZ;
  const isTA = id === 'telaviv';
  const isLC = id === 'lostcity';
  const R = meta.islandRadius; // 104!

  const root = new THREE.Group();
  root.position.set(wx, 0, wz);

  const landmarkGroup = new THREE.Group();
  const detailGroup = new THREE.Group();
  root.add(landmarkGroup, detailGroup);

  const colliders: CircleCollider[] = [];
  const interactables: InteractableDef[] = [];
  const flags: THREE.Mesh[] = [];
  const fronds: THREE.Group[] = [];
  const lods: THREE.LOD[] = [];
  const gulls: IslandSector['gulls'] = [];
  const flames: THREE.Mesh[] = [];

  const pushCol = (lx: number, lz: number, r: number) => {
    colliders.push({ x: wx + lx, z: wz + lz, r });
  };

  const ambientColors = isTA
    ? { sky: 0x5cc4ff, fog: 0x99e0ff, fogDensity: 0.00095, sunColor: 0xfff5e0, sunIntensity: 2.0, hemiSky: 0xdff4ff, hemiGround: 0x4d7c0f, shallowWater: 0x22d3ee, deepWater: 0x0284c7 }
    : isLC
      ? { sky: 0xf4b860, fog: 0xf5c982, fogDensity: 0.0011, sunColor: 0xffe0a3, sunIntensity: 2.15, hemiSky: 0xfef3c7, hemiGround: 0x92400e, shallowWater: 0x14b8a6, deepWater: 0x0f766e }
      : { sky: 0x0e4f6e, fog: 0x146c8a, fogDensity: 0.00115, sunColor: 0xcffafe, sunIntensity: 1.85, hemiSky: 0x67e8f9, hemiGround: 0x1e3a8a, shallowWater: 0x2dd4bf, deepWater: 0x0c4a6e };

  // --- LANDMARK BASE (10x bigger surface area, R = 340!) ---
  const shelf = new THREE.Mesh(
    new THREE.CylinderGeometry(R + 10, R + 58, 7.2, 80),
    new THREE.MeshStandardMaterial({
      color: isTA ? 0xf6db7b : isLC ? 0xd9a857 : 0x155e75,
      map: isTA || isLC ? tex.sand : undefined,
      roughness: 0.92,
    }),
  );
  shelf.position.y = -3.2;
  shelf.receiveShadow = true;
  landmarkGroup.add(shelf);

  const lawn = new THREE.Mesh(
    new THREE.CylinderGeometry(R - 8, R + 6, 2.2, 80),
    new THREE.MeshStandardMaterial({
      map: isTA ? tex.grass : isLC ? tex.sand : tex.marble,
      bumpMap: isTA ? tex.grassBump : isLC ? tex.sandBump : undefined,
      bumpScale: 0.08,
      color: isTA ? 0xffffff : isLC ? 0xf3d492 : 0x99f6e4,
      roughness: isTA ? 0.88 : isLC ? 0.9 : 0.42,
    }),
  );
  lawn.position.y = -0.55;
  lawn.receiveShadow = true;
  landmarkGroup.add(lawn);

  // Towering Rotating Lighthouse Beacon on East Headland (visible far across sea!)
  const lh = buildLighthouse(
    isTA ? 0xf8fafc : isLC ? 0xfbbf24 : 0x0ea5e9,
    isTA ? 0x1d4ed8 : isLC ? 0x92400e : 0x2dd4bf,
    isTA ? 0xfef08a : isLC ? 0xfde047 : 0x67e8f9,
  );
  lh.group.scale.setScalar(1.8);
  lh.group.position.set(R - 36, 0.2, 70);
  landmarkGroup.add(lh.group);
  pushCol(R - 36, 70, 12.5);

  // --- SEAMLESS DOUBLE RING BOULEVARDS & GRAND PLAZA ---
  const roadMat = isTA
    ? new THREE.MeshStandardMaterial({ map: tex.roadAsphalt, roughness: 0.84 })
    : isLC
      ? new THREE.MeshStandardMaterial({ map: tex.sandstone, roughness: 0.85, color: 0xe6c380 })
      : new THREE.MeshStandardMaterial({ map: tex.marble, roughness: 0.3, color: 0xe0f2fe });

  // Inner Ring Boulevard
  const innerRingRoad = new THREE.Mesh(
    new THREE.RingGeometry(108, 126, 80).rotateX(-Math.PI / 2),
    roadMat,
  );
  innerRingRoad.position.y = 0.56;
  innerRingRoad.receiveShadow = true;
  detailGroup.add(innerRingRoad);

  // Outer Coastal Ring Promenade Road
  const outerRingRoad = new THREE.Mesh(
    new THREE.RingGeometry(210, 232, 88).rotateX(-Math.PI / 2),
    roadMat,
  );
  outerRingRoad.position.y = 0.56;
  outerRingRoad.receiveShadow = true;
  detailGroup.add(outerRingRoad);

  // Inner Grand Circular Plaza
  const plaza = new THREE.Mesh(
    new THREE.CylinderGeometry(28, 30, 0.44, 64),
    new THREE.MeshStandardMaterial({
      map: isTA ? tex.cobble : isLC ? tex.sandstone : tex.marble,
      roughness: 0.6,
      color: isTA ? 0xf8fafc : isLC ? 0xedd39c : 0xcffafe,
    }),
  );
  plaza.position.y = 0.42;
  plaza.receiveShadow = true;
  detailGroup.add(plaza);

  const plazaRim = new THREE.Mesh(
    new THREE.TorusGeometry(28.2, 0.52, 10, 64),
    new THREE.MeshStandardMaterial({ color: isTA ? 0xe2e8f0 : isLC ? 0xd97706 : 0x2dd4bf, roughness: 0.45 }),
  );
  plazaRim.rotation.x = Math.PI / 2;
  plazaRim.position.y = 0.6;
  detailGroup.add(plazaRim);

  // Grand North-South & East-West Boulevards joining plaza, rings, districts & harbor
  const rNS = new THREE.Mesh(new THREE.PlaneGeometry(18.5, R * 1.92).rotateX(-Math.PI / 2), roadMat);
  rNS.position.y = 0.58;
  rNS.receiveShadow = true;
  const rEW = new THREE.Mesh(new THREE.PlaneGeometry(18.5, R * 1.88).rotateX(-Math.PI / 2).rotateY(Math.PI / 2), roadMat);
  rEW.position.y = 0.57;
  rEW.receiveShadow = true;
  detailGroup.add(rNS, rEW);

  // Rounded Harbor Boat Pier extending North into the ocean
  const pier = new THREE.Mesh(
    new THREE.BoxGeometry(18.0, 1.3, 56.0),
    new THREE.MeshStandardMaterial({ map: isTA ? tex.woodPlank : isLC ? tex.sandstone : tex.marble, roughness: 0.8 }),
  );
  pier.position.set(0, 0.14, -(R + 12));
  pier.receiveShadow = true;
  landmarkGroup.add(pier);

  const pierHead = new THREE.Mesh(
    new THREE.CylinderGeometry(14.0, 15.0, 1.35, 32),
    new THREE.MeshStandardMaterial({ map: isTA ? tex.woodPlank : tex.marble, roughness: 0.78 }),
  );
  pierHead.position.set(0, 0.14, -(R + 38));
  landmarkGroup.add(pierHead);

  // Natural perimeter boulders (instanced)
  addRoundedRocks(landmarkGroup, R + 4, 96, isTA ? 0x78716c : isLC ? 0xa16207 : 0x0f766e);

  // Seagulls soaring high across the massive island
  for (let i = 0; i < 12; i++) {
    const g = buildSeagull();
    detailGroup.add(g.group);
    gulls.push({
      group: g.group,
      lWing: g.lWing,
      rWing: g.rWing,
      radius: 65 + Math.random() * 210,
      height: 24 + Math.random() * 22,
      speed: 0.14 + Math.random() * 0.14,
      phase: Math.random() * Math.PI * 2,
    });
  }

  // Plaza Core Interactables: Pet Egg Pedestal & Animated Healing Fountain
  const eggPed = buildEggPedestal(id);
  eggPed.group.position.set(-9.5, 0.55, 6.5);
  detailGroup.add(eggPed.group);
  pushCol(-9.5, 6.5, 2.7);
  interactables.push({
    id: `egg_${id}`,
    island: id,
    kind: 'egg',
    pos: new THREE.Vector3(wx - 9.5, 0.6, wz + 6.5),
    radius: 5.5,
    labelFn: () => `Press [E] to Hatch ${meta.eggName} (₪${meta.eggCost})`,
  });

  const fountain = buildHealingFountain(tex);
  fountain.group.position.set(9.5, 0.55, 6.5);
  detailGroup.add(fountain.group);
  pushCol(9.5, 6.5, 3.8);
  interactables.push({
    id: `fountain_${id}`,
    island: id,
    kind: 'fountain',
    pos: new THREE.Vector3(wx + 9.5, 0.6, wz + 6.5),
    radius: 6.2,
    labelFn: () => 'Press [E] to Heal & Refill Potions (Free)',
  });

  const placeChest = (chestId: number, lx: number, lz: number, rotY = 0) => {
    const ch = buildTreasureChest(tex);
    ch.group.position.set(lx, 0.55, lz);
    ch.group.rotation.y = rotY;
    const isOpened = chestsOpened.includes(chestId);
    if (isOpened) {
      ch.lid.rotation.x = -1.6;
      ch.beacon.visible = false;
    }
    detailGroup.add(ch.group);
    pushCol(lx, lz, 1.4);
    interactables.push({
      id: `chest_${id}_${chestId}`,
      island: id,
      kind: 'chest',
      chestId,
      opened: isOpened,
      pos: new THREE.Vector3(wx + lx, 0.6, wz + lz),
      radius: 4.5,
      chestLid: ch.lid,
      chestBeacon: ch.beacon,
      labelFn: () => (isOpened ? '' : 'Press [E] to Open Treasure Chest'),
    });
  };

  // --- GRAND CIRCULAR BOSS COLOSSEUM (North end of massive map) ---
  const bossLZ = -248;
  const bossAreaR = 28;
  const arenaBase = new THREE.Mesh(
    new THREE.CylinderGeometry(bossAreaR, bossAreaR + 3.2, 0.65, 64),
    new THREE.MeshStandardMaterial({ map: isLC ? tex.sandstone : tex.marble, roughness: 0.45 }),
  );
  arenaBase.position.set(0, 0.36, bossLZ);
  arenaBase.receiveShadow = true;
  detailGroup.add(arenaBase);

  const runeTex = isTA ? tex.bossRuneTelaviv : isLC ? tex.bossRuneLostcity : tex.bossRuneAtlantis;
  const bossRune = new THREE.Mesh(
    new THREE.CircleGeometry(bossAreaR - 2.0, 64).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: runeTex, transparent: true, opacity: 0.9, depthWrite: false }),
  );
  bossRune.position.set(0, 0.72, bossLZ);
  detailGroup.add(bossRune);

  // Curved Marble Pillars ringing the Colosseum
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const px = Math.cos(a) * (bossAreaR - 1.2);
    const pz = bossLZ + Math.sin(a) * (bossAreaR - 1.2);
    if (Math.abs(px) < 6.0) continue; // Keep North/South entrance gates clear
    const col = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 1.2, 11.0, 14),
      new THREE.MeshStandardMaterial({ map: isLC ? tex.sandstone : tex.marble, roughness: 0.45 }),
    );
    col.position.set(px, 5.8, pz);
    col.castShadow = true;
    detailGroup.add(col);

    const braz = buildBrazier();
    braz.group.position.set(px, 0.65, pz);
    braz.group.scale.setScalar(0.92);
    detailGroup.add(braz.group);
    flames.push(braz.flame);
  }

  const bossBadge = makeLevelBadgeSprite(
    `BOSS LV ${meta.bossReqLevel}+`,
    meta.bossName,
    'rgba(127, 29, 29, 0.92)',
    '#fbbf24',
  );
  bossBadge.scale.set(10.5, 3.6, 1);
  bossBadge.position.set(0, 14.5, bossLZ);
  detailGroup.add(bossBadge);

  // --- SQUAD CAMPS WITH LEVEL GATES & STRICT STREET/DISTRICT BOUNDARIES ---
  const [sq1Lvl, sq2Lvl, sq3Lvl] = meta.squadReqLevels;
  const sqAreaR = 18.0;
  const sq1Center = { x: -116, z: -8 };
  const sq2Center = { x: 116, z: -8 };
  const sq3Center = { x: 0, z: 120 };

  const c1 = addCampCircle(detailGroup, tex, sq1Center.x, sq1Center.z, sq1Lvl, isTA ? 'West Market Street' : isLC ? 'West Pyramid District' : 'Coral Vanguard Plaza', flames, sqAreaR);
  const c2 = addCampCircle(detailGroup, tex, sq2Center.x, sq2Center.z, sq2Lvl, isTA ? 'East Promenade District' : isLC ? 'East Colonnade Street' : 'Abyssal Guard Court', flames, sqAreaR);
  const c3 = addCampCircle(detailGroup, tex, sq3Center.x, sq3Center.z, sq3Lvl, isTA ? 'South Blvd Plaza' : isLC ? 'South Bazaar Square' : 'Temple Phalanx Ring', flames, sqAreaR);

  // --- BIOME LANDMARKS & EXPANSIVE DISTRICTS ---
  if (isTA) {
    const bldgs: Array<[number, number, number, 0 | 1 | 2, 'awningOrange' | 'awningBlue' | 'awningGreen' | 'awningGold', number]> = [
      // Inner district ring
      [-62, -62, 0.7, 0, 'awningOrange', 18.0],
      [62, -62, -0.7, 1, 'awningBlue', 16.5],
      [-62, 62, 2.4, 2, 'awningGreen', 15.5],
      [62, 62, -2.4, 0, 'awningGold', 19.0],
      // Mid boulevard neighborhoods
      [-152, -72, 1.0, 1, 'awningBlue', 21.0],
      [152, -72, -1.0, 2, 'awningOrange', 18.5],
      [-152, 72, 2.0, 0, 'awningGold', 17.0],
      [152, 72, -2.0, 1, 'awningGreen', 20.0],
      [-74, -158, 0.3, 2, 'awningOrange', 22.0],
      [74, -158, -0.3, 0, 'awningBlue', 19.5],
      [-74, 158, 2.8, 1, 'awningGreen', 18.5],
      [74, 158, -2.8, 2, 'awningGold', 21.5],
      // Outer coastal skyline (landmark silhouettes)
      [-248, -98, 1.2, 0, 'awningOrange', 24.0],
      [248, -98, -1.2, 1, 'awningBlue', 23.0],
      [-248, 98, 1.8, 2, 'awningGreen', 22.0],
      [248, 98, -1.8, 0, 'awningGold', 25.0],
    ];
    bldgs.forEach(([x, z, rot, v, awn, h]) => {
      const b = buildBauhausBuilding(tex, v, awn, h);
      b.scale.setScalar(1.32);
      b.position.set(x, 0.45, z);
      b.rotation.y = rot;
      (Math.hypot(x, z) > 190 ? landmarkGroup : detailGroup).add(b);
      pushCol(x, z, 8.2);
    });

    const stalls: Array<[number, number, 'awningOrange' | 'awningBlue' | 'awningGreen' | 'awningGold']> = [
      [-36, -36, 'awningOrange'],
      [36, -36, 'awningBlue'],
      [-36, 40, 'awningGreen'],
      [36, 40, 'awningGold'],
      [-148, -22, 'awningOrange'],
      [-148, 22, 'awningBlue'],
      [148, -22, 'awningGreen'],
      [148, 22, 'awningGold'],
    ];
    stalls.forEach(([x, z, awn]) => {
      const st = buildMarketStall(tex, awn);
      st.position.set(x, 0.55, z);
      detailGroup.add(st);
      pushCol(x, z, 3.0);
    });

    [
      [-44, -22, 0xea580c],
      [44, -22, 0x2563eb],
      [-44, 24, 0x16a34a],
      [44, 24, 0xeab308],
      [-86, -24, 0xea580c],
      [86, -24, 0x2563eb],
    ].forEach(([x, z, col]) => {
      const tb = buildCafeTable(col);
      tb.position.set(x, 0.55, z);
      detailGroup.add(tb);
      pushCol(x, z, 1.5);
    });

    // Israeli Flags circling the Grand Plaza & Ring
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.4;
      const fx = Math.cos(a) * 38;
      const fz = Math.sin(a) * 38;
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.16, 13.5, 10),
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.8, roughness: 0.25 }),
      );
      pole.position.set(fx, 6.7, fz);
      const flGeo = new THREE.PlaneGeometry(4.8, 2.9, 8, 4);
      flGeo.translate(2.4, 0, 0);
      const fl = new THREE.Mesh(
        flGeo,
        new THREE.MeshStandardMaterial({ map: tex.flagIsrael, side: THREE.DoubleSide, roughness: 0.65 }),
      );
      fl.position.set(fx, 11.8, fz);
      detailGroup.add(pole, fl);
      flags.push(fl);
    }

    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const rr = i % 2 === 0 ? 104 : 206;
      const lamp = buildStreetLamp();
      lamp.position.set(Math.cos(a) * rr, 0.55, Math.sin(a) * rr);
      lamp.rotation.y = -a + Math.PI;
      detailGroup.add(lamp);
    }

    // Lush LOD Palm Groves across the entire huge island
    for (let i = 0; i < 44; i++) {
      const a = (i / 44) * Math.PI * 2;
      const rr = i % 3 === 0 ? 142 : i % 3 === 1 ? 185 : 265;
      const px = Math.cos(a) * rr;
      const pz = Math.sin(a) * rr;
      if (Math.abs(px) < 34 && pz < -190) continue;
      if (Math.hypot(px - sq1Center.x, pz - sq1Center.z) < 28) continue;
      if (Math.hypot(px - sq2Center.x, pz - sq2Center.z) < 28) continue;
      if (Math.hypot(px - sq3Center.x, pz - sq3Center.z) < 28) continue;
      const { lod, fronds: fr } = buildPalmTreeLOD(10.5 + (i % 5) * 1.8);
      lod.position.set(px, 0.5, pz);
      lod.rotation.y = a;
      detailGroup.add(lod);
      fronds.push(fr);
      lods.push(lod);
      pushCol(px, pz, 1.0);
    }

    addRoundedBushes(
      detailGroup,
      [
        [-34, -8], [34, -8], [-34, 8], [34, 8],
        [-78, -26], [78, -26], [-78, 26], [78, 26],
        [-138, -42], [138, -42], [-138, 42], [138, 42],
        [-42, -138], [42, -138], [-42, 138], [42, 138],
      ],
      0x22c55e,
      0x15803d,
    );

    placeChest(1, -245, -18, Math.PI / 2);
    placeChest(2, 245, -18, -Math.PI / 2);
    placeChest(3, 0, 262, Math.PI);
  } else if (isLC) {
    // Massive Stepped Sandstone Pyramids as distant landmark silhouettes!
    [
      [-148, -142, 2.5],
      [148, -142, 2.3],
      [-182, 152, 2.1],
      [182, 152, 2.2],
      [-262, 0, 1.8],
      [262, 0, 1.8],
    ].forEach(([x, z, s]) => {
      const p = buildSteppedPyramid(tex, s);
      p.position.set(x, 0.4, z);
      landmarkGroup.add(p);
      pushCol(x, z, 10.0 * s);
    });

    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + 0.25;
      const rr = i % 2 === 0 ? 74 : 184;
      const ox = Math.cos(a) * rr;
      const oz = Math.sin(a) * rr;
      if (Math.abs(ox) < 28 && oz < -140) continue;
      const ob = buildObelisk(tex);
      ob.scale.setScalar(1.35);
      ob.position.set(ox, 0.45, oz);
      detailGroup.add(ob);
      pushCol(ox, oz, 2.5);
    }

    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * Math.PI * 2;
      const rr = i % 2 === 0 ? 150 : 255;
      const px = Math.cos(a) * rr;
      const pz = Math.sin(a) * rr;
      if (Math.abs(px) < 34 && pz < -190) continue;
      const { lod, fronds: fr } = buildPalmTreeLOD(11.0 + (i % 4) * 1.8);
      lod.position.set(px, 0.5, pz);
      detailGroup.add(lod);
      fronds.push(fr);
      lods.push(lod);
      pushCol(px, pz, 1.0);
    }

    const tents: Array<[number, number, 'awningGold' | 'awningOrange']> = [
      [-36, -36, 'awningGold'],
      [36, -36, 'awningOrange'],
      [-36, 40, 'awningOrange'],
      [36, 40, 'awningGold'],
      [-148, -22, 'awningGold'],
      [148, -22, 'awningOrange'],
    ];
    tents.forEach(([x, z, awn]) => {
      const st = buildMarketStall(tex, awn);
      st.position.set(x, 0.55, z);
      detailGroup.add(st);
      pushCol(x, z, 3.0);
    });

    placeChest(1, -245, 10, Math.PI / 2);
    placeChest(2, 245, 10, -Math.PI / 2);
    placeChest(3, 0, 262, Math.PI);
  } else {
    // Atlantis: Colossal Glowing Crystal Spires (landmarks) + Coral Reefs + Marble Arches
    [
      [-168, -148],
      [168, -148],
      [-186, 150],
      [186, 150],
      [-264, -20],
      [264, -20],
    ].forEach(([sx, sz]) => {
      const spire = new THREE.Mesh(
        new THREE.ConeGeometry(8.5, 48, 8),
        new THREE.MeshStandardMaterial({
          color: 0x2dd4bf,
          emissive: 0x0891b2,
          emissiveIntensity: 0.72,
          roughness: 0.14,
          metalness: 0.38,
        }),
      );
      spire.position.set(sx, 23, sz);
      landmarkGroup.add(spire);
      pushCol(sx, sz, 7.8);
    });

    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const rr = i % 2 === 0 ? 78 : 176;
      const arch = buildAtlanteanArch(tex);
      arch.scale.setScalar(1.3);
      arch.position.set(Math.cos(a) * rr, 0.5, Math.sin(a) * rr);
      arch.rotation.y = -a + Math.PI / 2;
      detailGroup.add(arch);
    }

    const coralPairs: Array<[number, number, number, number]> = [
      [-190, -56, 0xf43f5e, 0xfda4af],
      [190, -56, 0x06b6d4, 0x67e8f9],
      [-204, 68, 0xa855f7, 0xd8b4fe],
      [204, 68, 0xf97316, 0xfdba74],
      [-92, 235, 0x14b8a6, 0x5eead4],
      [92, 235, 0xec4899, 0xf9a8d4],
      [-260, 110, 0x06b6d4, 0x67e8f9],
      [260, 110, 0xf43f5e, 0xfda4af],
    ];
    coralPairs.forEach(([cx, cz, c1, c2]) => {
      const coral = buildCoralCluster(c1, c2);
      coral.position.set(cx, 0.45, cz);
      coral.scale.setScalar(2.1);
      detailGroup.add(coral);
      pushCol(cx, cz, 3.2);
    });

    placeChest(1, -245, -18, Math.PI / 2);
    placeChest(2, 245, -18, -Math.PI / 2);
    placeChest(3, 0, 262, Math.PI);
  }

  // Build level-scaled enemy squad definitions (strictly tethered inside their street/area!)
  const mult = isTA ? 1.0 : isLC ? 2.4 : 4.8;
  const squads: SquadSpawn[] = [
    {
      squadId: 1,
      name: isTA ? 'West Market Street' : isLC ? 'West Pyramid District' : 'Coral Vanguard Plaza',
      reqLevel: sq1Lvl,
      center: new THREE.Vector3(wx + sq1Center.x, 0.6, wz + sq1Center.z),
      areaRadius: sqAreaR,
      ringMat: c1.ringMat,
      badge: c1.badge,
      members: [
        { role: 'bruiser', name: isTA ? 'Goblin Bruiser' : isLC ? 'Sand Golem' : 'Reef Brute', ox: -4.2, oz: -3.2, maxHp: Math.round(135 * mult), dmg: Math.round(16 * mult), reward: Math.round(70 * mult), xp: Math.round(68 * mult) },
        { role: 'scout', name: isTA ? 'Goblin Scout' : isLC ? 'Dune Raider' : 'Triton Lancer', ox: 4.0, oz: 2.6, maxHp: Math.round(85 * mult), dmg: Math.round(12 * mult), reward: Math.round(50 * mult), xp: Math.round(54 * mult) },
        { role: 'mage', name: isTA ? 'Goblin Slinger' : isLC ? 'Solar Acolyte' : 'Pearl Mage', ox: -4.4, oz: 4.2, maxHp: Math.round(82 * mult), dmg: Math.round(14 * mult), reward: Math.round(58 * mult), xp: Math.round(60 * mult) },
        { role: 'banner', name: isTA ? 'Raider Standard' : isLC ? 'Tomb Herald' : 'Tide Bearer', ox: 4.4, oz: -3.6, maxHp: Math.round(115 * mult), dmg: Math.round(13 * mult), reward: Math.round(65 * mult), xp: Math.round(64 * mult) },
      ],
    },
    {
      squadId: 2,
      name: isTA ? 'East Promenade District' : isLC ? 'East Colonnade Street' : 'Abyssal Guard Court',
      reqLevel: sq2Lvl,
      center: new THREE.Vector3(wx + sq2Center.x, 0.6, wz + sq2Center.z),
      areaRadius: sqAreaR,
      ringMat: c2.ringMat,
      badge: c2.badge,
      members: [
        { role: 'bruiser', name: isTA ? 'Goblin Enforcer' : isLC ? 'Sun Sentinel' : 'Deep Juggernaut', ox: 4.2, oz: -2.8, maxHp: Math.round(280 * mult), dmg: Math.round(24 * mult), reward: Math.round(135 * mult), xp: Math.round(125 * mult) },
        { role: 'scout', name: isTA ? 'Goblin Stalker' : isLC ? 'Scarab Blade' : 'Current Stalker', ox: -3.8, oz: 2.8, maxHp: Math.round(180 * mult), dmg: Math.round(18 * mult), reward: Math.round(98 * mult), xp: Math.round(98 * mult) },
        { role: 'scout', name: isTA ? 'Goblin Knife' : isLC ? 'Oasis Bandit' : 'Kelp Blade', ox: 3.4, oz: 4.2, maxHp: Math.round(170 * mult), dmg: Math.round(18 * mult), reward: Math.round(95 * mult), xp: Math.round(94 * mult) },
        { role: 'mage', name: isTA ? 'Goblin Hexer' : isLC ? 'Mirage Mage' : 'Abyssal Oracle', ox: -4.2, oz: -3.6, maxHp: Math.round(175 * mult), dmg: Math.round(22 * mult), reward: Math.round(112 * mult), xp: Math.round(110 * mult) },
      ],
    },
    {
      squadId: 3,
      name: isTA ? 'South Blvd Plaza' : isLC ? 'South Bazaar Square' : 'Temple Phalanx Ring',
      reqLevel: sq3Lvl,
      center: new THREE.Vector3(wx + sq3Center.x, 0.6, wz + sq3Center.z),
      areaRadius: sqAreaR,
      ringMat: c3.ringMat,
      badge: c3.badge,
      members: [
        { role: 'bruiser', name: isTA ? 'Harbor Brute' : isLC ? 'Obelisk Brute' : 'Citadel Warden', ox: -4.4, oz: 2.4, maxHp: Math.round(520 * mult), dmg: Math.round(32 * mult), reward: Math.round(240 * mult), xp: Math.round(220 * mult) },
        { role: 'banner', name: isTA ? 'Pack Captain' : isLC ? 'Dune Captain' : 'Royal Herald', ox: 4.4, oz: 2.4, maxHp: Math.round(380 * mult), dmg: Math.round(26 * mult), reward: Math.round(190 * mult), xp: Math.round(185 * mult) },
        { role: 'scout', name: isTA ? 'Street Goblin' : isLC ? 'Jackal Scout' : 'Siren Guard', ox: -3.0, oz: -4.0, maxHp: Math.round(310 * mult), dmg: Math.round(25 * mult), reward: Math.round(175 * mult), xp: Math.round(168 * mult) },
        { role: 'mage', name: isTA ? 'Flame Goblin' : isLC ? 'Sand Sorcerer' : 'Tempest Weaver', ox: 3.2, oz: -4.2, maxHp: Math.round(320 * mult), dmg: Math.round(29 * mult), reward: Math.round(185 * mult), xp: Math.round(175 * mult) },
      ],
    },
  ];

  const boss: BossSpawn = {
    name: meta.bossName,
    title: meta.bossTitle,
    reqLevel: meta.bossReqLevel,
    pos: new THREE.Vector3(wx, 0.6, wz + bossLZ),
    areaRadius: bossAreaR - 3.0,
    maxHp: Math.round(1350 * mult),
    dmg: Math.round(44 * mult),
    reward: Math.round(780 * mult),
    xp: Math.round(580 * mult),
    runeMesh: bossRune,
    badge: bossBadge,
  };

  return {
    id,
    worldX: wx,
    worldZ: wz,
    playableRadius: R,
    root,
    landmarkGroup,
    detailGroup,
    colliders,
    interactables,
    squads,
    boss,
    spawnPoint: new THREE.Vector3(wx, 0.6, wz + 22),
    flags,
    fronds,
    lods,
    gulls,
    flames,
    lighthouseBeam: lh.beamGroup,
    eggMesh: eggPed.egg,
    eggRing: eggPed.ring,
    fountainCrystal: fountain.crystal,
    fountainDroplets: fountain.droplets,
    ambientColors,
  };
}

export function buildArchipelago(
  tex: TexturePack,
  chestsOpenedByIsland: Record<IslandId, number[]>,
): ArchipelagoBuildResult {
  const root = new THREE.Group();
  const sectors = {} as Record<IslandId, IslandSector>;

  for (const id of ISLAND_ORDER) {
    const sector = buildOneIsland(id, tex, chestsOpenedByIsland[id] || []);
    sectors[id] = sector;
    root.add(sector.root);
  }

  // Shipping Lane Buoys guiding players driving their boat across the open sea!
  const buoys: ArchipelagoBuildResult['buoys'] = [];
  const laneLinks: Array<[IslandId, IslandId, number]> = [
    ['telaviv', 'lostcity', 0xfbbf24],
    ['telaviv', 'atlantis', 0x2dd4bf],
    ['lostcity', 'atlantis', 0x38bdf8],
  ];
  for (const [aId, bId, col] of laneLinks) {
    const a = ISLAND_META[aId];
    const b = ISLAND_META[bId];
    const count = 8;
    for (let i = 1; i < count; i++) {
      const t = i / count;
      const bx = THREE.MathUtils.lerp(a.worldX, b.worldX, t);
      const bz = THREE.MathUtils.lerp(a.worldZ, b.worldZ, t);
      if (Math.hypot(bx - a.worldX, bz - a.worldZ) < a.islandRadius + 40) continue;
      if (Math.hypot(bx - b.worldX, bz - b.worldZ) < b.islandRadius + 40) continue;
      const buoy = buildSeaBuoy(col);
      buoy.scale.setScalar(1.65);
      buoy.position.set(bx, -0.5, bz);
      root.add(buoy);
      buoys.push({ group: buoy, baseY: -0.5, phase: i * 1.1 + bx * 0.02 });
    }
  }

  // High billowing cloud rings above the massive archipelago
  const clouds: ArchipelagoBuildResult['clouds'] = [];
  const cMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.78 });
  for (let i = 0; i < 22; i++) {
    const cg = new THREE.Group();
    const puffs = 3 + (i % 3);
    for (let p = 0; p < puffs; p++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(14 + Math.random() * 10, 10, 8), cMat);
      puff.scale.set(1.5, 0.52, 1.0);
      puff.position.set((p - puffs / 2) * 16, (Math.random() - 0.5) * 4, (Math.random() - 0.5) * 8);
      cg.add(puff);
    }
    const radius = 320 + Math.random() * 980;
    const angle = (i / 22) * Math.PI * 2;
    const height = 110 + Math.random() * 48;
    cg.position.set(Math.cos(angle) * radius, height, Math.sin(angle) * radius - 450);
    root.add(cg);
    clouds.push({ group: cg, speed: 0.005 + Math.random() * 0.007, radius, angle, height });
  }

  return { root, sectors, buoys, clouds };
}
