import gameVersion from "@/data/truth/game-version.json";
import { FALLBACK_LEGENDARY_EFFECTS } from "@/lib/static-fallback-catalog";

export type SelectionSource = "default" | "imported" | "edited";

export type FilterState = {
  query: string;
  sources: SelectionSource[];
  status: ("locked" | "unlocked" | "seeking")[];
  origins: string[];
  categories?: string[];
};

export type FilterableRow = {
  effect: { name: string };
  tier?: { label?: string } | null;
  categories: { category: { name: string } }[];
  description?: string | null;
  extraComponent?: string | null;
  notes?: string | null;
  unlocked: boolean;
  isSeeking: boolean;
  modCount: number;
  selectionSource?: SelectionSource;
  origins?: string[];
};

const ACRONYM_MAP: Record<string, Record<string, string[]>> = {
  "weapon_prefixes": {
    "aa": ["anti-armor", "anti armor", "antiarmor"],
    "ari": ["aristocrat", "aristocrat's", "aristocrats"],
    "ass": ["assassin", "assassin's", "assassins"],
    "b": ["bloodied", "bloody"],
    "bl": ["bloodied"],
    "ber": ["berserker", "berserker's", "berserkers"],
    "exe": ["executioner", "executioner's", "executioners"],
    "ext": ["exterminator", "exterminator's", "exterminators"],
    "f": ["furious"],
    "gour": ["gourmand", "gourmand's", "gourmands"],
    "gs": ["ghoul slayer", "ghoul slayer's", "ghoulslayer"],
    "h": ["hunter", "hunter's", "hunters"],
    "i": ["instigating"],
    "j": ["junkie", "junkie's", "junkies"],
    "jug": ["juggernaut", "juggernaut's", "juggernauts"],
    "med": ["medic", "medic's", "medics"],
    "ms": ["mutant slayer", "mutant slayer's", "mutantslayer"],
    "mut": ["mutant", "mutant's", "mutants"],
    "n": ["nocturnal"],
    "q": ["quad"],
    "st": ["stalker", "stalker's", "stalkers"],
    "sup": ["suppressor", "suppressor's", "suppressors"],
    "tro": ["troubleshooter", "troubleshooter's", "troubleshooters"],
    "ts": ["two shot", "twoshot", "two-shot"],
    "v": ["vampire", "vampire's", "vampires", "vamp"]
  },
  "weapon_major": {
    "25ffr": ["25% faster fire rate", "rapid", "ffr"],
    "ffr": ["25% faster fire rate", "rapid"],
    "25": ["25% faster fire rate", "25% less v.a.t.s.", "aiming damage"],
    "50c": ["critical hit damage", "50% critical damage", "vital"],
    "50cd": ["critical hit damage", "vital"],
    "50v": ["50% v.a.t.s. hit chance", "hit chance", "lucky"],
    "50vhc": ["50% v.a.t.s. hit chance", "lucky"],
    "e": ["explosive"],
    "exp": ["explosive"],
    "50b": ["bash", "bashing", "basher"],
    "bash": ["bashing damage", "basher"],
    "25aim": ["+25% damage while aiming", "hitman", "aiming"],
    "dwa": ["damage while aiming", "hitman"],
    "ine": ["replenish ap on kill", "inertial"],
    "ap_refresh_kill": ["inertial", "replenish action points"],
    "ss": ["40% faster swing speed", "swing speed", "steady"],
    "40pa": ["40% more power attack damage", "power attack", "heavyweight"],
    "replenish": ["inertial"]
  },
  "weapon_minor": {
    "15r": ["15% faster reload", "swift", "15fr", "fr"],
    "fr": ["15% faster reload", "swift", "15r"],
    "25v": ["25% less v.a.t.s. action point cost", "vats optimized", "lvc", "vats opt", "vatsopt"],
    "lvc": ["25% less v.a.t.s. action point cost", "vats optimized", "vatsopt"],
    "vatsopt": ["vats optimized", "v.a.t.s. optimized", "25% less v.a.t.s. action point cost"],
    "vats-optimized": ["vats optimized", "v.a.t.s. optimized"],
    "vats_optimized": ["vats optimized", "v.a.t.s. optimized"],
    "15c": ["15% faster v.a.t.s. critical fill", "vats enhanced", "crit fill", "15cf"],
    "15cf": ["15% faster v.a.t.s. critical fill", "vats enhanced"],
    "vats-enhanced": ["vats enhanced", "v.a.t.s. enhanced", "50vhc"],
    "vatsenhanced": ["vats enhanced", "v.a.t.s. enhanced"],
    "90": ["90% reduced weight", "lightweight", "90rw", "rw"],
    "90rw": ["90% reduced weight", "lightweight", "rw"],
    "rw": ["90% reduced weight", "lightweight", "90rw"],
    "50bs": ["breaks 50% slower", "durability", "dur"],
    "dur": ["breaks 50% slower", "durability", "50bs"],
    "break": ["breaks 50% slower", "durability"],
    "15b": ["15% less damage while blocking", "blocking", "defenders"],
    "250": ["reloading damage resistance", "resilient"],
    "50dr": ["damage resistance while aiming", "steadfast"],
    "3str": ["+3 strength", "strength weapon", "strength"],
    "3per": ["+3 perception", "perception weapon", "perception"],
    "3end": ["+3 endurance", "endurance weapon", "endurance"],
    "3cha": ["+3 charisma", "charisma weapon", "charisma"],
    "3int": ["+3 intelligence", "intelligence weapon", "intelligence"],
    "3agi": ["+3 agility", "agility weapon", "agility"],
    "3luc": ["+3 luck", "luck weapon", "luck"]
  },
  "armor_prefixes": {
    "ari": ["aristocrat", "aristocrat's", "aristocrats"],
    "ass": ["assassin", "assassin's", "assassins"],
    "auto": ["auto stim", "autostim"],
    "bols": ["bolstering"],
    "bol": ["bolstering"],
    "cham": ["chameleon"],
    "ext": ["exterminator", "exterminator's", "exterminators"],
    "ghoul": ["ghoul slayer", "ghoul slayer's", "ghoulslayer"],
    "gs": ["ghoul slayer", "ghoul slayer's"],
    "gour": ["gourmand", "gourmand's", "gourmands"],
    "ls": ["life saving", "lifesaving"],
    "ms": ["mutant slayer", "mutant slayer's"],
    "mut": ["mutant", "mutant's", "mutants"],
    "noc": ["nocturnal"],
    "n": ["nocturnal"],
    "oe": ["overeater", "overeater's", "overeaters", "over-eater's"],
    "overeaters": ["over-eater's", "overeater's", "overeater"],
    "overeater": ["over-eater's", "overeater's"],
    "regen": ["regenerating"],
    "tro": ["troubleshooter", "troubleshooter's"],
    "uny": ["unyielding"],
    "unyielding": ["unyielding", "uny"],
    "van": ["vanguard", "vanguard's", "vanguards"],
    "w": ["weightless"],
    "zeal": ["zealot", "zealot's", "zealots"],
    "lucid": ["lucid", "chem reduction"]
  },
  "armor_major": {
    "ap": ["increases action point refresh", "powered", "ap refresh"],
    "pow": ["increases action point refresh", "powered"],
    "powered": ["increases action point refresh", "powered", "ap refresh"],
    "led": ["less explosive damage", "hardy"],
    "hardy": ["less explosive damage", "hardy", "led"],
    "cryo": ["cryo resistance", "cryologist", "antifreeze", "warming"],
    "fire": ["fire resistance", "pyro-technician", "fireproof"],
    "poison": ["poison resistance", "poisoner's", "poisoners"],
    "rad": ["radiation resistance", "hazmat"],
    "2int": ["+2 intelligence", "intelligence armor", "intelligence"],
    "2str": ["+2 strength", "strength armor", "strength"],
    "2agi": ["+2 agility", "agility armor", "agility"],
    "2per": ["+2 perception", "perception armor", "perception"],
    "2end": ["+2 endurance", "endurance armor", "endurance"],
    "2cha": ["+2 charisma", "charisma armor", "charisma"],
    "2luc": ["+2 luck", "luck armor", "luck"],
    "htd": ["harder to detect while sneaking", "sneak"]
  },
  "armor_minor": {
    "wwr": ["weapon weight reduced", "arms keeper", "arms keeper's"],
    "armskeeper": ["arms keeper's", "arms keeper", "weapon weight reduced", "wwr"],
    "armskeepers": ["arms keeper's", "arms keeper", "weapon weight reduced", "wwr"],
    "awr": ["ammo weight reduced", "belted"],
    "belted": ["ammo weight reduced", "belted", "awr"],
    "fdc": ["food, drink, and chem weight reduced", "thru-hiker", "thru-hiker's", "thru hiker", "fdcr", "fwr"],
    "thruhiker": ["thru-hiker's", "thru-hiker", "fdc"],
    "thruhikers": ["thru-hiker's", "thru-hiker", "fdc"],
    "jwr": ["junk weight reduced", "pack rat", "pack rat's"],
    "packrat": ["pack rat's", "pack rat", "jwr"],
    "sent": ["sentinel", "sentinel's", "75% chance to reduce damage by 15% while standing still"],
    "sentinel": ["sentinel's", "sentinel", "sent"],
    "sentinels": ["sentinel's", "sentinel", "sent"],
    "cav": ["cavalier", "cavalier's", "75% chance to reduce damage by 15% while sprinting"],
    "cavalier": ["cavalier's", "cavalier", "cav"],
    "cavaliers": ["cavalier's", "cavalier", "cav"],
    "htd": ["harder to detect while sneaking", "secret agent", "sneak"],
    "sneak": ["harder to detect while sneaking", "secret agent"],
    "safe": ["safecracker", "lockpicking"],
    "diss": ["dissipating", "recovers health outside of combat"],
    "doc": ["doctor's", "stimpaks, radaway, and rad-x are 5% more effective"],
    "elect": ["electrified"],
    "frozen": ["frozen"],
    "toxic": ["toxic"],
    "burn": ["burning"],
    "fall": ["acrobat", "fall damage reduced by 50%"],
    "50f": ["fall damage reduced by 50%", "acrobat"]
  }
};

export type QueryTokenExpansion = {
  value: string;
  isOriginalShorthand: boolean;
};

export function expandQueryTokens(query: string): QueryTokenExpansion[][] {
  const tokens = query.toLowerCase().split(/[\s/+,]+/).filter(Boolean);
  return tokens.map((token) => {
    const expansionsMap = new Map<string, boolean>();

    let isShorthand = false;
    for (const categoryKey in ACRONYM_MAP) {
      const category = ACRONYM_MAP[categoryKey];
      if (category && token in category) {
        isShorthand = true;
        break;
      }
    }

    expansionsMap.set(token, isShorthand);

    for (const categoryKey in ACRONYM_MAP) {
      const category = ACRONYM_MAP[categoryKey];
      if (category && token in category) {
        for (const val of category[token]) {
          const valLower = val.toLowerCase();
          if (!expansionsMap.has(valLower)) {
            expansionsMap.set(valLower, false);
          }
        }
      }
    }

    return Array.from(expansionsMap.entries()).map(([value, isOriginalShorthand]) => ({
      value,
      isOriginalShorthand
    }));
  });
}

export function normalizeFuzzySearchString(str: string): string {
  return str.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function matchTokenValue(haystack: string, value: string, isOriginalShorthand: boolean): boolean {
  if (isOriginalShorthand && value.length <= 3) {
    const escaped = value.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&');
    const regex = new RegExp(`(?:^|[^a-zA-Z0-9])${escaped}(?:$|[^a-zA-Z0-9])`);
    return regex.test(haystack);
  }
  
  if (haystack.includes(value)) return true;

  // Punctuation-agnostic fuzzy matching for multi-character terms (> 3 chars)
  if (value.length > 3) {
    const normHaystack = normalizeFuzzySearchString(haystack);
    const normValue = normalizeFuzzySearchString(value);
    if (normValue.length > 0 && normHaystack.includes(normValue)) return true;
  }

  return false;
}

export function applyFilters<T extends FilterableRow>(rows: T[], state: FilterState) {
  const query = state.query.trim().toLowerCase();
  const sourceSet = new Set(state.sources);
  const statusSet = new Set(state.status);
  const originSet = new Set(state.origins.map((origin) => origin.toLowerCase()));
  const categorySet = new Set((state.categories ?? []).map((category) => normalizeCategory(category)));

  if (
    query.length === 0 &&
    sourceSet.size === 0 &&
    statusSet.size === 0 &&
    originSet.size === 0 &&
    categorySet.size === 0
  ) {
    return rows;
  }

  return rows.filter((row) => {
    if (categorySet.size > 0) {
      const rawCategories = Array.isArray(row.categories)
        ? row.categories
        : typeof row.categories === "string"
        ? (row.categories as string).split("•").map((name) => ({ category: { name: name.trim() } }))
        : [];

      const rowCategoryTokens = new Set<string>();
      for (const c of rawCategories) {
        const catName = c?.category?.name || "";
        if (!catName) continue;
        const norm = normalizeCategory(catName);
        if (norm) rowCategoryTokens.add(norm);
        const tokens = catName.toLowerCase().split(/[:\/\-•\s]+/).filter(Boolean);
        for (const t of tokens) {
          const normToken = normalizeCategory(t);
          if (normToken) rowCategoryTokens.add(normToken);
        }
      }

      const matchesCategory = Array.from(categorySet).some((filterCat) => {
        if (rowCategoryTokens.has(filterCat)) return true;
        for (const rowCat of rowCategoryTokens) {
          if (rowCat.startsWith(filterCat) || filterCat.startsWith(rowCat)) return true;
        }
        return false;
      });

      if (!matchesCategory) return false;
    }

    if (query) {
      const tokenExpansions = expandQueryTokens(query);
      if (tokenExpansions.length > 0) {
        const categoriesStr = Array.isArray(row.categories)
          ? row.categories.map((c) => c?.category?.name || "").filter(Boolean).join(" | ")
          : typeof row.categories === "string"
          ? (row.categories as string)
          : "";

        const effectName = row.effect?.name ?? (row as unknown as { effectName?: string }).effectName ?? "";
        const tierLabel = row.tier?.label ?? (row as unknown as { tierLabel?: string }).tierLabel ?? "";

        const haystack = [
          effectName,
          tierLabel,
          categoriesStr,
          row.description ?? "",
          row.extraComponent ?? "",
          row.notes ?? "",
          ...(row.origins ?? [])
        ]
          .join(" ")
          .toLowerCase();

        const matchesAllTokens = tokenExpansions.every((expansions) => {
          return expansions.some(({ value, isOriginalShorthand }) =>
            matchTokenValue(haystack, value, isOriginalShorthand)
          );
        });

        if (!matchesAllTokens) return false;
      }
    }

    if (sourceSet.size > 0) {
      const source = row.selectionSource ?? "default";
      if (!sourceSet.has(source)) return false;
    }

    if (statusSet.size > 0) {
      if (statusSet.has("unlocked") && row.unlocked) { /* ok */ }
      else if (statusSet.has("locked") && !row.unlocked) { /* ok */ }
      else if (statusSet.has("seeking") && row.isSeeking) { /* ok */ }
      else return false;
    }

    if (originSet.size > 0) {
      const isAnywhereSelected = originSet.has("anywhere");
      const cleanOrigins = (row.origins ?? []).filter((o) => !o.toLowerCase().startsWith("scrapping"));
      const hasMatchingLocation = cleanOrigins.some((origin) => originSet.has(origin.toLowerCase().trim()));
      const isAnywhereRow = !rowHasDirectLocation(row.origins);

      if (isAnywhereSelected && isAnywhereRow) {
        /* ok */
      } else if (hasMatchingLocation) {
        /* ok */
      } else {
        return false;
      }
    }

    return true;
  });
}

export function normalizeCategory(value: string) {
  return value
    .toLowerCase()
    .replace(/[:/]/g, " ")
    .replace(/[^a-z0-9\s]+/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

const DIRECT_LOCATION_KEYWORDS = [
  "burning springs", "infestation", "milepost", "bounty", "head hunt", "grunt hunt",
  "purveyor", "murmrgh", "event", "expedition", "pitt", "atlantic city", "daily ops",
  "minerva", "titan", "ultracite titan", "neurological warfare", "skyline valley"
];

export function rowHasDirectLocation(origins?: string[]): boolean {
  if (!origins || origins.length === 0) return false;
  return origins.some((orig) => {
    const lower = orig.toLowerCase().trim();
    if (lower.startsWith("scrapping")) return false;
    return DIRECT_LOCATION_KEYWORDS.some((kw) => lower.includes(kw));
  });
}

export function collectOriginOptions(rows: FilterableRow[]) {
  const set = new Set<string>();
  let hasAnywhereRows = false;

  for (const row of rows) {
    const origins = row.origins ?? [];
    if (!rowHasDirectLocation(origins)) {
      hasAnywhereRows = true;
    }
    for (const origin of origins) {
      if (!origin) continue;
      const lower = origin.toLowerCase().trim();
      if (lower.startsWith("scrapping")) continue;
      set.add(origin.trim());
    }
  }

  if (hasAnywhereRows) {
    set.add("Anywhere");
  }

  return Array.from(set).sort((a, b) => a.localeCompare(b));
}

export function toggleSelection<T extends string>(current: T[], value: T) {
  return current.includes(value) ? current.filter((item) => item !== value) : [...current, value];
}

/** Live game patch from src/data/truth/game-version.json (Patch 70 "The Slasher" at time of writing). */
export const CURRENT_GAME_PATCH: number = gameVersion.patch;

/** An effect counts as NEW while it was introduced in the current patch or the one before it. */
export const NEW_MOD_PATCH_FLOOR: number = CURRENT_GAME_PATCH - 1;

/** Lower-cased effect names whose `introducedIn` is at or above NEW_MOD_PATCH_FLOOR (derived, not hand-maintained). */
export const NEW_MODS: ReadonlySet<string> = new Set(
  FALLBACK_LEGENDARY_EFFECTS.filter(
    (row) => typeof row.introducedIn === "number" && row.introducedIn >= NEW_MOD_PATCH_FLOOR
  ).map((row) => row.effectName.trim().toLowerCase())
);

export function isNewMod(name: string): boolean {
  return NEW_MODS.has(name.trim().toLowerCase());
}

/** Lower-cased effect names whose `updatedIn` is at or above NEW_MOD_PATCH_FLOOR (excluding NEW_MODS). */
export const UPDATED_MODS: ReadonlySet<string> = new Set(
  FALLBACK_LEGENDARY_EFFECTS.filter(
    (row) =>
      typeof row.updatedIn === "number" &&
      row.updatedIn >= NEW_MOD_PATCH_FLOOR &&
      !NEW_MODS.has(row.effectName.trim().toLowerCase())
  ).map((row) => row.effectName.trim().toLowerCase())
);

export function isUpdatedMod(name: string): boolean {
  return UPDATED_MODS.has(name.trim().toLowerCase());
}

