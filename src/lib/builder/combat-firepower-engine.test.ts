import { describe, it, expect } from "vitest";
import {
  calculateCombatFirepower,
  calculateVatsCritQualification,
  getWeaponCombatBaseStats,
  getWeaponMaxLevel,
  WEAPON_COMBAT_BASE_CATALOG,
} from "./combat-firepower-engine";
import { WEAPON_BASE_PIECES } from "./base-gear";
import { getWeaponInnateModOption } from "./weapon-piece-mods";

describe("combat-firepower-engine", () => {
  it("contains catalog entries for standard meta weapons", () => {
    expect(WEAPON_COMBAT_BASE_CATALOG["the-fixer"]).toBeDefined();
    expect(WEAPON_COMBAT_BASE_CATALOG["railway-rifle"]).toBeDefined();
    expect(WEAPON_COMBAT_BASE_CATALOG["holy-fire"]).toBeDefined();
    expect(WEAPON_COMBAT_BASE_CATALOG["elders-mark"]).toBeDefined();
    expect(WEAPON_COMBAT_BASE_CATALOG["cremator"]).toBeDefined();
  });

  it("calculates Bloodied Fixer damage and criticals accurately (legacy Commando cards add nothing since Patch 70)", () => {
    const result = calculateCombatFirepower({
      weaponId: "the-fixer",
      equippedMods: [
        { slug: "bloodied" },
        { slug: "vital" },
        { slug: "vats-optimized" },
      ],
      equippedPerks: [
        { cardId: "commando", rank: 3 },
        { cardId: "expert-commando", rank: 3 },
        { cardId: "master-commando", rank: 3 },
        { cardId: "bloody-mess", rank: 3 },
        { cardId: "nerd-rage", rank: 1 },
        { cardId: "better-criticals", rank: 3 },
        { cardId: "critical-savvy", rank: 3 },
      ],
      activeBuffs: {
        activeDrug: "psychotats",
        activeFood: "blight-soup",
        activeBobblehead: "small-guns",
        activeMagazine: "guns-and-bullets-3",
        activeMutations: ["adrenal-reaction", "eagle-eyes"],
      },
      playerStats: {
        agility: 25,
        luck: 33,
        strength: 5,
        healthPct: 0.2,
        hasStrangeInNumbers: true,
      },
    });

    // Base: 103 (The Fixer's standard-receiver card at level 50)
    // Commando cards are gone (Patch 70 catalog); Bloody Mess has no damage number.
    // Patch 72: Nerd Rage (+60% at <=20% HP) + Bloodied (+130% at <=20% HP)
    // + Psychotats (+25%) + Small Guns (+20%) + Adrenal Reaction (+63%) = +298% -> 103 * 3.98 ≈ 410
    expect(result.damagePerShot.normal).toBe(410);
    expect(result.damagePerShot.breakdown.some((b) => b.source.startsWith("Commando"))).toBe(false);

    // Critical damage includes Better Crits (+100%), Vital (+50%), Blight Soup (+125%), G&B 3 (+100%), Eagle Eyes (+62.5%) = ~437.5%
    expect(result.damagePerShot.critical).toBeGreaterThan(result.damagePerShot.normal * 2);

    // VATS AP cost: 16 (client DNAM) * 0.65 = 10.4 -> 10 AP
    expect(result.vats.apCostPerShot).toBe(10);

    // Agility 25 -> Total AP = 100 + 250 = 350 AP -> 35 shots at 10 AP
    expect(result.vats.totalApPool).toBe(350);
    expect(result.vats.maxShotsInPool).toBe(35);

    // Luck 33 + Critical Savvy 3 -> Every 2nd shot ready
    expect(result.critCycle.everySecondShotReady).toBe(true);
  });

  it("calculates Anti-Armor and Tank Killer compounding penetration", () => {
    const result = calculateCombatFirepower({
      weaponId: "handmade-rifle",
      equippedMods: [
        { slug: "anti-armor" },
      ],
      equippedPerks: [
        { cardId: "tank-killer", rank: 2 },
      ],
      playerStats: {
        agility: 15,
        luck: 15,
        strength: 5,
        isPowerArmor: false,
      },
    });

    // Anti-Armor 50% + Tank Killer r2 40% (Patch 70 card: "Your ranged weapons ignore 40% armor")
    // -> (1 - (0.5 * 0.6)) = 70% penetration
    expect(result.armorPenetration.effectiveArmorPenetrationPct).toBe(70);
  });

  it("applies Tank Killer to every ranged weapon, in Power Armor too, and caps it at the card's two ranks", () => {
    const run = (weaponId: string, rank: number, isPowerArmor: boolean) =>
      calculateCombatFirepower({
        weaponId,
        equippedMods: [],
        equippedPerks: [{ cardId: "tank-killer", rank }],
        playerStats: { agility: 10, luck: 10, strength: 5, isPowerArmor },
      }).armorPenetration.effectiveArmorPenetrationPct;
    // Patch 70 card: 20% / 40%, "Your ranged weapons" (no class or Power Armor condition).
    expect(run("handmade-rifle", 1, false)).toBe(20);
    expect(run("handmade-rifle", 2, true)).toBe(40);
    expect(run("handmade-rifle", 3, false)).toBe(40);
    expect(run("v63-zweihander", 2, false)).toBe(0);
  });

  it("gives Stabilized no armor penetration (Patch 70 card: accuracy only)", () => {
    const result = calculateCombatFirepower({
      weaponId: "red-terror",
      equippedMods: [],
      equippedPerks: [{ cardId: "stabilized", rank: 1 }],
      playerStats: { agility: 10, luck: 10, strength: 5, isPowerArmor: true },
    });
    expect(result.armorPenetration.effectiveArmorPenetrationPct).toBe(0);
  });

  it("validates 3★ Lucky 15% fill lowering Luck threshold to 23", () => {
    const withoutLucky = calculateCombatFirepower({
      weaponId: "the-fixer",
      equippedMods: [],
      equippedPerks: [{ cardId: "critical-savvy", rank: 3 }],
      playerStats: { agility: 10, luck: 25, strength: 5 },
    });
    expect(withoutLucky.critCycle.requiredLuck).toBe(33);
    expect(withoutLucky.critCycle.everySecondShotReady).toBe(false);

    const withLucky = calculateCombatFirepower({
      weaponId: "the-fixer",
      equippedMods: [{ slug: "lucky" }],
      equippedPerks: [{ cardId: "critical-savvy", rank: 3 }],
      playerStats: { agility: 10, luck: 25, strength: 5 },
    });
    expect(withLucky.critCycle.requiredLuck).toBe(23);
    expect(withLucky.critCycle.everySecondShotReady).toBe(true);
  });

  it("calculates Quad magazine and Rapid 2★ fire rate correctly", () => {
    const result = calculateCombatFirepower({
      weaponId: "railway-rifle",
      equippedMods: [
        { slug: "quad" },
        { slug: "rapid" },
      ],
      equippedPerks: [],
      playerStats: { agility: 10, luck: 10, strength: 5 },
    });

    // Base Railway magazine (Patch 70 "The Slasher": 10 -> 16) -> Quad: 64
    expect(result.magazineCapacity.base).toBe(16);
    expect(result.magazineCapacity.effective).toBe(64);
    expect(result.magazineCapacity.isQuad).toBe(true);

    // Base fire rate: 10.0 rps -> Rapid +25%: 12.5 rps
    expect(result.fireRate.rps).toBe(12.5);
    expect(result.fireRate.rpm).toBe(750);
  });

  it("calculates Melee weapon damage with Incisor armor penetration and Heavy Hitter", () => {
    const result = calculateCombatFirepower({
      weaponId: "v63-shock-baton",
      equippedMods: [],
      equippedPerks: [
        { cardId: "incisor", rank: 3 },
        { cardId: "heavy-hitter", rank: 1 },
        { cardId: "slugger", rank: 3 },
      ],
      playerStats: {
        strength: 20, // +100% melee damage
        agility: 10,
        luck: 15,
        healthPct: 1.0,
      },
    });

    // Incisor 3 provides 75% armor penetration
    expect(result.armorPenetration.effectiveArmorPenetrationPct).toBe(75);
    expect(result.damagePerShot.breakdown.some((b) => b.source.includes("Incisor"))).toBe(false); // in armor penetration
    expect(result.armorPenetration.breakdown.some((b) => b.source.includes("Incisor"))).toBe(true);
    // Breakdown includes Heavy Hitter and Strength
    expect(result.damagePerShot.breakdown.some((b) => b.source.includes("Heavy Hitter"))).toBe(true);
    expect(result.damagePerShot.breakdown.some((b) => b.source.includes("Strength (20)"))).toBe(true);
  });

  it("adds Heavy Hitter's +25% to melee power attacks only", () => {
    const run = (perks: { cardId: string; rank: number }[], isPowerAttacking: boolean) =>
      calculateCombatFirepower({
        weaponId: "power-fist",
        equippedMods: [],
        equippedPerks: perks,
        playerStats: { agility: 10, luck: 10, strength: 1, isPowerAttacking },
      }).damagePerShot.normal;
    // Patch 70 card: "Melee weapons deal +25% power attack damage." Power Fist base 58, 1 STR unarmed +10%.
    expect(run([{ cardId: "heavy-hitter", rank: 1 }], true)).toBe(Math.round(58 * (1 + 0.1 + 0.25)));
    expect(run([{ cardId: "heavy-hitter", rank: 1 }], false)).toBe(run([], false));
  });

  it("calculates Pistol damage and Tank Killer 40% armor penetration", () => {
    const result = calculateCombatFirepower({
      weaponId: "alien-blaster",
      equippedMods: [],
      equippedPerks: [
        { cardId: "gunslinger", rank: 3 },
        { cardId: "expert-gunslinger", rank: 3 },
        { cardId: "master-gunslinger", rank: 3 },
        { cardId: "tank-killer", rank: 2 },
      ],
      playerStats: { strength: 5, agility: 15, luck: 15 },
    });

    // Since the Patch 62 rework Gunslinger is weak-spot damage, not flat pistol damage: a body
    // shot stays at the base 32, a head shot gets ×2 × (1 + 12%) (see weak-spot.test.ts).
    expect(result.damagePerShot.normal).toBe(32);
    expect(result.damagePerShot.breakdown.some((b) => b.source === "Gunslinger Perks" && /weak-spot/.test(b.value))).toBe(true);
    // Tank Killer r2 on a ranged weapon: 40% (Patch 70 card text)
    expect(result.armorPenetration.effectiveArmorPenetrationPct).toBe(40);
  });

  it("calculates Bow damage and Bow Before Me 40% armor penetration", () => {
    const result = calculateCombatFirepower({
      weaponId: "compound-bow",
      equippedMods: [],
      equippedPerks: [
        { cardId: "archer", rank: 3 },
        { cardId: "expert-archer", rank: 3 },
        { cardId: "master-archer", rank: 3 },
        { cardId: "bow-before-me", rank: 2 },
      ],
      playerStats: { strength: 5, agility: 15, luck: 15 },
    });

    // Base: 110. Archer / Expert Archer are not in the Patch 70 catalog and Master Archer is
    // "arrows pierce": no damage bonus.
    expect(result.damagePerShot.normal).toBe(110);
    // Bow Before Me r2: "Your bows and crossbows ignore 40% armor" (Patch 70 card)
    expect(result.armorPenetration.effectiveArmorPenetrationPct).toBe(40);
  });

  it("calculates Unarmed weapon 10% Strength scaling and Iron Fist", () => {
    const result = calculateCombatFirepower({
      weaponId: "power-fist",
      equippedMods: [],
      equippedPerks: [
        { cardId: "iron-fist", rank: 3 },
        { cardId: "incisor", rank: 3 },
      ],
      playerStats: { strength: 20, agility: 10, luck: 15, damageResistance: 300 },
    });

    // Base: 58
    // Iron Fist at 300 DR: perks/ironfistbonus [[0,0],[1000,100]] -> +30% (perk-curves-p70.json)
    // + 20 STR * 10% (+200%) = +230% -> 58 * 3.3 = 191.4 -> 191
    expect(result.damagePerShot.normal).toBe(191);
    expect(result.damagePerShot.breakdown).toContainEqual({ source: "Iron Fist (300 DR)", value: "+30%" });
    expect(result.armorPenetration.effectiveArmorPenetrationPct).toBe(75);
    expect(result.damagePerShot.breakdown.some((b) => b.source.includes("Unarmed Strength 10% (20)"))).toBe(true);
  });

  it("applies Carnivore + SiN scaling to melee food and 0 to Herbivores", () => {
    // With Carnivore + SiN, Glowing Meat Steak gives +50% melee damage
    const carnivoreRes = calculateCombatFirepower({
      weaponId: "power-fist",
      equippedMods: [],
      equippedPerks: [],
      activeBuffs: {
        activeFoods: ["meat-glowing-steak"],
        activeMutations: ["carnivore"],
      },
      playerStats: { strength: 1, agility: 10, luck: 15, hasStrangeInNumbers: true },
    });
    // Base 58 + 10% STR (1 STR = 0.10) + 50% Glowing Meat = +60% -> 58 * 1.6 = 92.8 -> 93
    expect(carnivoreRes.damagePerShot.normal).toBe(93);
    expect(carnivoreRes.damagePerShot.breakdown.some((b) => b.source.includes("Carnivore + SiN"))).toBe(true);

    // With Herbivore, meat gives 0 benefit
    const herbivoreRes = calculateCombatFirepower({
      weaponId: "power-fist",
      equippedMods: [],
      equippedPerks: [],
      activeBuffs: {
        activeFoods: ["meat-glowing-steak"],
        activeMutations: ["herbivore"],
      },
      playerStats: { strength: 1, agility: 10, luck: 15, hasStrangeInNumbers: true },
    });
    // Base 58 + 10% STR = +10% -> 58 * 1.1 = 63.8 -> 64
    expect(herbivoreRes.damagePerShot.normal).toBe(64);
    expect(herbivoreRes.damagePerShot.breakdown.some((b) => b.source.includes("Melee Food"))).toBe(false);
  });

  it("applies Herbivore + SiN scaling to Blight Soup crits and 0 to Carnivores", () => {
    // Herbivore + SiN Blight Soup: +125% crit bonus
    const herbivoreRes = calculateCombatFirepower({
      weaponId: "the-fixer",
      equippedMods: [],
      equippedPerks: [],
      activeBuffs: {
        activeFoods: ["plant-blight-soup"],
        activeMutations: ["herbivore"],
      },
      playerStats: { strength: 1, agility: 15, luck: 15, hasStrangeInNumbers: true },
    });
    // Base Fixer: 103 (standard receiver card). Base crit: +100%. Blight Soup Herbivore+SiN: +125% (2.5× the +50% base buff;
    // Nathan confirmed +125% in game, 2026-10-12). Total crit bonus = +225% -> 103 * 2.25 = 231.75 ≈ 232. Total crit = normal (103) + 232 = 335
    expect(herbivoreRes.damagePerShot.critical).toBe(335);

    // Carnivore Blight Soup: 0% crit bonus
    const carnivoreRes = calculateCombatFirepower({
      weaponId: "the-fixer",
      equippedMods: [],
      equippedPerks: [],
      activeBuffs: {
        activeFoods: ["plant-blight-soup"],
        activeMutations: ["carnivore"],
      },
      playerStats: { strength: 1, agility: 15, luck: 15, hasStrangeInNumbers: true },
    });
    // Base crit only: +100% -> 103 * 1 = 103. Total crit = 103 + 103 = 206
    expect(carnivoreRes.damagePerShot.critical).toBe(206);
  });

  it("calculates boss target dummy mitigation against Earle Williams (300 DR, 80% flat reduction)", () => {
    const withoutAA = calculateCombatFirepower({
      weaponId: "the-fixer",
      equippedMods: [],
      equippedPerks: [],
      targetDummyId: "earle-williams",
      playerStats: { strength: 1, agility: 15, luck: 15 },
    });

    expect(withoutAA.targetDummy.dummy.id).toBe("earle-williams");
    expect(withoutAA.targetDummy.effectiveDR).toBe(300);
    // 80% flat reduction means landed damage is heavily suppressed compared to sheet damage
    expect(withoutAA.targetDummy.normalLanded).toBeLessThan(withoutAA.damagePerShot.normal * 0.15);

    // Now test with Anti-Armor mod + Tank Killer rank 2:
    // Anti-Armor 50% + Tank Killer 40% (Patch 70 card) -> 70% total armor penetration
    const withAA = calculateCombatFirepower({
      weaponId: "the-fixer",
      equippedMods: [{ slug: "anti-armor" }],
      equippedPerks: [{ cardId: "tank-killer", rank: 2 }],
      targetDummyId: "earle-williams",
      playerStats: { strength: 1, agility: 15, luck: 15 },
    });

    // 300 DR * (1 - 0.70) = 90 Effective DR
    expect(withAA.targetDummy.effectiveDR).toBe(90);
    // Landed damage with 70% AP must be substantially higher than without AP
    expect(withAA.targetDummy.normalLanded).toBeGreaterThan(withoutAA.targetDummy.normalLanded);
  });

  it("lands the 99% engine cap against the raw-unarmored target dummy", () => {
    const rawRes = calculateCombatFirepower({
      weaponId: "the-fixer",
      equippedMods: [],
      equippedPerks: [],
      targetDummyId: "raw-unarmored",
      playerStats: { strength: 1, agility: 15, luck: 15 },
    });

    expect(rawRes.targetDummy.effectiveDR).toBe(0);
    // Zero DR is the limit of the continuous curve: coefficient sits on the 0.99 cap.
    expect(rawRes.targetDummy.mitigationRatio).toBe(0.99);
    expect(rawRes.targetDummy.armorMitigationPct).toBe(1);
    expect(rawRes.targetDummy.normalLanded).toBe(Math.round(rawRes.damagePerShot.totalPerShot * 0.99));
    expect(rawRes.targetDummy.criticalLanded).toBe(Math.round(rawRes.damagePerShot.critical * 0.99));
  });

  it("evaluates the authoritative Fallout 76 Luck & Critical Savvy chart across all tiers", () => {
    // Critical Savvy Rank 3: 33 Luck without Lucky, 23 Luck with Lucky
    const cs3NoLucky = calculateVatsCritQualification({ luck: 33, critSavvyRank: 3, hasLucky15Fill: false });
    expect(cs3NoLucky.requiredLuck).toBe(33);
    expect(cs3NoLucky.fillCostPct).toBe(55);
    expect(cs3NoLucky.everySecondShotReady).toBe(true);

    const cs3Short = calculateVatsCritQualification({ luck: 32, critSavvyRank: 3, hasLucky15Fill: false });
    expect(cs3Short.everySecondShotReady).toBe(false);
    expect(cs3Short.missingLuck).toBe(1);

    const cs3Lucky = calculateVatsCritQualification({ luck: 23, critSavvyRank: 3, hasLucky15Fill: true });
    expect(cs3Lucky.requiredLuck).toBe(23);
    expect(cs3Lucky.everySecondShotReady).toBe(true);

    // Critical Savvy Rank 2: 43 Luck without Lucky, 33 Luck with Lucky (game integer meter rounding)
    const cs2NoLucky = calculateVatsCritQualification({ luck: 43, critSavvyRank: 2, hasLucky15Fill: false });
    expect(cs2NoLucky.requiredLuck).toBe(43);
    expect(cs2NoLucky.fillCostPct).toBe(70);
    expect(cs2NoLucky.everySecondShotReady).toBe(true);

    const cs2Lucky = calculateVatsCritQualification({ luck: 33, critSavvyRank: 2, hasLucky15Fill: true });
    expect(cs2Lucky.requiredLuck).toBe(33);
    expect(cs2Lucky.everySecondShotReady).toBe(true);

    // Critical Savvy Rank 1: 53 Luck without Lucky, 43 Luck with Lucky
    const cs1NoLucky = calculateVatsCritQualification({ luck: 53, critSavvyRank: 1, hasLucky15Fill: false });
    expect(cs1NoLucky.requiredLuck).toBe(53);
    expect(cs1NoLucky.fillCostPct).toBe(85);
    expect(cs1NoLucky.everySecondShotReady).toBe(true);

    const cs1Lucky = calculateVatsCritQualification({ luck: 43, critSavvyRank: 1, hasLucky15Fill: true });
    expect(cs1Lucky.requiredLuck).toBe(43);
    expect(cs1Lucky.everySecondShotReady).toBe(true);

    // Critical Savvy Rank 0: 63 Luck without Lucky, 53 Luck with Lucky
    const cs0NoLucky = calculateVatsCritQualification({ luck: 63, critSavvyRank: 0, hasLucky15Fill: false });
    expect(cs0NoLucky.requiredLuck).toBe(63);
    expect(cs0NoLucky.fillCostPct).toBe(100);
    expect(cs0NoLucky.everySecondShotReady).toBe(true);

    const cs0Lucky = calculateVatsCritQualification({ luck: 53, critSavvyRank: 0, hasLucky15Fill: true });
    expect(cs0Lucky.requiredLuck).toBe(53);
    expect(cs0Lucky.everySecondShotReady).toBe(true);
  });

  it("suppresses Hitman's (+25% Aiming) when in V.A.T.S. even if isAiming was flagged", () => {
    // 1. Aiming outside VATS: Hitman's applies
    const aimingOutsideVats = calculateCombatFirepower({
      weaponId: "the-fixer",
      equippedMods: [{ slug: "hitmans" }],
      equippedPerks: [],
      playerStats: {
        agility: 15,
        luck: 15,
        strength: 5,
        isAiming: true,
        isInVats: false,
      },
    });
    expect(aimingOutsideVats.firingMode).toBe("aiming_ads");
    expect(aimingOutsideVats.damagePerShot.breakdown.some((b) => b.source.includes("Hitman's"))).toBe(true);

    // 2. In VATS: Hitman's is SUPPRESSED
    const aimingInVats = calculateCombatFirepower({
      weaponId: "the-fixer",
      equippedMods: [{ slug: "hitmans" }],
      equippedPerks: [],
      playerStats: {
        agility: 15,
        luck: 15,
        strength: 5,
        isAiming: true,
        isInVats: true,
      },
    });
    expect(aimingInVats.firingMode).toBe("vats_standard");
    expect(aimingInVats.damagePerShot.breakdown.some((b) => b.source.includes("Hitman's"))).toBe(false);
  });

  it("activates 1:1 V.A.T.S. Crit Cycle when qualified and switches active DPS", () => {
    const critCycleResult = calculateCombatFirepower({
      weaponId: "the-fixer",
      equippedMods: [{ slug: "vats-optimized" }],
      equippedPerks: [{ cardId: "critical-savvy", rank: 3 }],
      playerStats: {
        agility: 20,
        luck: 33, // Exactly meets 33 Luck threshold with Crit Savvy 3
        strength: 5,
        isInVats: true,
        vatsCritEveryOtherShot: true,
      },
    });

    expect(critCycleResult.firingMode).toBe("vats_crit_cycle");
    expect(critCycleResult.critCycle.everySecondShotReady).toBe(true);
    // Active DPS matches 2nd-shot critical cycle DPS
    expect(critCycleResult.dps.activeDPS).toBe(critCycleResult.dps.criticalCycleDPS);
    // Target dummy active landed DPS matches critical cycle landed DPS
    expect(critCycleResult.targetDummy.activeDPSLanded).toBe(critCycleResult.targetDummy.criticalCycleDPSLanded);
  });

  it("guarantees 100% catalog coverage for all 116 weapons in WEAPON_BASE_PIECES with maxLevel 50 or 45", () => {
    expect(WEAPON_BASE_PIECES.length).toBe(116);

    for (const piece of WEAPON_BASE_PIECES) {
      const stats = getWeaponCombatBaseStats(piece.id);
      expect(stats, `Missing combat stats for weapon: ${piece.id}`).toBeDefined();
      expect(stats.baseDamage, `Zero/invalid baseDamage for ${piece.id}`).toBeGreaterThan(0);
      expect(stats.fireRate, `Zero/invalid fireRate for ${piece.id}`).toBeGreaterThan(0);
      expect(stats.baseVatsApCost, `Zero/invalid baseVatsApCost for ${piece.id}`).toBeGreaterThan(0);
      expect(stats.magazineSize, `Zero/invalid magazineSize for ${piece.id}`).toBeGreaterThan(0);
      expect([50, 45], `Invalid maxLevel for ${piece.id}`).toContain(stats.maxLevel);

      const maxLvl = getWeaponMaxLevel(piece.id);
      expect([50, 45]).toContain(maxLvl);
      expect(maxLvl).toBe(stats.maxLevel);
    }
  });

  it("verifies alias resolution between canonical base-gear keys and hyphenated aliases", () => {
    expect(getWeaponCombatBaseStats("fixer").baseDamage).toBe(103);
    expect(getWeaponCombatBaseStats("the-fixer").baseDamage).toBe(103);
    expect(getWeaponMaxLevel("fixer")).toBe(50);
    expect(getWeaponMaxLevel("the-fixer")).toBe(50);

    expect(getWeaponCombatBaseStats("handmade").baseDamage).toBe(84);
    expect(getWeaponCombatBaseStats("handmade-rifle").baseDamage).toBe(84);
    expect(getWeaponMaxLevel("handmade")).toBe(45);
    expect(getWeaponMaxLevel("handmade-rifle")).toBe(45);

    expect(getWeaponCombatBaseStats("railway").baseDamage).toBe(95);
    expect(getWeaponCombatBaseStats("railway-rifle").baseDamage).toBe(95);
    expect(getWeaponMaxLevel("railway")).toBe(50);
    expect(getWeaponMaxLevel("railway-rifle")).toBe(50);

    expect(getWeaponCombatBaseStats("the-dragon").baseDamage).toBe(225);
    expect(getWeaponMaxLevel("the-dragon")).toBe(45);
  });

  describe("Patch 62/66/70 Stack Mechanics & Target Impairments (WS-3)", () => {
    it("scales Bullet Storm with explicit stack counts and Bringing the Big Guns double cap", () => {
      // .50 Cal with Bullet Storm rank 3 (9% per 30 rounds / per stack)
      const baseInput = {
        weaponId: "50-cal-machine-gun",
        equippedMods: [],
        equippedPerks: [{ cardId: "bullet-storm", rank: 3 }],
        playerStats: { agility: 10, luck: 10, strength: 15 },
      };

      // 0 stacks -> 0% bonus
      const res0 = calculateCombatFirepower({
        ...baseInput,
        playerStats: { ...baseInput.playerStats, bulletStormStacks: 0 },
      });
      expect(res0.damagePerShot.breakdown.some((b) => b.source.includes("Bullet Storm (0 Stacks)"))).toBe(false);

      // 10 stacks -> 10 * 9% = +90%
      const res10 = calculateCombatFirepower({
        ...baseInput,
        playerStats: { ...baseInput.playerStats, bulletStormStacks: 10 },
      });
      const b10 = res10.damagePerShot.breakdown.find((b) => b.source.includes("Bullet Storm (10 Stacks)"));
      expect(b10).toBeDefined();
      expect(b10?.value).toBe("+90%");

      // 20 stacks with Bringing the Big Guns -> 20 * 9% = +180%
      const res20WithBigGuns = calculateCombatFirepower({
        ...baseInput,
        equippedPerks: [
          { cardId: "bullet-storm", rank: 3 },
          { cardId: "bringing-the-big-guns", rank: 1 },
        ],
        playerStats: { ...baseInput.playerStats, bulletStormStacks: 20 },
      });
      const b20 = res20WithBigGuns.damagePerShot.breakdown.find((b) => b.source.includes("Bullet Storm (20 Stacks)"));
      expect(b20).toBeDefined();
      expect(b20?.value).toBe("+180%");
    });

    it("enforces Resolute Veteran minimum 5 Bullet Storm stacks", () => {
      const resMin5 = calculateCombatFirepower({
        weaponId: "resolute-veteran",
        equippedMods: [],
        equippedPerks: [{ cardId: "bullet-storm", rank: 3 }],
        playerStats: { agility: 10, luck: 10, strength: 15, bulletStormStacks: 0 },
      });
      // Minimum 5 stacks enforced even when slider is 0: 5 * 9% = +45%
      const b5 = resMin5.damagePerShot.breakdown.find((b) => b.source.includes("Bullet Storm (5 Stacks)"));
      expect(b5).toBeDefined();
      expect(b5?.value).toBe("+45%");
    });

    it("spends Onslaught stacks only through Furious (+5%/stack, max 9) and Pounder's (melee +10%/stack, max 10)", () => {
      const noSpender = calculateCombatFirepower({
        weaponId: "the-fixer",
        equippedMods: [],
        equippedPerks: [],
        playerStats: { agility: 10, luck: 10, strength: 10, onslaughtStacks: 12 },
      });
      expect(noSpender.damagePerShot.breakdown.find((x) => x.source.includes("Onslaught"))).toBeUndefined();
      const furious = calculateCombatFirepower({
        weaponId: "the-fixer",
        equippedMods: [{ slug: "furious" }],
        equippedPerks: [],
        playerStats: { agility: 10, luck: 10, strength: 10, onslaughtStacks: 12 },
      });
      const f = furious.damagePerShot.breakdown.find((x) => x.source.startsWith("Furious"));
      expect(f?.value).toBe("+45%"); // capped at 9 stacks
    });

    it("gives +3% armor penetration per Onslaught stack on Ticket to Revenge and +2% crit per stack on Elder's Mark", () => {
      const ttr = calculateCombatFirepower({
        weaponId: "ticket-to-revenge",
        // Furious raises the Onslaught limit to 9, so the 4 stacks are held.
        equippedMods: [{ slug: "furious" }],
        equippedPerks: [],
        playerStats: { agility: 10, luck: 10, strength: 10, onslaughtStacks: 4 },
      });
      expect(ttr.armorPenetration.breakdown.find((x) => x.source.startsWith("Ticket to Revenge"))?.value).toBe("12% Penetration");
      const em = calculateCombatFirepower({
        weaponId: "elders-mark",
        // Furious raises the Onslaught limit to 9, so the 4 stacks are held.
        equippedMods: [{ slug: "furious" }],
        equippedPerks: [],
        playerStats: { agility: 10, luck: 10, strength: 10, onslaughtStacks: 4 },
      });
      expect(em.damagePerShot.breakdown.find((x) => x.source.startsWith("Elder's Mark"))?.value).toBe("+8% Crit");
    });

    it("gives Adrenaline +10% per kill on a Kill Streak, max 10, and nothing for a streak without the perk", () => {
      const withPerk = calculateCombatFirepower({
        weaponId: "the-fixer",
        equippedMods: [],
        equippedPerks: [{ cardId: "adrenaline", rank: 1 }],
        playerStats: { agility: 10, luck: 10, strength: 10, killStreak: 14 },
      });
      expect(withPerk.damagePerShot.breakdown.find((x) => x.source.startsWith("Adrenaline"))?.value).toBe("+100%");
      const noPerk = calculateCombatFirepower({
        weaponId: "the-fixer",
        equippedMods: [],
        equippedPerks: [],
        playerStats: { agility: 10, luck: 10, strength: 10, killStreak: 4 },
      });
      expect(noPerk.damagePerShot.breakdown.find((x) => x.source.includes("Kill Streak") || x.source.startsWith("Adrenaline"))).toBeUndefined();
    });

    it("applies Tenderizer as a multiplier on the total (+0.1% per hit, capped at +100%) only when the perk is equipped", () => {
      const base = calculateCombatFirepower({ weaponId: "the-fixer", equippedMods: [], equippedPerks: [], playerStats: { agility: 10, luck: 10, strength: 10 } });
      const tend = calculateCombatFirepower({
        weaponId: "the-fixer",
        equippedMods: [],
        equippedPerks: [{ cardId: "tenderizer", rank: 1 }],
        playerStats: { agility: 10, luck: 10, strength: 10, tenderizerStacks: 5000 },
      });
      expect(tend.damagePerShot.breakdown.find((x) => x.source.startsWith("Tenderizer"))?.value).toBe("×2.000 target debuff");
      expect(tend.damagePerShot.normal).toBe(base.damagePerShot.normal * 2);
      const noPerk = calculateCombatFirepower({ weaponId: "the-fixer", equippedMods: [], equippedPerks: [], playerStats: { agility: 10, luck: 10, strength: 10, tenderizerStacks: 5000 } });
      expect(noPerk.damagePerShot.normal).toBe(base.damagePerShot.normal);
    });

    it("triggers Severing 4★ (+50%) and Wound Salter on bleeding targets", () => {
      const resBleed = calculateCombatFirepower({
        weaponId: "the-fixer",
        equippedMods: [{ slug: "severing" }],
        equippedPerks: [{ cardId: "wound-salter", rank: 2 }],
        playerStats: { agility: 10, luck: 10, strength: 10, targetBleeding: true },
      });
      const bSevering = resBleed.damagePerShot.breakdown.find((x) => x.source.includes("Severing 4★"));
      expect(bSevering).toBeDefined();
      expect(bSevering?.value).toBe("+50%");

      const bWound = resBleed.damagePerShot.breakdown.find((x) => x.source.includes("Wound Salter (Rank 2"));
      expect(bWound).toBeDefined();
      expect(bWound?.value).toBe("+20%");
    });

    it("triggers Pyromaniac's 4★ (+50%) on burning targets and Viper's (+50%) on poisoned targets", () => {
      const resPyro = calculateCombatFirepower({
        weaponId: "the-fixer",
        equippedMods: [{ slug: "pyromaniacs" }],
        equippedPerks: [],
        playerStats: { agility: 10, luck: 10, strength: 10, targetBurning: true },
      });
      expect(resPyro.damagePerShot.breakdown.some((x) => x.source.includes("Pyromaniac's 4★"))).toBe(true);

      const resViper = calculateCombatFirepower({
        weaponId: "the-fixer",
        equippedMods: [{ slug: "vipers" }],
        equippedPerks: [],
        playerStats: { agility: 10, luck: 10, strength: 10, targetPoisoned: true },
      });
      expect(resViper.damagePerShot.breakdown.some((x) => x.source.includes("Viper's 4★"))).toBe(true);
    });

    it("scales Bully's 4★ (+25%/limb) and Crushing Blow (+10%/limb) on crippled targets", () => {
      const resBully = calculateCombatFirepower({
        weaponId: "the-fixer",
        equippedMods: [{ slug: "bullys" }],
        equippedPerks: [],
        playerStats: { agility: 10, luck: 10, strength: 10, targetCrippledLimbs: 3 },
      });
      const bBully = resBully.damagePerShot.breakdown.find((x) => x.source.includes("Bully's 4★ (3 Crippled"));
      expect(bBully).toBeDefined();
      expect(bBully?.value).toBe("+75%"); // 3 * 25% = 75%

      const resCrushing = calculateCombatFirepower({
        weaponId: "crushing-blow",
        equippedMods: [],
        equippedPerks: [],
        playerStats: { agility: 10, luck: 10, strength: 10, targetCrippledLimbs: 2 },
      });
      const bCrush = resCrushing.damagePerShot.breakdown.find((x) => x.source.includes("Crushing Blow Innate (2 Crippled"));
      expect(bCrush).toBeDefined();
      expect(bCrush?.value).toBe("+20%"); // 2 * 10% = 20%
    });

    it("scales Deal Sealer at +10% per active target impairment", () => {
      const resDeal = calculateCombatFirepower({
        weaponId: "the-fixer",
        equippedMods: [],
        equippedPerks: [{ cardId: "deal-sealer", rank: 1 }],
        playerStats: {
          agility: 10,
          luck: 10,
          strength: 10,
          targetBleeding: true,
          targetBurning: true,
          targetPoisoned: false,
          targetCrippledLimbs: 2,
        },
      });
      // 3 active impairments: bleeding, burning, crippled
      const bDeal = resDeal.damagePerShot.breakdown.find((x) => x.source.includes("Deal Sealer (3 Impairments)"));
      expect(bDeal).toBeDefined();
      expect(bDeal?.value).toBe("+30%"); // 3 * 10% = +30%
    });

    it("grants Demolition Expert rank 3 from The Guarantee innate effect", () => {
      const resGuarantee = calculateCombatFirepower({
        weaponId: "the-guarantee",
        equippedMods: [{ slug: "explosive" }],
        equippedPerks: [], // no demo expert equipped
        playerStats: { agility: 10, luck: 10, strength: 10 },
      });
      // With Demo Expert 3: +60% explosive damage (0.2 * 1.4 = 0.28 base)
      const bDemo = resGuarantee.damagePerShot.breakdown.find((x) => x.source.includes("The Guarantee: Demo Exp Rank 3"));
      expect(bDemo).toBeDefined();
    });

    it("clamps melee and unarmed swing speed to +100% (2.0x multiplier limit)", () => {
      // Combat knife with Rapid (+40% melee swing speed in Patch 72) is 1.4x
      const resClamped = calculateCombatFirepower({
        weaponId: "combat-knife",
        equippedMods: [{ slug: "rapid" }],
        weaponCrafting: null,
        equippedPerks: [],
        playerStats: { agility: 10, luck: 10, strength: 10 },
      });
      expect(resClamped.fireRate.fireRateMultiplier).toBe(1.4);

      // Disorderly Conduct (+20% innate attack speed, falls back to ranged template in catalog): 1.25 * 1.20 = 1.50
      const resDisorderly = calculateCombatFirepower({
        weaponId: "disorderly-conduct",
        equippedMods: [{ slug: "rapid" }],
        equippedPerks: [],
        playerStats: { agility: 10, luck: 10, strength: 10 },
      });
      expect(resDisorderly.fireRate.fireRateMultiplier).toBe(1.5);
    });
  });
});

describe("unique innate effects (src/data/truth/unique-items.json)", () => {
  const basePlayer = { agility: 10, luck: 10, strength: 10 };
  const run = (
    weaponId: string,
    playerStats: Partial<Parameters<typeof calculateCombatFirepower>[0]["playerStats"]> = {},
    equippedMods: Parameters<typeof calculateCombatFirepower>[0]["equippedMods"] = [],
    equippedPerks: Parameters<typeof calculateCombatFirepower>[0]["equippedPerks"] = [],
  ) =>
    calculateCombatFirepower({
      weaponId,
      equippedMods,
      equippedPerks,
      playerStats: { ...basePlayer, ...playerStats },
    });

  const damageRow = (result: ReturnType<typeof calculateCombatFirepower>, prefix: string) =>
    result.damagePerShot.breakdown.find((row) => row.source.startsWith(prefix));
  const dpsRow = (result: ReturnType<typeof calculateCombatFirepower>, prefix: string) =>
    result.dps.breakdown.find((row) => row.source.startsWith(prefix));

  it("keeps the five pre-pack uniques on exactly the same numbers and labels", () => {
    const crushing = run("crushing-blow", { targetCrippledLimbs: 2 });
    expect(damageRow(crushing, "Crushing Blow Innate (2 Crippled Limbs)")?.value).toBe("+20%");
    expect(crushing.damagePerShot.normal).toBe(54);

    // Guerrilla Master raises the Onslaught limit to 5 (no damage at mid range), so 4 stacks are held.
    const holdFive = [{ cardId: "guerrilla-master", rank: 1 }];
    const ticket = run("ticket-to-revenge", { onslaughtStacks: 4 }, [], holdFive);
    expect(
      ticket.armorPenetration.breakdown.find((row) => row.source.startsWith("Ticket to Revenge (4 Onslaught stacks)"))?.value
    ).toBe("12% Penetration");
    expect(ticket.armorPenetration.effectiveArmorPenetrationPct).toBe(12);

    const elders = run("elders-mark", { onslaughtStacks: 4 }, [], holdFive);
    expect(damageRow(elders, "Elder's Mark (4 Onslaught stacks)")?.value).toBe("+8% Crit");
    expect(elders.damagePerShot.critical).toBe(79);

    const guarantee = run("the-guarantee", {}, [{ slug: "explosive" }]);
    // Demolition Expert r3 = +60% (Patch 70 card text): 45 × 0.2 × 1.6 = 14.4 -> 14
    expect(damageRow(guarantee, "Explosive Impact (The Guarantee: Demo Exp Rank 3)")?.value).toBe("+14");
    expect(guarantee.damagePerShot.totalPerShot).toBe(59);

    const disorderly = run("disorderly-conduct", {}, [{ slug: "rapid" }]);
    expect(dpsRow(disorderly, "Disorderly Conduct (+20% Attack Speed)")?.value).toBe("+20% Fire Rate");
    expect(disorderly.fireRate.fireRateMultiplier).toBe(1.5);

    // An equipped Demolition Expert 3 keeps the plain label (the grant adds nothing).
    const guaranteeWithPerk = run("the-guarantee", {}, [{ slug: "explosive" }], [{ cardId: "demolition-expert", rank: 3 }]);
    expect(damageRow(guaranteeWithPerk, "Explosive Impact (Demo Exp Rank 3)")?.value).toBe("+14");
  });

  it("adds Whacker Smacker power-attack damage per held Onslaught stack (no 10-stack cap since 2026-10-12)", () => {
    // Guerrilla Master (+5) holds the 4 stacks and adds nothing to a melee weapon.
    const holdFive = [{ cardId: "guerrilla-master", rank: 1 }];
    const powerAttack = run("whacker-smacker", { onslaughtStacks: 4, isPowerAttacking: true }, [], holdFive);
    expect(damageRow(powerAttack, "Whacker Smacker (4 Onslaught stacks, Power Attack)")?.value).toBe("+20%");
    expect(powerAttack.damagePerShot.normal).toBe(187);

    // No source holds stacks: nothing.
    const unheld = run("whacker-smacker", { onslaughtStacks: 4, isPowerAttacking: true });
    expect(damageRow(unheld, "Whacker Smacker")).toBeUndefined();

    // Pounder's +10 and Guerrilla Master +5 hold 15 of 20, past the old 10-stack limit:
    // 15 × 5 % = +75 % (Pounder's adds its own +10 % per stack on its own row).
    const many = run("whacker-smacker", { onslaughtStacks: 20, isPowerAttacking: true }, [{ slug: "pounders" }], holdFive);
    expect(damageRow(many, "Whacker Smacker (15 Onslaught stacks, Power Attack)")?.value).toBe("+75%");

    // No power attack, no row and no damage.
    const swinging = run("whacker-smacker", { onslaughtStacks: 4 });
    expect(damageRow(swinging, "Whacker Smacker")).toBeUndefined();
    expect(swinging.damagePerShot.normal).toBe(165);
  });

  it("adds The Quick Fix swing speed per addiction and holds it at the +100% cap", () => {
    const four = run("the-quick-fix", { addictionsCount: 4 });
    expect(dpsRow(four, "The Quick Fix (4 Addictions)")?.value).toBe("+20% Swing Speed");
    expect(four.fireRate.fireRateMultiplier).toBeCloseTo(1.2, 10);

    const capped = run("the-quick-fix", { addictionsCount: 30 });
    expect(dpsRow(capped, "The Quick Fix (30 Addictions)")?.value).toBe("+100% Swing Speed");
    expect(capped.fireRate.fireRateMultiplier).toBe(2);

    const clean = run("the-quick-fix", { addictionsCount: 0 });
    expect(dpsRow(clean, "The Quick Fix")).toBeUndefined();
    expect(clean.fireRate.fireRateMultiplier).toBe(1);
  });

  it("fires Boomstick's 2 additional missiles: the whole hit and its explosion ×3 (official Patch 70 text)", () => {
    const boom = run("boomstick");
    expect(damageRow(boom, "Boomstick (3 projectiles per shot)")?.value).toBe("×3");
    // 175 base × 3 missiles; each explodes (inherent explosive: 175 × 0.2 × 3 = 105).
    expect(boom.damagePerShot.normal).toBe(525);
    expect(boom.damagePerShot.explosiveBonus).toBe(105);
    // The crit bonus part scales too: 525 + 175 × 1.0 × 3 + 105.
    expect(boom.damagePerShot.critical).toBe(1155);
  });

  it("adds Love Tap's +30% only while its Stances toggle is on, and reports the toggle", () => {
    const off = run("love-tap");
    expect(damageRow(off, "Love Tap")).toBeUndefined();
    expect(off.uniqueToggle).toMatchObject({ uniqueName: "Love Tap", active: false });
    const on = run("love-tap", { isUniqueBuffActive: true });
    expect(damageRow(on, "Love Tap (buff active)")?.value).toBe("+30%");
    expect(on.damagePerShot.normal).toBe(Math.round(off.damagePerShot.normal * 1.3));
    expect(on.uniqueToggle?.active).toBe(true);
    // Any other weapon ignores the toggle and reports none.
    const other = run("submachine-gun", { isUniqueBuffActive: true });
    expect(other.uniqueToggle).toBeUndefined();
    expect(other.damagePerShot.normal).toBe(run("submachine-gun").damagePerShot.normal);
  });

  it("grants Gunslinger Master while Western Spirit is the weapon: +10 Onslaught limit and its per-stack bonus", () => {
    const ws = run("western-spirit", { onslaughtStacks: 12 });
    expect(ws.grantedPerks).toEqual([{ cardId: "gunslinger-master", rank: 1, uniqueName: "Western Spirit" }]);
    // Limit 10 (the card's +10), so 10 of 12 are held: perks/gunslingermasterbonus 3 % per stack.
    expect(damageRow(ws, "Gunslinger Master (10 Onslaught stacks, provided from Western Spirit)")?.value).toBe("+30%");
    // Already equipped: same numbers, plain label.
    const equipped = run("western-spirit", { onslaughtStacks: 12 }, [], [{ cardId: "gunslinger-master", rank: 1 }]);
    expect(damageRow(equipped, "Gunslinger Master (10 Onslaught stacks)")?.value).toBe("+30%");
    expect(equipped.damagePerShot.normal).toBe(ws.damagePerShot.normal);
    // Another lever action gets nothing.
    const plain = run("lever-action", { onslaughtStacks: 12 });
    expect(plain.grantedPerks).toBeUndefined();
    expect(damageRow(plain, "Gunslinger Master")).toBeUndefined();
  });

  it("reports the datamined damage over time of the elemental uniques as its own figure, outside the per-shot number", () => {
    const dot = (id: string) => run(id).damageOverTime;
    // Curve value at the weapon's item level (CT_Player_Damage_Universal_Tier09/10), per second × duration.
    expect(dot("red-terror")).toMatchObject({ label: "Burn", perSecond: 17, durationSeconds: 3, total: 51, itemLevel: 50, confidence: "datamined" });
    expect(dot("the-gutter")).toMatchObject({ label: "Poison", perSecond: 18, durationSeconds: 10, total: 180, itemLevel: 45 });
    expect(dot("shattered-grounds")).toMatchObject({ label: "Bleed", perSecond: 15, durationSeconds: 10, total: 150 });
    expect(dot("crowd-control")).toMatchObject({ label: "Bleed", perSecond: 17, durationSeconds: 10, total: 170 });
    // The Kabloom: four client effects; the level-scaled one with the longest duration (7 s).
    expect(dot("the-kabloom")).toMatchObject({ label: "Poison", perSecond: 18, durationSeconds: 7, total: 126, variantsIgnored: 3 });
    // Not folded into the hit: the Kabloom no longer carries a per-shot poison secondary.
    expect(run("the-kabloom").damagePerShot.secondary).toBeUndefined();
    expect(dot("submachine-gun")).toBeUndefined();
  });

  it("adds Civil Unrest's +50 action points to the V.A.T.S. pool", () => {
    const civil = run("civil-unrest");
    expect(civil.vats.totalApPool).toBe(250);
    // Civil Unrest is a Pump Action Shotgun (32 AP per V.A.T.S. shot): 250 AP → 7 shots (200 AP → 6).
    expect(civil.vats.maxShotsInPool).toBe(7);
    expect(civil.vats.breakdown.find((row) => row.source === "Civil Unrest (Innate)")?.value).toBe("+50 AP");

    const plain = run("the-fixer");
    expect(plain.vats.totalApPool).toBe(200);
    expect(plain.vats.breakdown.some((row) => row.source.includes("Innate"))).toBe(false);
  });

  it("grants Foundation's Vengeance its five Bullet Storm stacks only under 25% health", () => {
    const wounded = run("foundations-vengeance", { healthPct: 0.2 });
    expect(damageRow(wounded, "Foundation's Vengeance (under 25% HP)")?.value).toBe("+5 Bullet Storm Stacks");

    const healthy = run("foundations-vengeance", { healthPct: 0.9 });
    expect(damageRow(healthy, "Foundation's Vengeance")).toBeUndefined();

    // The stacks reach the Bullet Storm maths: Resolute Veteran's floor of 5 still holds.
    const resolute = run("resolute-veteran", { bulletStormStacks: 0 }, [], [{ cardId: "bullet-storm", rank: 3 }]);
    expect(damageRow(resolute, "Bullet Storm (5 Stacks)")?.value).toBe("+45%");
  });

  it("ignores a reference-only unique and a shared chassis id", () => {
    // Molerat Bat is +50% damage to Molerats (model: null) and is built on the Baseball Bat.
    const molerat = run("molerat-bat", { onslaughtStacks: 10, targetCrippledLimbs: 4, isPowerAttacking: true });
    const plainBat = run("baseball-bat", { onslaughtStacks: 10, targetCrippledLimbs: 4, isPowerAttacking: true });
    expect(molerat.damagePerShot.breakdown.some((row) => row.source.includes("Molerat"))).toBe(false);
    expect(plainBat.damagePerShot.breakdown.some((row) => row.source.includes("Molerat"))).toBe(false);
  });
});

describe("Tenderizer multiplies the whole hit, crits included (target debuff, 2026-10-12)", () => {
  it("doubles the crit bonus part at the +100% cap", () => {
    const r = calculateCombatFirepower({
      weaponId: "handmade",
      equippedMods: [],
      equippedPerks: [{ cardId: "tenderizer", rank: 1 }],
      targetDummyId: "raw-unarmored",
      playerStats: { agility: 10, luck: 10, strength: 1, healthPct: 1, tenderizerStacks: 1000 },
    });
    // Handmade base 84: normal 84 × 2 = 168; crit bonus 84 × 1.0 × 2 = 168 → 336.
    expect(r.damagePerShot.normal).toBe(168);
    expect(r.damagePerShot.critical).toBe(336);
  });
});

describe("sneak attack multiplies the whole hit (2026-10-12, Patch 70 card texts)", () => {
  const run = (
    weaponId: string,
    perks: { cardId: string; rank: number }[],
    stats: Partial<Parameters<typeof calculateCombatFirepower>[0]["playerStats"]> = {},
    mods: { slug: string }[] = [],
  ) =>
    calculateCombatFirepower({
      weaponId,
      equippedMods: mods,
      equippedPerks: perks,
      targetDummyId: "raw-unarmored",
      playerStats: { agility: 10, luck: 10, strength: 1, healthPct: 1, isCrouched: true, ...stats },
    });

  it("Covert Operative adds 15/30/50% to the ×2 ranged sneak multiplier by rank", () => {
    // Card: "Your ranged attacks do an additional 15% / 30% / 50% sneak attack damage." Handmade base 84.
    expect(run("handmade", []).damagePerShot.normal).toBe(168);
    expect(run("handmade", [{ cardId: "covert-operative", rank: 1 }]).damagePerShot.normal).toBe(Math.round(84 * 2.15));
    expect(run("handmade", [{ cardId: "covert-operative", rank: 2 }]).damagePerShot.normal).toBe(Math.round(84 * 2.3));
    expect(run("handmade", [{ cardId: "covert-operative", rank: 3 }]).damagePerShot.normal).toBe(Math.round(84 * 2.5));
  });

  it("multiplies the buffed hit instead of joining the additive pool (Nathan's test shot: r3 ≈ 2.5× the buffed hit)", () => {
    const bloodied = run("handmade", [{ cardId: "covert-operative", rank: 3 }], { healthPct: 0.2 }, [{ slug: "bloodied" }]);
    const standing = run("handmade", [], { healthPct: 0.2, isCrouched: false }, [{ slug: "bloodied" }]);
    // Patch 72: Bloodied reaches full +130% at 20% HP: 84 × (1 + 1.30) × 2.5 = 483 (additive pool would give 319).
    expect(Math.abs(bloodied.damagePerShot.normal - standing.damagePerShot.normal * 2.5)).toBeLessThanOrEqual(1.5);
    expect(bloodied.damagePerShot.normal).toBe(483);
    // The crit bonus part is multiplied too: base crit +100% → 84 × 1.0 × 2.5.
    expect(run("handmade", [{ cardId: "covert-operative", rank: 3 }]).damagePerShot.critical).toBe(210 + Math.round(84 * 2.5));
  });

  it("Mister Sandman needs a silenced weapon but no night; Ninja covers melee and bows by rank", () => {
    // Card: "Your silenced weapons do an additional 50% / 100% sneak attack damage." No suppressor → plain ×2.
    expect(run("handmade", [{ cardId: "mister-sandman", rank: 2 }], { timeOfDay: "night" }).damagePerShot.normal).toBe(168);
    // Card: "Bows, throwing, and melee weapons do +50% / +100% sneak attack damage." Power Fist 58, 1 STR +10%.
    expect(run("power-fist", [{ cardId: "ninja", rank: 1 }]).damagePerShot.normal).toBe(Math.round(58 * 1.1 * 2.5));
    expect(run("power-fist", [{ cardId: "ninja", rank: 2 }]).damagePerShot.normal).toBe(Math.round(58 * 1.1 * 3.0));
    expect(run("compound-bow", [{ cardId: "ninja", rank: 2 }]).damagePerShot.breakdown).toContainEqual({ source: "Sneak Attack (Ninja 2)", value: "×3" });
    expect(run("handmade", [{ cardId: "ninja", rank: 2 }]).damagePerShot.normal).toBe(168);
  });
});

describe("perk curves read at the live value (perk-curves-p72.json, Patch 72)", () => {
  const run = (
    weaponId: string,
    perks: { cardId: string; rank: number }[],
    stats: Partial<Parameters<typeof calculateCombatFirepower>[0]["playerStats"]> = {},
  ) =>
    calculateCombatFirepower({
      weaponId,
      equippedMods: [],
      equippedPerks: perks,
      targetDummyId: "raw-unarmored",
      playerStats: { agility: 10, luck: 10, strength: 1, healthPct: 1, ...stats },
    });

  it("Nerd Rage follows Patch 72 perks/nerdragedamagebonus: +60% at 20% HP, capped below 20%, ~30.5% at 50%, 0 at full", () => {
    const nr = [{ cardId: "nerd-rage", rank: 1 }];
    expect(run("handmade", nr, { healthPct: 0.2 }).damagePerShot.normal).toBe(134); // 84 × 1.60
    expect(run("handmade", nr, { healthPct: 0.05 }).damagePerShot.normal).toBe(134); // no scaling below 20%
    expect(run("handmade", nr, { healthPct: 0.5 }).damagePerShot.normal).toBe(110); // 84 × 1.305
    expect(run("handmade", nr, { healthPct: 1 }).damagePerShot.normal).toBe(84);
  });

  it("Science follows perks/sciencebonus at the live INT (22% at INT 15)", () => {
    const base = run("laser-rifle", []).damagePerShot.normal;
    const at15 = run("laser-rifle", [{ cardId: "science", rank: 1 }], { intelligence: 15 });
    expect(at15.damagePerShot.breakdown).toContainEqual({ source: "Science (INT 15)", value: "+22%" });
    expect(at15.damagePerShot.normal).toBe(Math.round(at15.baseStats.baseDamage * 1.22));
    expect(run("laser-rifle", [{ cardId: "science", rank: 1 }]).damagePerShot.normal).toBe(base);
  });

  it("Thirst Quencher adds perks/thirstquencherbonus max AP at the live END (78 at END 15)", () => {
    const plain = run("handmade", [], { endurance: 15 });
    const tq = run("handmade", [{ cardId: "thirst-quencher", rank: 1 }], { endurance: 15 });
    expect(tq.vats.totalApPool - plain.vats.totalApPool).toBe(78);
  });

  it("Four Leaf Clover is a line only, without the old per-rank refill numbers", () => {
    const r = run("handmade", [{ cardId: "four-leaf-clover", rank: 1 }]);
    expect(r.vats.breakdown).toContainEqual({ source: "Four Leaf Clover", value: "V.A.T.S. misses fill the crit meter by LCK (not modelled)" });
  });
});

describe("The Fixer and Handmade receivers rewrite the Pip-Boy card (SeventySix.esm OMODs, 2026-10-12)", () => {
  const fixer = (receiverId?: string, magazineId?: string) =>
    calculateCombatFirepower({
      weaponId: "the-fixer",
      equippedMods: [],
      equippedPerks: [],
      targetDummyId: "raw-unarmored",
      weaponCrafting: { receiverId, magazineId },
      playerStats: { agility: 10, luck: 10, strength: 1, healthPct: 1 },
    });

  it("standard receiver is the client card: 103 damage, 3.6 rps, 20 rounds, 16 AP, semi-automatic", () => {
    const r = fixer("standard-receiver", "standard-magazine");
    expect(r.damagePerShot.normal).toBe(103);
    expect(r.fireRate.rps).toBeCloseTo(3.6, 5);
    expect(r.fireRate.isAutomatic).toBe(false);
    expect(r.magazineCapacity.effective).toBe(20);
    expect(r.vats.apCostPerShot).toBe(16);
  });

  it("Powerful Automatic: attack damage ×0.70 on the card, +25% in the pool, 9.1 rps, +50% magazine, +10% AP", () => {
    const r = fixer("powerful-auto-receiver", "standard-magazine");
    expect(r.baseStats.baseDamage).toBe(72); // 103 × 0.7 = 72.1
    expect(r.damagePerShot.normal).toBe(90); // 72 × 1.25
    expect(r.fireRate.rps).toBeCloseTo(9.1, 5);
    expect(r.fireRate.isAutomatic).toBe(true);
    expect(r.magazineCapacity.effective).toBe(30);
    expect(r.vats.apCostPerShot).toBe(18); // 16 × 1.1 = 17.6
    // Capacity multiplies with the magazine's own bonus the way the game's MultAdd does: 20 × 1.5 × 2.
    expect(fixer("powerful-auto-receiver", "drum-magazine").magazineCapacity.effective).toBe(60);
  });

  it("Hardened adds +35% damage and +15% AP; Hair Trigger cuts the attack delay by a quarter", () => {
    const hardened = fixer("hardened-receiver", "standard-magazine");
    expect(hardened.damagePerShot.normal).toBe(139); // 103 × 1.35 = 139.05
    expect(hardened.vats.apCostPerShot).toBe(18); // 16 × 1.15 = 18.4
    expect(fixer("hair-trigger-receiver", "standard-magazine").fireRate.rps).toBeCloseTo(4.8, 5); // 3.6 / 0.75
  });

  it("Handmade shares the numbers under its own names and carries the level-45 card (84 damage, 4.0 rps)", () => {
    const r = calculateCombatFirepower({
      weaponId: "handmade",
      equippedMods: [],
      equippedPerks: [],
      targetDummyId: "raw-unarmored",
      weaponCrafting: { receiverId: "vigorous-receiver", magazineId: "standard-magazine" },
      playerStats: { agility: 10, luck: 10, strength: 1, healthPct: 1 },
    });
    expect(r.damagePerShot.normal).toBe(105); // 84 × 1.25
    expect(r.fireRate.rps).toBeCloseTo(4.0 / 0.75, 5);
    expect(r.magazineCapacity.effective).toBe(20);
    expect(getWeaponInnateModOption("handmade", "receiver", "vigorous-receiver")?.label).toBe("Tuned Receiver");
    expect(getWeaponInnateModOption("the-fixer", "receiver", "vigorous-receiver")?.label).toBe("Vigorous Receiver");
    expect(getWeaponInnateModOption("handmade", "receiver", "38-receiver")).toBeUndefined();
  });
});

describe("Patch 72 World Pets combat mechanics (1.7.28.16)", () => {
  it("Bloodied caps at +130% at 20% HP and does not grow further at 5% HP", () => {
    const at20 = calculateCombatFirepower({
      weaponId: "handmade",
      equippedMods: [{ slug: "bloodied" }],
      equippedPerks: [],
      targetDummyId: "raw-unarmored",
      playerStats: { agility: 10, luck: 10, strength: 1, healthPct: 0.2 },
    });
    const at5 = calculateCombatFirepower({
      weaponId: "handmade",
      equippedMods: [{ slug: "bloodied" }],
      equippedPerks: [],
      targetDummyId: "raw-unarmored",
      playerStats: { agility: 10, luck: 10, strength: 1, healthPct: 0.05 },
    });
    expect(at20.damagePerShot.normal).toBe(Math.round(84 * 2.3));
    expect(at5.damagePerShot.normal).toBe(at20.damagePerShot.normal);
  });

  it("2★ Cryologist's and Pyro-Technician's add +30% to matching primary or secondary elemental damage", () => {
    const baseCold = calculateCombatFirepower({
      weaponId: "cold-shoulder",
      equippedMods: [],
      equippedPerks: [],
      targetDummyId: "raw-unarmored",
      playerStats: { agility: 10, luck: 10, strength: 1 },
    });
    const cryoCold = calculateCombatFirepower({
      weaponId: "cold-shoulder",
      equippedMods: [{ slug: "cryologists" }],
      equippedPerks: [],
      targetDummyId: "raw-unarmored",
      playerStats: { agility: 10, luck: 10, strength: 1 },
    });
    expect(cryoCold.damagePerShot.normal).toBeGreaterThan(baseCold.damagePerShot.normal);
    expect(cryoCold.damagePerShot.breakdown.some((b) => b.source.includes("Cryologist's 2★"))).toBe(true);

    const baseCremator = calculateCombatFirepower({
      weaponId: "cremator",
      equippedMods: [],
      equippedPerks: [],
      targetDummyId: "raw-unarmored",
      playerStats: { agility: 10, luck: 10, strength: 1 },
    });
    const pyroCremator = calculateCombatFirepower({
      weaponId: "cremator",
      equippedMods: [{ slug: "pyro-technicians" }],
      equippedPerks: [],
      targetDummyId: "raw-unarmored",
      playerStats: { agility: 10, luck: 10, strength: 1 },
    });
    expect(pyroCremator.damagePerShot.normal).toBeGreaterThan(baseCremator.damagePerShot.normal);
    expect(pyroCremator.damagePerShot.breakdown.some((b) => b.source.includes("Pyro-Technician's 2★"))).toBe(true);
  });

  it("4★ Icemen's adds +50% vs frozen targets on ranged and melee weapons", () => {
    const unfrozen = calculateCombatFirepower({
      weaponId: "handmade",
      equippedMods: [{ slug: "icemens" }],
      equippedPerks: [],
      targetDummyId: "raw-unarmored",
      playerStats: { agility: 10, luck: 10, strength: 1, targetFrozen: false },
    });
    const frozen = calculateCombatFirepower({
      weaponId: "handmade",
      equippedMods: [{ slug: "icemens" }],
      equippedPerks: [],
      targetDummyId: "raw-unarmored",
      playerStats: { agility: 10, luck: 10, strength: 1, targetFrozen: true },
    });
    expect(unfrozen.damagePerShot.normal).toBe(84);
    expect(frozen.damagePerShot.normal).toBe(Math.round(84 * 1.5));
  });

  it("4★ Retaliator's adds +50% on melee weapons when hit by melee recently", () => {
    const idle = calculateCombatFirepower({
      weaponId: "combat-knife",
      equippedMods: [{ slug: "retaliators" }],
      equippedPerks: [],
      targetDummyId: "raw-unarmored",
      playerStats: { agility: 10, luck: 10, strength: 1, wasHitByMeleeRecently: false },
    });
    const counter = calculateCombatFirepower({
      weaponId: "combat-knife",
      equippedMods: [{ slug: "retaliators" }],
      equippedPerks: [],
      targetDummyId: "raw-unarmored",
      playerStats: { agility: 10, luck: 10, strength: 1, wasHitByMeleeRecently: true },
    });
    expect(counter.damagePerShot.normal).toBeGreaterThan(idle.damagePerShot.normal);
    expect(counter.damagePerShot.breakdown.some((b) => b.source.includes("Retaliator's 4★"))).toBe(true);
  });
});
