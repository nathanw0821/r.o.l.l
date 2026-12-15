import { describe, expect, it } from "vitest";
import {
  SEASONAL_FLARES,
  SEASON_BACKGROUNDS,
  currentEventPhase,
  isSeasonWindowOpen,
  isValidBackgroundPreference,
  isValidSeasonPreference,
  resolveSeasonAttribute,
  resolveSeasonBackground,
} from "@/lib/season";

describe("seasonal look (The Slasher / Blood Moon)", () => {
  it("is open from 2026-09-15 through 2026-11-10 inclusive and closed outside", () => {
    expect(isSeasonWindowOpen(new Date("2026-09-14T23:00:00Z"))).toBe(false);
    expect(isSeasonWindowOpen(new Date("2026-09-15T00:00:00Z"))).toBe(true);
    expect(isSeasonWindowOpen(new Date("2026-11-10T23:59:00Z"))).toBe(true);
    expect(isSeasonWindowOpen(new Date("2026-11-11T00:00:00Z"))).toBe(false);
  });
  it("resolves auto/on/off to the html attribute", () => {
    const inWindow = new Date("2026-10-13T12:00:00Z");
    const outside = new Date("2026-12-01T12:00:00Z");
    expect(resolveSeasonAttribute("auto", inWindow)).toBe("blood-moon");
    expect(resolveSeasonAttribute("auto", outside)).toBe("");
    expect(resolveSeasonAttribute("on", outside)).toBe("blood-moon");
    expect(resolveSeasonAttribute("off", inWindow)).toBe("");
  });
  it("reports the current event phase", () => {
    expect(currentEventPhase(new Date("2026-09-18T00:00:00Z"))?.title).toBe("Masked Truth");
    expect(currentEventPhase(new Date("2026-10-14T00:00:00Z"))?.week).toBe(5);
    expect(currentEventPhase(new Date("2026-12-01T00:00:00Z"))).toBeNull();
  });
});

describe("multi-event seasonal flares & ultrawide backgrounds", () => {
  it("auto-detects active Fallout 76 events across 2026 and 2027 preview calendars", () => {
    expect(resolveSeasonAttribute("auto", new Date("2026-12-15T23:45:00Z"))).toBe("holiday-scorched");
    expect(resolveSeasonAttribute("auto", new Date("2027-02-20T18:00:00Z"))).toBe("fasnacht");
    expect(resolveSeasonAttribute("auto", new Date("2026-06-28T18:00:00Z"))).toBe("meat-week");
    expect(resolveSeasonAttribute("auto", new Date("2027-01-30T18:00:00Z"))).toBe("mothman-equinox");
    expect(resolveSeasonAttribute("auto", new Date("2026-08-22T18:00:00Z"))).toBe("invaders");
    expect(resolveSeasonAttribute("auto", new Date("2027-03-15T18:00:00Z"))).toBe("big-bloom");
    expect(resolveSeasonAttribute("auto", new Date("2026-05-02T18:00:00Z"))).toBe("spooky-scorched");
    expect(resolveSeasonAttribute("auto", new Date("2026-02-10T18:00:00Z"))).toBe("love-hurts");
    expect(resolveSeasonAttribute("auto", new Date("2026-11-14T18:00:00Z"))).toBe("reclamation-day");
  });

  it("supports explicit flare selection and validates preferences", () => {
    for (const flare of SEASONAL_FLARES) {
      expect(isValidSeasonPreference(flare.id)).toBe(true);
      expect(resolveSeasonAttribute(flare.id, new Date("2026-12-01T12:00:00Z"))).toBe(flare.id);
    }
    expect(isValidSeasonPreference("unknown-flare")).toBe(false);
    expect(isValidBackgroundPreference("auto")).toBe(true);
    expect(isValidBackgroundPreference("off")).toBe(true);
    expect(isValidBackgroundPreference("bad-bg")).toBe(false);
    expect(SEASON_BACKGROUNDS.length).toBe(15);
  });

  it("resolves matching ultrawide backgrounds and returns null when off", () => {
    expect(resolveSeasonBackground("auto", "holiday-scorched")?.id).toBe("s27-world-pets-holiday");
    expect(resolveSeasonBackground("auto", "fasnacht")?.id).toBe("event-fasnacht");
    expect(resolveSeasonBackground("auto", "")?.id).toBe("s27-world-pets");
    expect(resolveSeasonBackground("legacy-s10", "holiday-scorched")?.id).toBe("legacy-s10");
    expect(resolveSeasonBackground("off", "holiday-scorched")).toBeNull();
  });
});
