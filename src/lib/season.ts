import season from "@/data/truth/season.json";
import { ALL_CALENDAR_ENTRIES, activeEntries } from "@/lib/events/calendar";

export const SEASON_KEY = "roll-season";
export const SEASON_BG_KEY = "roll-season-bg";
export const SEASON_LOOK = season.event.seasonalLook; // "blood-moon"

export type SeasonBackgroundGroup = "season" | "event";

export type SeasonBackground = {
  id:
    | "s27-world-pets-holiday"
    | "s27-world-pets"
    | "legacy-s10"
    | "s26-blood-moon"
    | "s25-under-siege"
    | "s24-rip-daring"
    | "s23-blood-x-rust"
    | "event-fasnacht"
    | "event-meat-week"
    | "event-mothman-equinox"
    | "event-invaders"
    | "event-spooky-scorched"
    | "event-big-bloom"
    | "event-love-hurts"
    | "event-reclamation-day";
  label: string;
  shortLabel: string;
  group: SeasonBackgroundGroup;
  src: string;
  objectPosition?: string;
};

export type SeasonBackgroundId = SeasonBackground["id"];
export type BackgroundPreference = "auto" | "off" | SeasonBackgroundId;

export const SEASON_BACKGROUNDS: readonly SeasonBackground[] = [
  {
    id: "s27-world-pets-holiday",
    label: "Season 27 · World Pets (Holiday Edition)",
    shortLabel: "S27 World Pets · Holiday",
    group: "season",
    src: "/images/seasons/s27-world-pets-holiday.webp",
    objectPosition: "center 35%",
  },
  {
    id: "s27-world-pets",
    label: "Season 27 · You're S.P.E.C.I.A.L. (World Pets)",
    shortLabel: "S27 World Pets",
    group: "season",
    src: "/images/seasons/s27-world-pets.webp",
    objectPosition: "center 35%",
  },
  {
    id: "legacy-s10",
    label: "Legacy Season 10 · City of Steel",
    shortLabel: "Legacy S10 · City of Steel",
    group: "season",
    src: "/images/seasons/legacy-s10-city-of-steel.webp",
    objectPosition: "center center",
  },
  {
    id: "s26-blood-moon",
    label: "Season 26 · Beware the Blood Moon",
    shortLabel: "S26 Blood Moon",
    group: "season",
    src: "/images/seasons/s26-blood-moon.webp",
    objectPosition: "center center",
  },
  {
    id: "s25-under-siege",
    label: "Season 25 · Appalachia Under Siege",
    shortLabel: "S25 Under Siege",
    group: "season",
    src: "/images/seasons/s25-under-siege.webp",
    objectPosition: "center center",
  },
  {
    id: "s24-rip-daring",
    label: "Season 24 · Rip Daring & Cryptids",
    shortLabel: "S24 Rip Daring",
    group: "season",
    src: "/images/seasons/s24-rip-daring.webp",
    objectPosition: "center center",
  },
  {
    id: "s23-blood-x-rust",
    label: "Season 23 · Blood x Rust",
    shortLabel: "S23 Blood x Rust",
    group: "season",
    src: "/images/seasons/s23-blood-x-rust.webp",
    objectPosition: "center center",
  },
  {
    id: "event-fasnacht",
    label: "Fasnacht Parade (Helvetia)",
    shortLabel: "Fasnacht Parade",
    group: "event",
    src: "/images/seasons/event-fasnacht.webp",
    objectPosition: "center 30%",
  },
  {
    id: "event-meat-week",
    label: "Meat Week (Grahm's Meat-Cook)",
    shortLabel: "Meat Week",
    group: "event",
    src: "/images/seasons/event-meat-week.webp",
    objectPosition: "center 30%",
  },
  {
    id: "event-mothman-equinox",
    label: "Mothman Equinox (Point Pleasant)",
    shortLabel: "Mothman Equinox",
    group: "event",
    src: "/images/seasons/event-mothman-equinox.webp",
    objectPosition: "center 35%",
  },
  {
    id: "event-invaders",
    label: "Invaders from Beyond",
    shortLabel: "Invaders",
    group: "event",
    src: "/images/seasons/event-invaders.webp",
    objectPosition: "center 35%",
  },
  {
    id: "event-spooky-scorched",
    label: "Halloween · Spooky Scorched & Mischief Night",
    shortLabel: "Spooky Scorched",
    group: "event",
    src: "/images/seasons/event-spooky-scorched.webp",
    objectPosition: "center 40%",
  },
  {
    id: "event-big-bloom",
    label: "The Big Bloom (Spring)",
    shortLabel: "The Big Bloom",
    group: "event",
    src: "/images/seasons/event-big-bloom.webp",
    objectPosition: "center center",
  },
  {
    id: "event-love-hurts",
    label: "Love Hurts (Tunnel of Love)",
    shortLabel: "Love Hurts",
    group: "event",
    src: "/images/seasons/event-love-hurts.webp",
    objectPosition: "center 40%",
  },
  {
    id: "event-reclamation-day",
    label: "Reclamation Day / Fallout Day",
    shortLabel: "Reclamation Day",
    group: "event",
    src: "/images/seasons/event-reclamation-day.webp",
    objectPosition: "center 45%",
  },
] as const;

export type SeasonalFlare = {
  id:
    | "holiday-scorched"
    | "fasnacht"
    | "meat-week"
    | "mothman-equinox"
    | "invaders"
    | "spooky-scorched"
    | "blood-moon"
    | "big-bloom"
    | "love-hurts"
    | "reclamation-day";
  label: string;
  shortLabel: string;
  description: string;
  defaultBgId: SeasonBackgroundId;
};

export type SeasonalFlareId = SeasonalFlare["id"];
export type SeasonPreference = "auto" | "on" | "off" | SeasonalFlareId;

export const SEASONAL_FLARES: readonly SeasonalFlare[] = [
  {
    id: "holiday-scorched",
    label: "Holiday Scorched (Christmas / Winter)",
    shortLabel: "Holiday",
    description: "Frost-blue twilight glow with warm pine and festive crimson-gold horizon accents.",
    defaultBgId: "s27-world-pets-holiday",
  },
  {
    id: "fasnacht",
    label: "Fasnacht Parade",
    shortLabel: "Fasnacht",
    description: "Celebratory Helvetia lantern amber, parade violet, and confetti gold flare.",
    defaultBgId: "event-fasnacht",
  },
  {
    id: "meat-week",
    label: "Meat Week (Grahm's Meat-Cook)",
    shortLabel: "Meat Week",
    description: "Warm Appalachian campfire ember and smoky brass glow.",
    defaultBgId: "event-meat-week",
  },
  {
    id: "mothman-equinox",
    label: "Mothman Equinox",
    shortLabel: "Mothman",
    description: "Point Pleasant indigo fog and crimson-violet cultist mist.",
    defaultBgId: "event-mothman-equinox",
  },
  {
    id: "invaders",
    label: "Invaders from Beyond",
    shortLabel: "Invaders",
    description: "Cool Zetan plasma-cyan and alien emerald horizon shimmer.",
    defaultBgId: "event-invaders",
  },
  {
    id: "spooky-scorched",
    label: "Halloween (Spooky Scorched / Mischief Night)",
    shortLabel: "Halloween",
    description: "Jack-o'-lantern amber-orange flare with twilight violet haze.",
    defaultBgId: "event-spooky-scorched",
  },
  {
    id: "blood-moon",
    label: "Blood Moon (The Slasher · S26)",
    shortLabel: "Blood Moon",
    description: "A crimson blood moon and fog behind the interface for Season 26.",
    defaultBgId: "s26-blood-moon",
  },
  {
    id: "big-bloom",
    label: "The Big Bloom (Spring)",
    shortLabel: "Big Bloom",
    description: "Spring moss-emerald glow with soft blossom rose-gold highlights.",
    defaultBgId: "event-big-bloom",
  },
  {
    id: "love-hurts",
    label: "Love Hurts (Valentine's)",
    shortLabel: "Love Hurts",
    description: "Tunnel of Love warm neon rose and dusk violet tint.",
    defaultBgId: "event-love-hurts",
  },
  {
    id: "reclamation-day",
    label: "Reclamation Day / Fallout Day",
    shortLabel: "Reclamation Day",
    description: "Vault-Tec cobalt blue and Vault gold celebratory horizon flare.",
    defaultBgId: "event-reclamation-day",
  },
] as const;

const FLARE_BY_ID = new Map<string, SeasonalFlare>(SEASONAL_FLARES.map((f) => [f.id, f]));
const BG_BY_ID = new Map<string, SeasonBackground>(SEASON_BACKGROUNDS.map((b) => [b.id, b]));

export function isValidSeasonPreference(value: string | null | undefined): value is SeasonPreference {
  if (!value) return false;
  return value === "auto" || value === "on" || value === "off" || FLARE_BY_ID.has(value);
}

export function isValidBackgroundPreference(value: string | null | undefined): value is BackgroundPreference {
  if (!value) return false;
  return value === "auto" || value === "off" || BG_BY_ID.has(value);
}

export function getFlareMeta(id: string | null | undefined): SeasonalFlare | null {
  if (!id) return null;
  return FLARE_BY_ID.get(id) ?? null;
}

export function getBackgroundMeta(id: string | null | undefined): SeasonBackground | null {
  if (!id) return null;
  return BG_BY_ID.get(id) ?? null;
}

function dayUtc(iso: string): number {
  return Date.parse(`${iso}T00:00:00Z`);
}

/** True while the Season 26 "The Slasher" / Blood Moon window is open (UTC days, end inclusive). */
export function isSeasonWindowOpen(now: Date = new Date()): boolean {
  const t = now.getTime();
  return t >= dayUtc(season.event.start) && t < dayUtc(season.event.end) + 24 * 60 * 60 * 1000;
}

function matchCalendarFlare(now: Date, slasherOpen: boolean): SeasonalFlareId | null {
  const liveNames = activeEntries(now, ALL_CALENDAR_ENTRIES).map((e) => e.name.toLowerCase());
  if (liveNames.some((n) => n.includes("holiday scorched"))) return "holiday-scorched";
  if (liveNames.some((n) => n.includes("fasnacht"))) return "fasnacht";
  if (liveNames.some((n) => n.includes("meat week"))) return "meat-week";
  if (liveNames.some((n) => n.includes("invaders from beyond"))) return "invaders";
  if (liveNames.some((n) => n.includes("big bloom"))) return "big-bloom";
  if (liveNames.some((n) => n.includes("love hurts") || n.includes("tunnel of love"))) return "love-hurts";
  if (liveNames.some((n) => n.includes("anniversary"))) return "reclamation-day";
  if (!slasherOpen && liveNames.some((n) => n.includes("mothman equinox"))) return "mothman-equinox";
  if (!slasherOpen && liveNames.some((n) => n.includes("spooky scorched") || n.includes("mischief night"))) {
    return "spooky-scorched";
  }
  return null;
}

/** Resolves the html data-season attribute value ("" when no flare is active). */
export function resolveSeasonAttribute(pref: SeasonPreference, now: Date = new Date()): string {
  if (pref === "on") return SEASON_LOOK;
  if (pref === "off") return "";
  if (FLARE_BY_ID.has(pref)) return pref;

  const slasherOpen = isSeasonWindowOpen(now);
  const calendarMatch = matchCalendarFlare(now, slasherOpen);
  if (calendarMatch) return calendarMatch;

  if (slasherOpen) return SEASON_LOOK;

  const utcMonth = now.getUTCMonth();
  const utcDay = now.getUTCDate();
  if ((utcMonth === 9 && utcDay === 23) || (utcMonth === 10 && utcDay === 14)) {
    return "reclamation-day";
  }

  return "";
}

/** Resolves the active ultrawide seasonal/event background, or null when hidden. */
export function resolveSeasonBackground(
  bgPref: BackgroundPreference,
  activeFlare: string,
): SeasonBackground | null {
  if (bgPref === "off") return null;
  const explicit = BG_BY_ID.get(bgPref);
  if (explicit) return explicit;

  const flare = FLARE_BY_ID.get(activeFlare);
  if (flare) {
    return BG_BY_ID.get(flare.defaultBgId) ?? BG_BY_ID.get("s27-world-pets") ?? null;
  }
  return BG_BY_ID.get("s27-world-pets") ?? null;
}

/** The current Blood Moon event phase, or null outside the window. */
export function currentEventPhase(now: Date = new Date()) {
  if (!isSeasonWindowOpen(now)) return null;
  const t = now.getTime();
  const phases = season.event.phases;
  let current = phases[0];
  for (const p of phases) if (t >= dayUtc(p.start)) current = p;
  return { ...current, event: season.event.name, end: season.event.end, seasonNumber: season.season.number, seasonName: season.season.name };
}
