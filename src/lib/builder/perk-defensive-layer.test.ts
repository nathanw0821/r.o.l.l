import { describe, it, expect } from "vitest";
import {
  calculateDamageTaken,
  calculateDefensiveProfile,
  calculatePerkDeckDefensiveLayer,
  lerpSpecial,
  selectApplicableReducers,
} from "./perk-defensive-layer";
import { calculateMitigatedDamage } from "@/lib/calculator/creation-engine-math";
import defensiveTruth from "@/data/truth/defensive-perks.json";

const SPECIAL_ALL = (v: number) => ({ str: v, per: v, end: v, cha: v, int: v, agi: v, lck: v });

describe("calculatePerkDeckDefensiveLayer (legacy flat layer)", () => {
  it("returns null when no perks are equipped", () => {
    expect(calculatePerkDeckDefensiveLayer([], { isPowerArmor: false })).toBeNull();
    expect(calculatePerkDeckDefensiveLayer(null, { isPowerArmor: false })).toBeNull();
  });

  it("keeps the dr/er/fr/cr/pr/rr shape and honours the legacy strVal option", () => {
    const result = calculatePerkDeckDefensiveLayer([{ cardId: "barbarian", rank: 1 }], {
      isPowerArmor: false,
      strVal: 15,
    });
    // perks/barbarianbonus at STR 15 = 61 (perk-curves-p70.json)
    expect(result).toEqual({ dr: 61, er: 0, fr: 0, cr: 0, pr: 0, rr: 0 });
  });

  it("no longer models Fireproof: Hardy has no fire resistance", () => {
    const result = calculatePerkDeckDefensiveLayer(
      [{ cardId: "fireproof", rank: 3 }, { cardId: "hardy", rank: 3 }],
      { isPowerArmor: false },
    );
    expect(result?.fr).toBe(0);
  });
});

describe("calculateDefensiveProfile", () => {
  it("Ironclad rank 3 adds 25% of worn armor DR/ER, doubled to 50% with a matching set", () => {
    const base = { isPowerArmor: false, baseArmor: { dr: 200, er: 100 } };
    const single = calculateDefensiveProfile([{ cardId: "ironclad", rank: 3 }], base);
    expect(single.flat.dr).toBe(50);
    expect(single.flat.er).toBe(25);

    const matching = calculateDefensiveProfile([{ cardId: "ironclad", rank: 3 }], { ...base, matchingSet: true });
    expect(matching.flat.dr).toBe(100);
    expect(matching.flat.er).toBe(50);

    const rank1 = calculateDefensiveProfile([{ cardId: "ironclad", rank: 1 }], base);
    expect(rank1.flat.dr).toBe(30);
  });

  it("Ironclad still applies in Power Armor (no PA exclusion since Patch 62)", () => {
    const pa = calculateDefensiveProfile([{ cardId: "ironclad", rank: 2 }], {
      isPowerArmor: true,
      baseArmor: { dr: 400, er: 400 },
      matchingSet: true,
    });
    expect(pa.flat.dr).toBe(160);
  });

  it("Hardy is an explosion-only reducer (15/30/45%) with no fire resistance", () => {
    const p = calculateDefensiveProfile([{ cardId: "hardy", rank: 2 }], { isPowerArmor: false });
    expect(p.flat.fr).toBe(0);
    expect(p.reducers).toEqual([{ id: "hardy", label: "Hardy", pct: 30, condition: "explosion" }]);
    expect(selectApplicableReducers(p.reducers, "ballistic")).toHaveLength(0);
    expect(selectApplicableReducers(p.reducers, "explosion")).toHaveLength(1);
  });

  it("Thick Skin is a ballistic-only 4/6/10% reducer and does nothing in Power Armor", () => {
    const human = calculateDefensiveProfile([{ cardId: "thick-skin", rank: 3 }], { isPowerArmor: false });
    expect(human.reducers).toEqual([{ id: "thick-skin", label: "Thick Skin", pct: 10, condition: "ballistic" }]);
    expect(selectApplicableReducers(human.reducers, "energy")).toHaveLength(0);

    const pa = calculateDefensiveProfile([{ cardId: "thick-skin", rank: 3 }], { isPowerArmor: true });
    expect(pa.reducers).toHaveLength(0);
    expect(pa.notes.some((n) => n.includes("Thick Skin") && n.includes("Power Armor"))).toBe(true);
  });

  // Source for the SPECIAL-scaled values below: perk-curves-p70.json (Patch 70 client data), read at the live stat.
  it("Barbarian follows perks/barbarianbonus (+18 at STR 1, +61 at STR 15, +96 at STR 30) and doubles unarmored", () => {
    const str1 = calculateDefensiveProfile([{ cardId: "barbarian", rank: 1 }], { isPowerArmor: false, special: { str: 1 } });
    expect(str1.flat.dr).toBe(18);
    const str15 = calculateDefensiveProfile([{ cardId: "barbarian", rank: 1 }], { isPowerArmor: false, special: { str: 15 } });
    expect(str15.flat.dr).toBe(61);
    const str8 = calculateDefensiveProfile([{ cardId: "barbarian", rank: 1 }], { isPowerArmor: false, special: { str: 8 } });
    expect(str8.flat.dr).toBe(40); // 18 + 43 * 7/14 = 39.5 rounded
    // A boosted STR keeps reading the curve instead of clamping at 15.
    const str30 = calculateDefensiveProfile([{ cardId: "barbarian", rank: 1 }], { isPowerArmor: false, special: { str: 30 } });
    expect(str30.flat.dr).toBe(96);
    const naked = calculateDefensiveProfile([{ cardId: "barbarian", rank: 1 }], {
      isPowerArmor: false,
      special: { str: 15 },
      wearingNoArmor: true,
    });
    expect(naked.flat.dr).toBe(122);
    expect(naked.notes.some((n) => n.includes("approx."))).toBe(false);
  });

  it("clamps SPECIAL-scaled perks at the published SPECIAL 15 ceiling", () => {
    expect(lerpSpecial(30, 18, 175)).toBe(175);
    expect(lerpSpecial(0, 18, 175)).toBe(18);
  });

  it("Evasive gives 2% Evade at AGI 1 and 6% at AGI 15 (perks/evasivebonus); off in PA or over-encumbered", () => {
    expect(calculateDefensiveProfile([{ cardId: "evasive", rank: 1 }], { isPowerArmor: false, special: { agi: 1 } }).evadeChance).toBe(2);
    expect(calculateDefensiveProfile([{ cardId: "evasive", rank: 1 }], { isPowerArmor: false, special: { agi: 15 } }).evadeChance).toBe(6);
    expect(calculateDefensiveProfile([{ cardId: "evasive", rank: 1 }], { isPowerArmor: true, special: { agi: 15 } }).evadeChance).toBe(0);
    expect(
      calculateDefensiveProfile([{ cardId: "evasive", rank: 1 }], { isPowerArmor: false, special: { agi: 15 }, isOverEncumbered: true }).evadeChance,
    ).toBe(0);
  });

  it("Moving Target adds 5/10/15% Evade only while sprinting and never in PA", () => {
    const cards = [{ cardId: "moving-target", rank: 3 }];
    expect(calculateDefensiveProfile(cards, { isPowerArmor: false, isSprinting: true }).evadeChance).toBe(15);
    expect(calculateDefensiveProfile(cards, { isPowerArmor: false, isSprinting: false }).evadeChance).toBe(0);
    expect(calculateDefensiveProfile(cards, { isPowerArmor: true, isSprinting: true }).evadeChance).toBe(0);
  });

  it("Dodgy adds a flat +5% Evade", () => {
    expect(calculateDefensiveProfile([{ cardId: "dodgy", rank: 1 }], { isPowerArmor: false }).evadeChance).toBe(5);
  });

  it("Serendipity only counts below 30% HP (perks/serendipitybonus: 16% at LCK 15)", () => {
    const cards = [{ cardId: "serendipity", rank: 1 }];
    expect(calculateDefensiveProfile(cards, { isPowerArmor: false, special: { lck: 15 }, healthPct: 50 }).evadeChance).toBe(0);
    const low = calculateDefensiveProfile(cards, { isPowerArmor: false, special: { lck: 15 }, healthPct: 20 });
    expect(low.evadeChance).toBe(16);
    expect(low.notes.some((n) => n.startsWith("Serendipity:"))).toBe(true);
  });

  it("Lone Wanderer is a solo-only reducer: x0.90 at CHA 15, x0.99 at CHA 1 (perks/lonewandererdrbonus), none on a team", () => {
    const cards = [{ cardId: "lone-wanderer", rank: 1 }];
    const cha15 = calculateDefensiveProfile(cards, { isPowerArmor: false, special: { cha: 15 }, isOnTeam: false });
    expect(cha15.reducers).toHaveLength(1);
    expect(cha15.reducers[0]).toMatchObject({ id: "lone-wanderer", pct: 10, condition: "solo" });
    const cha1 = calculateDefensiveProfile(cards, { isPowerArmor: false, special: { cha: 1 }, isOnTeam: false });
    expect(cha1.reducers[0].pct).toBe(1);
    const team = calculateDefensiveProfile(cards, { isPowerArmor: false, special: { cha: 15 }, isOnTeam: true });
    expect(team.reducers).toHaveLength(0);
  });

  it("Bullet Shield grants 5/10/15% Deflect only while firing a heavy gun; x1.5 in Power Armor", () => {
    const cards = [{ cardId: "bullet-shield", rank: 3 }];
    expect(calculateDefensiveProfile(cards, { isPowerArmor: false, isFiringHeavyGun: true }).deflectChance).toBe(15);
    expect(calculateDefensiveProfile(cards, { isPowerArmor: false, isFiringHeavyGun: false }).deflectChance).toBe(0);
    expect(calculateDefensiveProfile(cards, { isPowerArmor: true, isFiringHeavyGun: true }).deflectChance).toBe(22.5);
  });

  it("Bodyguards reads perks/bodyguardsbonus per teammate (4 at CHA 1, 15 at CHA 15), max 3 teammates, team only", () => {
    const cards = [{ cardId: "bodyguards", rank: 1 }];
    const full = calculateDefensiveProfile(cards, { isPowerArmor: false, special: { cha: 15 }, isOnTeam: true, teammates: 3 });
    expect(full.flat.dr).toBe(45);
    expect(full.flat.er).toBe(45);
    expect(calculateDefensiveProfile(cards, { isPowerArmor: false, special: { cha: 15 }, isOnTeam: false }).flat.dr).toBe(0);
    expect(calculateDefensiveProfile(cards, { isPowerArmor: false, special: { cha: 1 }, isOnTeam: true, teammates: 5 }).flat.dr).toBe(12);
  });

  it("Refractor / Rad Resistant read their curves (61 at 15); Junk Shield / Lifegiver keep their approximate ranges", () => {
    const p = calculateDefensiveProfile(
      [
        { cardId: "refractor", rank: 1 },
        { cardId: "rad-resistant", rank: 1 },
        { cardId: "junk-shield", rank: 1 },
        { cardId: "lifegiver", rank: 1 },
      ],
      { isPowerArmor: false, special: SPECIAL_ALL(15) },
    );
    expect(p.flat.er).toBe(61 + 30);
    expect(p.flat.rr).toBe(61);
    expect(p.flat.dr).toBe(30);
    expect(p.maxHpPct).toBe(45);
    const noJunk = calculateDefensiveProfile([{ cardId: "junk-shield", rank: 1 }], { isPowerArmor: false, special: SPECIAL_ALL(15), holdingJunk: false });
    expect(noJunk.flat.dr).toBe(0);
  });

  it("Iron Stomach adds DR/ER by END from perks/ironstomachbonus (18 at END 1, 61 at 15) and is off while diseased", () => {
    const cards = [{ cardId: "iron-stomach", rank: 1 }];
    const end1 = calculateDefensiveProfile(cards, { isPowerArmor: false, special: { end: 1 } });
    expect(end1.flat.dr).toBe(18);
    expect(end1.flat.er).toBe(18);
    const end15 = calculateDefensiveProfile(cards, { isPowerArmor: false, special: { end: 15 } });
    expect(end15.flat.dr).toBe(61);
    expect(end15.flat.er).toBe(61);
    expect(end15.flat.fr).toBe(0);
    expect(end15.notes.some((n) => n.startsWith("Iron Stomach:") && n.includes("END 15"))).toBe(true);
    const end8 = calculateDefensiveProfile(cards, { isPowerArmor: false, special: { end: 8 } });
    expect(end8.flat.dr).toBe(40); // 18 + 43 * 7/14 = 39.5
    const diseased = calculateDefensiveProfile(cards, { isPowerArmor: false, special: { end: 15 }, isDiseased: true });
    expect(diseased.flat.dr).toBe(0);
    expect(diseased.flat.er).toBe(0);
    expect(diseased.notes).toContain("Iron Stomach is off while diseased");
  });

  it("Natural Resistance adds fire/cryo/poison by END from perks/naturalresistancebonus (10 at 1, 35 at 15), never DR/ER/RR, off while diseased", () => {
    const cards = [{ cardId: "natural-resistance", rank: 1 }];
    const end1 = calculateDefensiveProfile(cards, { isPowerArmor: false, special: { end: 1 } });
    expect(end1.flat).toEqual({ dr: 0, er: 0, fr: 10, cr: 10, pr: 10, rr: 0 });
    const end15 = calculateDefensiveProfile(cards, { isPowerArmor: false, special: { end: 15 } });
    expect(end15.flat).toEqual({ dr: 0, er: 0, fr: 35, cr: 35, pr: 35, rr: 0 });
    expect(end15.notes.some((n) => n.startsWith("Natural Resistance:"))).toBe(true);
    const diseased = calculateDefensiveProfile(cards, { isPowerArmor: false, special: { end: 15 }, isDiseased: true });
    expect(diseased.flat.fr).toBe(0);
    expect(diseased.flat.cr).toBe(0);
    expect(diseased.flat.pr).toBe(0);
    expect(diseased.notes).toContain("Natural Resistance is off while diseased");
  });

  it("Iron Stomach and Natural Resistance stack with Rad Resistant on the same END and reach the legacy flat layer", () => {
    const cards = [
      { cardId: "iron-stomach", rank: 1 },
      { cardId: "natural-resistance", rank: 1 },
      { cardId: "rad-resistant", rank: 1 },
    ];
    expect(calculatePerkDeckDefensiveLayer(cards, { isPowerArmor: false, special: { end: 15 } })).toEqual({
      dr: 61,
      er: 61,
      fr: 35,
      cr: 35,
      pr: 35,
      rr: 61,
    });
    expect(calculatePerkDeckDefensiveLayer(cards, { isPowerArmor: false, special: { end: 15 }, isDiseased: true })).toEqual({
      dr: 0,
      er: 0,
      fr: 0,
      cr: 0,
      pr: 0,
      rr: 61,
    });
  });

  it("Adamantium Skeleton, Vaccinated, Sturdy Frame, Natural Stance and Brick Wall are note-only: a note each, no numbers", () => {
    const p = calculateDefensiveProfile(
      [
        { cardId: "adamantium-skeleton", rank: 1 },
        { cardId: "vaccinated", rank: 1 },
        { cardId: "sturdy-frame", rank: 2 },
        { cardId: "natural-stance", rank: 1 },
        { cardId: "brick-wall", rank: 1 },
      ],
      { isPowerArmor: false, special: { end: 15 } },
    );
    expect(p.flat).toEqual({ dr: 0, er: 0, fr: 0, cr: 0, pr: 0, rr: 0 });
    expect(p.reducers).toHaveLength(0);
    expect(p.evadeChance).toBe(0);
    expect(p.deflectChance).toBe(0);
    expect(p.maxHpPct).toBe(0);
    expect(p.notes).toHaveLength(5);
    expect(p.notes.some((n) => n.startsWith("Adamantium Skeleton") && n.includes("30/60/100%"))).toBe(true);
    expect(p.notes.some((n) => n.startsWith("Vaccinated") && n.includes("30/60/90%"))).toBe(true);
    expect(p.notes.some((n) => n.startsWith("Sturdy Frame rank 2") && n.includes("50%"))).toBe(true);
    expect(p.notes.some((n) => n.startsWith("Natural Stance") && n.includes("25%"))).toBe(true);
    expect(p.notes.some((n) => n.startsWith("Brick Wall") && n.includes("Glow"))).toBe(true);
    expect(p.notes.every((n) => n.includes("not modelled") || n.includes("no limb model") || n.includes("not a sheet stat"))).toBe(true);
  });

  it("Blocker raises the 60% base block to 85% at rank 3 (+25); Nerd Rage grants no DR", () => {
    const p = calculateDefensiveProfile([{ cardId: "blocker", rank: 3 }, { cardId: "nerd-rage", rank: 1 }], { isPowerArmor: false });
    expect(p.blockPct).toBe(85);
    expect(p.flat.dr).toBe(0);
    expect(p.notes.some((n) => n.includes("Nerd Rage"))).toBe(true);
  });

  it("legendary reducers: Vanguard's full at 100% HP, Bolstering stacks 1-5 pcs at <=20% HP, Mutant's 1%/mutation to 5", () => {
    const slugs = ["vanguards", "bolstering", "mutants"];
    const fullHp = calculateDefensiveProfile([], { isPowerArmor: false, equippedModSlugs: slugs, healthPct: 100, mutationCount: 7 });
    expect(fullHp.reducers.find((r) => r.id === "vanguards")?.pct).toBe(10);
    expect(fullHp.reducers.find((r) => r.id === "bolstering")).toBeUndefined();
    expect(fullHp.reducers.find((r) => r.id === "mutants")?.pct).toBe(5);

    const lowHp = calculateDefensiveProfile([], { isPowerArmor: false, equippedModSlugs: slugs, healthPct: 20, mutationCount: 2 });
    expect(lowHp.reducers.find((r) => r.id === "vanguards")?.pct).toBe(2);
    expect(lowHp.reducers.find((r) => r.id === "bolstering")?.pct).toBe(10);
    expect(lowHp.reducers.find((r) => r.id === "mutants")?.pct).toBe(2);

    const fivePcLow = calculateDefensiveProfile([], {
      isPowerArmor: false,
      equippedModSlugs: ["bolstering", "bolstering", "bolstering", "bolstering", "bolstering"],
      healthPct: 20,
    });
    expect(fivePcLow.reducers.find((r) => r.id === "bolstering")?.pct).toBe(41);
    expect(fivePcLow.reducers.find((r) => r.id === "bolstering")?.label).toBe("Bolstering ×5");
  });

  it("Patch 72: Hellcat PA set bonus (5% + 5% per PA teammate), Emergency Protocols (-50% at <=20% HP), and 95% Evade cap", () => {
    const hellcatSolo = calculateDefensiveProfile([], {
      isPowerArmor: true,
      matchingSet: true,
      powerArmorFrameKey: "hellcat",
      paTeammatesCount: 0,
    });
    expect(hellcatSolo.reducers.find((r) => r.id === "hellcat-set")?.pct).toBe(5);

    const hellcatFullTeam = calculateDefensiveProfile([], {
      isPowerArmor: true,
      matchingSet: true,
      powerArmorFrameKey: "hellcat",
      paTeammatesCount: 3,
      hasEmergencyProtocols: true,
      healthPct: 20,
    });
    expect(hellcatFullTeam.reducers.find((r) => r.id === "hellcat-set")?.pct).toBe(20);
    expect(hellcatFullTeam.reducers.find((r) => r.id === "emergency-protocols")?.pct).toBe(50);

    const highEvade = calculateDefensiveProfile(
      [
        { cardId: "evasive", rank: 1 },
        { cardId: "dodgy", rank: 1 },
        { cardId: "serendipity", rank: 1 },
        { cardId: "moving-target", rank: 1 },
      ],
      {
        isPowerArmor: false,
        special: { agi: 100, lck: 100 },
        healthPct: 20,
        isSprinting: true,
        equippedModSlugs: ["reflex", "reflex", "reflex", "reflex", "reflex"],
      },
    );
    expect(highEvade.evadeChance).toBeLessThanOrEqual(95);
    expect(defensiveTruth.evadeDeflect.chanceCapPct).toBe(95);
  });

  it("Cavalier's 10% only while sprinting, Sentinel's 5% only while stationary", () => {
    const slugs = ["cavaliers", "sentinels"];
    const sprint = calculateDefensiveProfile([], { isPowerArmor: false, equippedModSlugs: slugs, isSprinting: true });
    expect(sprint.reducers).toEqual([{ id: "cavaliers", label: "Cavalier's", pct: 10, condition: "sprinting" }]);
    const still = calculateDefensiveProfile([], { isPowerArmor: false, equippedModSlugs: slugs, isStationary: true });
    expect(still.reducers).toEqual([{ id: "sentinels", label: "Sentinel's", pct: 5, condition: "stationary" }]);
  });

  it("Reflex adds 2% Evade per piece; Last Stand converts Evade x0.5 into a reducer and zeroes Evade", () => {
    const reflex = calculateDefensiveProfile([{ cardId: "dodgy", rank: 1 }], { isPowerArmor: false, equippedModSlugs: ["reflex", "reflex", "reflex"] });
    expect(reflex.evadeChance).toBe(11);
    const lastStand = calculateDefensiveProfile([{ cardId: "dodgy", rank: 1 }], {
      isPowerArmor: false,
      equippedModSlugs: ["reflex", "reflex", "reflex", "last-stand"],
    });
    expect(lastStand.evadeChance).toBe(0);
    expect(lastStand.reducers.find((r) => r.id === "last-stand")?.pct).toBe(5.5);
  });

  it("Power Armor innate reduction stays at 0 unless the unverified toggle supplies a value", () => {
    const off = calculateDefensiveProfile([], { isPowerArmor: true });
    expect(off.reducers).toHaveLength(0);
    const on = calculateDefensiveProfile([], { isPowerArmor: true, powerArmorInnatePct: 7, armorPieceCount: 6 });
    expect(on.reducers[0]).toMatchObject({ id: "power-armor-innate", pct: 42, approximate: true });
    expect(on.reducers[0].label).toContain("unverified");
  });
});

describe("calculateDamageTaken (Patch 66 order of operations)", () => {
  it("1000 raw vs 300 DR with Lone Wanderer CHA 15 solo + Vanguard's at full HP", () => {
    const profile = calculateDefensiveProfile([{ cardId: "lone-wanderer", rank: 1 }], {
      isPowerArmor: false,
      special: { cha: 15 },
      isOnTeam: false,
      equippedModSlugs: ["vanguards"],
      healthPct: 100,
    });
    const result = calculateDamageTaken(1000, 300, 0, profile.reducers, "ballistic");

    // Curve: coeff = (1000 * 0.15 / 300) ^ 0.365 = 0.5 ^ 0.365 = 0.77647 -> 776.47
    const curve = calculateMitigatedDamage(1000, 300, 0);
    expect(result.afterCurve).toBe(curve.finalDamage);
    expect(result.afterCurve).toBeCloseTo(776.47, 2);
    // Then x (1 - 0.10 Lone Wanderer at CHA 15, perks/lonewandererdrbonus) x (1 - 0.10 Vanguard's) = x0.81
    expect(result.delivered).toBeCloseTo(628.94, 1);
    expect(result.totalReducerPct).toBe(19);
    expect(result.appliedReducers.map((r) => r.id)).toEqual(["lone-wanderer", "vanguards"]);
  });

  it("applies the boss flat reduction inside the curve step, before reducers", () => {
    const reducers = [{ id: "hardy", label: "Hardy", pct: 45, condition: "explosion" as const }];
    const explosion = calculateDamageTaken(1000, 300, 80, reducers, "explosion");
    expect(explosion.afterCurve).toBeCloseTo(776.47 * 0.2, 1);
    expect(explosion.delivered).toBeCloseTo(776.47 * 0.2 * 0.55, 1);
    const ballistic = calculateDamageTaken(1000, 300, 80, reducers, "ballistic");
    expect(ballistic.delivered).toBe(ballistic.afterCurve);
    expect(ballistic.appliedReducers).toHaveLength(0);
  });
});

describe("truth file", () => {
  it("pins the verified Patch 62/66/70 values used by the layer", () => {
    expect(defensiveTruth.perks.ironclad.values).toEqual([15, 20, 25]);
    expect(defensiveTruth.perks.hardy.values).toEqual([15, 30, 45]);
    expect(defensiveTruth.perks["thick-skin"].values).toEqual([4, 6, 10]);
    expect(defensiveTruth.perks.barbarian).toMatchObject({ min: 18, max: 175, curve: "perks/barbarianbonus", confidence: "datamine" });
    expect(defensiveTruth.perks["lone-wanderer"]).toMatchObject({ min: 1, max: 20 });
    expect(defensiveTruth.legendaryMods.cavaliers.pct).toBe(10);
    expect(defensiveTruth.legendaryMods.sentinels.pct).toBe(5);
    expect(defensiveTruth.powerArmorInnate.perPiecePct).toBe(0);
  });

  it("models the END defensive family from the Patch 70 card text and keeps the stagger / limb / disease cards note-only", () => {
    for (const id of ["iron-stomach", "natural-resistance"] as const) {
      expect(defensiveTruth.perks[id]).toMatchObject({
        model: "special-scaled",
        special: "end",
        condition: "not-diseased",
        confidence: "datamine",
      });
      expect(defensiveTruth.perks[id].curve).toMatch(/^perks\//);
      expect(defensiveTruth.perks[id].source).toContain("while not diseased");
    }
    expect(defensiveTruth.perks["iron-stomach"].resists).toEqual(["dr", "er"]);
    expect(defensiveTruth.perks["natural-resistance"].resists).toEqual(["fr", "cr", "pr"]);
    for (const id of ["adamantium-skeleton", "vaccinated", "sturdy-frame", "natural-stance", "brick-wall"] as const) {
      expect(defensiveTruth.perks[id].model).toBe("note-only");
      expect("min" in defensiveTruth.perks[id]).toBe(false);
    }
    expect(defensiveTruth.perks["sturdy-frame"].values).toEqual([25, 50]);
    expect(defensiveTruth.perks["natural-stance"].values).toEqual([25]);
    expect(defensiveTruth.perks["adamantium-skeleton"].legacyValues).toEqual([30, 60, 100]);
    expect(defensiveTruth.perks.vaccinated.legacyValues).toEqual([30, 60, 90]);
  });
});
