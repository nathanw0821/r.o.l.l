"use client";

import * as React from "react";
import {
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Lock,
  PawPrint,
  RotateCcw,
  Shield,
  Sparkles,
  Weight,
} from "lucide-react";
import { cn } from "@/lib/utils";
import worldPetsTruth from "@/data/truth/world-pets.json";
import {
  DEFAULT_PET_PROGRESSION_STORE,
  PET_BACKGROUND_PAPER,
  PET_MAX_LEVEL,
  PET_TRACKS,
  clampPetLevel,
  computeAccountPetTotals,
  derivedPetCarrierRank,
  derivedPetProwess,
  derivedSpeciesBuffRanks,
  getMilestoneStatus,
  getPetTrack,
  readPetProgressionStore,
  splitTrackIntoSpreads,
  unlockedSpeciesBuffIds,
  writePetProgressionStore,
  type PetMilestone,
  type PetProgressionStore,
  type PetSpeciesId,
} from "@/lib/builder/pet-progression";

export type PetsProgressionTabProps = {
  active: boolean;
  readOnly?: boolean;
  activeSpecies: PetSpeciesId | null;
  activeCarrierRank: 0 | 1 | 2 | 3;
  activeBuffs: string[];
  onApplyToBuilder: (species: PetSpeciesId, carrierRank: 0 | 1 | 2 | 3, unlockedBuffIds: string[]) => void;
  onClearBuilderPet: () => void;
};

export default function PetsProgressionTab({
  active,
  readOnly = false,
  activeSpecies,
  activeCarrierRank,
  activeBuffs,
  onApplyToBuilder,
  onClearBuilderPet,
}: PetsProgressionTabProps) {
  const [store, setStore] = React.useState<PetProgressionStore>(DEFAULT_PET_PROGRESSION_STORE);
  const [hydrated, setHydrated] = React.useState(false);
  const [selectedSpecies, setSelectedSpecies] = React.useState<PetSpeciesId>(activeSpecies ?? "dog");
  const [spreadIdx, setSpreadIdx] = React.useState<0 | 1 | 2>(0);
  const [showAllPages, setShowAllPages] = React.useState(false);
  const [selectedLevel, setSelectedLevel] = React.useState<number>(5);

  React.useEffect(() => {
    setStore(readPetProgressionStore());
    setHydrated(true);
  }, []);

  React.useEffect(() => {
    if (!hydrated) return;
    writePetProgressionStore(store);
  }, [store, hydrated]);

  React.useEffect(() => {
    if (activeSpecies) {
      setSelectedSpecies(activeSpecies);
    }
  }, [activeSpecies]);

  const track = React.useMemo(() => getPetTrack(selectedSpecies), [selectedSpecies]);
  const speciesState = store[selectedSpecies];
  const spreads = React.useMemo(() => splitTrackIntoSpreads(track.milestones), [track]);
  const currentSpread = spreads[spreadIdx] ?? spreads[0]!;
  const accountTotals = React.useMemo(() => computeAccountPetTotals(store), [store]);

  const prowess = derivedPetProwess(speciesState.level);
  const carrierRank = derivedPetCarrierRank(speciesState.level);
  const buffRanks = derivedSpeciesBuffRanks(speciesState.level);
  const speciesBuffMeta = React.useMemo(
    () => worldPetsTruth.buffs.filter((b) => b.species === selectedSpecies),
    [selectedSpecies],
  );

  const selectedMilestone =
    track.milestones.find((m) => m.level === selectedLevel) ?? track.milestones[0]!;

  const updateSpeciesLevel = (nextRaw: number) => {
    const nextLv = clampPetLevel(nextRaw);
    setStore((prev) => {
      const cur = prev[selectedSpecies];
      return {
        ...prev,
        [selectedSpecies]: {
          level: nextLv,
          claimed: cur.claimed.filter((lv) => lv <= nextLv),
        },
      };
    });
  };

  const toggleMilestoneClaimed = (milestoneLevel: number) => {
    setStore((prev) => {
      const cur = prev[selectedSpecies];
      const nextLv = cur.level < milestoneLevel ? milestoneLevel : cur.level;
      const exists = cur.claimed.includes(milestoneLevel);
      const nextClaimed = exists
        ? cur.claimed.filter((lv) => lv !== milestoneLevel)
        : [...cur.claimed, milestoneLevel].sort((a, b) => a - b);
      return {
        ...prev,
        [selectedSpecies]: {
          level: nextLv,
          claimed: nextClaimed,
        },
      };
    });
  };

  const claimAllUnlocked = () => {
    setStore((prev) => {
      const cur = prev[selectedSpecies];
      const unlockedLevels = track.milestones
        .filter((m) => m.level <= cur.level)
        .map((m) => m.level);
      return {
        ...prev,
        [selectedSpecies]: {
          ...cur,
          claimed: unlockedLevels,
        },
      };
    });
  };

  const resetSpecies = () => {
    setStore((prev) => ({
      ...prev,
      [selectedSpecies]: { level: 0, claimed: [] },
    }));
  };

  const selectSpeciesAndJump = (sp: PetSpeciesId) => {
    setSelectedSpecies(sp);
    const spTrack = getPetTrack(sp);
    setSelectedLevel(spTrack.milestones[0]?.level ?? 5);
  };

  const renderMilestoneNode = (m: PetMilestone) => {
    const status = getMilestoneStatus(m.level, speciesState.level, speciesState.claimed);
    const isSelected = selectedMilestone.level === m.level;
    return (
      <button
        key={m.level}
        type="button"
        onClick={() => setSelectedLevel(m.level)}
        aria-pressed={isSelected}
        aria-label={`Level ${m.level}: ${m.title} (${status})`}
        className={cn(
          "group relative flex flex-col items-center gap-1.5 rounded-xl border p-2.5 text-center transition-all cursor-pointer",
          isSelected
            ? "border-amber-400 bg-amber-950/40 ring-2 ring-amber-400/60 shadow-[0_0_16px_rgba(245,158,11,0.25)]"
            : status === "claimed"
            ? "border-emerald-500/60 bg-emerald-950/25 hover:border-emerald-400"
            : status === "claimable"
            ? "border-amber-500/60 bg-amber-950/20 hover:border-amber-400"
            : "border-slate-800 bg-[#0a0f16] hover:border-slate-600",
          m.tier === "major" && "ring-1 ring-inset ring-amber-400/25",
        )}
      >
        <div className="flex items-center justify-between w-full text-xs font-mono font-bold">
          <span
            className={cn(
              "px-1.5 py-0.5 rounded border",
              status === "claimed"
                ? "border-emerald-500/50 bg-emerald-950/80 text-emerald-300"
                : status === "claimable"
                ? "border-amber-400/60 bg-amber-950/80 text-amber-300"
                : "border-slate-700 bg-slate-900 text-slate-300",
            )}
          >
            Lv.{m.level}
          </span>
          {status === "claimed" ? (
            <span className="inline-flex items-center gap-0.5 text-emerald-300" title="Claimed">
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
          ) : status === "claimable" ? (
            <span className="inline-flex items-center gap-0.5 text-amber-300" title="Unlocked — ready to claim">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
          ) : (
            <span className="inline-flex items-center gap-0.5 text-slate-400" title="Locked">
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
          )}
        </div>

        <div className="relative h-16 w-16 sm:h-20 sm:w-20 rounded-lg overflow-hidden border border-slate-800 bg-[#06090e] shrink-0">
          <img
            src={m.icon}
            alt=""
            loading="lazy"
            decoding="async"
            className={cn(
              "h-full w-full object-contain transition-opacity",
              status === "locked" ? "opacity-55 grayscale-[35%]" : "opacity-100",
            )}
          />
          {m.tier === "major" && (
            <span className="absolute bottom-0.5 right-0.5 rounded bg-amber-500 px-1 text-xs font-black uppercase text-slate-950">
              ★
            </span>
          )}
        </div>

        <div className="w-full space-y-0.5 min-w-0">
          <div className="text-xs font-bold text-slate-100 leading-tight line-clamp-2 break-words">
            {m.title}
          </div>
          <div className="text-xs text-slate-400 truncate">{m.category}</div>
        </div>
      </button>
    );
  };

  return (
    <div className={cn("space-y-4 font-mono", active ? "block" : "hidden")}>
      {/* HEADER + ACCOUNT-WIDE TOTALS */}
      <section className="rounded-xl border border-emerald-500/40 bg-[#0c121a] p-4 sm:p-5 space-y-4 shadow-xl">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-800 pb-3.5">
          <div className="space-y-1">
            <div className="text-xs font-bold uppercase tracking-widest text-amber-400 flex items-center gap-1.5">
              <PawPrint className="h-4 w-4" aria-hidden="true" />
              <span>Patch 72 · World Pets 1:1 Progression Track</span>
            </div>
            <h2 className="text-lg sm:text-xl font-black text-white uppercase tracking-tight">
              Pet Progression &amp; Reward Tracker
            </h2>
            <p className="text-sm text-slate-300 max-w-3xl font-sans">
              Exact 1:1 match of all 4 species tracks (Levels 5–200, 120 live milestones). Track your species levels locally and apply unlocked Pet Carrier &amp; passive buffs straight into your build.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs shrink-0">
            <div className="rounded-lg border border-slate-800 bg-[#070b11] px-3 py-2">
              <div className="text-slate-400 uppercase font-bold">Milestones</div>
              <div className="text-sm font-black text-emerald-300">
                {accountTotals.unlockedMilestones}/{accountTotals.totalMilestones}
                <span className="ml-1 text-xs font-normal text-slate-400">({accountTotals.claimedMilestones} claimed)</span>
              </div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-[#070b11] px-3 py-2">
              <div className="text-slate-400 uppercase font-bold">Atoms / Coins</div>
              <div className="text-sm font-black text-amber-300">
                {accountTotals.atoms.unlocked.toLocaleString()} A · {accountTotals.perkCoins.unlocked} PC
              </div>
            </div>
            <div className="col-span-2 sm:col-span-1 rounded-lg border border-slate-800 bg-[#070b11] px-3 py-2">
              <div className="text-slate-400 uppercase font-bold">Modules / Boxes</div>
              <div className="text-sm font-black text-sky-300">
                {accountTotals.legendaryModules.unlocked} Mod · {accountTotals.lunchboxes.unlocked} Box
              </div>
            </div>
          </div>
        </div>

        {/* SPECIES DIAMOND BAR */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5" role="tablist" aria-label="Pet species progression tracks">
          {PET_TRACKS.map((spTrack) => {
            const spState = store[spTrack.id];
            const isSelected = selectedSpecies === spTrack.id;
            const isEquippedInBuild = activeSpecies === spTrack.id;
            const unlockedCount = spTrack.milestones.filter((m) => m.level <= spState.level).length;
            return (
              <button
                key={spTrack.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => selectSpeciesAndJump(spTrack.id)}
                className={cn(
                  "flex items-center gap-3 rounded-xl border p-2.5 text-left transition-all cursor-pointer",
                  isSelected
                    ? "border-amber-400 bg-amber-950/30 shadow-[0_0_16px_rgba(245,158,11,0.18)]"
                    : "border-slate-800 bg-[#080d14] hover:border-slate-600",
                )}
              >
                <img
                  src={spTrack.icon}
                  alt=""
                  className="h-12 w-12 rounded-lg border border-slate-700 bg-[#05080d] object-cover shrink-0"
                />
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-sm font-black text-white uppercase">{spTrack.name}</span>
                    {isEquippedInBuild && (
                      <span className="rounded border border-emerald-400/60 bg-emerald-950 px-1.5 py-0.2 text-xs font-bold text-emerald-300">
                        Active
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-amber-300 font-bold">
                    Lv. {spState.level} / {PET_MAX_LEVEL}
                  </div>
                  <div className="text-xs text-slate-400">
                    {unlockedCount}/30 unlocked · {spState.claimed.length} claimed
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* SPECIES LEVEL + BUILDER SYNC CONTROLS */}
        <div className="rounded-xl border border-slate-800 bg-[#070b11] p-3.5 space-y-3">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3 flex-1 min-w-0">
              <label htmlFor={`pet-level-${selectedSpecies}`} className="text-xs font-bold uppercase text-slate-200 shrink-0">
                {track.name} Level:
              </label>
              <input
                id={`pet-level-${selectedSpecies}`}
                type="range"
                min={0}
                max={PET_MAX_LEVEL}
                value={speciesState.level}
                onChange={(e) => updateSpeciesLevel(Number.parseInt(e.target.value, 10))}
                className="flex-1 min-w-[140px] accent-amber-400 cursor-pointer"
              />
              <input
                type="number"
                min={0}
                max={PET_MAX_LEVEL}
                aria-label={`${track.name} numeric level`}
                value={speciesState.level}
                onChange={(e) => updateSpeciesLevel(Number.parseInt(e.target.value || "0", 10))}
                className="w-20 rounded border border-slate-700 bg-slate-900 px-2 py-1 text-center text-sm font-black text-amber-300"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {[0, 30, 70, 100, 170, 200].map((lv) => (
                <button
                  key={lv}
                  type="button"
                  onClick={() => updateSpeciesLevel(lv)}
                  className={cn(
                    "min-h-8 px-2.5 rounded border text-xs font-bold cursor-pointer transition-colors",
                    speciesState.level === lv
                      ? "border-amber-400 bg-amber-500 text-slate-950"
                      : "border-slate-700 bg-slate-900 text-slate-200 hover:border-amber-400/60",
                  )}
                >
                  Lv.{lv}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-2 border-t border-slate-800/80">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 rounded border border-slate-700 bg-slate-900 px-2.5 py-1 text-slate-200">
                <Shield className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                <span>
                  Pet Prowess: <strong className="text-amber-300">R{prowess.rank} ({prowess.damageMultiplier}x DMG)</strong>
                </span>
              </span>
              <span className="inline-flex items-center gap-1.5 rounded border border-slate-700 bg-slate-900 px-2.5 py-1 text-slate-200">
                <Weight className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                <span>
                  Pet Carrier: <strong className="text-emerald-300">R{carrierRank} (+{carrierRank * 10} CW)</strong>
                </span>
              </span>
              {speciesBuffMeta.map((buff, idx) => {
                const rank = idx === 0 ? buffRanks.primaryRank : buffRanks.secondaryRank;
                const equipped = activeBuffs.includes(buff.id);
                return (
                  <span
                    key={buff.id}
                    className={cn(
                      "inline-flex items-center gap-1 rounded border px-2.5 py-1",
                      rank > 0
                        ? "border-sky-500/50 bg-sky-950/40 text-sky-200"
                        : "border-slate-800 bg-slate-900/60 text-slate-400",
                    )}
                  >
                    <span>{buff.name}:</span>
                    <strong>{rank > 0 ? `R${rank}` : "Locked"}</strong>
                    {equipped ? <span className="text-emerald-300 font-bold">· On</span> : null}
                  </span>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {!readOnly && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      const unlocked = unlockedSpeciesBuffIds(selectedSpecies, speciesState.level);
                      onApplyToBuilder(selectedSpecies, carrierRank, unlocked);
                    }}
                    className="min-h-9 inline-flex items-center gap-1.5 rounded-lg border border-emerald-400 bg-emerald-500 px-3 py-1.5 text-xs font-black uppercase text-slate-950 hover:bg-emerald-400 transition-colors cursor-pointer"
                  >
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      {activeSpecies === selectedSpecies && activeCarrierRank === carrierRank
                        ? `Synced to Builder (+${carrierRank * 10} CW)`
                        : `Use ${track.name} in Builder (+${carrierRank * 10} CW)`}
                    </span>
                  </button>
                  {activeSpecies === selectedSpecies && (
                    <button
                      type="button"
                      onClick={onClearBuilderPet}
                      className="min-h-9 inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-bold text-slate-200 hover:border-rose-400 hover:text-rose-200 cursor-pointer"
                    >
                      Unequip from Build
                    </button>
                  )}
                </>
              )}
              <button
                type="button"
                onClick={claimAllUnlocked}
                disabled={speciesState.level < 5}
                className="min-h-9 inline-flex items-center gap-1 rounded-lg border border-amber-500/60 bg-amber-950/40 px-2.5 py-1.5 text-xs font-bold text-amber-200 hover:bg-amber-900/50 disabled:opacity-45 cursor-pointer disabled:cursor-default"
              >
                Claim All Unlocked
              </button>
              <button
                type="button"
                onClick={resetSpecies}
                aria-label={`Reset ${track.name} progress`}
                className="min-h-9 inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-bold text-slate-300 hover:text-white cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Reset</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* IN-GAME TWO-PAGE FIELD GUIDE SPREAD + DETAILS INSPECTOR */}
      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] gap-4 items-start">
        <section
          aria-label={`${track.name} progression track pages`}
          className="relative overflow-hidden rounded-xl border border-amber-500/40 bg-[#0c121a] p-4 sm:p-5 space-y-4 shadow-xl"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-[0.05] bg-cover bg-center"
            style={{ backgroundImage: `url(${PET_BACKGROUND_PAPER})` }}
          />
          <div className="relative z-10 space-y-4">
            {/* SPREAD NAVIGATION BAR */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <BookOpen className="h-4 w-4 text-amber-400" aria-hidden="true" />
                <span className="text-sm font-black uppercase text-white">
                  {track.name} Track · {showAllPages ? "All 30 Milestones (Lv. 5–200)" : `${currentSpread.label} (${currentSpread.rangeLabel})`}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {!showAllPages && (
                  <>
                    <button
                      type="button"
                      onClick={() => setSpreadIdx((prev) => (prev > 0 ? ((prev - 1) as 0 | 1 | 2) : 0))}
                      disabled={spreadIdx === 0}
                      aria-label="Previous progression pages"
                      className="min-h-9 inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs font-bold text-slate-200 hover:border-amber-400 disabled:opacity-40 cursor-pointer disabled:cursor-default"
                    >
                      <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                      <span>Prev</span>
                    </button>
                    {spreads.map((sp) => (
                      <button
                        key={sp.spreadIndex}
                        type="button"
                        onClick={() => setSpreadIdx(sp.spreadIndex)}
                        className={cn(
                          "min-h-9 px-2.5 py-1 rounded border text-xs font-bold cursor-pointer",
                          spreadIdx === sp.spreadIndex
                            ? "border-amber-400 bg-amber-500 text-slate-950"
                            : "border-slate-700 bg-slate-900 text-slate-200 hover:border-amber-400/60",
                        )}
                      >
                        {sp.label}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setSpreadIdx((prev) => (prev < 2 ? ((prev + 1) as 0 | 1 | 2) : 2))}
                      disabled={spreadIdx === 2}
                      aria-label="Next progression pages"
                      className="min-h-9 inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs font-bold text-slate-200 hover:border-amber-400 disabled:opacity-40 cursor-pointer disabled:cursor-default"
                    >
                      <span>Next</span>
                      <ChevronRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setShowAllPages((v) => !v)}
                  aria-pressed={showAllPages}
                  className={cn(
                    "min-h-9 px-2.5 py-1 rounded border text-xs font-bold cursor-pointer",
                    showAllPages
                      ? "border-emerald-400 bg-emerald-500 text-slate-950"
                      : "border-slate-700 bg-slate-900 text-slate-200 hover:border-emerald-400/60",
                  )}
                >
                  {showAllPages ? "Book View" : "All 30"}
                </button>
              </div>
            </div>

            {/* LEVEL PROGRESS TRACK BAR */}
            <div className="space-y-1">
              <div className="flex justify-between text-xs text-slate-300">
                <span>Lv. 0</span>
                <span className="font-bold text-amber-300">
                  {track.name} Lv. {speciesState.level} ({Math.round((speciesState.level / PET_MAX_LEVEL) * 100)}%)
                </span>
                <span>Lv. {PET_MAX_LEVEL}</span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-slate-950 border border-slate-800 overflow-hidden">
                <div
                  className="h-full bg-amber-400 transition-all duration-300"
                  style={{ width: `${(speciesState.level / PET_MAX_LEVEL) * 100}%` }}
                />
              </div>
            </div>

            {/* PAGES GRID */}
            {showAllPages ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5">
                {track.milestones.map((m) => renderMilestoneNode(m))}
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="rounded-xl border border-slate-800 bg-[#080d13]/90 p-3 space-y-2.5">
                  <div className="flex items-center justify-between text-xs font-bold uppercase text-slate-300 border-b border-slate-800 pb-1.5">
                    <span>{currentSpread.leftPageLabel}</span>
                    <span className="text-amber-300">
                      Lv. {currentSpread.leftPage[0]?.level}–{currentSpread.leftPage.at(-1)?.level}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {currentSpread.leftPage.map((m) => renderMilestoneNode(m))}
                  </div>
                </div>

                <div className="rounded-xl border border-slate-800 bg-[#080d13]/90 p-3 space-y-2.5">
                  <div className="flex items-center justify-between text-xs font-bold uppercase text-slate-300 border-b border-slate-800 pb-1.5">
                    <span>{currentSpread.rightPageLabel}</span>
                    <span className="text-amber-300">
                      Lv. {currentSpread.rightPage[0]?.level}–{currentSpread.rightPage.at(-1)?.level}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {currentSpread.rightPage.map((m) => renderMilestoneNode(m))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* RIGHT INSPECTOR PANEL (ProgressionDetailsPanel) */}
        <aside
          aria-label="Selected reward details"
          className="rounded-xl border border-slate-800 bg-[#0c121a] p-4 sm:p-5 space-y-4 shadow-xl"
        >
          {(() => {
            const st = getMilestoneStatus(selectedMilestone.level, speciesState.level, speciesState.claimed);
            return (
              <>
                <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
                  <span className="text-xs font-bold uppercase tracking-wider text-amber-400">
                    Milestone #{selectedMilestone.index} · Level {selectedMilestone.level}
                  </span>
                  <span
                    className={cn(
                      "rounded border px-2 py-0.5 text-xs font-black uppercase",
                      st === "claimed"
                        ? "border-emerald-500/50 bg-emerald-950 text-emerald-300"
                        : st === "claimable"
                        ? "border-amber-400/60 bg-amber-950 text-amber-300"
                        : "border-slate-700 bg-slate-900 text-slate-300",
                    )}
                  >
                    {st === "claimed" ? "Claimed" : st === "claimable" ? "Unlocked" : "Locked"}
                  </span>
                </div>

                <div className="flex flex-col items-center text-center gap-3 py-2">
                  <div className="h-32 w-32 rounded-xl border border-slate-700 bg-[#06090e] p-2 shadow-inner">
                    <img
                      src={selectedMilestone.icon}
                      alt={selectedMilestone.title}
                      className="h-full w-full object-contain"
                    />
                  </div>
                  <div className="space-y-1">
                    <div className="text-xs uppercase tracking-wider font-bold text-sky-300">
                      {selectedMilestone.category}
                      {selectedMilestone.tier === "major" ? " · Major Milestone" : ""}
                    </div>
                    <h3 className="text-lg font-black text-white">{selectedMilestone.title}</h3>
                  </div>
                </div>

                <p className="rounded-lg border border-slate-800 bg-[#070b11] p-3 text-sm text-slate-200 leading-relaxed font-sans">
                  {selectedMilestone.description}
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-1 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => toggleMilestoneClaimed(selectedMilestone.level)}
                    className={cn(
                      "min-h-10 w-full rounded-lg border px-3 py-2 text-xs font-black uppercase transition-colors cursor-pointer",
                      st === "claimed"
                        ? "border-emerald-500/60 bg-emerald-950 text-emerald-200 hover:bg-emerald-900/60"
                        : "border-amber-400 bg-amber-500 text-slate-950 hover:bg-amber-400",
                    )}
                  >
                    {st === "claimed"
                      ? "Marked Claimed (Click to Unclaim)"
                      : speciesState.level < selectedMilestone.level
                      ? `Level Up to ${selectedMilestone.level} & Claim`
                      : "Mark Reward Claimed"}
                  </button>
                  <button
                    type="button"
                    onClick={() => updateSpeciesLevel(selectedMilestone.level)}
                    className="min-h-10 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-bold text-slate-200 hover:border-amber-400 cursor-pointer"
                  >
                    Set {track.name} Level to Lv. {selectedMilestone.level}
                  </button>
                </div>
              </>
            );
          })()}
        </aside>
      </div>
    </div>
  );
}
