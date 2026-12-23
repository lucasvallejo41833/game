import React, { useEffect, useRef, useState } from 'react';
import {
  Anchor,
  Check,
  Coins,
  Compass,
  Crown,
  Lock,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Sword,
  Trash2,
  X,
} from 'lucide-react';
import {
  BOAT_UNLOCK_LEVEL,
  ISLAND_META,
  ISLAND_ORDER,
  RARITY_COLORS,
  isIslandRequirementMet,
  type HudSnapshot,
  type IslandId,
  type ItemType,
  type ModalId,
  type SkillAlloc,
} from '../game/types';

interface GameModalsProps {
  modal: ModalId;
  hud: HudSnapshot;
  onClose: () => void;
  onWorldMapMount: (canvas: HTMLCanvasElement | null) => void;
  onEquipItem: (id: number) => void;
  onEquipBest: () => void;
  onMergeAll: () => void;
  onSellUnused: () => void;
  onTravel: (island: IslandId) => void;
  onRematchBoss: () => void;
  onHatchEgg: () => void;
  onEquipPet: (id: number) => void;
  onUpgradeSkill: (stat: keyof SkillAlloc) => void;
  onSetLevel: (level: number) => void;
  onUnlockAllBosses: () => void;
  onResetProgress: () => void;
}

export const GameModals: React.FC<GameModalsProps> = ({
  modal,
  hud,
  onClose,
  onWorldMapMount,
  onEquipItem,
  onEquipBest,
  onMergeAll,
  onSellUnused,
  onTravel,
  onRematchBoss,
  onHatchEgg,
  onEquipPet,
  onUpgradeSkill,
  onSetLevel,
  onUnlockAllBosses,
  onResetProgress,
}) => {
  const [filter, setFilter] = useState<'all' | ItemType>('all');
  const [confirmReset, setConfirmReset] = useState(false);
  const [levelInput, setLevelInput] = useState<string>(String(hud.level));
  const worldMapRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (modal === 'levelmenu') {
      setLevelInput(String(hud.level));
    }
  }, [modal, hud.level]);

  useEffect(() => {
    if (modal === 'map') {
      onWorldMapMount(worldMapRef.current);
      return () => onWorldMapMount(null);
    }
    onWorldMapMount(null);
    return undefined;
  }, [modal, onWorldMapMount]);

  if (modal === 'none') return null;

  const { state } = hud;
  const filteredItems =
    filter === 'all' ? state.inventory : state.inventory.filter((i) => i.type === filter);

  const meta = ISLAND_META[state.island];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(4, 10, 20, 0.74)' }}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="flex max-h-[86vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-white/15 shadow-2xl"
        style={{ backgroundColor: '#0c1526' }}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-white">
              {modal === 'inventory' && 'Inventory & Forge'}
              {modal === 'map' && 'World Map'}
              {modal === 'pets' && 'Companions & Eggs'}
              {modal === 'character' && 'Hero Stats & Upgrades'}
              {modal === 'levelmenu' && 'Level Control Menu'}
            </h2>
            <p className="text-xs text-slate-400">
              {modal === 'inventory' && 'Mouse unlocked · Equip, merge 3 identical items, or sell surplus gear'}
              {modal === 'map' && 'Full archipelago chart · Reach Lv 50 to spawn your boat [E] & sail the buoy lanes'}
              {modal === 'pets' && 'Hatch eggs for permanent passive damage, health, and gold bonuses'}
              {modal === 'character' && `Level ${hud.level} · ${hud.skillPoints} Skill Point${hud.skillPoints === 1 ? '' : 's'} available`}
              {modal === 'levelmenu' && 'Shortcut: Ctrl + Shift + U · Adjust your hero level instantly to test squads, boats & islands'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 text-slate-300 transition-colors hover:border-rose-400/70 hover:text-white cursor-pointer"
            style={{ backgroundColor: '#132038' }}
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="modal-scroll flex-1 overflow-y-auto p-6">
          {modal === 'inventory' && (
            <div className="flex flex-col gap-5">
              {/* Action bar */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-900 p-1">
                  {(['all', 'sword', 'armor', 'kippah', 'wallet'] as const).map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setFilter(tab)}
                      className={`rounded-md px-3 py-1.5 text-xs font-medium capitalize transition-colors cursor-pointer whitespace-nowrap ${
                        filter === tab
                          ? 'bg-sky-600 text-white'
                          : 'text-slate-400 hover:text-slate-100'
                      }`}
                    >
                      {tab === 'all' ? 'All' : `${tab}s`}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onEquipBest}
                    className="flex items-center gap-1.5 rounded-lg bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-sky-500 cursor-pointer whitespace-nowrap"
                  >
                    <Check className="h-3.5 w-3.5" />
                    Equip Best
                  </button>
                  <button
                    type="button"
                    onClick={onMergeAll}
                    className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-500 cursor-pointer whitespace-nowrap"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Merge 3x
                  </button>
                  <button
                    type="button"
                    onClick={onSellUnused}
                    className="flex items-center gap-1.5 rounded-lg bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-amber-500 cursor-pointer whitespace-nowrap"
                  >
                    <Coins className="h-3.5 w-3.5" />
                    Sell Unused
                  </button>
                </div>
              </div>

              {/* Grid */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                {filteredItems.map((item) => {
                  const r = RARITY_COLORS[item.rarity];
                  return (
                    <div
                      key={item.id}
                      className={`flex flex-col justify-between gap-2.5 rounded-xl border p-3.5 ${r.border} ${r.bg} ${
                        item.equipped ? 'ring-2 ring-emerald-400/80' : ''
                      }`}
                    >
                      <div>
                        <div className="mb-1 flex items-center justify-between text-[10px] font-medium">
                          <span style={{ color: r.hex }}>{r.label}</span>
                          <span className="capitalize text-slate-400">{item.type}</span>
                        </div>
                        <div className="text-sm font-semibold leading-snug text-white">
                          {item.name}
                        </div>
                        <div className="font-mono-num mt-1.5 flex flex-col gap-0.5 text-xs text-sky-200">
                          {item.dmg ? <span>+{item.dmg} Damage</span> : null}
                          {item.hp ? <span>+{item.hp} Max HP</span> : null}
                          {item.crit ? <span>+{item.crit}% Crit</span> : null}
                          {item.cap ? <span>Cap ₪{item.cap.toLocaleString()}</span> : null}
                          {item.mult ? <span>{item.mult.toFixed(2)}x Shekels</span> : null}
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={item.equipped}
                        onClick={() => onEquipItem(item.id)}
                        className={`w-full rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                          item.equipped
                            ? 'bg-emerald-600/35 text-emerald-200 cursor-default'
                            : 'bg-sky-600 text-white hover:bg-sky-500 cursor-pointer'
                        }`}
                      >
                        {item.equipped ? 'Equipped' : 'Equip'}
                      </button>
                    </div>
                  );
                })}
              </div>
              {filteredItems.length === 0 && (
                <div className="py-10 text-center text-sm text-slate-400">
                  No items in this category yet. Defeat enemy squads or open chests to find loot.
                </div>
              )}
            </div>
          )}

          {modal === 'map' && (
            <div className="flex flex-col gap-4">
              {/* Full Archipelago World Map Canvas */}
              <div className="overflow-hidden rounded-xl border border-sky-400/35 bg-slate-950">
                <canvas
                  ref={worldMapRef}
                  width={680}
                  height={360}
                  className="block h-auto w-full"
                />
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 px-4 py-2 text-[11px] text-slate-300">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="flex items-center gap-1.5">
                      <span className="inline-block h-2.5 w-2.5 rounded-full bg-emerald-400" />
                      Squad Unlocked
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="inline-block h-2.5 w-2.5 rounded-full bg-rose-500" />
                      Level Locked
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="inline-block h-2.5 w-2.5 rotate-45 bg-amber-400" />
                      Boss Arena
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="inline-block w-4 border-t-2 border-dashed border-amber-400/75" />
                      Buoy Lane
                    </span>
                  </div>
                  <span className="flex items-center gap-1.5 font-medium text-sky-300">
                    <Anchor className="h-3.5 w-3.5" />
                    {hud.boatUnlocked
                      ? hud.inBoat
                        ? 'Currently Sailing'
                        : 'Boat Unlocked (Press E at shore)'
                      : `Boat unlocks at Lv ${BOAT_UNLOCK_LEVEL}`}
                  </span>
                </div>
              </div>

              {ISLAND_ORDER.map((id) => {
                const isl = ISLAND_META[id];
                const unlocked = isIslandRequirementMet(id, state.level, state.progress);
                const current = state.island === id;
                const prog = state.progress[id];
                const bossReqOk = !isl.reqBossOf || state.progress[isl.reqBossOf].bossDefeated;
                const lvlReqOk = state.level >= isl.reqLevel;
                return (
                  <div
                    key={id}
                    className={`flex flex-col justify-between gap-4 rounded-xl border p-5 sm:flex-row sm:items-center ${
                      current
                        ? 'border-sky-400/70 bg-sky-950/35'
                        : unlocked
                          ? 'border-white/15 bg-slate-900/70'
                          : 'border-white/8 bg-slate-950/50 opacity-85'
                    }`}
                  >
                    <div className="flex-1">
                      <div className="mb-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-400">
                        <span className={lvlReqOk ? 'font-semibold text-emerald-400' : 'font-semibold text-rose-300'}>
                          Requires Lv {isl.reqLevel}+
                        </span>
                        {isl.reqBossName && (
                          <>
                            <span>·</span>
                            <span className={bossReqOk ? 'text-emerald-400' : 'text-rose-300'}>
                              Defeat {isl.reqBossName}
                            </span>
                          </>
                        )}
                        <span>·</span>
                        <span>Squads Lv {isl.squadReqLevels.join(' / ')}</span>
                        <span>·</span>
                        <span className={prog.bossDefeated ? 'text-emerald-400' : 'text-amber-300'}>
                          Boss Lv {isl.bossReqLevel}+ ({prog.bossDefeated ? 'Defeated' : 'Active'})
                        </span>
                      </div>
                      <h3 className="font-display text-lg font-semibold text-white">
                        {isl.name}
                        {current && <span className="ml-2 text-xs font-medium text-sky-300">Current Island</span>}
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-slate-300">{isl.description}</p>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      {current && prog.bossDefeated && (
                        <button
                          type="button"
                          onClick={() => {
                            onRematchBoss();
                            onClose();
                          }}
                          className="flex items-center gap-1.5 rounded-lg border border-amber-400/60 bg-amber-950/60 px-3.5 py-2 text-xs font-semibold text-amber-200 transition-colors hover:bg-amber-900/70 cursor-pointer whitespace-nowrap"
                        >
                          <Crown className="h-3.5 w-3.5" />
                          Boss Rematch
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={!unlocked || current}
                        onClick={() => {
                          onTravel(id);
                          onClose();
                        }}
                        className={`flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                          current
                            ? 'bg-slate-800 text-slate-400 cursor-default'
                            : unlocked
                              ? 'bg-sky-600 text-white hover:bg-sky-500 cursor-pointer'
                              : 'bg-slate-900 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        {!unlocked ? <Lock className="h-3.5 w-3.5" /> : <Compass className="h-3.5 w-3.5" />}
                        {current ? 'Here' : unlocked ? 'Fast Sail' : 'Locked'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {modal === 'pets' && (
            <div className="flex flex-col gap-5">
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-amber-400/35 bg-amber-950/25 p-4">
                <div>
                  <div className="text-sm font-semibold text-amber-200">{meta.eggName}</div>
                  <div className="text-xs text-slate-300">
                    Hatch a companion from {meta.name} for passive Power, Max HP, and Shekel multipliers.
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onHatchEgg}
                  className="flex items-center gap-1.5 rounded-lg bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 transition-colors hover:bg-amber-400 cursor-pointer whitespace-nowrap"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Hatch (₪{meta.eggCost})
                </button>
              </div>

              {state.pets.length === 0 ? (
                <div className="py-12 text-center text-sm text-slate-400">
                  No companions hatched yet. Hatch the {meta.eggName} above or visit the egg pedestal in the central plaza.
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {state.pets.map((pet) => {
                    const r = RARITY_COLORS[pet.rarity];
                    return (
                      <div
                        key={pet.id}
                        className={`flex flex-col justify-between gap-3 rounded-xl border p-4 ${r.border} ${r.bg} ${
                          pet.equipped ? 'ring-2 ring-emerald-400/80' : ''
                        }`}
                      >
                        <div>
                          <div className="mb-1 flex items-center justify-between text-[10px]">
                            <span style={{ color: r.hex }} className="font-semibold">
                              {r.label}
                            </span>
                            <span className="capitalize text-slate-400">{pet.kind}</span>
                          </div>
                          <div className="text-sm font-semibold text-white">{pet.name}</div>
                          <div className="font-mono-num mt-1.5 flex flex-col gap-0.5 text-xs text-sky-200">
                            <span>+{pet.bonusDmg} Damage</span>
                            <span>+{pet.bonusHp} Max HP</span>
                            <span>+{Math.round(pet.bonusGold * 100)}% Shekels</span>
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={pet.equipped}
                          onClick={() => onEquipPet(pet.id)}
                          className={`w-full rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
                            pet.equipped
                              ? 'bg-emerald-600/35 text-emerald-200 cursor-default'
                              : 'bg-sky-600 text-white hover:bg-sky-500 cursor-pointer'
                          }`}
                        >
                          {pet.equipped ? 'Active' : 'Summon'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {modal === 'character' && (
            <div className="flex flex-col gap-6">
              {/* Stats Summary */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <StatBox label="Attack Power" value={String(hud.power)} />
                <StatBox label="Max Health" value={String(hud.maxHp)} />
                <StatBox label="Crit Chance" value={`${hud.critChance}%`} />
                <StatBox label="Shekel Mult" value={`${hud.goldMult.toFixed(2)}x`} />
                <StatBox label="Move Speed" value={`${hud.moveSpeed}`} />
                <StatBox label="Hero Level" value={`${hud.level}`} />
                <StatBox label="Total Kills" value={`${state.totalKills}`} />
                <StatBox label="Skill Points" value={`${hud.skillPoints}`} highlight={hud.skillPoints > 0} />
              </div>

              {/* Skill Upgrades */}
              <div className="flex flex-col gap-2.5">
                <h3 className="font-display text-sm font-semibold text-white">Attribute Upgrades</h3>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <UpgradeRow
                    title="Might"
                    desc="+8 Attack Power per rank"
                    rank={state.skills.might}
                    disabled={hud.skillPoints <= 0}
                    icon={<Sword className="h-4 w-4 text-rose-300" />}
                    onClick={() => onUpgradeSkill('might')}
                  />
                  <UpgradeRow
                    title="Vitality"
                    desc="+75 Max HP per rank"
                    rank={state.skills.vitality}
                    disabled={hud.skillPoints <= 0}
                    icon={<Shield className="h-4 w-4 text-emerald-300" />}
                    onClick={() => onUpgradeSkill('vitality')}
                  />
                  <UpgradeRow
                    title="Agility"
                    desc="+2.5% Crit & +0.75 Speed"
                    rank={state.skills.agility}
                    disabled={hud.skillPoints <= 0}
                    icon={<Compass className="h-4 w-4 text-sky-300" />}
                    onClick={() => onUpgradeSkill('agility')}
                  />
                  <UpgradeRow
                    title="Fortune"
                    desc="+14% Shekels gained"
                    rank={state.skills.fortune}
                    disabled={hud.skillPoints <= 0}
                    icon={<Coins className="h-4 w-4 text-amber-300" />}
                    onClick={() => onUpgradeSkill('fortune')}
                  />
                </div>
              </div>

              {/* Save Reset & Performance */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-4">
                <div className="flex flex-col gap-0.5 text-xs text-slate-400">
                  <span>Progress auto-saves locally in your browser.</span>
                  <span className="font-mono-num text-[11px] text-slate-500">
                    Active culling: {hud.culledMeshes} / {hud.totalMeshes} sector, LOD &amp; frustum objects culled
                  </span>
                </div>
                {!confirmReset ? (
                  <button
                    type="button"
                    onClick={() => setConfirmReset(true)}
                    className="flex items-center gap-1.5 rounded-lg border border-rose-500/40 px-3 py-1.5 text-xs font-semibold text-rose-300 transition-colors hover:border-rose-400 cursor-pointer whitespace-nowrap"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Reset Save
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmReset(false)}
                      className="rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmReset(false);
                        onResetProgress();
                        onClose();
                      }}
                      className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-500 cursor-pointer"
                    >
                      Confirm Reset
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
          {modal === 'levelmenu' && (
            <div className="flex flex-col gap-5">
              <div className="rounded-xl border border-sky-400/35 bg-slate-900/80 p-5">
                <div className="mb-3 flex items-center justify-between">
                  <div className="flex items-center gap-2 text-sm font-semibold text-sky-300">
                    <SlidersHorizontal className="h-4 w-4" />
                    Current Level: <span className="font-mono-num text-white">{hud.level}</span>
                  </div>
                  <span className="font-mono-num text-xs text-slate-400">Range 1 – 250</span>
                </div>

                <input
                  type="range"
                  min={1}
                  max={200}
                  value={Math.max(1, Math.min(200, Number(levelInput) || 1))}
                  onChange={(e) => setLevelInput(e.target.value)}
                  className="mb-4 w-full accent-sky-400 cursor-pointer"
                />

                <div className="flex flex-wrap items-center gap-3">
                  <input
                    type="number"
                    min={1}
                    max={250}
                    value={levelInput}
                    onChange={(e) => setLevelInput(e.target.value)}
                    className="font-mono-num w-28 rounded-lg border border-white/20 bg-slate-950 px-3 py-2 text-sm font-semibold text-white outline-none focus:border-sky-400"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const parsed = parseInt(levelInput, 10);
                      if (!Number.isNaN(parsed)) onSetLevel(parsed);
                    }}
                    className="rounded-lg bg-sky-600 px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-sky-500 cursor-pointer"
                  >
                    Apply Level
                  </button>
                  <button
                    type="button"
                    onClick={onUnlockAllBosses}
                    className="rounded-lg border border-emerald-400/50 bg-emerald-950/60 px-4 py-2 text-xs font-semibold text-emerald-200 transition-colors hover:bg-emerald-900/70 cursor-pointer"
                  >
                    Clear All Boss Gates
                  </button>
                </div>
              </div>

              <div>
                <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Quick Presets
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                  {[
                    { lvl: 1, label: 'Start' },
                    { lvl: 10, label: 'East Pack' },
                    { lvl: 25, label: 'South Squad' },
                    { lvl: 40, label: 'Golan Boss' },
                    { lvl: 50, label: 'Boat + LC' },
                    { lvl: 65, label: 'LC Mid' },
                    { lvl: 80, label: 'LC South' },
                    { lvl: 90, label: 'Pharaoh' },
                    { lvl: 100, label: 'Atlantis' },
                    { lvl: 140, label: 'Final Boss' },
                  ].map((p) => (
                    <button
                      key={p.lvl}
                      type="button"
                      onClick={() => {
                        setLevelInput(String(p.lvl));
                        onSetLevel(p.lvl);
                      }}
                      className={`flex flex-col items-center rounded-lg border px-2 py-2.5 text-center transition-colors cursor-pointer ${
                        hud.level === p.lvl
                          ? 'border-amber-400 bg-amber-950/50 text-amber-200'
                          : 'border-white/12 bg-slate-900/70 text-slate-200 hover:border-sky-400/70 hover:text-white'
                      }`}
                    >
                      <span className="font-mono-num text-sm font-bold">Lv {p.lvl}</span>
                      <span className="text-[10px] text-slate-400">{p.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const StatBox: React.FC<{ label: string; value: string; highlight?: boolean }> = ({
  label,
  value,
  highlight,
}) => (
  <div className={`rounded-xl border p-3 ${highlight ? 'border-amber-400/60 bg-amber-950/30' : 'border-white/10 bg-slate-900/70'}`}>
    <div className="text-[11px] text-slate-400">{label}</div>
    <div className={`font-mono-num mt-0.5 text-lg font-bold ${highlight ? 'text-amber-300' : 'text-white'}`}>
      {value}
    </div>
  </div>
);

const UpgradeRow: React.FC<{
  title: string;
  desc: string;
  rank: number;
  disabled: boolean;
  icon: React.ReactNode;
  onClick: () => void;
}> = ({ title, desc, rank, disabled, icon, onClick }) => (
  <div className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-slate-900/70 px-4 py-3">
    <div className="flex items-center gap-3">
      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-800">
        {icon}
      </div>
      <div>
        <div className="text-sm font-semibold text-white">
          {title} <span className="font-mono-num text-xs text-slate-400">Rank {rank}</span>
        </div>
        <div className="text-xs text-slate-400">{desc}</div>
      </div>
    </div>
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
        disabled
          ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
          : 'bg-sky-600 text-white hover:bg-sky-500 cursor-pointer'
      }`}
    >
      +1
    </button>
  </div>
);
