"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import {
  CheckCircle2,
  Terminal,
  Share2,
  Copy,
  Check,
  Link2,
  Radio,
  RefreshCw,
  X,
  AlertTriangle,
  GitFork,
} from "lucide-react";
import NukesDragonsImportModal from "@/components/perks/nukes-dragons-import-modal";
import { useDensityCompact } from "@/lib/hooks/use-density-compact";
import BuilderMasterTabNav, { type BuilderMasterTab } from "@/components/builder/builder-master-tab-nav";
import IrisBuildAuditor from "@/components/guide-index/iris-build-auditor";
import LegendaryModPickerDialog from "@/components/builder/legendary-mod-picker-dialog";
import { TurnstileWidget } from "@/components/turnstile-widget";
import { modDeepLinkPick, resolveModParam } from "@/lib/links/cross-links";
import PerkDeckTab from "@/components/builder/tabs/perk-deck-tab";
import BiometricsTab from "@/components/builder/tabs/biometrics-tab";
import CombatDpsTab from "@/components/builder/tabs/combat-dps-tab";
import PetsProgressionTab from "@/components/builder/tabs/pets-progression-tab";
import worldPetsTruth from "@/data/truth/world-pets.json";
import { PET_TRACKS, type PetSpeciesId } from "@/lib/builder/pet-progression";
import DiagnosticsHudColumn from "@/components/builder/tabs/gear/diagnostics-hud-column";
import ChassisBayColumn from "@/components/builder/tabs/gear/chassis-bay-column";
import AuxLogisticsColumn from "@/components/builder/tabs/gear/aux-logistics-column";
import ArmoryMatrixSection from "@/components/builder/tabs/gear/armory-matrix-section";
import GearPickerDialog from "@/components/builder/gear-picker-dialog";
import { underarmorBasePieceIdForShell } from "@/lib/builder/loadout-mode";
import { isStrangeInNumbersActive, sanitizeMutationIds } from "@/lib/builder/sandbox-mutations";
import { calculateVitalsSheet } from "@/lib/builder/vitals-sheet";
import type { BuilderEquipmentKind } from "@/lib/builder/types";
import { useBuilderModCatalog } from "@/components/builder/hooks/use-builder-mod-catalog";
import { useBuilderTotals } from "@/components/builder/hooks/use-builder-totals";
import { useLegendaryBench } from "@/components/builder/hooks/use-legendary-bench";
import { useBuilderShare } from "@/components/builder/hooks/use-builder-share";
import { useLearnedBasePieces } from "@/components/builder/hooks/use-learned-base-pieces";
import { isUniqueBaseItem } from "@/lib/truth/unique-items";
import { getArmorSetBonusTags } from "@/lib/builder/armor-set-bonuses";
import { useBuilderPayload } from "@/components/builder/hooks/use-builder-payload";
import { useBuilderBootstrap } from "@/components/builder/hooks/use-builder-bootstrap";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { calculateCombatFirepower } from "@/lib/builder/combat-firepower-engine";
import {
  type CombatSwitchboardState,
  createDefaultCombatSwitchboardState,
  resolveHitLocation,
  resolveTargetRange,
} from "@/components/builder/builder-combat-switchboard";
import { BASE_GEAR_PIECES } from "@/lib/builder/base-gear";
import BuilderGearComparisonModal from "@/components/builder/builder-gear-comparison-modal";
import {
  buildShoppingList,
  listEquippedModsInBenchOrder,
  stripGhoulBlockedLegendarySelections,
} from "@/lib/builder/compatibility";
import { applyUniqueArmorLocks, stripFixedUniqueArmorStars } from "@/lib/builder/unique-armor";
import {
  type BuilderPayload,
} from "@/lib/builder/types";
import { useLocalProgress } from "@/components/use-local-progress";
import { cn } from "@/lib/utils";
import {
  BuilderBetaGate,
} from "@/components/builder/builder-beta-gate";
import { triggerBuilderAchievement } from "@/actions/builder-achievements";

export type BuilderExperimentClientProps = {
  initialLearnedBasePieceIds?: string[];
  isAdmin?: boolean;
  initialTab?: BuilderMasterTab;
  readOnly?: boolean;
  initialPayload?: BuilderPayload;
  sharedTransmissionTitle?: string;
  sharedTransmissionSlug?: string;
  sharedTransmissionId?: string;
  isOwner?: boolean;
};

export default function BuilderExperimentClient({
  initialLearnedBasePieceIds,
  isAdmin = false,
  initialTab = "gear",
  readOnly = false,
  initialPayload,
  sharedTransmissionTitle,
  sharedTransmissionSlug,
  sharedTransmissionId,
  isOwner = false,
}: BuilderExperimentClientProps) {
  const { data: session, status: sessionStatus } = useSession();
  const isSignedIn =
    sessionStatus === "authenticated" && Boolean(session?.user?.id);
  const currentUserId = session?.user?.id;

  const searchParams = useSearchParams();
  const tabParam = searchParams?.get("tab");
  const editSlug = searchParams?.get("edit");
  const loadSlug = searchParams?.get("load");
  const targetTransmissionSlug = editSlug || loadSlug;

  const [masterTab, setMasterTab] = React.useState<BuilderMasterTab>(
    (tabParam === "gear" || tabParam === "perks" || tabParam === "biometrics" || tabParam === "combat" || tabParam === "pets" || tabParam === "iris")
      ? (tabParam as BuilderMasterTab)
      : initialTab
  );

  React.useEffect(() => {
    if (tabParam === "gear" || tabParam === "perks" || tabParam === "biometrics" || tabParam === "combat" || tabParam === "pets" || tabParam === "iris") {
      setMasterTab(tabParam as BuilderMasterTab);
    }
  }, [tabParam]);

  const switchTab = React.useCallback((newTab: BuilderMasterTab) => {
    setMasterTab(newTab);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      if (!readOnly) {
        url.pathname = "/build";
      }
      url.searchParams.set("tab", newTab);
      window.history.replaceState({}, "", url.toString());
    }
  }, [readOnly]);

  const { mods, loadError } = useBuilderModCatalog();

  // Persistence state
  const [isMounted, setIsMounted] = React.useState(false);

  React.useEffect(() => {
    if (isMounted) {
      triggerBuilderAchievement("diagnostic_access");
    }
  }, [isMounted]);

  const clearPickRef = React.useRef<() => void>(() => {});
  const {
    payload,
    setPayload,
    activeWeaponId,
    setActiveWeaponId,
    setActiveChassisId,
    savedLoadouts,
    setSavedLoadouts,
    activeLoadoutIndex,
    switchboardState,
    setSwitchboardState,
    equippedPerkCards,
    setEquippedPerkCards,
    isNdImportOpen,
    setIsNdImportOpen,
    importedBuildForPerkBuilder,
    piece,
    activeWeaponPiece,
    activeWeaponAttachments,
    activeChassisPiece,
    isPA,
    isMultiPiece,
    baseStarsContextLabel,
    buffSpecial,
    setBase,
    armorMode,
    setArmorMode,
    completePowerArmorSet,
    setArmorCraftingField,
    clearPiece,
    setWeaponInnateSlot,
    saveLoadout,
    loadLoadout,
    handlePerkLoadoutChange,
    handleApplyNdBuild,
  } = useBuilderPayload({
    initialPayload,
    readOnly,
    isMounted,
    mods,
    onClearPick: () => clearPickRef.current(),
  });

  const { map: localProgress } = useLocalProgress(true);
  const updatePetSwitchboard = React.useCallback(
    (
      updater:
        | Partial<CombatSwitchboardState>
        | ((base: CombatSwitchboardState) => Partial<CombatSwitchboardState>),
    ) => {
      setSwitchboardState((prev) => {
        const base: CombatSwitchboardState =
          prev ?? createDefaultCombatSwitchboardState({ isGhoul: Boolean(payload.ghoul) });
        const patch = typeof updater === "function" ? updater(base) : updater;
        return { ...base, ...patch };
      });
    },
    [payload.ghoul, setSwitchboardState],
  );
  const [weaponSubMenu, setWeaponSubMenu] = React.useState<"attachments" | "stars" | "matrix">("attachments");
  // One target dummy for the whole firepower call: weak-spot multiplier, Exterminator penetration
  // and the landed numbers all read it (the matrix's selector used to re-run only the mitigation).
  const [targetDummyId, setTargetDummyId] = React.useState<string>("scorchbeast-queen");
  const isCompactDensity = useDensityCompact();
  const [isComparisonOpen, setIsComparisonOpen] = React.useState(false);
  // Scoped gear picker (one category at a time), opened from the Chassis Bay.
  const [pickerKind, setPickerKind] = React.useState<BuilderEquipmentKind | null>(null);
  const pickerOpenerRef = React.useRef<HTMLElement | null>(null);
  const openPicker = React.useCallback((kind: BuilderEquipmentKind) => {
    pickerOpenerRef.current =
      typeof document !== "undefined" && document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    setPickerKind(kind);
  }, []);

  const {
    showBetaPrompt,
    setShowBetaPrompt,
    hasBuilderAccess,
    acceptBuilderBeta,
  } = useBuilderBootstrap({
    isAdmin,
    readOnly,
    isMounted,
    setIsMounted,
    setPayload,
    setSavedLoadouts,
    setSwitchboardState,
    setActiveWeaponId,
    setActiveChassisId,
  });

  // Deep link `?piece=<baseGearId>` (e.g. from a linkified unique item name): selects that base
  // piece once the working build has been restored. Ignored for read-only/shared views, when a
  // shared build is being loaded (`?load=` / `?edit=`), and for ids not in BASE_GEAR_PIECES.
  const pieceParam = searchParams?.get("piece")?.trim() ?? "";
  const appliedPieceRef = React.useRef<string | null>(null);
  React.useEffect(() => {
    if (!isMounted || readOnly || targetTransmissionSlug) return;
    if (!pieceParam || appliedPieceRef.current === pieceParam) return;
    appliedPieceRef.current = pieceParam;
    if (!BASE_GEAR_PIECES.some((p) => p.id === pieceParam)) return;
    setBase(pieceParam);
  }, [isMounted, readOnly, targetTransmissionSlug, pieceParam, setBase]);

  // Deep link `?mutation=<id>` (from a linkified mutation name in the guides): adds that mutation
  // to the working build once. Same guards as `?piece=`; unknown ids are ignored.
  const mutationParam = searchParams?.get("mutation")?.trim() ?? "";
  const appliedMutationRef = React.useRef<string | null>(null);
  React.useEffect(() => {
    if (!isMounted || readOnly || targetTransmissionSlug) return;
    if (!mutationParam || appliedMutationRef.current === mutationParam) return;
    appliedMutationRef.current = mutationParam;
    const [id] = sanitizeMutationIds([mutationParam]);
    if (!id) return;
    setPayload((p) => (p.mutationIds.includes(id) ? p : { ...p, mutationIds: [...p.mutationIds, id] }));
  }, [isMounted, readOnly, targetTransmissionSlug, mutationParam, setPayload]);

  const {
    learnedBasePieceIds,
    learnedToggleError,
    pendingLearnedPieceId,
    toggleLearnedBasePiece,
  } = useLearnedBasePieces({
    initialLearnedBasePieceIds,
    isSignedIn,
    piece,
  });

  const inBayIds = React.useMemo(() => {
    const ids = new Set<string>([activeChassisPiece.id, activeWeaponPiece.id]);
    const shellRow = isPA ? null : underarmorBasePieceIdForShell(payload.underarmor.shellId);
    if (shellRow) ids.add(shellRow);
    return ids;
  }, [activeChassisPiece.id, activeWeaponPiece.id, isPA, payload.underarmor.shellId]);

  // The chassis decides the armor mode; the Biometrics switchboard's own flag mirrors it so the
  // stance engine and the Gear tab never disagree about being in power armor.
  React.useEffect(() => {
    setSwitchboardState((prev) =>
      prev && prev.inPowerArmor !== isPA ? { ...prev, inPowerArmor: isPA } : prev,
    );
  }, [isPA, setSwitchboardState]);

  // A unique armor slot's stars are fixed (unique-armor.ts): re-assert them after any edit that
  // cleared or overwrote them (Clear all, clear piece, a loaded loadout slot). No-op when they hold.
  const activeChassisSetKey = activeChassisPiece.armorSetKey ?? null;
  React.useEffect(() => {
    if (readOnly || isPA) return;
    setPayload((p) => applyUniqueArmorLocks(p, activeChassisSetKey));
  }, [
    payload.armorLegendaryModIds,
    payload.uniqueArmorPieceIds,
    payload.armorPieceSetKeys,
    activeChassisSetKey,
    isPA,
    readOnly,
    setPayload,
  ]);


  const {
    equippedModsOrdered,
    groupedLegendaryEffects,
    perkDeckDefensiveLayer,
    defensiveProfile,
    intrinsicBenchTotals,
    stanceAndBiometricsLayer,
    matchingSet,
    totals,
    armorPieceSetKeys: effectiveArmorSetKeys,
    rageStacks,
  } = useBuilderTotals({
    payload,
    mods,
    activeChassisPiece,
    piece,
    isPA,
    equippedPerkCards,
    switchboardState,
    isFiringHeavyGun: activeWeaponPiece?.weaponSub === "heavy",
    buffSpecialTotals: buffSpecial.totals,
  });

  // Live totals for the Biometrics sticky band: the same numbers the Gear HUD shows.
  const statsBand = React.useMemo(
    () => ({
      special: {
        str: totals.str + (buffSpecial.totals.str || 0),
        per: totals.per + (buffSpecial.totals.per || 0),
        end: totals.end + (buffSpecial.totals.end || 0),
        cha: totals.cha + (buffSpecial.totals.cha || 0),
        int: totals.int + (buffSpecial.totals.int || 0),
        agi: totals.agi + (buffSpecial.totals.agi || 0),
        lck: totals.lck + (buffSpecial.totals.lck || 0),
      },
      dr: totals.dr,
      er: totals.er,
      rr: totals.rr,
    }),
    [totals, buffSpecial.totals],
  );

  const weaponFirepowerResult = React.useMemo(() => {
    const targetWeapon = activeWeaponPiece;
    return calculateCombatFirepower({
      weaponId: targetWeapon.id,
      targetDummyId,
      weaponCrafting: payload.weaponCrafting,
      equippedMods: equippedModsOrdered,
      equippedPerks: equippedPerkCards,
      activeBuffs: {
        activeDrug: switchboardState?.activeDrug,
        activeFood: switchboardState?.activeFood,
        activeFoods: switchboardState?.activeFoods ? Object.values(switchboardState.activeFoods) : [],
        activeBobblehead: switchboardState?.activeBobblehead,
        activeMagazine: switchboardState?.activeMagazine,
        activeAlcohol: switchboardState?.activeAlcohol,
        activeMutations: payload.mutationIds,
      },
      playerStats: {
        // Live SPECIAL as the sheet shows it (armor, mutations, stances, perks, consumables,
        // bobbleheads, magazines, C.A.M.P.): the crit cycle and AP pool read the same Luck/Agility.
        agility: statsBand.special.agi,
        luck: statsBand.special.lck,
        strength: statsBand.special.str,
        endurance: statsBand.special.end,
        damageResistance: statsBand.dr,
        isDiseased: Boolean(switchboardState?.isDiseased),
        healthPct: switchboardState?.healthPct ?? 20,
        caps: switchboardState?.caps ?? 30000,
        isPowerArmor: isPA,
        hasStrangeInNumbers: isStrangeInNumbersActive(equippedPerkCards, payload.hasStrangeInNumbers, payload.mutationIds),
        timeOfDay: switchboardState?.timeOfDay ?? "day",
        isCrouched: Boolean(switchboardState?.combatStance?.isCrouched || switchboardState?.combatStance?.isSneaking),
        isAiming: Boolean(switchboardState?.combatStance?.isAiming),
        isPowerAttacking: Boolean(switchboardState?.combatStance?.isPowerAttacking),
        isSprinting: Boolean(switchboardState?.combatStance?.isSprinting),
        isStationary: Boolean(switchboardState?.combatStance?.isStationary),
        isInVats: Boolean(switchboardState?.combatStance?.isInVats),
        vatsCritEveryOtherShot: Boolean(switchboardState?.combatStance?.vatsCritEveryOtherShot),
        hitLocation: resolveHitLocation(switchboardState?.combatStance),
        targetRange: resolveTargetRange(switchboardState?.combatStance),
        targetIsGlowing: Boolean(switchboardState?.targetIsGlowing),
        targetIsInsect: Boolean(switchboardState?.targetIsInsect),
        addictionsCount: switchboardState?.addictionsCount ?? 0,
        adrenalineStacks: switchboardState?.adrenalineStacks ?? 0,
        bulletStormStacks: switchboardState?.bulletStormStacks ?? 0,
        onslaughtStacks: switchboardState?.onslaughtStacks ?? 0,
        rageStacks,
        killStreak: switchboardState?.killStreak ?? switchboardState?.adrenalineStacks ?? 0,
        tenderizerStacks: switchboardState?.tenderizerStacks ?? 0,
        targetBleeding: Boolean(switchboardState?.targetBleeding),
        targetBurning: Boolean(switchboardState?.targetBurning),
        targetPoisoned: Boolean(switchboardState?.targetPoisoned),
        targetFrozen: Boolean(switchboardState?.targetFrozen),
        targetCrippledLimbs: switchboardState?.targetCrippledLimbs ?? 0,
        wasHitByMeleeRecently: Boolean(switchboardState?.wasHitByMeleeRecently),
        feralPct: switchboardState?.feralPct ?? 100,
        intelligence: statsBand.special.int,
        isGhoul: payload.ghoul,
        glowPct: switchboardState?.glowPct ?? 0,
        isSpendingGlow: Boolean(switchboardState?.combatStance?.isSpendingGlow),
        wasHitRecently: Boolean(switchboardState?.combatStance?.wasHitRecently),
        isUniqueBuffActive: Boolean(switchboardState?.combatStance?.isUniqueBuffActive),
        foodState: switchboardState?.foodState,
        thirstState: switchboardState?.thirstState,
      },
    });
  }, [
    activeWeaponPiece,
    targetDummyId,
    payload.weaponCrafting,
    equippedModsOrdered,
    equippedPerkCards,
    switchboardState,
    payload.mutationIds,
    payload.hasStrangeInNumbers,
    payload.ghoul,
    statsBand,
    isPA,
    rageStacks,
  ]);

  // Cards the active weapon grants (Western Spirit: Gunslinger Master): the perk deck tags them and
  // takes them off the SPECIAL budget; the engine already counts them (`grantedPerks`).
  const grantedPerkCards = React.useMemo(
    () =>
      (weaponFirepowerResult?.grantedPerks ?? []).map((g) => ({
        cardId: g.cardId,
        rank: g.rank,
        source: `Provided from ${g.uniqueName}`,
      })),
    [weaponFirepowerResult?.grantedPerks],
  );


  // Card ids the switchboard's Diseased / Over-encumbered hints look up (names only when equipped).
  const equippedPerkIds = React.useMemo(() => equippedPerkCards.map((c) => c.cardId), [equippedPerkCards]);

  // Vitals rows for the HUD and the Biometrics band (vitals-sheet.ts).
  const vitals = React.useMemo(() => {
    const overeatersPieces = equippedModsOrdered.filter(
      (m) => (m.allowedOnArmor || m.allowedOnPowerArmor || m.category === "Armor") && /overeater/i.test(`${m.slug} ${m.name}`),
    ).length;
    return calculateVitalsSheet({
      special: statsBand.special,
      perkCards: equippedPerkCards,
      totals: { hp: totals.hp, apRegen: totals.apRegen, carryWeight: totals.carryWeight },

      engineApPool: weaponFirepowerResult?.vats.totalApPool ?? null,
      isGhoul: payload.ghoul,
      isPowerArmor: isPA,
      timeOfDay: switchboardState?.timeOfDay ?? "day",
      foodState: switchboardState?.foodState ?? "fully_fed",
      thirstState: switchboardState?.thirstState ?? "fully_hydrated",
      isOnTeam: (switchboardState?.teamState ?? "casual") !== "solo",
      hasWellTunedFurniture: Boolean(switchboardState?.activeCampBuffs?.includes("camp-instrument")),
      overeatersPieces,
      glowPct: switchboardState?.glowPct ?? 0,
      rangedWeaponEquipped: activeWeaponPiece.weaponSub !== "melee",
      isDiseased: Boolean(switchboardState?.isDiseased),
      isOverEncumbered: Boolean(switchboardState?.isOverEncumbered),
      healthPct: switchboardState?.healthPct ?? 100,
      hasEmergencyProtocols:
        isPA &&
        (payload.powerArmorPiecesEquipped[1] ?? true) &&
        payload.armorPieceCrafting[1]?.miscModId === "emergency-protocols",
      worldPetSpecies: switchboardState?.worldPetSpecies ?? null,
      petCarrierRank: switchboardState?.petCarrierRank ?? 0,
    });
  }, [equippedModsOrdered, statsBand.special, equippedPerkCards, totals.hp, totals.apRegen, totals.carryWeight, weaponFirepowerResult, payload.ghoul, payload.powerArmorPiecesEquipped, payload.armorPieceCrafting, isPA, switchboardState, activeWeaponPiece.weaponSub]);
  const statsBandWithVitals = React.useMemo(
    () => ({ ...statsBand, maxHp: vitals.maxHp, maxAp: vitals.maxAp, carryWeight: vitals.carryWeight }),
    [statsBand, vitals],
  );

  // A unique armor piece ships with its stars, so only rolled stars go on the shopping list.
  const shopping = React.useMemo(
    () =>
      buildShoppingList(
        isPA
          ? equippedModsOrdered
          : listEquippedModsInBenchOrder(
              stripFixedUniqueArmorStars(payload, activeChassisPiece.armorSetKey ?? null),
              mods,
            ),
        {
          underarmor: payload.underarmor,
          pieceKind: piece.kind,
          isMultiPiece,
          isUnique: isUniqueBaseItem(piece.id),
        },
      ),
    [equippedModsOrdered, isPA, payload, activeChassisPiece.armorSetKey, mods, piece.kind, piece.id, isMultiPiece],
  );

  const {
    activePick,
    setActivePick,
    slotQuery,
    setSlotQuery,
    deferredSlotQuery,
    modalTrackerFilter,
    setModalTrackerFilter,
    undoPayload,
    recommendedIds,
    optionsForActivePick,
    assignSlot,
    clearStarSlot,
    clearAllSelections,
    undoClear,
  } = useLegendaryBench({
    payload,
    setPayload,
    mods,
    activeWeaponPiece,
    activeChassisPiece,
    localProgress,
  });

  React.useEffect(() => {
    clearPickRef.current = () => setActivePick(null);
  }, [setActivePick]);

  // Deep link `?mod=<catalogSlug>` (from the tracker's "Use in builder"): once the working build
  // has been restored, opens the legendary mod picker on the Gear tab, searched to that mod, for
  // the active weapon's star slot or else the armor chassis. It never equips anything by itself.
  // Ignored for read-only/shared views, when a shared build is loading (`?load=` / `?edit=`),
  // for unknown slugs, and for mods that fit neither the weapon nor the chassis.
  const modParam = searchParams?.get("mod")?.trim() ?? "";
  const appliedModRef = React.useRef<string | null>(null);
  React.useEffect(() => {
    if (!isMounted || readOnly || targetTransmissionSlug) return;
    if (!modParam || appliedModRef.current === modParam) return;
    appliedModRef.current = modParam;
    const mod = resolveModParam(mods, modParam);
    if (!mod) return;
    setMasterTab("gear");
    const pick = modDeepLinkPick(mod, activeWeaponPiece, activeChassisPiece, { ghoul: payload.ghoul });
    if (!pick) return;
    setSlotQuery(mod.name);
    setActivePick(pick);
  }, [
    isMounted,
    readOnly,
    targetTransmissionSlug,
    modParam,
    mods,
    activeWeaponPiece,
    activeChassisPiece,
    payload.ghoul,
    setSlotQuery,
    setActivePick,
  ]);


  const {
    shareTitle,
    setShareTitle,
    shareBusy,
    shareResult,
    shareCopied,
    setShareCopied,
    activeTransmission,
    transmissionLoading,
    updateBusy,
    updateStatus,
    shareBuild,
    needsTurnstile,
    setShareTurnstileToken,
    turnstileRenderKey,
    updateTransmission,
    exitTransmissionMode,
  } = useBuilderShare({
    piece,
    payload,
    setPayload,
    equippedPerkCards,
    setEquippedPerkCards,
    activeWeaponId,
    setActiveWeaponId,
    setActiveChassisId,
    switchboardState,
    setSwitchboardState,
    sharedTransmissionTitle,
    targetTransmissionSlug,
    isMounted,
    currentUserId,
    isAdmin,
  });


  return (
    <div className="space-y-6">
      {/* Pip-Boy / CRT Terminal Theme Injection */}
      <style>{`
        @keyframes crt-pulse {
          0%, 100% { opacity: 0.12; }
          50% { opacity: 0.22; }
        }
        @keyframes scanline-flicker {
          0% { opacity: 0.22; }
          50% { opacity: 0.26; }
          100% { opacity: 0.23; }
        }
        .pip-terminal-panel {
          border: 1px solid color-mix(in srgb, var(--color-accent) 24%, var(--color-border));
          background: color-mix(in srgb, var(--color-accent) 2.5%, var(--color-bg));
          box-shadow: inset 0 0 12px color-mix(in srgb, var(--color-accent) 4.5%, transparent), var(--shadow-panel);
          position: relative;
          overflow: hidden;
        }
        .pip-terminal-panel.fixed {
          position: fixed !important;
        }
        .pip-terminal-panel::before {
          content: "";
          position: absolute;
          inset: 0;
          pointer-events: none;
          background: repeating-linear-gradient(
            180deg,
            color-mix(in srgb, var(--color-accent) 4%, transparent) 0px,
            color-mix(in srgb, var(--color-accent) 4%, transparent) 1px,
            transparent 1px,
            transparent 3px
          );
          opacity: 0.25;
          z-index: 10;
        }
        .crt-scanline {
          position: absolute;
          left: 0;
          right: 0;
          height: 1px;
          background: color-mix(in srgb, var(--color-accent) 40%, transparent);
          box-shadow: 0 0 8px var(--color-accent);
          pointer-events: none;
          z-index: 9;
          animation: scan-sweep 6s linear infinite;
        }
      `}</style>

      {/* Main Terminal Shell Title Header (Visually aligned with P.E.R.K.) */}
      <div className="rounded-[var(--radius-lg)] border border-emerald-500/40 bg-slate-950 p-6 shadow-xl relative overflow-hidden">
        <div className="absolute top-0 left-0 w-full h-[3px] bg-gradient-to-r from-emerald-500 via-amber-400 to-emerald-500" />
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <span className="text-2xs uppercase font-mono tracking-widest text-emerald-400 font-bold flex items-center gap-1.5">
              <Terminal className="h-3.5 w-3.5 animate-pulse" />{" "}
              {readOnly ? "VAULT-TEC ARCHIVAL TRANSMISSION // SPECTATOR LOADOUT" : "VAULT-TEC PUNCH CARD MACHINE // B.U.I.L.D. SANDBOX"}
            </span>
            <h1 className="text-3xl font-bold tracking-tight mt-1 font-mono text-white">
              {readOnly ? (sharedTransmissionTitle || shareTitle || "Wasteland Loadout Spec") : "B.U.I.L.D. Loadout Manager"}
            </h1>
            <p className="text-sm text-slate-300 mt-1 font-mono">
              {readOnly
                ? `Unified 4-Tab Transmission Spec · ${sharedTransmissionSlug ? `ID: ${sharedTransmissionSlug}` : "Verified Build"}`
                : "Battle Utility & Inventory Logistics Diagnostic System"}
            </p>
          </div>
          
          <div className="flex flex-col items-start lg:items-end gap-2 font-mono text-xs">
            {readOnly ? (
              <div className="flex flex-wrap items-center gap-2">
                {/* Global Species Badge */}
                <div className="flex items-center gap-1.5 rounded-lg border border-emerald-500/50 bg-slate-900/90 px-3 py-1.5 shadow-md">
                  <span>{payload.ghoul ? "☣️" : "👤"}</span>
                  <span className="font-bold text-xs uppercase text-slate-200">
                    {payload.ghoul ? "PLAYABLE GHOUL" : "HUMAN"}
                  </span>
                </div>

                {/* Clone / Fork in Builder */}
                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    // `?load=` runs the share hook's transmission loader (gear, perks, switchboard,
                    // ownership). Until 2026-10-11 this wrote snapshot keys that nothing read and
                    // landed on whatever the sandbox already held.
                    window.location.href = sharedTransmissionSlug
                      ? `/build?load=${encodeURIComponent(sharedTransmissionSlug)}`
                      : "/build";
                  }}
                  className="h-8 px-3 text-2xs font-black uppercase tracking-wider bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-[0_0_12px_rgba(16,185,129,0.3)] transition-all shrink-0 flex items-center gap-1.5 cursor-pointer"
                  title="Clone this loadout into your interactive B.U.I.L.D. workspace"
                >
                  <GitFork className="h-3.5 w-3.5" />
                  Clone in Builder
                </Button>

                {/* Copy Share Link */}
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    const fullUrl = typeof window !== "undefined" ? window.location.href : "";
                    if (fullUrl) {
                      navigator.clipboard.writeText(fullUrl);
                      setShareCopied(true);
                      setTimeout(() => setShareCopied(false), 2000);
                    }
                  }}
                  className="h-8 px-3 text-2xs font-bold uppercase tracking-wider rounded border border-emerald-500/60 bg-emerald-950/40 text-emerald-300 hover:bg-emerald-900/60 transition-all flex items-center gap-1.5 cursor-pointer"
                >
                  {shareCopied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-400" /> COPIED!
                    </>
                  ) : (
                    <>
                      <Share2 className="h-3.5 w-3.5" /> COPY TRANSMISSION LINK
                    </>
                  )}
                </Button>

                {/* Edit Transmission if Owner */}
                {isOwner && sharedTransmissionSlug && (
                  <Link
                    href={`/build?transmission=${encodeURIComponent(sharedTransmissionSlug)}`}
                    className="h-8 px-3 text-2xs font-bold uppercase tracking-wider rounded border border-amber-500/60 bg-amber-950/40 text-amber-300 hover:bg-amber-900/60 transition-all flex items-center gap-1.5"
                  >
                    <Radio className="h-3.5 w-3.5 text-amber-400" />
                    Edit Transmission
                  </Link>
                )}

                <Link
                  href="/build"
                  className="h-8 px-3 text-2xs font-bold uppercase tracking-wider rounded border border-slate-700 bg-slate-900/60 text-slate-300 hover:text-white hover:bg-slate-800 transition-all flex items-center gap-1.5"
                >
                  New Build ↗
                </Link>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                {/* Global Species Selector (Human vs Playable Ghoul) */}
                <div className="flex items-center gap-1 rounded-lg border border-emerald-500/50 bg-slate-900/90 p-1 shadow-md">
                  <button
                    type="button"
                    onClick={() => {
                      setPayload((p) => ({ ...p, ghoul: false }));
                      triggerBuilderAchievement("build_biometrics");
                    }}
                    className={cn(
                      "px-2.5 py-1 rounded text-xs font-bold uppercase transition-all flex items-center gap-1 cursor-pointer",
                      !payload.ghoul
                        ? "bg-emerald-500 text-slate-950 font-black shadow-[0_0_12px_rgba(16,185,129,0.4)]"
                        : "text-slate-400 hover:text-slate-200"
                    )}
                  >
                    <span>👤</span>
                    <span>HUMAN</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPayload((p) => {
                        const base = { ...p, ghoul: true };
                        if (mods.length > 0) return stripGhoulBlockedLegendarySelections(base, mods);
                        return base;
                      });
                      triggerBuilderAchievement("build_biometrics");
                    }}
                    className={cn(
                      "px-2.5 py-1 rounded text-xs font-bold uppercase transition-all flex items-center gap-1 cursor-pointer",
                      payload.ghoul
                        ? "bg-lime-500 text-slate-950 font-black shadow-[0_0_15px_rgba(132,204,22,0.5)] animate-pulse"
                        : "text-slate-400 hover:text-slate-200"
                    )}
                  >
                    <span>☣️</span>
                    <span>PLAYABLE GHOUL</span>
                  </button>
                </div>

                {/* Active Transmission Editing Banner */}
                {activeTransmission && (
                  <div className="flex items-center gap-2 rounded border border-amber-500/60 bg-amber-950/50 px-2.5 py-1 text-xs backdrop-blur-sm">
                    <Radio className="h-3.5 w-3.5 text-amber-400 shrink-0 animate-pulse" />
                    <div className="flex items-center gap-1 font-mono text-2xs">
                      <span className="text-amber-400 font-black uppercase">
                        {activeTransmission.isOwner ? "TRANSMISSION:" : "VIEWING:"}
                      </span>
                      <span className="text-amber-200 font-bold max-w-[120px] sm:max-w-[180px] truncate" title={activeTransmission.title}>
                        {activeTransmission.title}
                      </span>
                    </div>
                    {activeTransmission.isOwner && (
                      <Button
                        type="button"
                        size="sm"
                        onClick={updateTransmission}
                        disabled={updateBusy}
                        className="h-7 px-2.5 text-2xs font-black uppercase tracking-wider bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-[0_0_10px_rgba(245,158,11,0.3)] transition-all shrink-0 flex items-center gap-1"
                      >
                        <RefreshCw className={cn("h-3 w-3", updateBusy && "animate-spin")} />
                        {updateBusy ? "SAVING..." : "UPDATE"}
                      </Button>
                    )}
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={exitTransmissionMode}
                      className="h-7 w-7 p-0 text-slate-400 hover:text-white hover:bg-amber-900/40 shrink-0"
                      title="Exit transmission mode"
                    >
                      <X className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                )}

                {/* Publish / Clone Controls */}
                <div className="flex items-center gap-1 rounded border border-emerald-500/50 bg-emerald-950/40 p-0.5">
                  <Input
                    className="h-8 w-36 sm:w-44 text-xs bg-transparent border-0 font-mono text-white placeholder:text-dim focus-visible:ring-0 focus-visible:ring-offset-0 px-2.5"
                    value={shareTitle}
                    onChange={(e) => setShareTitle(e.target.value)}
                    placeholder="Loadout name..."
                  />
                  <Button
                    type="button"
                    size="sm"
                    className="h-8 px-3 text-2xs font-black uppercase tracking-wider bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-[0_0_10px_rgba(16,185,129,0.3)] transition-all shrink-0 flex items-center gap-1.5"
                    onClick={shareBuild}
                    disabled={shareBusy}
                    title={activeTransmission ? "Publish as a new transmission" : "Publish transmission to vault"}
                  >
                    <Share2 className="h-3.5 w-3.5" />
                    {shareBusy ? "PUBLISHING..." : activeTransmission ? "SAVE AS NEW" : "PUBLISH"}
                  </Button>
                </div>
                {needsTurnstile ? (
                  <div className="basis-full space-y-1.5">
                    <p className="text-xs font-mono text-emerald-300/80" role="status">
                      Quick anti-bot check: your build publishes as soon as it passes.
                    </p>
                    <TurnstileWidget key={turnstileRenderKey} onVerify={setShareTurnstileToken} />
                  </div>
                ) : null}

                <Button
                  type="button"
                  size="sm"
                  onClick={() => setIsNdImportOpen(true)}
                  className="h-8 px-3 text-2xs font-bold uppercase tracking-wider rounded border border-emerald-500/60 bg-emerald-950/40 text-emerald-300 hover:bg-emerald-900/60 transition-all flex items-center gap-1.5 shadow-[0_0_10px_rgba(16,185,129,0.15)]"
                >
                  <Link2 className="h-3.5 w-3.5" />
                  Import N&amp;D Spec
                </Button>

                <a
                  className="rounded border border-emerald-500/60 bg-emerald-950/30 px-3 py-2 text-emerald-400 font-bold hover:bg-emerald-900/50 transition-all flex items-center gap-1"
                  href="https://nukaknights.com/articles/expected-changes-for-the-backwoods-update-on-3rd-march-2026.html#armor"
                  target="_blank"
                  rel="noreferrer"
                >
                  Resist Matrix Notes
                </a>
                <a
                  className="rounded border border-emerald-500/60 bg-emerald-950/30 px-3 py-2 text-emerald-400 font-bold hover:bg-emerald-900/50 transition-all flex items-center gap-1"
                  href="https://nukesdragons.com/fallout-76/character"
                  target="_blank"
                  rel="noreferrer"
                >
                  N&amp;D Overlay Spec
                </a>
              </div>
            )}

            {/* Transmission Loading Indicator */}
            {transmissionLoading && (
              <div className="flex items-center gap-1.5 rounded border border-amber-500/40 bg-amber-950/40 px-2.5 py-1 text-xs text-amber-300 font-mono animate-pulse">
                <RefreshCw className="h-3 w-3 animate-spin" />
                <span>LOADING TRANSMISSION DATA...</span>
              </div>
            )}

            {/* Update Status Overlay */}
            {updateStatus && (
              <div
                className={cn(
                  "flex items-center gap-2 rounded px-2.5 py-1 text-xs font-mono font-bold animate-in fade-in",
                  updateStatus.type === "success"
                    ? "bg-emerald-950/90 border border-emerald-500/60 text-emerald-300"
                    : "bg-red-950/90 border border-red-500/60 text-red-300"
                )}
              >
                {updateStatus.type === "success" ? (
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                ) : (
                  <AlertTriangle className="h-3.5 w-3.5 text-red-400 shrink-0" />
                )}
                <span>{updateStatus.text}</span>
              </div>
            )}

            {/* Share Result Status Overlay */}
            {shareResult?.startsWith("/") ? (
              <div className="flex items-center gap-2 rounded border border-emerald-500/50 bg-emerald-950/80 px-2.5 py-1 text-xs text-emerald-300 font-bold animate-pulse">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                <Link className="underline hover:text-white" href={shareResult}>
                  OPEN TRANSMISSION
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    const fullUrl = typeof window !== "undefined" ? `${window.location.origin}${shareResult}` : shareResult;
                    navigator.clipboard.writeText(fullUrl);
                    setShareCopied(true);
                    setTimeout(() => setShareCopied(false), 2000);
                  }}
                  className="ml-1 flex items-center gap-1 text-2xs px-1.5 py-0.5 rounded bg-emerald-500/20 hover:bg-emerald-500/40 text-emerald-300 uppercase transition-colors"
                >
                  {shareCopied ? (
                    <>
                      <Check className="h-3 w-3 text-emerald-400" /> COPIED!
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" /> COPY LINK
                    </>
                  )}
                </button>
              </div>
            ) : shareResult ? (
              <div className="rounded border border-red-500/40 bg-red-950/60 px-2.5 py-1 text-2xs text-red-300 font-bold">
                &gt;&gt; ERROR: {shareResult}
              </div>
            ) : null}
          </div>
        </div>
      </div>

      {loadError ? (
        <div className="pip-terminal-panel p-4 rounded-lg font-mono text-xs text-warning/90 border-warning/30 bg-warning/5">
          &gt;&gt; ERROR: {loadError}
        </div>
      ) : null}

      {/* MASTER WORKSPACE NAVIGATION BAR */}
      <BuilderMasterTabNav masterTab={masterTab} switchTab={switchTab} weaponFirepowerResult={weaponFirepowerResult} />

      {/* VIEWPORT: PERK DECK & SPECIAL (TAB 2) */}
      <PerkDeckTab
        active={masterTab === "perks"}
        readOnly={readOnly}
        baseSpecial={payload.baseSpecial}
        equippedPerkCards={equippedPerkCards}
        legendaryPerkIds={payload.legendaryPerkIds}
        importedBuildForPerkBuilder={importedBuildForPerkBuilder}
        handlePerkLoadoutChange={handlePerkLoadoutChange}
        grantedCards={grantedPerkCards}
      />


      {/* VIEWPORT: BIOMETRICS & CHARACTER PANEL (TAB 3) */}
      <BiometricsTab
        active={masterTab === "biometrics"}
        readOnly={readOnly}
        switchboardState={switchboardState}
        setSwitchboardState={setSwitchboardState}
        weaponFirepowerResult={weaponFirepowerResult}
        payload={payload}
        setPayload={setPayload}
        activeTacticalTags={[
          ...stanceAndBiometricsLayer.activeTacticalTags,
          ...getArmorSetBonusTags(effectiveArmorSetKeys),
          ...(switchboardState?.worldPetSpecies
            ? [
                `World Pet: ${switchboardState.worldPetSpecies.charAt(0).toUpperCase() + switchboardState.worldPetSpecies.slice(1)}${
                  (switchboardState.petCarrierRank ?? 0) > 0 ? ` (+${(switchboardState.petCarrierRank ?? 0) * 10} CW)` : ""
                }`,
              ]
            : []),
        ]}
        defensiveProfile={defensiveProfile}
        playerResists={{ dr: totals.dr, er: totals.er }}
        armorModeIsPA={isPA}
        onArmorModeChange={(nextPA) => setArmorMode(nextPA ? "powerArmor" : "regular")}
        statsBand={statsBandWithVitals}
        isCompactDensity={isCompactDensity}
        equippedPerkIds={equippedPerkIds}
      />


      {/* VIEWPORT: COMBAT DPS & VATS (TAB 4) */}
      <CombatDpsTab
        active={masterTab === "combat"}
        weaponFirepowerResult={weaponFirepowerResult}
        weaponLabel={activeWeaponPiece?.label}
        hitLocation={resolveHitLocation(switchboardState?.combatStance)}
        targetRange={resolveTargetRange(switchboardState?.combatStance)}
        glowActive={Boolean(weaponFirepowerResult?.glow)}
        targetDummyId={targetDummyId}
        onTargetDummyChange={setTargetDummyId}
      />

      {/* VIEWPORT: PET PROGRESSION (TAB 5) */}
      <PetsProgressionTab
        active={masterTab === "pets"}
        readOnly={readOnly}
        activeSpecies={(switchboardState?.worldPetSpecies ?? null) as PetSpeciesId | null}
        activeCarrierRank={(switchboardState?.petCarrierRank ?? 0) as 0 | 1 | 2 | 3}
        activeBuffs={switchboardState?.worldPetBuffs ?? []}
        onApplyToBuilder={(species, carrierRank, unlockedBuffIds) => {
          updatePetSwitchboard((base) => ({
            worldPetSpecies: species,
            petCarrierRank: carrierRank,
            worldPetBuffs:
              (base.worldPetBuffs?.length ?? 0) > 0
                ? base.worldPetBuffs
                : unlockedBuffIds.slice(0, worldPetsTruth.maxActiveBuffs),
          }));
        }}
        onClearBuilderPet={() => {
          updatePetSwitchboard({
            worldPetSpecies: null,
            petCarrierRank: 0,
            worldPetBuffs: [],
          });
        }}
      />

      {/* VIEWPORT: IRIS BUILD AUDITOR (TAB 6) */}
      <div className={cn("space-y-4 animate-in fade-in duration-200", masterTab === "iris" ? "block" : "hidden")}>
        <IrisBuildAuditor
          activeSpecial={{
            S: statsBand.special.str,
            P: statsBand.special.per,
            E: statsBand.special.end,
            C: statsBand.special.cha,
            I: statsBand.special.int,
            A: statsBand.special.agi,
            L: statsBand.special.lck,
          }}
          baseSpecial={{
            S: payload.baseSpecial?.str ?? payload.baseSpecial?.S ?? 1,
            P: payload.baseSpecial?.per ?? payload.baseSpecial?.P ?? 1,
            E: payload.baseSpecial?.end ?? payload.baseSpecial?.E ?? 1,
            C: payload.baseSpecial?.cha ?? payload.baseSpecial?.C ?? 1,
            I: payload.baseSpecial?.int ?? payload.baseSpecial?.I ?? 1,
            A: payload.baseSpecial?.agi ?? payload.baseSpecial?.A ?? 1,
            L: payload.baseSpecial?.lck ?? payload.baseSpecial?.L ?? 1,
          }}
          activePerks={equippedPerkCards.map((c) => c.cardId)}
          activeMutations={payload.mutationIds}
          combatStance={switchboardState?.healthPct != null && switchboardState.healthPct <= 20 ? "low-health" : "full-health"}
          armorClass={isPA ? "power-armor" : "standard"}
          activeWeaponLabel={activeWeaponPiece?.label}
          source="builder"
        />
      </div>

      {/* VIEWPORT: GEAR & ARMORY (TAB 1) */}
      <div className={cn("space-y-6 animate-in fade-in duration-200", masterTab === "gear" ? "block" : "hidden")}>
          {/* Three Pane Responsive Tactical Grid */}
          {/* Grid areas: phones stack HUD → Bay → presets; from lg the presets sit under the HUD
              beside a wide Bay; only from 2xl (1536 px, room for the sidebar too) do all three
              stand side by side. minmax(0,1fr) lets the Bay shrink, so the page never scrolls
              sideways (it did at 1280 px). */}
          <div
            className={cn(
              "grid gap-6 grid-cols-1 min-w-0 lg:items-start",
              "lg:grid-cols-[250px_minmax(0,1fr)] lg:grid-rows-[auto_1fr] lg:[grid-template-areas:'hud_bay'_'aux_bay']",
              "2xl:grid-cols-[280px_minmax(0,1fr)_325px] 2xl:grid-rows-[auto] 2xl:[grid-template-areas:'hud_bay_aux']",
            )}
          >
        
        {/* COLUMN 1: DIAGNOSTICS HUD */}
        <div className="min-w-0 lg:[grid-area:hud]">
        <DiagnosticsHudColumn
          vitals={vitals}
          payload={payload}
          setPayload={setPayload}
          totals={totals}
          buffSpecial={buffSpecial}
          stanceAndBiometricsLayer={stanceAndBiometricsLayer}
          intrinsicBenchTotals={intrinsicBenchTotals}
          perkDeckDefensiveLayer={perkDeckDefensiveLayer}
          groupedLegendaryEffects={groupedLegendaryEffects}
          mods={mods}
          piece={piece}
          matchingSet={matchingSet}
        />
        </div>

        {/* COLUMN 2: CENTER PANEL - REPAIR BAY SILHOUETTE & FULL LOADOUT COMPILATION */}
        <div className="min-w-0 lg:[grid-area:bay]">
        <ChassisBayColumn
          payload={payload}
          setPayload={setPayload}
          activeChassisPiece={activeChassisPiece}
          activeWeaponPiece={activeWeaponPiece}
          piece={piece}
          isPA={isPA}
          mods={mods}
          activeWeaponAttachments={activeWeaponAttachments}
          weaponFirepowerResult={weaponFirepowerResult}
          localProgress={localProgress}
          weaponSubMenu={weaponSubMenu}
          setWeaponSubMenu={setWeaponSubMenu}
          armorMode={armorMode}
          setArmorMode={setArmorMode}
          openPicker={openPicker}
          completePowerArmorSet={completePowerArmorSet}
          totals={totals}
          groupedLegendaryEffects={groupedLegendaryEffects}
          shopping={shopping}
          setIsComparisonOpen={setIsComparisonOpen}
          setWeaponInnateSlot={setWeaponInnateSlot}
          clearPiece={clearPiece}
          setArmorCraftingField={setArmorCraftingField}
          clearStarSlot={clearStarSlot}
          setActivePick={setActivePick}
          readOnly={readOnly}
        />
        </div>

        {/* COLUMN 3: AUX LOGISTICS & PRESETS */}
        <div className="min-w-0 lg:[grid-area:aux] space-y-4">
        <AuxLogisticsColumn
          readOnly={readOnly}
          activeLoadoutIndex={activeLoadoutIndex}
          savedLoadouts={savedLoadouts}
          loadLoadout={loadLoadout}
          saveLoadout={saveLoadout}
          clearAllSelections={clearAllSelections}
          undoPayload={undoPayload}
          undoClear={undoClear}
          shopping={shopping}
        />

        {/* MAIN BUILDER WORLD PET QUICK SELECTOR */}
        <div className="pip-terminal-panel p-3.5 rounded-xl space-y-2.5 font-mono">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/20 pb-1.5">
            <div className="text-xs font-black uppercase tracking-widest text-emerald-300">
              [ WORLD PET ]
            </div>
            <button
              type="button"
              onClick={() => switchTab("pets")}
              className="text-xs font-bold text-amber-300 hover:text-amber-200 underline underline-offset-2 cursor-pointer"
            >
              1:1 Progression Track &rarr;
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              disabled={readOnly}
              aria-pressed={!switchboardState?.worldPetSpecies}
              onClick={() =>
                updatePetSwitchboard({
                  worldPetSpecies: null,
                  petCarrierRank: 0,
                })
              }
              className={cn(
                "min-h-8 px-2.5 rounded border text-xs font-bold uppercase cursor-pointer transition-colors",
                !switchboardState?.worldPetSpecies
                  ? "border-emerald-400 bg-emerald-500/20 text-emerald-200"
                  : "border-slate-800 bg-slate-950/60 text-slate-300 hover:text-white",
              )}
            >
              None
            </button>
            {PET_TRACKS.map((sp) => {
              const selected = switchboardState?.worldPetSpecies === sp.id;
              return (
                <button
                  key={sp.id}
                  type="button"
                  disabled={readOnly}
                  aria-pressed={selected}
                  onClick={() =>
                    updatePetSwitchboard({
                      worldPetSpecies: sp.id,
                    })
                  }
                  className={cn(
                    "min-h-8 inline-flex items-center gap-1.5 px-2.5 rounded border text-xs font-bold uppercase cursor-pointer transition-colors",
                    selected
                      ? "border-emerald-400 bg-emerald-500/20 text-emerald-200"
                      : "border-slate-800 bg-slate-950/60 text-slate-300 hover:text-white",
                  )}
                >
                  <img src={sp.icon} alt="" className="h-4 w-4 rounded-sm object-cover" />
                  <span>{sp.name}</span>
                </button>
              );
            })}
          </div>
          {switchboardState?.worldPetSpecies ? (
            <div className="space-y-1.5 pt-1 border-t border-border/20">
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <span className="text-xs font-bold text-slate-300">Pet Carrier:</span>
                <div className="flex flex-wrap gap-1">
                  {([0, 1, 2, 3] as const).map((rank) => {
                    const activeRank = (switchboardState.petCarrierRank ?? 0) === rank;
                    return (
                      <button
                        key={rank}
                        type="button"
                        disabled={readOnly}
                        aria-pressed={activeRank}
                        onClick={() =>
                          updatePetSwitchboard({ petCarrierRank: rank })
                        }
                        className={cn(
                          "min-h-7 px-2 rounded border text-xs font-bold cursor-pointer",
                          activeRank
                            ? "border-amber-400 bg-amber-500/20 text-amber-200"
                            : "border-slate-800 bg-slate-950/60 text-slate-300 hover:text-white",
                        )}
                      >
                        {rank === 0 ? "Off" : `+${rank * 10} CW`}
                      </button>
                    );
                  })}
                </div>
              </div>
              {(switchboardState.worldPetBuffs?.length ?? 0) > 0 && (
                <div className="text-xs text-slate-300">
                  Buffs:{" "}
                  <span className="text-emerald-300 font-bold">
                    {switchboardState.worldPetBuffs!
                      .map((id) => worldPetsTruth.buffs.find((b) => b.id === id)?.name ?? id)
                      .join(" · ")}
                  </span>
                </div>
              )}
            </div>
          ) : null}
        </div>
        </div>

      </div>

      {/* BOTTOM SECTION: Tactile Armory Station & Aux Base Picker */}
      <ArmoryMatrixSection
        payload={payload}
        activeChassisPiece={activeChassisPiece}
        activeWeaponPiece={activeWeaponPiece}
        isPA={isPA}
        learnedBasePieceIds={learnedBasePieceIds}
        isSignedIn={isSignedIn}
        pendingLearnedPieceId={pendingLearnedPieceId}
        toggleLearnedBasePiece={toggleLearnedBasePiece}
        learnedToggleError={learnedToggleError}
      />
    </div>

      {/* Scoped gear picker (weapon / armor set / power armor frame / underarmor shell) */}
      <GearPickerDialog
        kind={pickerKind}
        onClose={() => setPickerKind(null)}
        onPick={setBase}
        inBayIds={inBayIds}
        learnedBasePieceIds={learnedBasePieceIds}
        isCompactDensity={isCompactDensity}
        returnFocusRef={pickerOpenerRef}
      />

      {/* Dialog Overlay Mod Picker with customized Fallout styling */}
      <LegendaryModPickerDialog
        activePick={activePick}
        setActivePick={setActivePick}
        slotQuery={slotQuery}
        setSlotQuery={setSlotQuery}
        deferredSlotQuery={deferredSlotQuery}
        modalTrackerFilter={modalTrackerFilter}
        setModalTrackerFilter={setModalTrackerFilter}
        isCompactDensity={isCompactDensity}
        activeWeaponPiece={activeWeaponPiece}
        activeChassisPiece={activeChassisPiece}
        baseStarsContextLabel={baseStarsContextLabel}
        piece={piece}
        ghoulMode={payload.ghoul}
        optionsForActivePick={optionsForActivePick}
        recommendedIds={recommendedIds}
        localProgress={localProgress}
        assignSlot={assignSlot}
      />

      {/* Beta access overlay gate */}
      <BuilderBetaGate
        open={showBetaPrompt && !hasBuilderAccess}
        onAccept={() => {
          acceptBuilderBeta();
          setShowBetaPrompt(false);
        }}
        onCancel={() => {
          window.location.href = "/";
        }}
      />

      {/* GEAR COMPARISON MATRIX MODAL */}
      <BuilderGearComparisonModal
        isOpen={isComparisonOpen}
        onClose={() => setIsComparisonOpen(false)}
      />

      {/* NUKES & DRAGONS IMPORT MODAL */}
      <NukesDragonsImportModal
        isOpen={isNdImportOpen}
        onClose={() => setIsNdImportOpen(false)}
        onApplyBuild={handleApplyNdBuild}
      />
    </div>
  );
}
