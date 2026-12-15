import { describe, expect, it } from "vitest";

import {
  EXTENDED_LEGENDARY_MOD_SEEDS,
  deriveSeedSlug,
} from "@/lib/builder/legendary-mod-catalog-seeds";
import { FALLBACK_LEGENDARY_EFFECTS } from "@/lib/static-fallback-catalog";
import {
  LEGENDARY_EFFECT_MODELS,
  LEGENDARY_EFFECT_MODEL_PATCH,
  LEGENDARY_EFFECT_MODEL_VERIFIED_AT,
  LEGENDARY_EFFECT_SLUGS,
  getCatalogEffectMath,
  getEffectModel,
  requireEffectNumber,
} from "@/lib/truth/legendary-effect-model";

/**
 * The literal `SPECIAL_MATH_LOOKUP` that lived in
 * `src/lib/builder/legendary-mod-catalog-seeds.ts` before the truth pack owned
 * these numbers. Kept verbatim so the derived object can never drift from the
 * catalog rows it replaced.
 */
const PREVIOUS_SPECIAL_MATH_LOOKUP: Record<string, Record<string, number>> = {
  "anti-armor": { damagePct: 0.12 },
  "bloodied": { damagePct: 0.25 },
  "nocturnal": { per: 4, agi: 4 },
  "overeaters": { hp: 40 },
  "two-shot": { damagePct: 0.25 },
  "unyielding": { specialBonus: 3 },
  "powered": { apRegen: 0.05 },
  "poisoners": { pr: 50 },
  "pyro-technicians": { fr: 50 },
  "cryologists": { cr: 50 },
  "hazmat": { rr: 50 },
  "rapid": { damagePct: 0.05 },
  "explosive": { damagePct: 0.2 },
  "strength-2": { str: 2 },
  "perception-2": { per: 2 },
  "endurance-2": { end: 2 },
  "charisma-2": { cha: 2 },
  "intelligence-2": { int: 2 },
  "agility-2": { agi: 2 },
  "luck-2": { lck: 2 },
  "strength-3": { str: 3 },
  "perception-3": { per: 3 },
  "endurance-3": { end: 3 },
  "charisma-3": { cha: 3 },
  "intelligence-3": { int: 3 },
  "agility-3": { agi: 3 },
  "luck-3": { lck: 3 },
};

describe("legendary effect truth pack", () => {
  it("is stamped with the patch it was verified against", () => {
    expect(LEGENDARY_EFFECT_MODEL_PATCH).toBe(72);
    expect(LEGENDARY_EFFECT_MODEL_VERIFIED_AT).toBe("2026-12-15");
  });

  it("pins the verified Patch 72 damage numbers", () => {
    expect(requireEffectNumber("bloodied", "cap")).toBe(1.3);
    expect(requireEffectNumber("bloodied", "capAtMissingHealth")).toBe(0.8);
    expect(requireEffectNumber("junkies", "perUnit")).toBe(0.1);
    expect(requireEffectNumber("junkies", "cap")).toBe(1.0);
    expect(requireEffectNumber("two-shot", "value")).toBe(0.75);
    expect(requireEffectNumber("vats-optimized", "value")).toBe(0.65);
    expect(requireEffectNumber("anti-armor", "value")).toBe(50);
    expect(requireEffectNumber("severing", "value")).toBe(0.5);
  });

  it("pins the stacking effects and their stack caps", () => {
    expect(requireEffectNumber("furious", "perUnit")).toBe(0.05);
    expect(requireEffectNumber("furious", "maxStacks")).toBe(9);
    expect(requireEffectNumber("pounders", "perUnit")).toBe(0.1);
    expect(requireEffectNumber("pounders", "maxStacks")).toBe(10);
    expect(requireEffectNumber("mutants", "perUnit")).toBe(0.05);
    expect(requireEffectNumber("mutants", "maxStacks")).toBe(5);
    expect(requireEffectNumber("bullys", "perUnit")).toBe(0.25);
    expect(requireEffectNumber("bullys", "cap")).toBe(1.0);
    expect(requireEffectNumber("adrenal", "perUnit")).toBe(0.1);
    expect(requireEffectNumber("adrenal", "maxStacks")).toBe(10);
  });

  it("pins the conditional weapon effects", () => {
    expect(requireEffectNumber("aristocrats", "value")).toBe(0.5);
    expect(requireEffectNumber("aristocrats", "capThreshold")).toBe(29000);
    expect(requireEffectNumber("nocturnal", "value")).toBe(0.5);
    expect(requireEffectNumber("stalkers", "value")).toBe(1.0);
    expect(requireEffectNumber("hitmans", "value")).toBe(0.25);
    expect(requireEffectNumber("heavy-hitters", "value")).toBe(0.4);
    expect(requireEffectNumber("steady", "value")).toBe(0.25);
    expect(requireEffectNumber("juggernauts", "cap")).toBe(0.25);
    expect(requireEffectNumber("juggernauts", "threshold")).toBe(0.75);
    expect(requireEffectNumber("gourmands", "perUnit")).toBe(0.12);
    expect(requireEffectNumber("lucid", "value")).toBe(0.4);
    expect(requireEffectNumber("lucid", "threshold")).toBe(80);
    expect(requireEffectNumber("pyromaniacs", "value")).toBe(0.5);
    expect(requireEffectNumber("vipers", "value")).toBe(0.5);
    expect(requireEffectNumber("icemens", "value")).toBe(0.5);
    expect(requireEffectNumber("retaliators", "value")).toBe(0.5);
    expect(requireEffectNumber("stabilizers", "value")).toBe(0.4);
    expect(requireEffectNumber("vital", "value")).toBe(0.5);
    expect(requireEffectNumber("rapid", "value")).toBe(1.25);
    expect(requireEffectNumber("rapid", "meleeValue")).toBe(1.4);
    expect(requireEffectNumber("rapid", "chargeTimeMultiplier")).toBe(0.75);
    expect(requireEffectNumber("quad", "value")).toBe(4);
    expect(requireEffectNumber("explosive", "value")).toBe(0.2);
  });

  it("pins the Patch 72 elemental resist + weapon numbers", () => {
    expect(requireEffectNumber("overeaters", "value")).toBe(40);
    expect(getEffectModel("overeaters")?.kind).toBe("max-hp");
    for (const slug of ["poisoners", "pyro-technicians", "cryologists", "hazmat"]) {
      expect(requireEffectNumber(slug, "value")).toBe(50);
      expect(requireEffectNumber(slug, "weaponDamagePct")).toBe(0.3);
      expect(getEffectModel(slug)?.kind).toBe("flat-resist");
    }
    expect(requireEffectNumber("unyielding", "value")).toBe(3);
    expect(requireEffectNumber("powered", "value")).toBe(0.05);
  });

  it("pins the six gap rows re-sourced from the Patch 70 client data", () => {
    expect(requireEffectNumber("berserkers", "cap")).toBe(0.5);
    expect(requireEffectNumber("tarnished", "cap")).toBe(1.2);
    // Raging: five stacks of +5% (client data), not the +3% / +15% a third-party guide printed.
    expect(requireEffectNumber("raging", "perUnit")).toBe(0.05);
    expect(requireEffectNumber("raging", "maxStacks")).toBe(5);
    expect(requireEffectNumber("raging", "cap")).toBe(0.25);
    expect(requireEffectNumber("haulers", "perUnit")).toBe(30);
    expect(requireEffectNumber("haulers", "cap")).toBe(150);
    expect(requireEffectNumber("vampires", "value")).toBe(0.02);
    expect(requireEffectNumber("chameleon", "value")).toBe(20);
    for (const slug of ["berserkers", "tarnished", "raging", "haulers", "vampires", "chameleon"]) {
      const entry = getEffectModel(slug);
      expect(entry?.confidence, slug).toBe("datamined");
      expect(entry?.source, slug).toContain("SeventySix.esm");
      expect(entry?.catalogMath, slug).toBeUndefined();
    }
  });

  it("pins the slayer family, the threshold effects and the other client-data rows", () => {
    for (const slug of [
      "assassins",
      "hunters",
      "exterminators",
      "ghoul-slayers",
      "mutant-slayers",
      "troubleshooters",
      "zealots",
    ]) {
      expect(requireEffectNumber(slug, "value"), slug).toBe(0.5);
      expect(getEffectModel(slug)?.star, slug).toBe(1);
      expect(getEffectModel(slug)?.confidence, slug).toBe("datamined");
    }
    expect(requireEffectNumber("executioners", "value")).toBe(0.5);
    expect(requireEffectNumber("executioners", "threshold")).toBe(0.4);
    expect(requireEffectNumber("bashers", "value")).toBe(0.5);
    expect(requireEffectNumber("crippling", "value")).toBe(0.5);
    expect(requireEffectNumber("pin-pointers", "value")).toBe(0.2);
    expect(requireEffectNumber("polished", "cap")).toBe(0.6);
    expect(requireEffectNumber("polished", "threshold")).toBe(1);
    expect(requireEffectNumber("polished", "capThreshold")).toBe(2);
    expect(requireEffectNumber("medics", "value")).toBe(0.05);
    expect(requireEffectNumber("steadfast", "value")).toBe(50);
    expect(getEffectModel("steadfast")?.resist).toBe("dr");
    expect(requireEffectNumber("rangers", "perUnit")).toBe(0.05);
    expect(requireEffectNumber("bruisers", "perUnit")).toBe(0.05);
    expect(requireEffectNumber("healthy", "value")).toBe(20);
  });

  it("throws on an unknown slug or a missing numeric field", () => {
    expect(() => requireEffectNumber("not-an-effect", "value")).toThrow(/no effect "not-an-effect"/);
    expect(() => requireEffectNumber("two-shot", "capAtMissingHealth")).toThrow(/no numeric/);
    expect(getEffectModel("not-an-effect")).toBeUndefined();
  });

  it("keys every entry by its own slug and carries a source", () => {
    for (const [slug, entry] of Object.entries(LEGENDARY_EFFECT_MODELS)) {
      expect(entry.slug).toBe(slug);
      expect(entry.source.length).toBeGreaterThan(0);
      expect(["verified", "datamined", "approximate"]).toContain(entry.confidence);
    }
  });

  it("only models slugs that exist in the fallback legendary catalog", () => {
    const catalogSlugs = new Set(FALLBACK_LEGENDARY_EFFECTS.map((row) => deriveSeedSlug(row)));
    const missing = LEGENDARY_EFFECT_SLUGS.filter((slug) => !catalogSlugs.has(slug));
    expect(missing).toEqual([]);
  });

  it("gives each entry the star rank the fallback catalog gives it", () => {
    const catalogStars = new Map(
      FALLBACK_LEGENDARY_EFFECTS.map((row) => [
        deriveSeedSlug(row),
        parseInt(row.tier.label.replace(/\D/g, ""), 10),
      ])
    );
    for (const [slug, entry] of Object.entries(LEGENDARY_EFFECT_MODELS)) {
      expect(catalogStars.get(slug)).toBe(entry.star);
    }
  });
});

describe("catalog effectMath derived from the truth pack", () => {
  it("deep-equals the literal SPECIAL_MATH_LOOKUP it replaced", () => {
    expect(getCatalogEffectMath()).toEqual(PREVIOUS_SPECIAL_MATH_LOOKUP);
  });

  it("seeds the builder catalog rows with those numbers", () => {
    const bySlug = new Map(EXTENDED_LEGENDARY_MOD_SEEDS.map((row) => [row.slug, row]));
    for (const [slug, math] of Object.entries(PREVIOUS_SPECIAL_MATH_LOOKUP)) {
      expect(bySlug.get(slug)?.effectMath, slug).toEqual(math);
    }
    // Effects with no catalogMath block still seed as an empty object.
    expect(bySlug.get("aristocrats")?.effectMath).toEqual({});
  });
});
