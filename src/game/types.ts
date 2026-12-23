export type IslandId = 'telaviv' | 'lostcity' | 'atlantis';

export type ItemType = 'sword' | 'armor' | 'kippah' | 'wallet';

export type Rarity = 'common' | 'rare' | 'epic' | 'legendary';

export type ModalId = 'none' | 'inventory' | 'map' | 'pets' | 'character' | 'levelmenu';

export interface DropPopup {
  id: number;
  kind: 'item' | 'gold' | 'xp' | 'pet' | 'info';
  title: string;
  subtitle?: string;
  color: string;
}

export interface GearItem {
  id: number;
  name: string;
  type: ItemType;
  rarity: Rarity;
  dmg?: number;
  hp?: number;
  cap?: number;
  mult?: number;
  crit?: number;
  tier?: number;
  equipped: boolean;
  color: number;
  value: number;
}

export type PetKind = 'pup' | 'gull' | 'scarab' | 'golem' | 'pearl' | 'phoenix';

export interface PetItem {
  id: number;
  name: string;
  kind: PetKind;
  rarity: Rarity;
  bonusDmg: number;
  bonusHp: number;
  bonusGold: number;
  color: number;
  accent: number;
  equipped: boolean;
}

export interface SkillAlloc {
  might: number;
  vitality: number;
  agility: number;
  fortune: number;
}

export interface IslandProgress {
  squadKills: number;
  squadTarget: number;
  bossDefeated: boolean;
  chestsOpened: number[];
}

export interface PersistentState {
  island: IslandId;
  unlocked: Record<IslandId, boolean>;
  progress: Record<IslandId, IslandProgress>;
  hp: number;
  maxHp: number;
  gold: number;
  goldCap: number;
  goldMult: number;
  level: number;
  xp: number;
  xpNext: number;
  potions: number;
  maxPotions: number;
  skillPoints: number;
  skills: SkillAlloc;
  inventory: GearItem[];
  pets: PetItem[];
  nextItemId: number;
  nextPetId: number;
  totalKills: number;
  muted: boolean;
}

export interface IslandMeta {
  id: IslandId;
  name: string;
  subtitle: string;
  /** Real archipelago world center in 3D space (X, Z) */
  worldX: number;
  worldZ: number;
  islandRadius: number;
  reqLevel: number;
  reqBossOf: IslandId | null;
  reqBossName: string | null;
  squadReqLevels: [number, number, number];
  bossReqLevel: number;
  bossName: string;
  bossTitle: string;
  eggName: string;
  eggCost: number;
  squadTarget: number;
  accentHex: string;
  skyTopHex: string;
  mapLandHex: string;
  mapRoadHex: string;
  description: string;
  nextIsland: IslandId | null;
  prevIsland: IslandId | null;
}

export const BOAT_UNLOCK_LEVEL = 50;

export const ISLAND_META: Record<IslandId, IslandMeta> = {
  telaviv: {
    id: 'telaviv',
    name: 'Tel Aviv Island',
    subtitle: 'Mediterranean White City',
    worldX: 0,
    worldZ: 0,
    islandRadius: 340,
    reqLevel: 1,
    reqBossOf: null,
    reqBossName: null,
    squadReqLevels: [1, 10, 25],
    bossReqLevel: 40,
    bossName: 'Warlord Golan',
    bossTitle: 'Harbor Raider Boss',
    eggName: 'Tel Aviv Egg',
    eggCost: 150,
    squadTarget: 12,
    accentHex: '#38bdf8',
    skyTopHex: '#38bdf8',
    mapLandHex: '#2e8b47',
    mapRoadHex: '#64748b',
    description:
      'Vast Bauhaus boulevards, double ring promenades, market districts, and harbor colosseum. Fight Lv 1 raiders, unlock Lv 10 & Lv 25 packs, defeat Warlord Golan at Lv 40, and unlock your boat at Lv 50.',
    nextIsland: 'lostcity',
    prevIsland: null,
  },
  lostcity: {
    id: 'lostcity',
    name: 'Lost City',
    subtitle: 'Golden Desert Oasis',
    worldX: 1080,
    worldZ: -800,
    islandRadius: 340,
    reqLevel: 50,
    reqBossOf: 'telaviv',
    reqBossName: 'Warlord Golan',
    squadReqLevels: [50, 65, 80],
    bossReqLevel: 90,
    bossName: 'Pharaoh Khamun',
    bossTitle: 'Sun Colossus Boss',
    eggName: 'Desert Egg',
    eggCost: 480,
    squadTarget: 12,
    accentHex: '#f59e0b',
    skyTopHex: '#d97706',
    mapLandHex: '#c28329',
    mapRoadHex: '#854d0e',
    description:
      'Expansive stepped sandstone pyramids, glowing obelisk avenues, and grand oasis bazaars. Requires Level 50 and defeating Warlord Golan. Sail northeast across the buoy lane.',
    nextIsland: 'atlantis',
    prevIsland: 'telaviv',
  },
  atlantis: {
    id: 'atlantis',
    name: 'Atlantis',
    subtitle: 'Bioluminescent Citadel',
    worldX: -1020,
    worldZ: -980,
    islandRadius: 340,
    reqLevel: 100,
    reqBossOf: 'lostcity',
    reqBossName: 'Pharaoh Khamun',
    squadReqLevels: [100, 115, 130],
    bossReqLevel: 140,
    bossName: 'Leviathan Sovereign',
    bossTitle: 'Abyssal Warden Boss',
    eggName: 'Abyssal Egg',
    eggCost: 1100,
    squadTarget: 12,
    accentHex: '#2dd4bf',
    skyTopHex: '#0d9488',
    mapLandHex: '#0f766e',
    mapRoadHex: '#1d4ed8',
    description:
      'Massive circular marble citadel ringed by glowing coral reefs and towering crystal spires. Requires Level 100 and defeating Pharaoh Khamun. Sail northwest across the open sea.',
    nextIsland: null,
    prevIsland: 'lostcity',
  },
};

export const ISLAND_ORDER: IslandId[] = ['telaviv', 'lostcity', 'atlantis'];

export function isIslandRequirementMet(id: IslandId, level: number, progress: Record<IslandId, IslandProgress>): boolean {
  const meta = ISLAND_META[id];
  if (level < meta.reqLevel) return false;
  if (meta.reqBossOf && !progress[meta.reqBossOf].bossDefeated) return false;
  return true;
}

export function getXpForLevel(level: number): number {
  return Math.round(90 + (level - 1) * 28 + Math.pow(Math.max(0, level - 1), 1.28) * 6);
}

export interface BossHudInfo {
  name: string;
  title: string;
  hp: number;
  maxHp: number;
  reqLevel: number;
  phase: 1 | 2;
  active: boolean;
  defeated: boolean;
  locked: boolean;
}

export interface HudSnapshot {
  island: IslandId;
  hp: number;
  maxHp: number;
  gold: number;
  goldCap: number;
  goldMult: number;
  level: number;
  xp: number;
  xpNext: number;
  power: number;
  critChance: number;
  moveSpeed: number;
  potions: number;
  maxPotions: number;
  skillPoints: number;
  comboStep: number;
  comboTimer: number;
  activePetName: string | null;
  activePetBonus: string;
  squadKills: number;
  squadTarget: number;
  enemiesAlive: number;
  inBoat: boolean;
  nearWater: boolean;
  boatUnlocked: boolean;
  boatSpeed: number;
  culledMeshes: number;
  totalMeshes: number;
  boss: BossHudInfo | null;
  nextMilestone: string;
  cooldowns: {
    spin: number;
    spinMax: number;
    slam: number;
    slamMax: number;
    bolt: number;
    boltMax: number;
    dash: number;
    dashMax: number;
  };
  isBlocking: boolean;
  pointerLocked: boolean;
  interactPrompt: string | null;
  toast: { id: number; text: string; tone: 'info' | 'gold' | 'danger' | 'success' } | null;
  muted: boolean;
  state: PersistentState;
}

export interface DamageLabel {
  id: number;
  x: number;
  y: number;
  text: string;
  color: string;
  large?: boolean;
}

export const RARITY_COLORS: Record<Rarity, { hex: string; border: string; bg: string; label: string }> = {
  common: { hex: '#cbd5e1', border: 'border-slate-600/80', bg: 'bg-slate-800/70', label: 'Common' },
  rare: { hex: '#38bdf8', border: 'border-sky-500/70', bg: 'bg-sky-950/60', label: 'Rare' },
  epic: { hex: '#c084fc', border: 'border-purple-500/70', bg: 'bg-purple-950/60', label: 'Epic' },
  legendary: { hex: '#fbbf24', border: 'border-amber-400/80', bg: 'bg-amber-950/55', label: 'Legendary' },
};

export function createInitialState(): PersistentState {
  return {
    island: 'telaviv',
    unlocked: { telaviv: true, lostcity: false, atlantis: false },
    progress: {
      telaviv: { squadKills: 0, squadTarget: 12, bossDefeated: false, chestsOpened: [] },
      lostcity: { squadKills: 0, squadTarget: 12, bossDefeated: false, chestsOpened: [] },
      atlantis: { squadKills: 0, squadTarget: 12, bossDefeated: false, chestsOpened: [] },
    },
    hp: 620,
    maxHp: 620,
    gold: 200,
    goldCap: 2500,
    goldMult: 1.25,
    level: 1,
    xp: 0,
    xpNext: getXpForLevel(1),
    potions: 5,
    maxPotions: 7,
    skillPoints: 2,
    skills: { might: 0, vitality: 0, agility: 0, fortune: 0 },
    inventory: [
      { id: 1, name: 'Crusader Woodblade', type: 'sword', rarity: 'common', dmg: 26, crit: 6, tier: 1, equipped: true, color: 0x38bdf8, value: 30 },
      { id: 2, name: 'Royal Tuxedo Coat', type: 'armor', rarity: 'epic', hp: 160, tier: 2, equipped: true, color: 0x5b21b6, value: 120 },
      { id: 3, name: 'Blue Star Kippah', type: 'kippah', rarity: 'rare', dmg: 9, crit: 5, tier: 1, equipped: true, color: 0x2563eb, value: 65 },
      { id: 4, name: 'Guard Shekel Pouch', type: 'wallet', rarity: 'rare', cap: 3500, mult: 1.25, tier: 1, equipped: true, color: 0xf59e0b, value: 65 },
    ],
    pets: [],
    nextItemId: 5,
    nextPetId: 1,
    totalKills: 0,
    muted: false,
  };
}

export function itemPowerScore(item: GearItem): number {
  return (item.dmg ?? 0) * 3 + (item.hp ?? 0) * 0.45 + (item.crit ?? 0) * 2.5 + (item.cap ?? 0) * 0.02 + (item.mult ?? 0) * 40;
}

export function rollLootItem(island: IslandId, isBoss: boolean, nextId: number): GearItem {
  const islandTier = island === 'telaviv' ? 1 : island === 'lostcity' ? 2 : 3;
  const r = Math.random() + (isBoss ? 0.38 : 0);
  let rarity: Rarity = 'common';
  if (r > 0.92 || (isBoss && Math.random() < 0.36)) rarity = 'legendary';
  else if (r > 0.65 || isBoss) rarity = 'epic';
  else if (r > 0.34) rarity = 'rare';

  const rarityMult = rarity === 'legendary' ? 2.6 : rarity === 'epic' ? 1.75 : rarity === 'rare' ? 1.3 : 1.0;
  const types: ItemType[] = isBoss ? ['sword', 'sword', 'armor', 'kippah'] : ['sword', 'armor', 'kippah', 'wallet'];
  const type = types[Math.floor(Math.random() * types.length)];

  if (type === 'sword') {
    const names = {
      telaviv: ['Harbor Cutlass', 'Bauhaus Saber', 'Allenby Steelblade', 'Warlord Cleaver'],
      lostcity: ['Dune Scimitar', 'Sunforged Kopesh', 'Oasis Claymore', 'Pharaoh Sunblade'],
      atlantis: ['Coral Glaive', 'Reef Rapier', 'Abyssal Edge', 'Sovereign Trident'],
    }[island];
    const idx = rarity === 'legendary' ? 3 : rarity === 'epic' ? 2 : rarity === 'rare' ? 1 : 0;
    const base = islandTier === 1 ? 30 : islandTier === 2 ? 64 : 112;
    return {
      id: nextId,
      name: names[idx],
      type,
      rarity,
      dmg: Math.round(base * rarityMult),
      crit: Math.round(5 + islandTier * 3 + (rarity === 'legendary' ? 12 : rarity === 'epic' ? 7 : rarity === 'rare' ? 3 : 0)),
      tier: islandTier,
      equipped: false,
      color: island === 'telaviv' ? 0x38bdf8 : island === 'lostcity' ? 0xfbbf24 : 0x2dd4bf,
      value: Math.round(45 * islandTier * rarityMult),
    };
  }

  if (type === 'armor') {
    const names = ['Linen Tunic', 'Guard Brigandine', 'Crusader Mail', 'Sovereign Aegis'];
    const idx = rarity === 'legendary' ? 3 : rarity === 'epic' ? 2 : rarity === 'rare' ? 1 : 0;
    const base = islandTier === 1 ? 140 : islandTier === 2 ? 320 : 580;
    return {
      id: nextId,
      name: names[idx],
      type,
      rarity,
      hp: Math.round(base * rarityMult),
      tier: islandTier,
      equipped: false,
      color: island === 'telaviv' ? 0x4f46e5 : island === 'lostcity' ? 0xd97706 : 0x0f766e,
      value: Math.round(48 * islandTier * rarityMult),
    };
  }

  if (type === 'kippah') {
    const names = ['White Kippah', 'Sapphire Kippah', 'Gilded Kippah', 'Crown Kippah'];
    const idx = rarity === 'legendary' ? 3 : rarity === 'epic' ? 2 : rarity === 'rare' ? 1 : 0;
    const base = islandTier === 1 ? 10 : islandTier === 2 ? 22 : 38;
    return {
      id: nextId,
      name: names[idx],
      type,
      rarity,
      dmg: Math.round(base * rarityMult),
      crit: Math.round(3 + islandTier * 2 + (rarity === 'legendary' ? 8 : 3)),
      tier: islandTier,
      equipped: false,
      color: rarity === 'legendary' ? 0xfbbf24 : rarity === 'epic' ? 0xa855f7 : 0x2563eb,
      value: Math.round(36 * islandTier * rarityMult),
    };
  }

  const names = ['Coin Satchel', 'Merchant Wallet', 'Treasury Case', 'Royal Vault'];
  const idx = rarity === 'legendary' ? 3 : rarity === 'epic' ? 2 : rarity === 'rare' ? 1 : 0;
  return {
    id: nextId,
    name: names[idx],
    type: 'wallet',
    rarity,
    cap: Math.round((islandTier === 1 ? 4500 : islandTier === 2 ? 12000 : 32000) * rarityMult),
    mult: +(1.2 + islandTier * 0.3 + (rarity === 'legendary' ? 1.2 : rarity === 'epic' ? 0.65 : rarity === 'rare' ? 0.3 : 0)).toFixed(2),
    tier: islandTier,
    equipped: false,
    color: 0xf59e0b,
    value: Math.round(52 * islandTier * rarityMult),
  };
}

export function rollPetForIsland(island: IslandId, nextId: number): PetItem {
  const pool: Array<Omit<PetItem, 'id' | 'equipped'>> =
    island === 'telaviv'
      ? [
          { name: 'Sabra Pup', kind: 'pup', rarity: 'rare', bonusDmg: 22, bonusHp: 65, bonusGold: 0.12, color: 0xf59e0b, accent: 0xfef3c7 },
          { name: 'Harbor Gull', kind: 'gull', rarity: 'rare', bonusDmg: 30, bonusHp: 40, bonusGold: 0.22, color: 0xf8fafc, accent: 0x38bdf8 },
          { name: 'Golem Core', kind: 'golem', rarity: 'epic', bonusDmg: 48, bonusHp: 140, bonusGold: 0.18, color: 0x64748b, accent: 0xa855f7 },
          { name: 'Sky Phoenix', kind: 'phoenix', rarity: 'legendary', bonusDmg: 75, bonusHp: 210, bonusGold: 0.4, color: 0xf97316, accent: 0xfde047 },
        ]
      : island === 'lostcity'
        ? [
            { name: 'Sun Scarab', kind: 'scarab', rarity: 'rare', bonusDmg: 52, bonusHp: 120, bonusGold: 0.28, color: 0xd97706, accent: 0xfde047 },
            { name: 'Oasis Pup', kind: 'pup', rarity: 'epic', bonusDmg: 74, bonusHp: 220, bonusGold: 0.25, color: 0xeab308, accent: 0x38bdf8 },
            { name: 'Solar Golem', kind: 'golem', rarity: 'epic', bonusDmg: 96, bonusHp: 310, bonusGold: 0.3, color: 0xb45309, accent: 0xfef08a },
            { name: 'Solar Phoenix', kind: 'phoenix', rarity: 'legendary', bonusDmg: 140, bonusHp: 420, bonusGold: 0.55, color: 0xef4444, accent: 0xfde047 },
          ]
        : [
            { name: 'Pearl Sprite', kind: 'pearl', rarity: 'epic', bonusDmg: 110, bonusHp: 300, bonusGold: 0.4, color: 0x2dd4bf, accent: 0xf0abfc },
            { name: 'Reef Gull', kind: 'gull', rarity: 'epic', bonusDmg: 128, bonusHp: 280, bonusGold: 0.45, color: 0x38bdf8, accent: 0xfbbf24 },
            { name: 'Abyss Golem', kind: 'golem', rarity: 'legendary', bonusDmg: 175, bonusHp: 490, bonusGold: 0.55, color: 0x0f766e, accent: 0x67e8f9 },
            { name: 'Tidal Phoenix', kind: 'phoenix', rarity: 'legendary', bonusDmg: 220, bonusHp: 620, bonusGold: 0.75, color: 0x06b6d4, accent: 0xfef08a },
          ];

  const roll = Math.random();
  const idx = roll > 0.9 ? 3 : roll > 0.62 ? 2 : roll > 0.3 ? 1 : 0;
  return { ...pool[idx], id: nextId, equipped: true };
}
