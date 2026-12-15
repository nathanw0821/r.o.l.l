import * as React from "react";
import type { BaseGearPiece } from "@/lib/builder/base-gear";
import type { BuilderModDTO, BuilderPayload } from "@/lib/builder/types";
import type { CombatSwitchboardState } from "@/components/builder/builder-combat-switchboard";
import { getArmorSetRow } from "@/lib/builder/armor-sets";
import { armorCraftingEffectLayers } from "@/lib/builder/armor-piece-mods";
import {
  aggregateEffectMath,
  getGroupedLegendaryEffects,
  listEquippedLegendariesWithBenchLabels,
  listEquippedModsInBenchOrder,
} from "@/lib/builder/compatibility";
import {
  getPowerArmorEquippedFlatStats,
  powerArmorFrameFromPieceId,
  powerArmorFrameIntrinsicEffectMath,
} from "@/lib/builder/power-armor-stats";
import { isStrangeInNumbersActive, sandboxMutationMathLayer } from "@/lib/builder/sandbox-mutations";
import {
  calculateDefensiveProfile,
  type EquippedPerkCardItem,
} from "@/lib/builder/perk-defensive-layer";
import { calculateStanceAndBiometricModifiers } from "@/lib/builder/stance-biometrics-engine";
import {
  activeRageStacks,
  effectiveArmorPieceSetKeys,
  rageDamageTakenPct,
  uniqueArmorEffectLayer,
  wornUniqueArmorPieces,
} from "@/lib/builder/unique-armor";
import {
  findUnderarmorOption,
  UNDERARMOR_LININGS,
  UNDERARMOR_SHELLS,
  UNDERARMOR_STYLES,
} from "@/lib/builder/underarmor";

export interface UseBuilderTotalsParams {
  /** SPECIAL from consumables, bobbleheads, magazines and C.A.M.P. furniture (buff-stacking-engine). */
  buffSpecialTotals?: Record<"str" | "per" | "end" | "cha" | "int" | "agi" | "lck", number>;
  payload: BuilderPayload;
  mods: BuilderModDTO[];
  activeChassisPiece: BaseGearPiece;
  piece: BaseGearPiece;
  isPA: boolean;
  equippedPerkCards: EquippedPerkCardItem[];
  switchboardState: CombatSwitchboardState | null;
  /** Bullet Shield only counts while a heavy gun is being fired. */
  isFiringHeavyGun?: boolean;
}

export function useBuilderTotals({
  payload,
  mods,
  activeChassisPiece,
  piece,
  isPA,
  equippedPerkCards,
  switchboardState,
  isFiringHeavyGun = false,
  buffSpecialTotals,
}: UseBuilderTotalsParams) {
  const equippedModsOrdered = React.useMemo(
    () => listEquippedModsInBenchOrder(payload, mods),
    [mods, payload],
  );

  const equippedLegendaryBenchLines = React.useMemo(
    () => listEquippedLegendariesWithBenchLabels(payload, mods),
    [mods, payload],
  );

  const groupedLegendaryEffects = React.useMemo(
    () => getGroupedLegendaryEffects(equippedLegendaryBenchLines),
    [equippedLegendaryBenchLines],
  );

  const inPowerArmor =
    isPA || activeChassisPiece.kind === "powerArmor" || piece.kind === "powerArmor";

  // Unique armor (unique-armor.ts): worn pieces, the per-slot set keys their base sets imply, and
  // the innates that land on numbers (Bulwark resists, Stand Fast DR, Rage stacks, Last Stand).
  const wornUniqueArmor = React.useMemo(
    () => (inPowerArmor ? [] : wornUniqueArmorPieces(payload)),
    [inPowerArmor, payload],
  );
  const armorPieceSetKeys = React.useMemo(
    () =>
      inPowerArmor
        ? payload.armorPieceSetKeys
        : effectiveArmorPieceSetKeys(
            payload,
            activeChassisPiece.kind === "armor" ? activeChassisPiece.armorSetKey ?? null : null,
          ),
    [inPowerArmor, payload, activeChassisPiece],
  );
  const uniqueArmorLayer = React.useMemo(
    () => (inPowerArmor ? null : uniqueArmorEffectLayer(payload)),
    [inPowerArmor, payload],
  );
  const rageStacks = React.useMemo(() => (inPowerArmor ? 0 : activeRageStacks(payload)), [inPowerArmor, payload]);
  const rageTakenPct = React.useMemo(() => (inPowerArmor ? 0 : rageDamageTakenPct(payload)), [inPowerArmor, payload]);

  const underLayers = React.useMemo(() => {
    // Underarmor resistances (lining) and SPECIAL bonuses (style) are strictly SUPPRESSED when in Power Armor!
    if (inPowerArmor) return [];
    const layers: Record<string, number>[] = [];
    const shell = findUnderarmorOption(
      UNDERARMOR_SHELLS,
      payload.underarmor.shellId,
    );
    const lining = findUnderarmorOption(
      UNDERARMOR_LININGS,
      payload.underarmor.liningId,
    );
    const style = findUnderarmorOption(
      UNDERARMOR_STYLES,
      payload.underarmor.styleId,
    );
    if (shell?.effectMath) layers.push(shell.effectMath);
    if (lining?.effectMath) layers.push(lining.effectMath);
    if (style?.effectMath) layers.push(style.effectMath);
    return layers;
  }, [payload.underarmor, inPowerArmor]);

  const armorCraftingLayers = React.useMemo(() => {
    return armorCraftingEffectLayers(
      payload.armorPieceCrafting,
      isPA,
    );
  }, [isPA, payload.armorPieceCrafting]);

  const baseArmorStats = React.useMemo(() => {
    const chassis = activeChassisPiece;
    if (chassis.kind === "armor" && chassis.armorSetKey) {
      return getArmorSetRow(chassis.armorSetKey)?.stats ?? null;
    }
    if (chassis.kind === "powerArmor") {
      return getPowerArmorEquippedFlatStats(
        chassis.id,
        payload.powerArmorHelmetId,
        payload.powerArmorPiecesEquipped,
      );
    }
    return null;
  }, [
    activeChassisPiece,
    payload.powerArmorHelmetId,
    payload.powerArmorPiecesEquipped,
  ]);

  const powerArmorFrameIntrinsicLayer = React.useMemo(() => {
    if (!isPA) return null;
    return powerArmorFrameIntrinsicEffectMath();
  }, [isPA]);

  const mutationLayer = React.useMemo(
    () => {
      const cfRank = equippedPerkCards.find((c) => c.cardId === "class-freak")?.rank ?? 0;
      return sandboxMutationMathLayer(
        payload.mutationIds,
        payload.ignoreMutationPenalties,
        {
          // Flat ×1.25 from one mutated teammate, only with the card in the deck.
          strangeInNumbersMutatedTeammates: isStrangeInNumbersActive(
            equippedPerkCards,
            payload.hasStrangeInNumbers,
            payload.mutationIds,
          )
            ? 1
            : 0,
          classFreakRank: cfRank,
        },
      );
    },
    [
      payload.mutationIds,
      payload.ignoreMutationPenalties,
      payload.hasStrangeInNumbers,
      equippedPerkCards,
    ],
  );

  const intrinsicBenchTotals = React.useMemo(
    () =>
      aggregateEffectMath([], {
        ghoul: payload.ghoul,
        extraLayers: [
          ...armorCraftingLayers,
          ...(powerArmorFrameIntrinsicLayer
            ? [powerArmorFrameIntrinsicLayer]
            : []),
        ],
        baseArmorStats,
        baseSpecial: payload.baseSpecial,
      }),
    [
      payload.ghoul,
      armorCraftingLayers,
      powerArmorFrameIntrinsicLayer,
      baseArmorStats,
      payload.baseSpecial,
    ],
  );

  const stanceAndBiometricsLayer = React.useMemo(() => {
    return calculateStanceAndBiometricModifiers({
      switchboard: switchboardState,
      equippedMods: equippedModsOrdered,
      isGhoul: payload.ghoul,
      activeMutations: payload.mutationIds,
      equippedPerkCards,
    });
  }, [switchboardState, equippedModsOrdered, payload.ghoul, payload.mutationIds, equippedPerkCards]);

  const preDefenseLayers = React.useMemo(
    () => [
      ...(piece.kind !== "powerArmor" ? underLayers : []),
      ...armorCraftingLayers,
      ...(powerArmorFrameIntrinsicLayer ? [powerArmorFrameIntrinsicLayer] : []),
      ...(mutationLayer ? [mutationLayer] : []),
      ...(uniqueArmorLayer ? [uniqueArmorLayer] : []),
      stanceAndBiometricsLayer.layer,
    ],
    [
      piece.kind,
      underLayers,
      armorCraftingLayers,
      powerArmorFrameIntrinsicLayer,
      mutationLayer,
      uniqueArmorLayer,
      stanceAndBiometricsLayer.layer,
    ],
  );

  const matchingSet = React.useMemo(() => {
    if (activeChassisPiece.kind === "powerArmor") {
      return payload.powerArmorPiecesEquipped.every(Boolean);
    }
    if (activeChassisPiece.kind === "armor") {
      const setKey = activeChassisPiece.armorSetKey;
      if (!setKey) return false;
      return (payload.armorPieceSetKeys ?? []).every((k) => !k || k === setKey);
    }
    return false;
  }, [activeChassisPiece, payload.powerArmorPiecesEquipped, payload.armorPieceSetKeys]);
  /**
   * Totals before the perk deck's defensive layer: the SPECIAL-scaled defensive
   * perks (Barbarian, Evasive, Lone Wanderer, ...) read the buffed SPECIAL from
   * here, and the perk layer only ever adds resistances, so there is no cycle.
   */
  const preDefenseTotals = React.useMemo(
    () =>
      aggregateEffectMath(equippedModsOrdered, {
        ghoul: payload.ghoul,
        extraLayers: preDefenseLayers,
        baseArmorStats,
        armorPieceSetKeys,
        baseSpecial: payload.baseSpecial,
        legendaryPerkIds: payload.legendaryPerkIds,
        matchingSet,
      }),
    [
      equippedModsOrdered,
      payload.ghoul,
      preDefenseLayers,
      matchingSet,
      baseArmorStats,
      armorPieceSetKeys,
      payload.baseSpecial,
      payload.legendaryPerkIds,
    ],
  );

  const armorModSlugs = React.useMemo(
    () =>
      equippedModsOrdered
        .filter((m) => m.allowedOnArmor || m.allowedOnPowerArmor || m.category === "Armor")
        .map((m) => m.slug),
    [equippedModsOrdered],
  );


  const defensiveProfile = React.useMemo(() => {
    const stance = switchboardState?.combatStance;
    const isOnTeam = (switchboardState?.teamState ?? "casual") !== "solo";
    return calculateDefensiveProfile(equippedPerkCards, {
      isPowerArmor: inPowerArmor,
      // SPECIAL-scaled defensive perks read the same live SPECIAL the sheet shows: armor/mutation/
      // stance layers plus consumable, bobblehead, magazine and C.A.M.P. bonuses.
      special: {
        str: preDefenseTotals.str + (buffSpecialTotals?.str ?? 0),
        per: preDefenseTotals.per + (buffSpecialTotals?.per ?? 0),
        end: preDefenseTotals.end + (buffSpecialTotals?.end ?? 0),
        cha: preDefenseTotals.cha + (buffSpecialTotals?.cha ?? 0),
        int: preDefenseTotals.int + (buffSpecialTotals?.int ?? 0),
        agi: preDefenseTotals.agi + (buffSpecialTotals?.agi ?? 0),
        lck: preDefenseTotals.lck + (buffSpecialTotals?.lck ?? 0),
      },
      healthPct: switchboardState?.healthPct ?? 100,
      isOnTeam,
      teammates: isOnTeam ? 3 : 0,
      isSprinting: Boolean(stance?.isSprinting),
      isStationary: Boolean(stance?.isStationary),
      isFiringHeavyGun,
      armorPieceCount: inPowerArmor
        ? payload.powerArmorPiecesEquipped.filter(Boolean).length
        : 5,
      matchingSet,
      wearingNoArmor:
        activeChassisPiece.kind !== "armor" && activeChassisPiece.kind !== "powerArmor",
      // Vitals "Over-encumbered" switch: Evasive is off above max carry weight.
      isOverEncumbered: Boolean(switchboardState?.isOverEncumbered),
      // Vitals "Diseased" switch: Iron Stomach and Natural Resistance are off while diseased.
      isDiseased: Boolean(switchboardState?.isDiseased),
      // Ironclad multiplies the worn armor's own DR/ER (base table + crafting + PA frame).
      baseArmor: { dr: intrinsicBenchTotals.dr, er: intrinsicBenchTotals.er },
      // The active weapon's id joins the armor slugs so the weapon-unique defensive innates
      // (Unstoppable Monster, The Action Hero, Old Guard) reach the layer (2026-10-12 audit §1).
      equippedModSlugs: payload.activeWeaponPieceId ? [...armorModSlugs, payload.activeWeaponPieceId] : armorModSlugs,
      mutationCount: payload.mutationIds.length,
      bulletStormStacks: switchboardState?.bulletStormStacks ?? 0,
      killStreak: switchboardState?.killStreak ?? switchboardState?.adrenalineStacks ?? 0,
      // Unverified innate PA reduction: 0 unless the switchboard toggle sets it.
      powerArmorInnatePct: switchboardState?.powerArmorInnatePct ?? 0,
      powerArmorFrameKey: inPowerArmor ? powerArmorFrameFromPieceId(activeChassisPiece.id) : null,
      paTeammatesCount: isOnTeam ? (switchboardState?.paTeammatesCount ?? 0) : 0,
      hasEmergencyProtocols:
        inPowerArmor &&
        (payload.powerArmorPiecesEquipped[1] ?? true) &&
        payload.armorPieceCrafting[1]?.miscModId === "emergency-protocols",
      // Worn unique pieces (Last Stand converts Evade) and Rage's extra damage taken.
      uniqueArmorIds: wornUniqueArmor.map((p) => p.id),
      damageTakenIncreases: rageTakenPct > 0 ? [{ id: "rage", label: `Rage (${rageStacks} stacks)`, pct: rageTakenPct }] : [],
    });
  }, [
    equippedPerkCards,
    inPowerArmor,
    preDefenseTotals,
    buffSpecialTotals,
    switchboardState,
    isFiringHeavyGun,
    payload.powerArmorPiecesEquipped,
    payload.armorPieceCrafting,
    payload.mutationIds.length,
    matchingSet,
    activeChassisPiece.id,
    activeChassisPiece.kind,
    intrinsicBenchTotals.dr,
    intrinsicBenchTotals.er,
    armorModSlugs,
    payload.activeWeaponPieceId,
    wornUniqueArmor,
    rageStacks,
    rageTakenPct,
  ]);

  /** Flat resist adds from the perk deck (old shape kept for the HUD breakdown). */
  const perkDeckDefensiveLayer = React.useMemo(
    () => (equippedPerkCards.length > 0 ? defensiveProfile.flat : null),
    [equippedPerkCards.length, defensiveProfile.flat],
  );

  const totals = React.useMemo(
    () =>
      aggregateEffectMath(equippedModsOrdered, {
        ghoul: payload.ghoul,
        extraLayers: [
          ...preDefenseLayers,
          ...(perkDeckDefensiveLayer ? [perkDeckDefensiveLayer] : []),
        ],
        baseArmorStats,
        armorPieceSetKeys,
        baseSpecial: payload.baseSpecial,
        legendaryPerkIds: payload.legendaryPerkIds,
        matchingSet,
      }),
    [
      equippedModsOrdered,
      payload.ghoul,
      preDefenseLayers,
      matchingSet,
      perkDeckDefensiveLayer,
      baseArmorStats,
      armorPieceSetKeys,
      payload.baseSpecial,
      payload.legendaryPerkIds,
    ],
  );

  return {
    equippedModsOrdered,
    equippedLegendaryBenchLines,
    groupedLegendaryEffects,
    underLayers,
    armorCraftingLayers,
    baseArmorStats,
    powerArmorFrameIntrinsicLayer,
    mutationLayer,
    perkDeckDefensiveLayer,
    defensiveProfile,
    intrinsicBenchTotals,
    stanceAndBiometricsLayer,
    matchingSet,
    totals,
    wornUniqueArmor,
    /** Per-slot set keys after unique pieces (what the resistance maths and set bonuses read). */
    armorPieceSetKeys,
    uniqueArmorLayer,
    rageStacks,
  };
}

export type UseBuilderTotalsResult = ReturnType<typeof useBuilderTotals>;
