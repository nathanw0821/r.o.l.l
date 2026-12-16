import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  DEFAULT_PET_PROGRESSION_STORE,
  PET_TRACKS,
  clampPetLevel,
  computeAccountPetTotals,
  derivedPetCarrierRank,
  derivedPetProwess,
  derivedSpeciesBuffRanks,
  getMilestoneStatus,
  sanitizePetProgressionStore,
  splitTrackIntoSpreads,
  unlockedSpeciesBuffIds,
} from "./pet-progression";

describe("world pets 1:1 progression truth & engine", () => {
  it("contains all 4 species with 30 milestones each (120 total) up to Lv. 200 and valid icons on disk", () => {
    expect(PET_TRACKS.map((t) => t.id)).toEqual(["dog", "cat", "radhog", "deathclaw"]);
    let total = 0;
    for (const track of PET_TRACKS) {
      expect(track.milestones.length).toBe(30);
      expect(track.milestones[0]?.level).toBe(5);
      expect(track.milestones.at(-1)?.level).toBe(200);
      expect(existsSync(join(process.cwd(), "public", track.icon.replace(/^\//, "")))).toBe(true);
      for (const m of track.milestones) {
        total += 1;
        expect(existsSync(join(process.cwd(), "public", m.icon.replace(/^\//, ""))), `${track.id} Lv.${m.level}`).toBe(true);
      }
    }
    expect(total).toBe(120);
  });

  it("derives exact Pet Carrier, Pet Prowess, and buff ranks from species level", () => {
    expect(derivedPetCarrierRank(29)).toBe(0);
    expect(derivedPetCarrierRank(30)).toBe(1);
    expect(derivedPetCarrierRank(70)).toBe(2);
    expect(derivedPetCarrierRank(170)).toBe(3);

    expect(derivedPetProwess(49)).toEqual({ rank: 0, damageMultiplier: 1 });
    expect(derivedPetProwess(50)).toEqual({ rank: 1, damageMultiplier: 2 });
    expect(derivedPetProwess(100)).toEqual({ rank: 2, damageMultiplier: 3.5 });
    expect(derivedPetProwess(150)).toEqual({ rank: 3, damageMultiplier: 5.5 });
    expect(derivedPetProwess(200)).toEqual({ rank: 4, damageMultiplier: 8 });

    expect(derivedSpeciesBuffRanks(4)).toEqual({ primaryRank: 0, secondaryRank: 0 });
    expect(derivedSpeciesBuffRanks(5)).toEqual({ primaryRank: 1, secondaryRank: 0 });
    expect(derivedSpeciesBuffRanks(60)).toEqual({ primaryRank: 2, secondaryRank: 2 });
    expect(derivedSpeciesBuffRanks(120)).toEqual({ primaryRank: 3, secondaryRank: 3 });

    expect(unlockedSpeciesBuffIds("dog", 20)).toEqual(["stimpak-fetcher", "bounty-sniffer"]);
    expect(unlockedSpeciesBuffIds("radhog", 10)).toEqual(["goo-getter"]);
    expect(unlockedSpeciesBuffIds("deathclaw", 25)).toEqual(["dark-titan", "fun-festation"]);
  });

  it("splits each 30-milestone track into 3 two-page spreads matching the in-game menu", () => {
    const spreads = splitTrackIntoSpreads(PET_TRACKS[0]!.milestones);
    expect(spreads.length).toBe(3);
    expect(spreads[0]!.leftPage.length).toBe(5);
    expect(spreads[0]!.rightPage.length).toBe(5);
    expect(spreads[0]!.rangeLabel).toBe("Lv. 5–50");
    expect(spreads[1]!.rangeLabel).toBe("Lv. 55–100");
    expect(spreads[2]!.rangeLabel).toBe("Lv. 110–200");
  });

  it("computes milestone statuses and full Lv. 200 account currency totals", () => {
    expect(clampPetLevel(-5)).toBe(0);
    expect(clampPetLevel(999)).toBe(200);
    expect(getMilestoneStatus(30, 29, [])).toBe("locked");
    expect(getMilestoneStatus(30, 30, [])).toBe("claimable");
    expect(getMilestoneStatus(30, 30, [30])).toBe("claimed");

    const sanitized = sanitizePetProgressionStore({
      dog: { level: 75, claimed: [5, 30, 170, 30] },
    });
    expect(sanitized.dog).toEqual({ level: 75, claimed: [5, 30] });

    const maxStore = {
      dog: { level: 200, claimed: PET_TRACKS[0]!.milestones.map((m) => m.level) },
      cat: { level: 200, claimed: PET_TRACKS[1]!.milestones.map((m) => m.level) },
      radhog: { level: 200, claimed: PET_TRACKS[2]!.milestones.map((m) => m.level) },
      deathclaw: { level: 200, claimed: PET_TRACKS[3]!.milestones.map((m) => m.level) },
    };
    const maxTotals = computeAccountPetTotals(maxStore);
    expect(maxTotals.totalMilestones).toBe(120);
    expect(maxTotals.claimedMilestones).toBe(120);
    expect(maxTotals.atoms).toEqual({ unlocked: 2200, claimed: 2200, max: 2200 });
    expect(maxTotals.perkCoins).toEqual({ unlocked: 600, claimed: 600, max: 600 });
    expect(maxTotals.legendaryModules).toEqual({ unlocked: 400, claimed: 400, max: 400 });
    expect(maxTotals.lunchboxes).toEqual({ unlocked: 40, claimed: 40, max: 40 });
    expect(maxTotals.caps).toEqual({ unlocked: 1400, claimed: 1400, max: 1400 });

    const zeroTotals = computeAccountPetTotals(DEFAULT_PET_PROGRESSION_STORE);
    expect(zeroTotals.unlockedMilestones).toBe(0);
    expect(zeroTotals.atoms.max).toBe(2200);
  });
});
