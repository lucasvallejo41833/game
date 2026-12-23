import * as THREE from 'three';
import type { TexturePack } from './textures';
import type { IslandId, PetKind } from './types';

export interface CharacterRig {
  root: THREE.Group;
  body: THREE.Group;
  lLeg: THREE.Group;
  rLeg: THREE.Group;
  lArm: THREE.Group;
  rArm: THREE.Group;
  head: THREE.Group;
  cape?: THREE.Mesh;
  swordGroup: THREE.Group;
  swordBladeMat?: THREE.MeshStandardMaterial;
  kippahMesh?: THREE.Mesh;
  shieldGroup?: THREE.Group;
  tunicMat?: THREE.MeshStandardMaterial;
  bannerCloth?: THREE.Mesh;
  floatingHalo?: THREE.Group;
  hitMats: THREE.MeshStandardMaterial[];
  shadowBlob: THREE.Mesh;
}

export type EnemyRole = 'scout' | 'bruiser' | 'mage' | 'banner';

export interface PetRig {
  root: THREE.Group;
  lWing?: THREE.Object3D;
  rWing?: THREE.Object3D;
  tail?: THREE.Object3D;
  ring?: THREE.Object3D;
}

export interface PlayerBoatRig {
  root: THREE.Group;
  hullTilt: THREE.Group;
  sail: THREE.Mesh;
  wheel: THREE.Group;
  flag: THREE.Mesh;
}

function makeContactShadow(tex: TexturePack, radius = 1.15): THREE.Mesh {
  const m = new THREE.Mesh(
    new THREE.CircleGeometry(radius, 24).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({
      map: tex.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.68,
    }),
  );
  m.position.y = 0.03;
  return m;
}

/** Crisp canvas sprite badge for camp level tags & boss signs */
export function makeLevelBadgeSprite(text: string, subText: string, bgColor: string, borderColor: string): THREE.Sprite {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 96;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bgColor;
  ctx.beginPath();
  ctx.roundRect(6, 6, 244, 84, 24);
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = borderColor;
  ctx.stroke();
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(text, 128, 48);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '600 20px system-ui, sans-serif';
  ctx.fillText(subText, 128, 76);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(5.4, 2.0, 1);
  return sp;
}

// Smooth tapered Crusader blade shape (ExtrudeGeometry)
function makeBladeGeo(length: number, width: number): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-width * 0.5, 0);
  shape.lineTo(width * 0.5, 0);
  shape.lineTo(width * 0.38, length * 0.78);
  shape.quadraticCurveTo(0, length * 1.05, 0, length);
  shape.quadraticCurveTo(0, length * 1.05, -width * 0.38, length * 0.78);
  shape.closePath();
  return new THREE.ExtrudeGeometry(shape, {
    depth: 0.06,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.02,
    bevelSegments: 2,
  });
}

// Smooth rounded player hero rig (zero boxy primitives!)
export function buildPlayerRig(tex: TexturePack): CharacterRig {
  const root = new THREE.Group();
  const shadowBlob = makeContactShadow(tex, 1.15);
  root.add(shadowBlob);

  const body = new THREE.Group();
  root.add(body);

  const hitMats: THREE.MeshStandardMaterial[] = [];
  const reg = <T extends THREE.MeshStandardMaterial>(m: T): T => {
    hitMats.push(m);
    return m;
  };

  const skinMat = reg(new THREE.MeshStandardMaterial({ color: 0xf4c29a, roughness: 0.58, metalness: 0.0 }));
  const tunicMat = reg(new THREE.MeshStandardMaterial({ color: 0x5b21b6, roughness: 0.42, metalness: 0.22 }));
  const pantsMat = reg(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.72, metalness: 0.08 }));
  const bootMat = reg(new THREE.MeshStandardMaterial({ color: 0x452715, roughness: 0.8, metalness: 0.1 }));
  const goldMat = reg(new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.2, metalness: 0.92 }));
  const steelMat = reg(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.18, metalness: 0.92 }));
  const kippahMat = reg(new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.45, metalness: 0.08 }));
  const capeMat = reg(new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.68, side: THREE.DoubleSide }));

  // Rounded capsule legs & cuffed leather boots
  const makeLeg = (x: number) => {
    const leg = new THREE.Group();
    leg.position.set(x, 0.96, 0);
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.36, 6, 12), pantsMat);
    thigh.position.y = -0.26;
    thigh.castShadow = true;
    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.32, 6, 12), bootMat);
    shin.position.y = -0.66;
    shin.castShadow = true;
    const foot = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), bootMat);
    foot.scale.set(0.95, 0.62, 1.45);
    foot.position.set(0, -0.84, 0.09);
    foot.castShadow = true;
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.032, 8, 18), goldMat);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.y = -0.48;
    leg.add(thigh, shin, foot, cuff);
    return leg;
  };
  const lLeg = makeLeg(-0.24);
  const rLeg = makeLeg(0.24);
  body.add(lLeg, rLeg);

  // Sculpted tapered torso via LatheGeometry (seamless chest-to-waist curve!)
  const torsoPts = [
    new THREE.Vector2(0.0, -0.58),
    new THREE.Vector2(0.42, -0.54),
    new THREE.Vector2(0.39, -0.1),
    new THREE.Vector2(0.52, 0.42),
    new THREE.Vector2(0.42, 0.62),
    new THREE.Vector2(0.2, 0.68),
    new THREE.Vector2(0.0, 0.68),
  ];
  const torso = new THREE.Mesh(new THREE.LatheGeometry(torsoPts, 20), tunicMat);
  torso.scale.set(1.06, 1.0, 0.72);
  torso.position.y = 1.48;
  torso.castShadow = true;
  torso.receiveShadow = true;
  body.add(torso);

  // Rounded steel cuirass bib & golden belt ring
  const chestPlate = new THREE.Mesh(
    new THREE.SphereGeometry(0.46, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.6),
    steelMat,
  );
  chestPlate.scale.set(1.04, 1.15, 0.78);
  chestPlate.position.set(0, 1.62, 0.04);
  chestPlate.castShadow = true;
  body.add(chestPlate);

  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.068, 10, 24), bootMat);
  belt.rotation.x = Math.PI / 2;
  belt.scale.set(1.04, 0.78, 1);
  belt.position.y = 1.08;
  body.add(belt);

  const buckle = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.08, 16), goldMat);
  buckle.rotation.x = Math.PI / 2;
  buckle.position.set(0, 1.08, 0.34);
  body.add(buckle);

  // Layered round shoulder pauldrons
  for (const dir of [-1, 1]) {
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.29, 14, 12), goldMat);
    p.position.set(dir * 0.56, 1.92, 0);
    p.scale.set(1.08, 0.82, 0.96);
    p.castShadow = true;
    const pRim = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.035, 8, 18), steelMat);
    pRim.position.set(dir * 0.56, 1.84, 0);
    pRim.rotation.x = Math.PI / 2;
    pRim.rotation.y = dir * 0.28;
    body.add(p, pRim);
  }

  // Flowing curved Hero Cape
  const capeGeo = new THREE.PlaneGeometry(0.95, 1.6, 8, 8);
  capeGeo.translate(0, -0.8, 0);
  const cape = new THREE.Mesh(capeGeo, capeMat);
  cape.position.set(0, 1.98, -0.3);
  cape.rotation.x = 0.24;
  cape.castShadow = true;
  body.add(cape);

  // Rounded Head & Sculpted Features
  const head = new THREE.Group();
  head.position.y = 2.15;
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.19, 0.24, 14), skinMat);
  neck.position.y = 0.08;
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.41, 20, 16), skinMat);
  skull.scale.set(0.98, 1.04, 1.0);
  skull.position.y = 0.48;
  skull.castShadow = true;
  head.add(neck, skull);

  // Rounded hair cap
  const hairMat = reg(new THREE.MeshStandardMaterial({ color: 0x2b1b11, roughness: 0.88 }));
  const hairBack = new THREE.Mesh(
    new THREE.SphereGeometry(0.425, 18, 14, Math.PI * 0.5, Math.PI * 1.0, 0, Math.PI * 0.72),
    hairMat,
  );
  hairBack.rotation.y = -Math.PI * 0.5;
  hairBack.position.set(0, 0.49, -0.02);
  head.add(hairBack);

  // Eyes & rounded nose
  const eyeWhite = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
  for (const dir of [-1, 1]) {
    const ew = new THREE.Mesh(new THREE.SphereGeometry(0.072, 10, 8), eyeWhite);
    ew.scale.set(1, 0.92, 0.45);
    ew.position.set(dir * 0.145, 0.5, 0.36);
    const ep = new THREE.Mesh(new THREE.SphereGeometry(0.044, 8, 8), pupilMat);
    ep.position.set(dir * 0.145, 0.49, 0.388);
    const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.02, 0.11, 4, 6), hairMat);
    brow.rotation.z = Math.PI / 2 + dir * -0.14;
    brow.position.set(dir * 0.15, 0.6, 0.37);
    head.add(ew, ep, brow);
  }
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), skinMat);
  nose.scale.set(0.85, 1.0, 1.2);
  nose.position.set(0, 0.42, 0.41);
  head.add(nose);

  // Domed Kippah with golden rim
  const kippahMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.32, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.45),
    kippahMat,
  );
  kippahMesh.position.set(0, 0.69, -0.04);
  kippahMesh.rotation.x = -0.18;
  kippahMesh.castShadow = true;
  const kippahRim = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.022, 8, 24), goldMat);
  kippahRim.rotation.x = Math.PI / 2;
  kippahRim.position.set(0, 0.04, 0);
  kippahMesh.add(kippahRim);
  head.add(kippahMesh);
  body.add(head);

  // Rounded Arms & Kite Shield
  const lArm = new THREE.Group();
  lArm.position.set(-0.62, 1.88, 0);
  const lSleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.38, 6, 12), tunicMat);
  lSleeve.position.y = -0.24;
  lSleeve.castShadow = true;
  const lHand = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 10), steelMat);
  lHand.position.y = -0.62;
  lArm.add(lSleeve, lHand);

  // Arched Rounded Kite Shield
  const shieldGroup = new THREE.Group();
  shieldGroup.position.set(-0.18, -0.52, 0.2);
  shieldGroup.rotation.y = -Math.PI / 2.2;
  const shieldShape = new THREE.Shape();
  shieldShape.moveTo(0, 0.56);
  shieldShape.quadraticCurveTo(0.45, 0.52, 0.46, 0.14);
  shieldShape.quadraticCurveTo(0.42, -0.34, 0, -0.62);
  shieldShape.quadraticCurveTo(-0.42, -0.34, -0.46, 0.14);
  shieldShape.quadraticCurveTo(-0.45, 0.52, 0, 0.56);
  const shieldGeo = new THREE.ExtrudeGeometry(shieldShape, { depth: 0.08, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2 });
  const shieldRim = new THREE.Mesh(shieldGeo, goldMat);
  shieldRim.castShadow = true;
  const shieldFace = new THREE.Mesh(
    new THREE.CircleGeometry(0.4, 24),
    new THREE.MeshStandardMaterial({ map: tex.shieldEmblem, roughness: 0.3, metalness: 0.35 }),
  );
  shieldFace.position.set(0, 0.04, 0.11);
  shieldGroup.add(shieldRim, shieldFace);
  lArm.add(shieldGroup);
  body.add(lArm);

  const rArm = new THREE.Group();
  rArm.position.set(0.62, 1.88, 0);
  const rSleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.38, 6, 12), tunicMat);
  rSleeve.position.y = -0.24;
  rSleeve.castShadow = true;
  const rHand = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 10), steelMat);
  rHand.position.y = -0.62;
  rArm.add(rSleeve, rHand);

  // Curved Tapered Crusader Sword
  const swordGroup = new THREE.Group();
  swordGroup.position.set(0, -0.68, 0.18);
  swordGroup.rotation.x = Math.PI / 2.1;

  const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 10), goldMat);
  pommel.position.y = -0.26;
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.056, 0.42, 12), bootMat);
  grip.position.y = -0.05;
  const guard = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.48, 6, 10), goldMat);
  guard.rotation.z = Math.PI / 2;
  guard.position.y = 0.17;
  guard.castShadow = true;

  const swordBladeMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.14,
    metalness: 0.94,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.4,
  });
  const blade = new THREE.Mesh(makeBladeGeo(1.98, 0.24), swordBladeMat);
  blade.position.set(0, 0.18, -0.03);
  blade.castShadow = true;
  swordGroup.add(pommel, grip, guard, blade);
  rArm.add(swordGroup);
  body.add(rArm);

  return {
    root,
    body,
    lLeg,
    rLeg,
    lArm,
    rArm,
    head,
    cape,
    swordGroup,
    swordBladeMat,
    kippahMesh,
    shieldGroup,
    tunicMat,
    hitMats,
    shadowBlob,
  };
}

// Smooth Rounded Enemy Archetypes
export function buildEnemyRig(tex: TexturePack, island: IslandId, role: EnemyRole): CharacterRig {
  const root = new THREE.Group();
  const shadowBlob = makeContactShadow(tex, role === 'bruiser' ? 1.4 : 0.98);
  root.add(shadowBlob);

  const body = new THREE.Group();
  root.add(body);

  const hitMats: THREE.MeshStandardMaterial[] = [];
  const reg = (m: THREE.MeshStandardMaterial) => {
    hitMats.push(m);
    return m;
  };

  const palette =
    island === 'telaviv'
      ? {
          skin: 0x4ade80,
          armor: role === 'bruiser' ? 0x7f1d1d : role === 'mage' ? 0x312e81 : role === 'banner' ? 0x9a3412 : 0x334155,
          trim: 0xf59e0b,
          glow: role === 'mage' ? 0xc084fc : 0xef4444,
        }
      : island === 'lostcity'
        ? {
            skin: role === 'mage' ? 0xe7d3ad : 0xd4a359,
            armor: role === 'bruiser' ? 0x78350f : role === 'mage' ? 0x0f766e : 0xb45309,
            trim: 0xfde047,
            glow: role === 'mage' ? 0x38bdf8 : 0xf59e0b,
          }
        : {
            skin: 0x38bdf8,
            armor: role === 'bruiser' ? 0x1e3a8a : role === 'mage' ? 0x581c87 : 0x0f766e,
            trim: 0x67e8f9,
            glow: role === 'mage' ? 0xf472b6 : 0x2dd4bf,
          };

  const skinMat = reg(new THREE.MeshStandardMaterial({ color: palette.skin, roughness: 0.65, metalness: 0.05 }));
  const armorMat = reg(new THREE.MeshStandardMaterial({ color: palette.armor, roughness: 0.44, metalness: 0.38 }));
  const trimMat = reg(new THREE.MeshStandardMaterial({ color: palette.trim, roughness: 0.22, metalness: 0.88 }));
  const darkMat = reg(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.82 }));
  const glowMat = reg(new THREE.MeshStandardMaterial({ color: palette.glow, emissive: palette.glow, emissiveIntensity: 1.0, roughness: 0.2 }));

  const scale = role === 'bruiser' ? 1.3 : role === 'scout' ? 0.94 : role === 'banner' ? 1.08 : 1.02;
  body.scale.setScalar(scale);

  const makeLeg = (x: number) => {
    const leg = new THREE.Group();
    leg.position.set(x, 0.86, 0);
    const l = new THREE.Mesh(new THREE.CapsuleGeometry(0.145, 0.48, 5, 10), darkMat);
    l.position.y = -0.36;
    l.castShadow = true;
    const foot = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), armorMat);
    foot.scale.set(0.95, 0.65, 1.35);
    foot.position.set(0, -0.74, 0.06);
    leg.add(l, foot);
    return leg;
  };
  const lLeg = makeLeg(-0.22);
  const rLeg = makeLeg(0.22);
  body.add(lLeg, rLeg);

  // Rounded capsule torso
  const tr = role === 'bruiser' ? 0.56 : role === 'mage' ? 0.38 : 0.44;
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(tr, role === 'mage' ? 0.72 : 0.48, 8, 16), armorMat);
  torso.scale.set(1.02, 1, 0.82);
  torso.position.y = role === 'mage' ? 1.32 : 1.38;
  torso.castShadow = true;
  body.add(torso);

  const belt = new THREE.Mesh(new THREE.TorusGeometry(tr * 0.96, 0.065, 8, 20), trimMat);
  belt.rotation.x = Math.PI / 2;
  belt.scale.set(1, 0.82, 1);
  belt.position.y = 0.98;
  body.add(belt);

  if (role === 'bruiser') {
    for (const dir of [-1, 1]) {
      const sp = new THREE.Mesh(new THREE.SphereGeometry(0.36, 12, 10), armorMat);
      sp.position.set(dir * 0.7, 1.82, 0);
      sp.castShadow = true;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.42, 8), trimMat);
      spike.position.set(dir * 0.82, 2.15, 0);
      spike.rotation.z = dir * -0.38;
      body.add(sp, spike);
    }
  }

  // Round Head
  const head = new THREE.Group();
  head.position.y = 1.94;
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.36, 16, 14), skinMat);
  skull.position.y = 0.42;
  skull.castShadow = true;
  head.add(skull);

  if (island === 'telaviv') {
    for (const dir of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.42, 8), skinMat);
      ear.position.set(dir * 0.44, 0.42, 0);
      ear.rotation.z = dir * -1.25;
      head.add(ear);
    }
  } else if (island === 'atlantis') {
    const fin = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.56, 8), trimMat);
    fin.position.set(0, 0.86, -0.06);
    fin.rotation.x = -0.3;
    head.add(fin);
  } else {
    const wrap = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.1, 8, 18), trimMat);
    wrap.rotation.x = Math.PI / 2;
    wrap.position.y = 0.58;
    head.add(wrap);
  }

  for (const dir of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), glowMat);
    e.position.set(dir * 0.14, 0.43, 0.32);
    head.add(e);
  }

  if (role === 'mage') {
    const hood = new THREE.Mesh(new THREE.ConeGeometry(0.5, 0.82, 12), armorMat);
    hood.position.set(0, 0.85, -0.05);
    hood.rotation.x = -0.18;
    head.add(hood);
  } else if (role === 'bruiser') {
    const helm = new THREE.Mesh(new THREE.SphereGeometry(0.4, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), trimMat);
    helm.position.set(0, 0.46, 0);
    head.add(helm);
    for (const dir of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.48, 8), darkMat);
      horn.position.set(dir * 0.42, 0.84, 0.04);
      horn.rotation.z = dir * -0.6;
      head.add(horn);
    }
  }
  body.add(head);

  const lArm = new THREE.Group();
  lArm.position.set(-(tr + 0.14), 1.72, 0);
  const lMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.125, 0.48, 5, 10), skinMat);
  lMesh.position.y = -0.3;
  lMesh.castShadow = true;
  lArm.add(lMesh);
  body.add(lArm);

  const rArm = new THREE.Group();
  rArm.position.set(tr + 0.14, 1.72, 0);
  const rMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.125, 0.48, 5, 10), skinMat);
  rMesh.position.y = -0.3;
  rMesh.castShadow = true;
  rArm.add(rMesh);
  body.add(rArm);

  const swordGroup = new THREE.Group();
  swordGroup.position.set(0, -0.62, 0.15);
  let bannerCloth: THREE.Mesh | undefined;

  if (role === 'bruiser') {
    swordGroup.rotation.x = Math.PI / 2.2;
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 1.75, 10), darkMat);
    handle.position.y = 0.65;
    const headCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.78, 14), armorMat);
    headCyl.rotation.z = Math.PI / 2;
    headCyl.position.y = 1.48;
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.05, 8, 16), trimMat);
    band.rotation.y = Math.PI / 2;
    band.position.y = 1.48;
    swordGroup.add(handle, headCyl, band);
  } else if (role === 'mage') {
    swordGroup.rotation.x = Math.PI / 4.5;
    const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.052, 2.2, 10), darkMat);
    staff.position.y = 0.5;
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 12), glowMat);
    orb.position.y = 1.72;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.03, 8, 20), trimMat);
    ring.position.y = 1.72;
    swordGroup.add(staff, orb, ring);
  } else if (role === 'banner') {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 3.6, 10), trimMat);
    pole.position.set(-0.08, 1.1, 0);
    bannerCloth = new THREE.Mesh(
      new THREE.PlaneGeometry(1.15, 1.6, 6, 5),
      new THREE.MeshStandardMaterial({ map: tex.squadBanner, side: THREE.DoubleSide, roughness: 0.72 }),
    );
    bannerCloth.position.set(0.5, 2.1, 0);
    lArm.add(pole, bannerCloth);
    swordGroup.rotation.x = Math.PI / 2.2;
    swordGroup.add(new THREE.Mesh(makeBladeGeo(1.15, 0.16), trimMat));
  } else {
    swordGroup.rotation.x = Math.PI / 2.15;
    swordGroup.add(new THREE.Mesh(makeBladeGeo(1.2, 0.15), trimMat));
    const off = new THREE.Mesh(makeBladeGeo(1.05, 0.14), trimMat);
    off.position.set(0, -0.62, 0.25);
    off.rotation.x = Math.PI / 2.15;
    lArm.add(off);
  }
  rArm.add(swordGroup);

  return { root, body, lLeg, rLeg, lArm, rArm, head, swordGroup, bannerCloth, hitMats, shadowBlob };
}

// Smooth Towering Island Boss Rigs
export function buildBossRig(tex: TexturePack, island: IslandId): CharacterRig {
  const root = new THREE.Group();
  const shadowBlob = makeContactShadow(tex, 3.1);
  root.add(shadowBlob);

  const body = new THREE.Group();
  root.add(body);

  const hitMats: THREE.MeshStandardMaterial[] = [];
  const reg = (m: THREE.MeshStandardMaterial) => {
    hitMats.push(m);
    return m;
  };

  const scheme =
    island === 'telaviv'
      ? { primary: 0x7f1d1d, secondary: 0x1e293b, trim: 0xfbbf24, skin: 0x991b1b, glow: 0xf97316, cape: 0x450a0a }
      : island === 'lostcity'
        ? { primary: 0x92400e, secondary: 0x1c1917, trim: 0xfde047, skin: 0xd97706, glow: 0xfef08a, cape: 0x78350f }
        : { primary: 0x0c4a6e, secondary: 0x0f172a, trim: 0x67e8f9, skin: 0x0369a1, glow: 0x2dd4bf, cape: 0x164e63 };

  const primaryMat = reg(new THREE.MeshStandardMaterial({ color: scheme.primary, roughness: 0.36, metalness: 0.58 }));
  const secMat = reg(new THREE.MeshStandardMaterial({ color: scheme.secondary, roughness: 0.48, metalness: 0.42 }));
  const trimMat = reg(new THREE.MeshStandardMaterial({ color: scheme.trim, roughness: 0.16, metalness: 0.94 }));
  const skinMat = reg(new THREE.MeshStandardMaterial({ color: scheme.skin, roughness: 0.54, metalness: 0.15 }));
  const glowMat = reg(new THREE.MeshStandardMaterial({ color: scheme.glow, emissive: scheme.glow, emissiveIntensity: 1.35, roughness: 0.18 }));
  const capeMat = reg(new THREE.MeshStandardMaterial({ color: scheme.cape, roughness: 0.72, side: THREE.DoubleSide }));

  body.scale.setScalar(2.05);

  const makeLeg = (x: number) => {
    const leg = new THREE.Group();
    leg.position.set(x, 0.96, 0);
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.36, 6, 12), secMat);
    thigh.position.y = -0.22;
    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.23, 0.38, 6, 12), primaryMat);
    shin.position.y = -0.66;
    const knee = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), trimMat);
    knee.position.set(0, -0.44, 0.12);
    leg.add(thigh, shin, knee);
    return leg;
  };
  const lLeg = makeLeg(-0.34);
  const rLeg = makeLeg(0.34);
  body.add(lLeg, rLeg);

  // Sculpted boss armor torso (LatheGeometry)
  const pts = [
    new THREE.Vector2(0, -0.6),
    new THREE.Vector2(0.55, -0.55),
    new THREE.Vector2(0.5, -0.05),
    new THREE.Vector2(0.76, 0.5),
    new THREE.Vector2(0.62, 0.72),
    new THREE.Vector2(0, 0.76),
  ];
  const torso = new THREE.Mesh(new THREE.LatheGeometry(pts, 20), primaryMat);
  torso.scale.set(1.06, 1.0, 0.76);
  torso.position.y = 1.62;
  torso.castShadow = true;
  body.add(torso);

  const coreGem = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 14), glowMat);
  coreGem.position.set(0, 1.75, 0.48);
  const coreRing = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.045, 8, 22), trimMat);
  coreRing.position.set(0, 1.75, 0.48);
  body.add(coreGem, coreRing);

  for (const dir of [-1, 1]) {
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.46, 14, 12), primaryMat);
    p.position.set(dir * 0.92, 2.24, 0);
    p.scale.set(1.12, 0.85, 1.0);
    p.castShadow = true;
    const pRing = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.055, 8, 20), trimMat);
    pRing.rotation.x = Math.PI / 2;
    pRing.position.set(dir * 0.92, 2.1, 0);
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.68, 8), glowMat);
    spike.position.set(dir * 1.12, 2.75, 0);
    spike.rotation.z = dir * -0.4;
    body.add(p, pRing, spike);
  }

  const capeGeo = new THREE.PlaneGeometry(1.45, 2.05, 8, 6);
  capeGeo.translate(0, -1.0, 0);
  const cape = new THREE.Mesh(capeGeo, capeMat);
  cape.position.set(0, 2.34, -0.44);
  cape.rotation.x = 0.25;
  cape.castShadow = true;
  body.add(cape);

  const head = new THREE.Group();
  head.position.y = 2.4;
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.44, 18, 16), skinMat);
  skull.position.y = 0.48;
  skull.castShadow = true;
  head.add(skull);

  for (const dir of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), glowMat);
    eye.scale.set(1.2, 0.7, 0.5);
    eye.position.set(dir * 0.18, 0.52, 0.4);
    head.add(eye);
  }

  const floatingHalo = new THREE.Group();
  floatingHalo.position.set(0, 0.92, -0.35);
  floatingHalo.add(new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.055, 10, 32), trimMat));
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI * 2) / 8;
    const node = new THREE.Mesh(
      island === 'atlantis' ? new THREE.SphereGeometry(0.11, 10, 10) : new THREE.ConeGeometry(0.08, 0.42, 6),
      glowMat,
    );
    node.position.set(Math.cos(a) * 1.18, Math.sin(a) * 1.18, 0);
    node.rotation.z = a - Math.PI / 2;
    floatingHalo.add(node);
  }
  head.add(floatingHalo);
  body.add(head);

  const lArm = new THREE.Group();
  lArm.position.set(-0.96, 2.02, 0);
  const lA = new THREE.Mesh(new THREE.CapsuleGeometry(0.19, 0.68, 6, 12), primaryMat);
  lA.position.y = -0.45;
  lArm.add(lA);
  body.add(lArm);

  const rArm = new THREE.Group();
  rArm.position.set(0.96, 2.02, 0);
  const rA = new THREE.Mesh(new THREE.CapsuleGeometry(0.19, 0.68, 6, 12), primaryMat);
  rA.position.y = -0.45;
  rArm.add(rA);
  body.add(rArm);

  const swordGroup = new THREE.Group();
  swordGroup.position.set(0, -0.92, 0.22);
  swordGroup.rotation.x = Math.PI / 2.2;
  if (island === 'atlantis') {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 3.0, 12), trimMat);
    shaft.position.y = 0.85;
    const bar = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.07, 8, 18, Math.PI), trimMat);
    bar.rotation.z = Math.PI;
    bar.position.y = 2.4;
    for (const dx of [-0.4, 0, 0.4]) {
      const prong = new THREE.Mesh(new THREE.ConeGeometry(0.08, dx === 0 ? 1.0 : 0.72, 8), glowMat);
      prong.position.set(dx, dx === 0 ? 2.85 : 2.68, 0);
      swordGroup.add(prong);
    }
    swordGroup.add(shaft, bar);
  } else if (island === 'lostcity') {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 2.9, 12), secMat);
    shaft.position.y = 0.85;
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.14, 20), trimMat);
    disc.rotation.x = Math.PI / 2;
    disc.position.set(0.32, 2.1, 0);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.06, 8, 24), glowMat);
    rim.position.set(0.32, 2.1, 0);
    swordGroup.add(shaft, disc, rim);
  } else {
    const blade = new THREE.Mesh(makeBladeGeo(2.55, 0.56), glowMat);
    blade.position.set(0, 0.3, -0.03);
    const guard = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.82, 6, 12), trimMat);
    guard.rotation.z = Math.PI / 2;
    guard.position.y = 0.3;
    swordGroup.add(guard, blade);
  }
  rArm.add(swordGroup);

  return { root, body, lLeg, rLeg, lArm, rArm, head, cape, swordGroup, floatingHalo, hitMats, shadowBlob };
}

export function buildPetRig(kind: PetKind, color: number, accent: number): PetRig {
  const root = new THREE.Group();
  const mainMat = new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.28 });
  const accMat = new THREE.MeshStandardMaterial({
    color: accent,
    roughness: 0.2,
    metalness: 0.5,
    emissive: accent,
    emissiveIntensity: kind === 'pearl' || kind === 'phoenix' ? 0.85 : 0.3,
  });

  if (kind === 'pup') {
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.42, 6, 12), mainMat);
    body.rotation.x = Math.PI / 2;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 14, 12), mainMat);
    head.position.set(0, 0.24, 0.38);
    const snout = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), accMat);
    snout.position.set(0, 0.18, 0.62);
    for (const dir of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.28, 8), accMat);
      ear.position.set(dir * 0.18, 0.48, 0.32);
      ear.rotation.z = dir * -0.25;
      root.add(ear);
    }
    const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.3, 4, 8), accMat);
    tail.position.set(0, 0.18, -0.48);
    tail.rotation.x = 0.65;
    root.add(body, head, snout, tail);
    return { root, tail };
  }

  if (kind === 'gull' || kind === 'phoenix') {
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.28, 14, 12), mainMat);
    body.scale.set(0.85, 0.78, 1.38);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.32, 8), accMat);
    beak.rotation.x = Math.PI / 2;
    beak.position.set(0, 0.06, 0.44);
    const lWing = new THREE.Group();
    const lwMesh = new THREE.Mesh(new THREE.SphereGeometry(0.5, 10, 8), accMat);
    lwMesh.scale.set(1.0, 0.12, 0.42);
    lwMesh.position.x = -0.48;
    lWing.add(lwMesh);
    const rWing = new THREE.Group();
    const rwMesh = lwMesh.clone();
    rwMesh.position.x = 0.48;
    rWing.add(rwMesh);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.5, 8), accMat);
    tail.rotation.x = -Math.PI / 2;
    tail.position.set(0, 0.05, -0.5);
    root.add(body, beak, lWing, rWing, tail);
    return { root, lWing, rWing, tail };
  }

  if (kind === 'scarab') {
    const shell = new THREE.Mesh(new THREE.SphereGeometry(0.36, 14, 12), mainMat);
    shell.scale.set(0.95, 0.65, 1.25);
    const lWing = new THREE.Mesh(new THREE.SphereGeometry(0.38, 10, 8), accMat);
    lWing.scale.set(1.0, 0.08, 0.42);
    lWing.position.set(-0.42, 0.14, 0);
    const rWing = lWing.clone();
    rWing.position.x = 0.42;
    root.add(shell, lWing, rWing);
    return { root, lWing, rWing };
  }

  if (kind === 'pearl') {
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.36, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.62), mainMat);
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), accMat);
    core.position.y = -0.04;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.032, 8, 22), accMat);
    ring.rotation.x = Math.PI / 2;
    root.add(dome, core, ring);
    return { root, ring };
  }

  const core = new THREE.Mesh(new THREE.SphereGeometry(0.34, 16, 14), mainMat);
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), accMat);
  eye.position.z = 0.24;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.045, 8, 24), accMat);
  root.add(core, eye, ring);
  return { root, ring };
}

// --- SCULPTED DRIVABLE PLAYER SAILBOAT ---
export function buildPlayerBoat(tex: TexturePack): PlayerBoatRig {
  const root = new THREE.Group();
  const hullTilt = new THREE.Group();
  root.add(hullTilt);

  const wood = new THREE.MeshStandardMaterial({ map: tex.woodPlank, roughness: 0.72 });
  const white = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35, metalness: 0.08 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.22, metalness: 0.9 });
  const blue = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.4 });

  // Smooth rounded hull profile via ExtrudeGeometry
  const shape = new THREE.Shape();
  shape.moveTo(0, 5.2); // sleek pointed bow (+Z forward after rotation)
  shape.quadraticCurveTo(2.4, 2.2, 2.35, -1.6);
  shape.quadraticCurveTo(2.2, -3.9, 1.3, -4.4);
  shape.lineTo(-1.3, -4.4);
  shape.quadraticCurveTo(-2.2, -3.9, -2.35, -1.6);
  shape.quadraticCurveTo(-2.4, 2.2, 0, 5.2);

  const hullGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 1.55,
    bevelEnabled: true,
    bevelThickness: 0.22,
    bevelSize: 0.18,
    bevelSegments: 3,
  });
  hullGeo.rotateX(-Math.PI / 2);
  const hull = new THREE.Mesh(hullGeo, wood);
  hull.position.y = -0.35;
  hull.castShadow = true;
  hull.receiveShadow = true;
  hullTilt.add(hull);

  // Curved cream deck inset & blue stripe rail
  const deckGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.14, bevelEnabled: false });
  deckGeo.rotateX(-Math.PI / 2);
  deckGeo.scale(0.91, 1, 0.91);
  const deck = new THREE.Mesh(deckGeo, white);
  deck.position.y = 1.24;
  hullTilt.add(deck);

  // Rounded cabin dome
  const cabin = new THREE.Mesh(
    new THREE.SphereGeometry(1.55, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
    white,
  );
  cabin.scale.set(0.92, 0.72, 1.18);
  cabin.position.set(0, 1.26, -1.35);
  cabin.castShadow = true;
  hullTilt.add(cabin);

  // Steering Helm Wheel
  const wheel = new THREE.Group();
  wheel.position.set(0, 2.05, 0.15);
  const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 0.85, 12), wood);
  stand.position.y = -0.42;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.045, 8, 20), gold);
  wheel.add(stand, rim);
  for (let i = 0; i < 6; i++) {
    const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.9, 6), gold);
    sp.rotation.z = (i * Math.PI) / 3;
    wheel.add(sp);
  }
  hullTilt.add(wheel);

  // Mast + Billowing Curved Sail
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 8.6, 12), white);
  mast.position.set(0, 5.2, 1.35);
  mast.castShadow = true;
  hullTilt.add(mast);

  const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 4.4, 10), gold);
  boom.rotation.x = Math.PI / 2;
  boom.position.set(0, 2.8, -0.75);
  hullTilt.add(boom);

  const sailGeo = new THREE.PlaneGeometry(4.6, 5.8, 12, 8);
  const pos = sailGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const curve = Math.cos((x / 2.3) * (Math.PI / 2)) * 0.72 + Math.cos((y / 2.9) * (Math.PI / 2)) * 0.42;
    pos.setZ(i, curve);
  }
  sailGeo.computeVertexNormals();
  const sail = new THREE.Mesh(
    sailGeo,
    new THREE.MeshStandardMaterial({ color: 0xfffbeb, roughness: 0.8, side: THREE.DoubleSide }),
  );
  sail.position.set(0, 5.6, 1.55);
  sail.castShadow = true;
  hullTilt.add(sail);

  // Israeli Pennant Flag at mast top
  const flagGeo = new THREE.PlaneGeometry(2.2, 1.3, 6, 3);
  flagGeo.translate(1.1, 0, 0);
  const flag = new THREE.Mesh(
    flagGeo,
    new THREE.MeshStandardMaterial({ map: tex.flagIsrael, side: THREE.DoubleSide, roughness: 0.7 }),
  );
  flag.position.set(0, 8.85, 1.35);
  hullTilt.add(flag);

  // Bow warm lantern
  const lantern = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 12, 10),
    new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xfbbf24, emissiveIntensity: 1.5 }),
  );
  lantern.position.set(0, 1.75, 4.65);
  hullTilt.add(lantern);

  // Subtle decorative waterline trim
  const trimRing = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.05, 8, 16), blue);
  trimRing.position.set(0, 1.15, 4.2);
  trimRing.rotation.x = Math.PI / 2;
  hullTilt.add(trimRing);

  return { root, hullTilt, sail, wheel, flag };
}

// --- SMOOTH ROUNDED ARCHITECTURE & LANDMARKS ---

export function buildBauhausBuilding(
  tex: TexturePack,
  variant: 0 | 1 | 2,
  awningKey: 'awningOrange' | 'awningBlue' | 'awningGreen' | 'awningGold',
  height = 12,
): THREE.Group {
  const g = new THREE.Group();
  const facadeTex = variant === 0 ? tex.bauhausWarm : variant === 1 ? tex.bauhausCool : tex.bauhausCream;

  // Rounded deep-seated foundation skirt (eliminates floating gaps!)
  const skirt = new THREE.Mesh(
    new THREE.CylinderGeometry(8.2, 8.6, 1.8, 24),
    new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.85 }),
  );
  skirt.position.y = -0.35;
  skirt.receiveShadow = true;
  g.add(skirt);

  // Rounded corner Bauhaus tower body
  const baseShape = new THREE.Shape();
  const w = 5.4;
  const d = 4.9;
  const r = 1.65;
  baseShape.moveTo(-w + r, -d);
  baseShape.lineTo(w - r, -d);
  baseShape.quadraticCurveTo(w, -d, w, -d + r);
  baseShape.lineTo(w, d - r);
  baseShape.quadraticCurveTo(w, d, w - r, d);
  baseShape.lineTo(-w + r, d);
  baseShape.quadraticCurveTo(-w, d, -w, d - r);
  baseShape.lineTo(-w, -d + r);
  baseShape.quadraticCurveTo(-w, -d, -w + r, -d);

  const bGeo = new THREE.ExtrudeGeometry(baseShape, { depth: height, bevelEnabled: false, curveSegments: 8 });
  bGeo.rotateX(-Math.PI / 2);
  const body = new THREE.Mesh(
    bGeo,
    new THREE.MeshStandardMaterial({ map: facadeTex, roughness: 0.72, metalness: 0.04 }),
  );
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Smooth rounded rooftop cap + skylight dome
  const roofGeo = new THREE.ExtrudeGeometry(baseShape, { depth: 0.7, bevelEnabled: true, bevelSize: 0.25, bevelThickness: 0.2, bevelSegments: 2 });
  roofGeo.rotateX(-Math.PI / 2);
  const roof = new THREE.Mesh(roofGeo, new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.6 }));
  roof.position.y = height;
  roof.castShadow = true;
  g.add(roof);

  const skylight = new THREE.Mesh(
    new THREE.SphereGeometry(2.1, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5),
    new THREE.MeshStandardMaterial({ color: 0xbae6fd, roughness: 0.14, metalness: 0.5 }),
  );
  skylight.position.y = height + 0.75;
  g.add(skylight);

  // Rounded semicircular Bauhaus balconies on front face
  const balcMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.55 });
  const railMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.3, metalness: 0.85 });
  for (let row = 0; row < 2; row++) {
    const by = 4.5 + row * 3.1;
    if (by > height - 1.2) continue;
    const slab = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 2.8, 0.3, 20, 1, false, 0, Math.PI), balcMat);
    slab.rotation.y = -Math.PI / 2;
    slab.position.set(0, by, 4.9);
    slab.castShadow = true;
    const rail = new THREE.Mesh(new THREE.TorusGeometry(2.72, 0.07, 8, 20, Math.PI), railMat);
    rail.rotation.x = Math.PI / 2;
    rail.position.set(0, by + 0.82, 4.9);
    g.add(slab, rail);
  }

  // Curved Café Awning
  const awning = new THREE.Mesh(
    new THREE.CylinderGeometry(1.5, 1.5, 8.2, 16, 1, false, 0, Math.PI * 0.5),
    new THREE.MeshStandardMaterial({ map: tex[awningKey], roughness: 0.7 }),
  );
  awning.rotation.z = Math.PI / 2;
  awning.position.set(0, 2.75, 4.9);
  awning.castShadow = true;
  g.add(awning);

  return g;
}

/** Returns a THREE.LOD palm tree (high detail -> simplified -> culled far away!) */
export function buildPalmTreeLOD(height = 9.0): { lod: THREE.LOD; fronds: THREE.Group } {
  const lod = new THREE.LOD();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x854d27, roughness: 0.92 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.6, side: THREE.DoubleSide });
  const darkLeafMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.66, side: THREE.DoubleSide });

  // High detail level (0 - 95 units)
  const hi = new THREE.Group();
  const segs = 6;
  let cx = 0;
  let cy = -0.6; // seated underground so never floats!
  const lean = 0.16 + Math.random() * 0.12;
  for (let i = 0; i < segs; i++) {
    const t0 = i / segs;
    const h = (height + 0.6) / segs;
    const rBot = 0.48 * (1 - t0 * 0.42);
    const rTop = 0.48 * (1 - ((i + 1) / segs) * 0.42);
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h * 1.15, 10), trunkMat);
    seg.position.set(cx, cy + h / 2, 0);
    seg.rotation.z = -lean * t0;
    seg.castShadow = true;
    hi.add(seg);
    cx += Math.sin(lean * t0) * h;
    cy += h * 0.96;
  }

  const fronds = new THREE.Group();
  fronds.position.set(cx, cy, 0);
  for (let i = 0; i < 8; i++) {
    const holder = new THREE.Group();
    holder.rotation.y = (i * Math.PI * 2) / 8;
    const frond = new THREE.Mesh(new THREE.SphereGeometry(1.9, 10, 6), i % 2 === 0 ? leafMat : darkLeafMat);
    frond.scale.set(1.1, 0.1, 0.34);
    frond.rotation.z = -0.35;
    frond.position.set(1.75, 0.12 - (i % 2) * 0.18, 0);
    frond.castShadow = true;
    holder.add(frond);
    fronds.add(holder);
  }
  const cocoMat = new THREE.MeshStandardMaterial({ color: 0x5c3317, roughness: 0.9 });
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI * 2) / 3;
    const c = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), cocoMat);
    c.position.set(Math.cos(a) * 0.42, -0.25, Math.sin(a) * 0.42);
    fronds.add(c);
  }
  hi.add(fronds);
  lod.addLevel(hi, 0);

  // Low-poly distant LOD (95 - 240 units)
  const lo = new THREE.Group();
  const loTrunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.42, height, 6), trunkMat);
  loTrunk.position.y = height / 2 - 0.3;
  const loCrown = new THREE.Mesh(new THREE.SphereGeometry(2.6, 8, 6), leafMat);
  loCrown.scale.set(1.2, 0.52, 1.2);
  loCrown.position.y = height;
  lo.add(loTrunk, loCrown);
  lod.addLevel(lo, 95);

  // Distance culled past 260 units
  lod.addLevel(new THREE.Object3D(), 260);
  return { lod, fronds };
}

/** Towering Coastal Lighthouse visible across the entire archipelago */
export function buildLighthouse(colorA: number, colorB: number, beamColor: number): { group: THREE.Group; beamGroup: THREE.Group } {
  const group = new THREE.Group();
  const baseRock = new THREE.Mesh(
    new THREE.CylinderGeometry(6.8, 8.8, 4.5, 18),
    new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.9 }),
  );
  baseRock.position.y = 0.8;
  group.add(baseRock);

  const stripes = 4;
  for (let i = 0; i < stripes; i++) {
    const h = 6.2;
    const rBot = 4.2 - i * 0.48;
    const rTop = 4.2 - (i + 1) * 0.48;
    const seg = new THREE.Mesh(
      new THREE.CylinderGeometry(rTop, rBot, h, 20),
      new THREE.MeshStandardMaterial({ color: i % 2 === 0 ? colorA : colorB, roughness: 0.55 }),
    );
    seg.position.y = 3.0 + i * h + h / 2;
    seg.castShadow = true;
    group.add(seg);
  }

  const gallery = new THREE.Mesh(
    new THREE.CylinderGeometry(2.9, 2.5, 0.9, 20),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.8 }),
  );
  gallery.position.y = 28.0;
  const lamp = new THREE.Mesh(
    new THREE.SphereGeometry(1.75, 18, 14),
    new THREE.MeshBasicMaterial({ color: beamColor }),
  );
  lamp.position.y = 30.2;
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(2.2, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5),
    new THREE.MeshStandardMaterial({ color: colorB, roughness: 0.4, metalness: 0.4 }),
  );
  dome.position.y = 31.4;
  group.add(gallery, lamp, dome);

  // Rotating beacon cones visible across ocean
  const beamGroup = new THREE.Group();
  beamGroup.position.y = 30.2;
  const beamMat = new THREE.MeshBasicMaterial({
    color: beamColor,
    transparent: true,
    opacity: 0.22,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  for (const dir of [-1, 1]) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(8.5, 58, 16, 1, true), beamMat);
    cone.rotation.z = dir * (Math.PI / 2);
    cone.position.x = dir * 29;
    beamGroup.add(cone);
  }
  group.add(beamGroup);
  return { group, beamGroup };
}

export function buildSeaBuoy(color: number): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(1.05, 1.35, 1.1, 14),
    new THREE.MeshStandardMaterial({ color, roughness: 0.45, metalness: 0.25 }),
  );
  base.position.y = 0.25;
  const top = new THREE.Mesh(
    new THREE.ConeGeometry(0.68, 2.2, 12),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 }),
  );
  top.position.y = 1.85;
  const light = new THREE.Mesh(
    new THREE.SphereGeometry(0.28, 10, 10),
    new THREE.MeshBasicMaterial({ color }),
  );
  light.position.y = 3.1;
  g.add(base, top, light);
  return g;
}

export function buildMarketStall(tex: TexturePack, awningKey: 'awningOrange' | 'awningBlue' | 'awningGreen' | 'awningGold'): THREE.Group {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ map: tex.woodPlank, roughness: 0.85 });
  const counter = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.6, 1.5, 16), wood);
  counter.position.y = 0.5;
  counter.castShadow = true;
  counter.receiveShadow = true;
  g.add(counter);

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 3.8, 10), wood);
  pole.position.y = 2.0;
  g.add(pole);

  const canopy = new THREE.Mesh(
    new THREE.ConeGeometry(3.4, 1.35, 16),
    new THREE.MeshStandardMaterial({ map: tex[awningKey], roughness: 0.72 }),
  );
  canopy.position.y = 4.15;
  canopy.castShadow = true;
  g.add(canopy);

  const colors = [0xef4444, 0xf97316, 0xfacc15, 0x22c55e, 0xa855f7];
  colors.forEach((col, i) => {
    const a = (i / colors.length) * Math.PI * 2;
    const fMat = new THREE.MeshStandardMaterial({ color: col, roughness: 0.52 });
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.3, 0.25, 10), wood);
    bowl.position.set(Math.cos(a) * 1.45, 1.35, Math.sin(a) * 1.45);
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), fMat);
    orb.position.set(Math.cos(a) * 1.45, 1.56, Math.sin(a) * 1.45);
    g.add(bowl, orb);
  });
  return g;
}

export function buildCafeTable(umbrellaColor: number): THREE.Group {
  const g = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35, metalness: 0.8 });
  const top = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.05, 0.12, 20), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 }));
  top.position.y = 1.02;
  top.castShadow = true;
  const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.16, 1.05, 12), metal);
  leg.position.y = 0.5;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.2, 10), metal);
  pole.position.y = 1.6;
  const umb = new THREE.Mesh(
    new THREE.SphereGeometry(2.05, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.42),
    new THREE.MeshStandardMaterial({ color: umbrellaColor, roughness: 0.65, side: THREE.DoubleSide }),
  );
  umb.position.y = 2.65;
  umb.castShadow = true;
  g.add(top, leg, pole, umb);
  for (const dir of [-1, 1]) {
    const stool = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.24, 0.58, 12), metal);
    stool.position.set(dir * 1.45, 0.28, 0);
    g.add(stool);
  }
  return g;
}

export function buildStreetLamp(): THREE.Group {
  const g = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.32, metalness: 0.85 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.38, 1.0, 12), poleMat);
  base.position.y = 0.3;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 5.4, 10), poleMat);
  pole.position.y = 3.0;
  pole.castShadow = true;
  const curve = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.06, 8, 16, Math.PI), poleMat);
  curve.position.set(0.6, 5.65, 0);
  const bulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.26, 14, 12),
    new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xfbbf24, emissiveIntensity: 1.5 }),
  );
  bulb.position.set(1.2, 5.4, 0);
  g.add(base, pole, curve, bulb);
  return g;
}

export function buildEggPedestal(island: IslandId): { group: THREE.Group; egg: THREE.Mesh; ring: THREE.Mesh } {
  const group = new THREE.Group();
  const color = island === 'telaviv' ? 0xfef08a : island === 'lostcity' ? 0xfbbf24 : 0x67e8f9;
  const glow = island === 'telaviv' ? 0xf59e0b : island === 'lostcity' ? 0xd97706 : 0x2dd4bf;

  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(2.5, 3.0, 1.0, 28),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.5 }),
  );
  base.position.y = 0.25;
  base.receiveShadow = true;
  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(2.45, 0.12, 10, 32),
    new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.22, metalness: 0.9 }),
  );
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.72;

  const pillar = new THREE.Mesh(
    new THREE.CylinderGeometry(1.3, 1.65, 1.4, 20),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.38 }),
  );
  pillar.position.y = 1.35;
  pillar.castShadow = true;

  const egg = new THREE.Mesh(
    new THREE.SphereGeometry(1.12, 24, 20),
    new THREE.MeshStandardMaterial({ color, roughness: 0.15, metalness: 0.38, emissive: glow, emissiveIntensity: 0.5 }),
  );
  egg.scale.set(0.94, 1.34, 0.94);
  egg.position.y = 3.25;
  egg.castShadow = true;

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(1.75, 0.065, 10, 32),
    new THREE.MeshStandardMaterial({ color: glow, emissive: glow, emissiveIntensity: 1.1 }),
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 2.7;

  group.add(base, rim, pillar, egg, ring);
  return { group, egg, ring };
}

export function buildHealingFountain(tex: TexturePack): { group: THREE.Group; crystal: THREE.Mesh; droplets: THREE.Mesh[] } {
  const group = new THREE.Group();
  const stone = new THREE.MeshStandardMaterial({ map: tex.marble, roughness: 0.42 });
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 4.2, 1.15, 28), stone);
  rim.position.y = 0.3;
  rim.receiveShadow = true;
  const torusRim = new THREE.Mesh(new THREE.TorusGeometry(3.65, 0.25, 10, 32), stone);
  torusRim.rotation.x = Math.PI / 2;
  torusRim.position.y = 0.9;
  const water = new THREE.Mesh(
    new THREE.CircleGeometry(3.55, 28).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.5,
      roughness: 0.08,
      metalness: 0.25,
    }),
  );
  water.position.y = 0.88;
  const col = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.72, 2.3, 18), stone);
  col.position.y = 1.85;
  col.castShadow = true;
  const crystal = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.68),
    new THREE.MeshStandardMaterial({ color: 0x4ade80, emissive: 0x22c55e, emissiveIntensity: 1.2, roughness: 0.12 }),
  );
  crystal.position.y = 3.65;

  // Animated water jet droplets
  const droplets: THREE.Mesh[] = [];
  const dropMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe });
  for (let i = 0; i < 8; i++) {
    const d = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), dropMat);
    d.position.y = 2.8;
    group.add(d);
    droplets.push(d);
  }

  group.add(rim, torusRim, water, col, crystal);
  return { group, crystal, droplets };
}

export function buildTreasureChest(tex: TexturePack): { group: THREE.Group; lid: THREE.Group; beacon: THREE.Mesh } {
  const group = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ map: tex.woodPlank, roughness: 0.74 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.22, metalness: 0.92 });

  const base = new THREE.Mesh(new THREE.BoxGeometry(1.85, 1.0, 1.22), wood);
  base.position.y = 0.48;
  base.castShadow = true;
  const trim = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.16, 1.28), gold);
  trim.position.y = 0.92;
  const lock = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.22, 12), gold);
  lock.rotation.x = Math.PI / 2;
  lock.position.set(0, 0.88, 0.65);

  // Curved arched lid!
  const lid = new THREE.Group();
  lid.position.set(0, 0.98, -0.6);
  const lidCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 1.88, 16, 1, false, 0, Math.PI), wood);
  lidCyl.rotation.z = Math.PI / 2;
  lidCyl.position.set(0, 0, 0.6);
  lidCyl.castShadow = true;
  lid.add(lidCyl);

  const beacon = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.88, 8.5, 14, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false }),
  );
  beacon.position.y = 4.6;

  group.add(base, trim, lock, lid, beacon);
  return { group, lid, beacon };
}

export function buildSteppedPyramid(tex: TexturePack, scale = 1): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ map: tex.sandstone, bumpMap: tex.sandstoneBump, bumpScale: 0.08, roughness: 0.88 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.2, metalness: 0.92 });
  const tiers = 5;
  for (let i = 0; i < tiers; i++) {
    const r = (9.8 - i * 1.65) * scale;
    const h = 2.2 * scale;
    const tier = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.92, r, h, 4), mat);
    tier.rotation.y = Math.PI / 4;
    tier.position.y = i * h + h / 2 - 0.35;
    tier.castShadow = true;
    tier.receiveShadow = true;
    g.add(tier);
  }
  const cap = new THREE.Mesh(new THREE.ConeGeometry(2.3 * scale, 2.9 * scale, 4), gold);
  cap.rotation.y = Math.PI / 4;
  cap.position.y = tiers * 2.2 * scale + 1.0 * scale;
  g.add(cap);
  return g;
}

export function buildObelisk(tex: TexturePack): THREE.Group {
  const g = new THREE.Group();
  const stone = new THREE.MeshStandardMaterial({ map: tex.sandstone, bumpMap: tex.sandstoneBump, bumpScale: 0.06, roughness: 0.78 });
  const glow = new THREE.MeshStandardMaterial({ color: 0xfde047, emissive: 0xf59e0b, emissiveIntensity: 0.85, roughness: 0.2, metalness: 0.7 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.9, 1.6, 8), stone);
  base.position.y = 0.5;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 1.15, 10.5, 8), stone);
  shaft.position.y = 6.2;
  shaft.castShadow = true;
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.7, 1.8, 8), glow);
  cap.position.y = 12.2;
  g.add(base, shaft, cap);
  return g;
}

export function buildBrazier(): { group: THREE.Group; flame: THREE.Mesh } {
  const group = new THREE.Group();
  const iron = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.42, metalness: 0.82 });
  const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.82, 2.0, 14), iron);
  stand.position.y = 0.75;
  stand.castShadow = true;
  const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.95, 14, 10, 0, Math.PI * 2, Math.PI * 0.48, Math.PI * 0.52), iron);
  bowl.position.y = 2.0;
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.56, 1.55, 10), new THREE.MeshBasicMaterial({ color: 0xf97316 }));
  flame.position.y = 2.65;
  group.add(stand, bowl, flame);
  return { group, flame };
}

export function buildAtlanteanArch(tex: TexturePack): THREE.Group {
  const g = new THREE.Group();
  const marble = new THREE.MeshStandardMaterial({ map: tex.marble, roughness: 0.32, metalness: 0.16 });
  const glow = new THREE.MeshStandardMaterial({ color: 0x2dd4bf, emissive: 0x14b8a6, emissiveIntensity: 1.0 });
  for (const dx of [-4.2, 4.2]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.92, 9.2, 16), marble);
    col.position.set(dx, 4.2, 0);
    col.castShadow = true;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.5, 0.9, 16), marble);
    base.position.set(dx, 0.1, 0);
    g.add(col, base);
  }
  const arch = new THREE.Mesh(new THREE.TorusGeometry(4.2, 0.7, 12, 28, Math.PI), marble);
  arch.position.y = 8.6;
  arch.castShadow = true;
  const rune = new THREE.Mesh(new THREE.SphereGeometry(0.68, 14, 12), glow);
  rune.position.set(0, 8.6, 0);
  g.add(arch, rune);
  return g;
}

export function buildCoralCluster(color: number, accent: number): THREE.Group {
  const g = new THREE.Group();
  const m1 = new THREE.MeshStandardMaterial({ color, roughness: 0.6 });
  const m2 = new THREE.MeshStandardMaterial({ color: accent, emissive: accent, emissiveIntensity: 0.5, roughness: 0.25 });
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI * 2) / 6;
    const h = 1.6 + Math.random() * 2.2;
    const branch = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, h, 5, 10), i % 2 === 0 ? m1 : m2);
    branch.position.set(Math.cos(a) * 0.7, h / 2, Math.sin(a) * 0.7);
    branch.rotation.z = Math.cos(a) * 0.28;
    branch.rotation.x = Math.sin(a) * 0.28;
    branch.castShadow = true;
    g.add(branch);
  }
  return g;
}

export function buildSeagull(): { group: THREE.Group; lWing: THREE.Mesh; rWing: THREE.Mesh } {
  const group = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color: 0xf8fafc, side: THREE.DoubleSide });
  const lWing = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.34), mat);
  lWing.position.x = -0.58;
  lWing.rotation.x = Math.PI / 2;
  const rWing = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.34), mat);
  rWing.position.x = 0.58;
  rWing.rotation.x = Math.PI / 2;
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.38, 4, 8), mat);
  body.rotation.x = Math.PI / 2;
  group.add(body, lWing, rWing);
  return { group, lWing, rWing };
}
