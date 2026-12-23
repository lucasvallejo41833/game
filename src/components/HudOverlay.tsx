import React, { useEffect, useRef } from 'react';
import {
  Anchor,
  Backpack,
  Coins,
  Compass,
  FlaskConical,
  Heart,
  Map,
  Package,
  Shield,
  Sparkles,
  Sword,
  User,
  Volume2,
  VolumeX,
  Wind,
  Zap,
  Flame,
  RotateCw,
} from 'lucide-react';
import { BOAT_UNLOCK_LEVEL, ISLAND_META, type DamageLabel, type DropPopup, type HudSnapshot, type ModalId } from '../game/types';

interface HudOverlayProps {
  hud: HudSnapshot;
  damageLabels: DamageLabel[];
  drops: DropPopup[];
  onMinimapMount: (canvas: HTMLCanvasElement | null) => void;
  onOpenModal: (modal: Exclude<ModalId, 'none'>) => void;
  onToggleMute: () => void;
  onToggleBoat: () => void;
  onSkillClick: (skill: 'spin' | 'slam' | 'bolt' | 'dash' | 'potion') => void;
}

export const HudOverlay: React.FC<HudOverlayProps> = ({
  hud,
  damageLabels,
  drops,
  onMinimapMount,
  onOpenModal,
  onToggleMute,
  onToggleBoat,
  onSkillClick,
}) => {
  const mmRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    onMinimapMount(mmRef.current);
    return () => onMinimapMount(null);
  }, [onMinimapMount]);

  const meta = ISLAND_META[hud.island];
  const hpPct = Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100));
  const xpPct = Math.max(0, Math.min(100, (hud.xp / Math.max(1, hud.xpNext)) * 100));
  const showBossBar = hud.boss && hud.boss.active && !hud.boss.defeated;
  const bossPct = hud.boss ? Math.max(0, Math.min(100, (hud.boss.hp / Math.max(1, hud.boss.maxHp)) * 100)) : 0;

  return (
    <div className="pointer-events-none fixed inset-0 z-10 overflow-hidden">
      {/* Subtle Center Crosshair (only while pointer locked) */}
      {hud.pointerLocked && (
        <div
          aria-hidden="true"
          className="fixed left-1/2 top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white/80"
          style={{ boxShadow: '0 0 6px rgba(15,23,42,0.75)' }}
        />
      )}

      {/* Floating Damage Numbers */}
      <div className="fixed inset-0 overflow-hidden">
        {damageLabels.map((lbl) => (
          <div
            key={lbl.id}
            className="dmg-pop"
            style={{
              left: lbl.x,
              top: lbl.y,
              color: lbl.color,
              fontSize: lbl.large ? '22px' : '16px',
            }}
          >
            {lbl.text}
          </div>
        ))}
      </div>

      {/* Top-Left: Hero Vitals & Active Quest */}
      <div className="fixed left-4 top-4 flex w-68 flex-col gap-2">
        <div
          className="rounded-xl border border-white/15 px-3.5 py-2.5"
          style={{ backgroundColor: 'rgba(10, 18, 32, 0.84)' }}
        >
          <div className="mb-1.5 flex items-baseline justify-between gap-2">
            <span className="font-display text-sm font-semibold tracking-wide text-amber-300 whitespace-nowrap">
              Israeli Crusaders 3D
            </span>
            <span className="font-mono-num text-xs text-slate-300 whitespace-nowrap">
              Lv {hud.level}
            </span>
          </div>

          {/* HP Bar */}
          <div className="relative mb-1.5 h-5 w-full overflow-hidden rounded-md border border-slate-700 bg-slate-900">
            <div
              className="h-full transition-transform duration-150 ease-out origin-left"
              style={{
                width: '100%',
                transform: `scaleX(${hpPct / 100})`,
                background: 'linear-gradient(90deg, #15803d, #22c55e)',
              }}
            />
            <div className="font-mono-num absolute inset-0 flex items-center justify-between px-2 text-[11px] font-semibold text-white drop-shadow">
              <Heart className="h-3 w-3 text-emerald-200" />
              <span>
                {hud.hp} / {hud.maxHp}
              </span>
            </div>
          </div>

          {/* XP Bar */}
          <div className="relative mb-2 h-3 w-full overflow-hidden rounded-sm border border-slate-700/80 bg-slate-900">
            <div
              className="h-full transition-transform duration-150 ease-out origin-left"
              style={{
                width: '100%',
                transform: `scaleX(${xpPct / 100})`,
                background: 'linear-gradient(90deg, #d97706, #fbbf24)',
              }}
            />
            <span className="font-mono-num absolute inset-0 flex items-center justify-center text-[9px] font-semibold text-white drop-shadow">
              {hud.xp} / {hud.xpNext} XP
            </span>
          </div>

          {/* Clean unboxed stat metadata */}
          <div className="font-mono-num flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-200">
            <span className="font-semibold text-amber-300">₪{hud.gold.toLocaleString()}</span>
            <span className="text-slate-500">/</span>
            <span className="text-slate-400">{hud.goldCap.toLocaleString()}</span>
            <span className="text-slate-500">·</span>
            <span>PWR {hud.power}</span>
            <span className="text-slate-500">·</span>
            <span>{hud.critChance}% Crit</span>
          </div>
          {hud.activePetName && (
            <div className="mt-1 text-[11px] text-sky-300">
              Pet: {hud.activePetName} <span className="text-slate-400">· {hud.activePetBonus}</span>
            </div>
          )}
        </div>

        {/* Island Quest Tracker */}
        <div
          className="rounded-xl border border-white/12 px-3.5 py-2"
          style={{ backgroundColor: 'rgba(10, 18, 32, 0.8)' }}
        >
          <div className="mb-1 flex items-center justify-between text-[11px]">
            <span className="font-semibold" style={{ color: meta.accentHex }}>
              {meta.name}
            </span>
            <span className="text-slate-400">{hud.enemiesAlive} active</span>
          </div>
          <div className="flex flex-col gap-0.5 text-xs text-slate-100">
            <div className="flex items-center justify-between">
              <span className="text-slate-300">Enemy Squads</span>
              <span className="font-mono-num font-semibold text-amber-300">
                {Math.min(hud.squadKills, hud.squadTarget)} / {hud.squadTarget}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-300">{meta.bossName}</span>
              <span
                className={`font-semibold ${
                  hud.boss?.defeated
                    ? 'text-emerald-400'
                    : hud.boss?.locked
                      ? 'text-slate-400'
                      : 'text-rose-300'
                }`}
              >
                {hud.boss?.defeated
                  ? 'Defeated'
                  : hud.boss?.locked
                    ? `Lv ${hud.boss.reqLevel}+ Locked`
                    : `Lv ${hud.boss?.reqLevel ?? meta.bossReqLevel}+ Ready`}
              </span>
            </div>
            <div className="mt-1 border-t border-white/10 pt-1 text-[11px] text-sky-300">
              {hud.nextMilestone}
            </div>
          </div>
        </div>

        {/* Boat Sailing Readout */}
        {hud.inBoat && (
          <div
            className="flex items-center justify-between rounded-xl border border-amber-400/50 px-3.5 py-2 text-xs text-amber-200"
            style={{ backgroundColor: 'rgba(10, 22, 38, 0.9)' }}
          >
            <span className="flex items-center gap-1.5 font-semibold">
              <Anchor className="h-3.5 w-3.5 text-amber-300" />
              Sailing
            </span>
            <span className="font-mono-num font-bold text-white">{hud.boatSpeed} kt</span>
          </div>
        )}
      </div>

      {/* Top-Center: Dramatic Boss Health Bar when engaged */}
      {showBossBar && hud.boss && (
        <div
          className="fixed left-1/2 top-4 w-[min(460px,54vw)] -translate-x-1/2 rounded-xl border border-amber-400/45 px-4 py-2.5"
          style={{ backgroundColor: 'rgba(15, 10, 14, 0.88)' }}
        >
          <div className="mb-1 flex items-baseline justify-between gap-3">
            <div className="truncate">
              <span className="font-display text-sm font-semibold text-amber-300">
                {hud.boss.name}
              </span>
              <span className="ml-2 text-[11px] text-slate-400">
                {hud.boss.title} · Phase {hud.boss.phase}
              </span>
            </div>
            <span className="font-mono-num text-xs font-semibold text-rose-300 whitespace-nowrap">
              {hud.boss.hp.toLocaleString()} / {hud.boss.maxHp.toLocaleString()}
            </span>
          </div>
          <div className="h-3.5 w-full overflow-hidden rounded border border-rose-950 bg-slate-950">
            <div
              className="h-full transition-transform duration-150 ease-out origin-left"
              style={{
                width: '100%',
                transform: `scaleX(${bossPct / 100})`,
                background:
                  hud.boss.phase === 2
                    ? 'linear-gradient(90deg, #dc2626, #f97316, #fbbf24)'
                    : 'linear-gradient(90deg, #991b1b, #ef4444)',
              }}
            />
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {hud.toast && (
        <div
          key={hud.toast.id}
          className={`toast-anim fixed left-1/2 z-40 rounded-lg border px-4 py-2 text-xs font-semibold shadow-lg whitespace-nowrap ${
            showBossBar ? 'top-24' : 'top-5'
          } ${
            hud.toast.tone === 'gold'
              ? 'border-amber-400/70 text-amber-200'
              : hud.toast.tone === 'danger'
                ? 'border-rose-400/70 text-rose-200'
                : hud.toast.tone === 'success'
                  ? 'border-emerald-400/70 text-emerald-200'
                  : 'border-sky-400/60 text-sky-100'
          }`}
          style={{ backgroundColor: 'rgba(10, 18, 32, 0.92)' }}
        >
          {hud.toast.text}
        </div>
      )}

      {/* Top-Right: Circular Minimap & Quick Keybind Buttons */}
      <div className="pointer-events-auto fixed right-4 top-4 flex flex-col items-end gap-2">
        <div className="relative rounded-full border-2 border-sky-400/70 p-0.5 shadow-lg" style={{ backgroundColor: 'rgba(10, 18, 32, 0.85)' }}>
          <canvas ref={mmRef} width={132} height={132} className="block rounded-full" />
          <div className="pointer-events-none absolute left-1/2 top-1 -translate-x-1/2 text-[9px] font-bold text-white/80 drop-shadow">
            N
          </div>
        </div>

        <div className="flex flex-col gap-1.5 w-36">
          <button
            type="button"
            onClick={() => onOpenModal('inventory')}
            className="flex items-center justify-between rounded-lg border border-white/15 px-3 py-1.5 text-xs font-semibold text-slate-100 transition-colors hover:border-sky-400/70 hover:text-white cursor-pointer whitespace-nowrap"
            style={{ backgroundColor: 'rgba(10, 18, 32, 0.86)' }}
          >
            <span className="flex items-center gap-1.5">
              <Backpack className="h-3.5 w-3.5 text-sky-300" />
              Inventory
            </span>
            <span className="font-mono-num text-[10px] text-slate-400">I</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenModal('map')}
            className="flex items-center justify-between rounded-lg border border-white/15 px-3 py-1.5 text-xs font-semibold text-slate-100 transition-colors hover:border-sky-400/70 hover:text-white cursor-pointer whitespace-nowrap"
            style={{ backgroundColor: 'rgba(10, 18, 32, 0.86)' }}
          >
            <span className="flex items-center gap-1.5">
              <Map className="h-3.5 w-3.5 text-amber-300" />
              World Map
            </span>
            <span className="font-mono-num text-[10px] text-slate-400">M</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenModal('pets')}
            className="flex items-center justify-between rounded-lg border border-white/15 px-3 py-1.5 text-xs font-semibold text-slate-100 transition-colors hover:border-sky-400/70 hover:text-white cursor-pointer whitespace-nowrap"
            style={{ backgroundColor: 'rgba(10, 18, 32, 0.86)' }}
          >
            <span className="flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-purple-300" />
              Pets
            </span>
            <span className="font-mono-num text-[10px] text-slate-400">P</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenModal('character')}
            className="flex items-center justify-between rounded-lg border border-white/15 px-3 py-1.5 text-xs font-semibold text-slate-100 transition-colors hover:border-sky-400/70 hover:text-white cursor-pointer whitespace-nowrap"
            style={{ backgroundColor: 'rgba(10, 18, 32, 0.86)' }}
          >
            <span className="flex items-center gap-1.5">
              <User className="h-3.5 w-3.5 text-emerald-300" />
              Hero{hud.skillPoints > 0 ? ` (+${hud.skillPoints})` : ''}
            </span>
            <span className="font-mono-num text-[10px] text-slate-400">C</span>
          </button>
          {hud.boatUnlocked && (hud.nearWater || hud.inBoat) && (
            <button
              type="button"
              onClick={onToggleBoat}
              className="flex items-center justify-between rounded-lg border border-amber-400/60 px-3 py-1.5 text-xs font-semibold text-amber-200 transition-colors hover:border-amber-300 cursor-pointer whitespace-nowrap"
              style={{ backgroundColor: 'rgba(20, 24, 38, 0.92)' }}
            >
              <span className="flex items-center gap-1.5">
                <Anchor className="h-3.5 w-3.5 text-amber-300" />
                {hud.inBoat ? 'Dock Boat' : 'Spawn Boat'}
              </span>
              <span className="font-mono-num text-[10px] text-amber-300/80">E</span>
            </button>
          )}
          <button
            type="button"
            onClick={onToggleMute}
            className="flex items-center justify-between rounded-lg border border-white/15 px-3 py-1.5 text-xs font-semibold text-slate-200 transition-colors hover:border-sky-400/70 cursor-pointer whitespace-nowrap"
            style={{ backgroundColor: 'rgba(10, 18, 32, 0.86)' }}
          >
            <span className="flex items-center gap-1.5">
              {hud.muted ? <VolumeX className="h-3.5 w-3.5 text-rose-300" /> : <Volume2 className="h-3.5 w-3.5 text-slate-300" />}
              {hud.muted ? 'Muted' : 'Sound'}
            </span>
          </button>
        </div>
      </div>

      {/* Interact Prompt Banner */}
      {hud.interactPrompt && (
        <div
          className="fixed bottom-28 left-1/2 -translate-x-1/2 rounded-lg border border-sky-400/80 px-4 py-2 text-xs font-semibold text-sky-100 shadow-lg whitespace-nowrap"
          style={{ backgroundColor: 'rgba(10, 18, 32, 0.92)' }}
        >
          {hud.interactPrompt}
        </div>
      )}

      {/* Bottom-Center: Action Hotbar & Quiet Hint */}
      <div className="fixed bottom-3.5 left-1/2 flex -translate-x-1/2 flex-col items-center gap-1.5">
        <div className="pointer-events-auto flex items-center gap-1.5">
          {/* LMB Combo */}
          <div
            className="relative flex h-13 w-13 flex-col items-center justify-center rounded-xl border border-sky-400/70 text-sky-100"
            style={{ backgroundColor: 'rgba(10, 18, 32, 0.88)' }}
          >
            <Sword className="h-5 w-5" />
            <span className="font-mono-num text-[9px] text-slate-300">
              {hud.comboTimer > 0 ? `x${hud.comboStep}` : 'LMB'}
            </span>
          </div>

          <SkillSlot
            keyLabel="2"
            cd={hud.cooldowns.spin}
            cdMax={hud.cooldowns.spinMax}
            accent="text-purple-300"
            icon={<RotateCw className="h-5 w-5" />}
            onClick={() => onSkillClick('spin')}
          />
          <SkillSlot
            keyLabel="3"
            cd={hud.cooldowns.slam}
            cdMax={hud.cooldowns.slamMax}
            accent="text-orange-300"
            icon={<Flame className="h-5 w-5" />}
            onClick={() => onSkillClick('slam')}
          />
          <SkillSlot
            keyLabel="4"
            cd={hud.cooldowns.bolt}
            cdMax={hud.cooldowns.boltMax}
            accent="text-cyan-300"
            icon={<Zap className="h-5 w-5" />}
            onClick={() => onSkillClick('bolt')}
          />
          <SkillSlot
            keyLabel="Q"
            cd={hud.cooldowns.dash}
            cdMax={hud.cooldowns.dashMax}
            accent="text-sky-300"
            icon={<Wind className="h-5 w-5" />}
            onClick={() => onSkillClick('dash')}
          />

          {/* Block / Parry */}
          <div
            className={`relative flex h-13 w-13 flex-col items-center justify-center rounded-xl border transition-colors ${
              hud.isBlocking ? 'border-sky-400 text-sky-200' : 'border-white/15 text-slate-200'
            }`}
            style={{ backgroundColor: 'rgba(10, 18, 32, 0.88)' }}
          >
            <Shield className="h-5 w-5" />
            <span className="font-mono-num text-[9px] text-slate-400">RMB/F</span>
          </div>

          {/* Potion */}
          <button
            type="button"
            onClick={() => onSkillClick('potion')}
            className="relative flex h-13 w-13 flex-col items-center justify-center rounded-xl border border-emerald-400/50 text-emerald-200 transition-colors hover:border-emerald-300 cursor-pointer"
            style={{ backgroundColor: 'rgba(10, 18, 32, 0.88)' }}
          >
            <FlaskConical className="h-5 w-5" />
            <span className="font-mono-num text-[9px] text-slate-300">
              5 ({hud.potions})
            </span>
          </button>
        </div>

        <div
          className="flex items-center gap-2 rounded-md border border-white/10 px-3 py-1 text-[11px] text-slate-300 whitespace-nowrap"
          style={{ backgroundColor: 'rgba(10, 18, 32, 0.76)' }}
        >
          <Compass className="h-3 w-3 text-sky-300" />
          {hud.inBoat
            ? 'W/S Throttle · A/D Steer · E Dock at Shore · M World Map · ESC Unlock Mouse'
            : hud.pointerLocked
              ? `WASD Move · Space Jump · ESC Unlock · I Gear · M Map · P Pets · C Hero${hud.boatUnlocked ? ' · E Boat at Shore' : ` · Boat Lv ${BOAT_UNLOCK_LEVEL}`}`
              : `Click world to aim & lock mouse · I Inventory · M Map · P Pets · C Hero${hud.boatUnlocked ? ' · E Boat at Shore' : ` · Boat Lv ${BOAT_UNLOCK_LEVEL}`}`}
        </div>
      </div>
      {/* Corner Drop Popups (Bottom-Right) */}
      {drops.length > 0 && (
        <div className="pointer-events-none fixed bottom-4 right-4 z-30 flex w-64 flex-col gap-1.5">
          {drops.map((d) => (
            <div
              key={d.id}
              className="drop-pop-anim flex items-center gap-2.5 rounded-lg border border-white/15 px-3 py-2 shadow-lg"
              style={{
                backgroundColor: 'rgba(10, 18, 32, 0.92)',
                borderColor: `${d.color}66`,
              }}
            >
              <div
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md"
                style={{ backgroundColor: `${d.color}22`, color: d.color }}
              >
                {d.kind === 'gold' && <Coins className="h-4 w-4" />}
                {d.kind === 'xp' && <Zap className="h-4 w-4" />}
                {d.kind === 'item' && <Package className="h-4 w-4" />}
                {d.kind === 'pet' && <Sparkles className="h-4 w-4" />}
                {d.kind === 'info' && <Compass className="h-4 w-4" />}
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate text-xs font-semibold" style={{ color: d.color }}>
                  {d.title}
                </div>
                {d.subtitle && (
                  <div className="truncate text-[10px] text-slate-300">{d.subtitle}</div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

const SkillSlot: React.FC<{
  keyLabel: string;
  cd: number;
  cdMax: number;
  accent: string;
  icon: React.ReactNode;
  onClick: () => void;
}> = ({ keyLabel, cd, cdMax, accent, icon, onClick }) => {
  const pct = cd > 0 ? Math.min(1, cd / Math.max(0.01, cdMax)) : 0;
  return (
    <button
      type="button"
      onClick={onClick}
      className={`relative flex h-13 w-13 flex-col items-center justify-center overflow-hidden rounded-xl border border-white/15 transition-colors hover:border-white/40 cursor-pointer ${accent}`}
      style={{ backgroundColor: 'rgba(10, 18, 32, 0.88)' }}
    >
      {icon}
      <span className="font-mono-num text-[9px] text-slate-300">{keyLabel}</span>
      {cd > 0 && (
        <div
          className="absolute inset-0 flex items-center justify-center bg-slate-950/75 font-mono-num text-xs font-bold text-white"
          style={{
            backgroundImage: `linear-gradient(to top, rgba(2,6,23,0.85) ${pct * 100}%, rgba(2,6,23,0.45) ${pct * 100}%)`,
          }}
        >
          {cd.toFixed(1)}
        </div>
      )}
    </button>
  );
};
