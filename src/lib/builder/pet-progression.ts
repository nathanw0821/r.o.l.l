import progressionData from "@/data/truth/world-pets-progression.json";
import worldPetsTruth from "@/data/truth/world-pets.json";

export type PetSpeciesId = "dog" | "cat" | "radhog" | "deathclaw";

export type PetMilestone = {
  index: number;
  level: number;
  tier: "major" | "minor";
  title: string;
  category: string;
  description: string;
  icon: string;
};

export type PetTrack = {
  id: PetSpeciesId;
  name: string;
  icon: string;
  pawIcon: string;
  milestones: PetMilestone[];
};

export type SpeciesProgressState = {
  level: number;
  claimed: number[];
};

export type PetProgressionStore = Record<PetSpeciesId, SpeciesProgressState>;

export const PET_PROGRESSION_STORAGE_KEY = "roll-pet-progression-v1";
export const PET_MAX_LEVEL: number = progressionData.maxLevel;
export const PET_BACKGROUND_PAPER: string = progressionData.backgroundPaper;
export const PET_SPECIES_ORDER: readonly PetSpeciesId[] = ["dog", "cat", "radhog", "deathclaw"];
export const PET_TRACKS: readonly PetTrack[] = progressionData.tracks as PetTrack[];

export const DEFAULT_PET_PROGRESSION_STORE: PetProgressionStore = {
  dog: { level: 0, claimed: [] },
  cat: { level: 0, claimed: [] },
  radhog: { level: 0, claimed: [] },
  deathclaw: { level: 0, claimed: [] },
};

export function getPetTrack(speciesId: PetSpeciesId): PetTrack {
  return PET_TRACKS.find((t) => t.id === speciesId) ?? PET_TRACKS[0]!;
}

export function clampPetLevel(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(PET_MAX_LEVEL, Math.round(value)));
}

export function sanitizePetProgressionStore(raw: unknown): PetProgressionStore {
  const out: PetProgressionStore = {
    dog: { level: 0, claimed: [] },
    cat: { level: 0, claimed: [] },
    radhog: { level: 0, claimed: [] },
    deathclaw: { level: 0, claimed: [] },
  };
  if (!raw || typeof raw !== "object") return out;
  const obj = raw as Record<string, unknown>;
  for (const sp of PET_SPECIES_ORDER) {
    const entry = obj[sp];
    if (!entry || typeof entry !== "object") continue;
    const rec = entry as Record<string, unknown>;
    const level = clampPetLevel(typeof rec.level === "number" ? rec.level : Number(rec.level ?? 0));
    const validLevels = new Set(getPetTrack(sp).milestones.map((m) => m.level));
    const claimed = Array.isArray(rec.claimed)
      ? Array.from(
          new Set(
            rec.claimed
              .map((v) => Number(v))
              .filter((n) => Number.isInteger(n) && validLevels.has(n) && n <= level),
          ),
        ).sort((a, b) => a - b)
      : [];
    out[sp] = { level, claimed };
  }
  return out;
}

export function derivedPetCarrierRank(level: number): 0 | 1 | 2 | 3 {
  const lv = clampPetLevel(level);
  if (lv >= 170) return 3;
  if (lv >= 70) return 2;
  if (lv >= 30) return 1;
  return 0;
}

export function derivedPetProwess(level: number): { rank: 0 | 1 | 2 | 3 | 4; damageMultiplier: number } {
  const lv = clampPetLevel(level);
  if (lv >= 200) return { rank: 4, damageMultiplier: 8.0 };
  if (lv >= 150) return { rank: 3, damageMultiplier: 5.5 };
  if (lv >= 100) return { rank: 2, damageMultiplier: 3.5 };
  if (lv >= 50) return { rank: 1, damageMultiplier: 2.0 };
  return { rank: 0, damageMultiplier: 1.0 };
}

export function derivedSpeciesBuffRanks(level: number): {
  primaryRank: 0 | 1 | 2 | 3;
  secondaryRank: 0 | 1 | 2 | 3;
} {
  const lv = clampPetLevel(level);
  const primaryRank = lv >= 85 ? 3 : lv >= 40 ? 2 : lv >= 5 ? 1 : 0;
  const secondaryRank = lv >= 120 ? 3 : lv >= 60 ? 2 : lv >= 20 ? 1 : 0;
  return { primaryRank, secondaryRank };
}

export function unlockedSpeciesBuffIds(speciesId: PetSpeciesId, level: number): string[] {
  const lv = clampPetLevel(level);
  return worldPetsTruth.buffs
    .filter((b) => b.species === speciesId && lv >= (b.unlockLevels?.[0] ?? 5))
    .map((b) => b.id);
}

export type MilestoneStatus = "claimed" | "claimable" | "locked";

export function getMilestoneStatus(
  milestoneLevel: number,
  speciesLevel: number,
  claimed: readonly number[],
): MilestoneStatus {
  const lv = clampPetLevel(speciesLevel);
  if (lv < milestoneLevel) return "locked";
  return claimed.includes(milestoneLevel) ? "claimed" : "claimable";
}

export type PetSpread = {
  spreadIndex: 0 | 1 | 2;
  label: string;
  rangeLabel: string;
  leftPageLabel: string;
  rightPageLabel: string;
  leftPage: PetMilestone[];
  rightPage: PetMilestone[];
};

export function splitTrackIntoSpreads(milestones: readonly PetMilestone[]): PetSpread[] {
  const specs: Array<{ spreadIndex: 0 | 1 | 2; label: string; leftPageLabel: string; rightPageLabel: string; offset: number }> = [
    { spreadIndex: 0, label: "Pages 1–2", leftPageLabel: "Page 1", rightPageLabel: "Page 2", offset: 0 },
    { spreadIndex: 1, label: "Pages 3–4", leftPageLabel: "Page 3", rightPageLabel: "Page 4", offset: 10 },
    { spreadIndex: 2, label: "Pages 5–6", leftPageLabel: "Page 5", rightPageLabel: "Page 6", offset: 20 },
  ];
  return specs.map((s) => {
    const chunk = milestones.slice(s.offset, s.offset + 10);
    const leftPage = chunk.slice(0, 5);
    const rightPage = chunk.slice(5, 10);
    const firstLv = chunk[0]?.level ?? 0;
    const lastLv = chunk[chunk.length - 1]?.level ?? 0;
    return {
      spreadIndex: s.spreadIndex,
      label: s.label,
      rangeLabel: `Lv. ${firstLv}–${lastLv}`,
      leftPageLabel: s.leftPageLabel,
      rightPageLabel: s.rightPageLabel,
      leftPage,
      rightPage,
    };
  });
}

export type ResourceTally = { unlocked: number; claimed: number; max: number };

export type AccountPetTotals = {
  unlockedMilestones: number;
  claimedMilestones: number;
  totalMilestones: number;
  atoms: ResourceTally;
  perkCoins: ResourceTally;
  legendaryModules: ResourceTally;
  lunchboxes: ResourceTally;
  caps: ResourceTally;
};

function parseAmount(title: string, suffix: string): number {
  const m = title.match(new RegExp(`\\+(\\d+)\\s+${suffix}`, "i"));
  return m ? Number.parseInt(m[1]!, 10) : 0;
}

export function computeAccountPetTotals(store: PetProgressionStore): AccountPetTotals {
  let unlockedMilestones = 0;
  let claimedMilestones = 0;
  let totalMilestones = 0;

  const atoms: ResourceTally = { unlocked: 0, claimed: 0, max: 0 };
  const perkCoins: ResourceTally = { unlocked: 0, claimed: 0, max: 0 };
  const legendaryModules: ResourceTally = { unlocked: 0, claimed: 0, max: 0 };
  const lunchboxes: ResourceTally = { unlocked: 0, claimed: 0, max: 0 };
  const caps: ResourceTally = { unlocked: 0, claimed: 0, max: 0 };

  for (const track of PET_TRACKS) {
    const state = store[track.id];
    const lv = clampPetLevel(state.level);
    const claimedSet = new Set(state.claimed);

    for (const m of track.milestones) {
      totalMilestones += 1;
      const isUnlocked = lv >= m.level;
      const isClaimed = isUnlocked && claimedSet.has(m.level);
      if (isUnlocked) unlockedMilestones += 1;
      if (isClaimed) claimedMilestones += 1;

      const addTally = (tally: ResourceTally, amt: number) => {
        if (amt <= 0) return;
        tally.max += amt;
        if (isUnlocked) tally.unlocked += amt;
        if (isClaimed) tally.claimed += amt;
      };

      addTally(atoms, parseAmount(m.title, "Atoms"));
      addTally(perkCoins, parseAmount(m.title, "Perk Coins"));
      addTally(legendaryModules, parseAmount(m.title, "Legendary Modules"));
      addTally(lunchboxes, parseAmount(m.title, "Lunchboxes"));
      addTally(caps, parseAmount(m.title, "Caps"));
    }
  }

  return {
    unlockedMilestones,
    claimedMilestones,
    totalMilestones,
    atoms,
    perkCoins,
    legendaryModules,
    lunchboxes,
    caps,
  };
}

export function readPetProgressionStore(): PetProgressionStore {
  if (typeof window === "undefined") return DEFAULT_PET_PROGRESSION_STORE;
  try {
    const raw = window.localStorage.getItem(PET_PROGRESSION_STORAGE_KEY);
    if (!raw) return DEFAULT_PET_PROGRESSION_STORE;
    return sanitizePetProgressionStore(JSON.parse(raw));
  } catch {
    return DEFAULT_PET_PROGRESSION_STORE;
  }
}

export function writePetProgressionStore(store: PetProgressionStore): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(PET_PROGRESSION_STORAGE_KEY, JSON.stringify(sanitizePetProgressionStore(store)));
  } catch {
    // Storage quota or privacy mode: ignore gracefully.
  }
}
