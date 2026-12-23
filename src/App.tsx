/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { GameEngine } from './game/engine';
import { createInitialState, type DamageLabel, type DropPopup, type HudSnapshot, type IslandId, type ModalId, type SkillAlloc } from './game/types';
import { HudOverlay } from './components/HudOverlay';
import { GameModals } from './components/GameModals';

function createInitialHud(): HudSnapshot {
  const s = createInitialState();
  return {
    island: s.island,
    hp: s.hp,
    maxHp: s.maxHp,
    gold: s.gold,
    goldCap: s.goldCap,
    goldMult: s.goldMult,
    level: s.level,
    xp: s.xp,
    xpNext: s.xpNext,
    power: 58,
    critChance: 19,
    moveSpeed: 15.2,
    potions: s.potions,
    maxPotions: s.maxPotions,
    skillPoints: s.skillPoints,
    comboStep: 0,
    comboTimer: 0,
    activePetName: null,
    activePetBonus: 'None',
    squadKills: 0,
    squadTarget: 12,
    enemiesAlive: 12,
    inBoat: false,
    nearWater: false,
    boatUnlocked: false,
    boatSpeed: 0,
    culledMeshes: 0,
    totalMeshes: 0,
    boss: null,
    nextMilestone: 'Next unlock: East Pack at Lv 10',
    cooldowns: { spin: 0, spinMax: 4.5, slam: 0, slamMax: 6.5, bolt: 0, boltMax: 2.8, dash: 0, dashMax: 1.6 },
    isBlocking: false,
    pointerLocked: false,
    interactPrompt: null,
    toast: null,
    muted: false,
    state: s,
  };
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const modalRef = useRef<ModalId>('none');

  const [hud, setHud] = useState<HudSnapshot>(() => createInitialHud());
  const [modal, setModal] = useState<ModalId>('none');
  const [damageLabels, setDamageLabels] = useState<DamageLabel[]>([]);
  const [drops, setDrops] = useState<DropPopup[]>([]);

  const updateModal = useCallback((next: ModalId) => {
    modalRef.current = next;
    setModal(next);
    engineRef.current?.setModalOpen(next !== 'none');
  }, []);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const engine = new GameEngine(container, {
      onHudUpdate: (snap) => setHud(snap),
      onDamageLabel: (lbl) => {
        setDamageLabels((prev) => [...prev.slice(-18), lbl]);
        window.setTimeout(() => {
          setDamageLabels((prev) => prev.filter((item) => item.id !== lbl.id));
        }, 900);
      },
      onDropPopup: (drop) => {
        setDrops((prev) => [...prev.slice(-4), drop]);
        window.setTimeout(() => {
          setDrops((prev) => prev.filter((item) => item.id !== drop.id));
        }, 4300);
      },
      onToggleModalByKey: (target) => {
        const next: ModalId = modalRef.current === target ? 'none' : target;
        updateModal(next);
      },
      onEscapeKey: () => {
        if (modalRef.current !== 'none') {
          updateModal('none');
        }
      },
    });
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [updateModal]);

  const handleMinimapMount = useCallback((canvas: HTMLCanvasElement | null) => {
    engineRef.current?.setMinimapCanvas(canvas);
  }, []);

  const handleWorldMapMount = useCallback((canvas: HTMLCanvasElement | null) => {
    engineRef.current?.setWorldMapCanvas(canvas);
  }, []);

  const handleSkillClick = useCallback((skill: 'spin' | 'slam' | 'bolt' | 'dash' | 'potion') => {
    const eng = engineRef.current;
    if (!eng) return;
    if (skill === 'spin') eng.triggerSpin();
    else if (skill === 'slam') eng.triggerSlam();
    else if (skill === 'bolt') eng.triggerBolt();
    else if (skill === 'dash') eng.triggerDash();
    else if (skill === 'potion') eng.usePotion();
  }, []);

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#08121f]">
      {/* Dedicated WebGL Mount Container — isolated from React HUD siblings */}
      <div ref={mountRef} className="absolute inset-0 h-full w-full" />

      <HudOverlay
        hud={hud}
        damageLabels={damageLabels}
        drops={drops}
        onMinimapMount={handleMinimapMount}
        onOpenModal={(m) => updateModal(m)}
        onToggleMute={() => engineRef.current?.toggleMute()}
        onToggleBoat={() => engineRef.current?.toggleBoat()}
        onSkillClick={handleSkillClick}
      />

      <GameModals
        modal={modal}
        hud={hud}
        onClose={() => updateModal('none')}
        onWorldMapMount={handleWorldMapMount}
        onEquipItem={(id) => engineRef.current?.equipItem(id)}
        onEquipBest={() => engineRef.current?.equipBest()}
        onMergeAll={() => engineRef.current?.mergeAll()}
        onSellUnused={() => engineRef.current?.sellUnused()}
        onTravel={(island: IslandId) => engineRef.current?.moveToIsland(island, true)}
        onRematchBoss={() => engineRef.current?.summonBossRematch()}
        onHatchEgg={() => engineRef.current?.hatchCurrentEgg()}
        onEquipPet={(id) => engineRef.current?.equipPet(id)}
        onUpgradeSkill={(stat: keyof SkillAlloc) => engineRef.current?.upgradeSkill(stat)}
        onSetLevel={(lvl) => engineRef.current?.setLevel(lvl)}
        onUnlockAllBosses={() => engineRef.current?.unlockAllBossesForTest()}
        onResetProgress={() => engineRef.current?.resetProgress()}
      />
    </div>
  );
}
