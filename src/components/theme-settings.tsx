"use client";

import { useThemeSettings } from "@/components/theme-provider";
import { updateUserSettings } from "@/actions/settings";
import { Button } from "@/components/ui/button";
import {
  SEASONAL_FLARES,
  SEASON_BACKGROUNDS,
  type BackgroundPreference,
  type SeasonPreference,
} from "@/lib/season";

const accents = [
  { value: "ember", label: "Ember" },
  { value: "vault", label: "Vault" },
  { value: "radburst", label: "Radburst" },
  { value: "glow", label: "Glow" },
  { value: "brass", label: "Brass" },
  { value: "frost", label: "Frost" },
  { value: "sunset", label: "Sunset" },
  { value: "mint", label: "CachyOS" },
  { value: "nightfall", label: "Nightfall" }
] as const;

export default function ThemeSettings({ canPersist }: { canPersist: boolean }) {
  const {
    theme,
    accent,
    colorBlind,
    uiMode,
    setTheme,
    setAccent,
    setColorBlind,
    setUiMode,
    season,
    setSeason,
    seasonBg,
    setSeasonBg,
  } = useThemeSettings();

  const seasonBgOptions = SEASON_BACKGROUNDS.filter((b) => b.group === "season");
  const eventBgOptions = SEASON_BACKGROUNDS.filter((b) => b.group === "event");

  async function persistSettings(next: { theme?: string; accent?: string; colorBlind?: string }) {
    if (!canPersist) return;
    await updateUserSettings({
      theme: next.theme as "light" | "dark" | "system" | undefined,
      accent: next.accent as
        | "ember"
        | "vault"
        | "radburst"
        | "glow"
        | "brass"
        | "frost"
        | "sunset"
        | "mint"
        | "nightfall"
        | undefined,
      colorBlind: next.colorBlind as
        | "none"
        | "deuteranopia"
        | "protanopia"
        | "tritanopia"
        | "high-contrast"
        | undefined
    });
  }

  return (
    <div className="space-y-6">
      <div>
        <label className="text-sm font-semibold">Theme</label>
        <div className="mt-2 flex flex-wrap gap-2">
          {["light", "dark", "system"].map((value) => (
            <Button
              key={value}
              size="sm"
              variant={theme === value ? "default" : "outline"}
              onClick={() => {
                setTheme(value as "light" | "dark" | "system");
                persistSettings({ theme: value });
              }}
            >
              {value}
            </Button>
          ))}
        </div>
        {theme === "light" ? (
          <p className="mt-2 text-xs font-semibold uppercase tracking-[0.08em] text-[color:var(--color-warning)]">
            Caution, bright
          </p>
        ) : null}
      </div>
      <div>
        <label className="text-sm font-semibold">Accent</label>
        <div className="mt-2 flex flex-wrap gap-2">
          {accents.map((accentOption) => (
            <Button
              key={accentOption.value}
              size="sm"
              variant={accent === accentOption.value ? "default" : "outline"}
              onClick={() => {
                setAccent(accentOption.value);
                persistSettings({ accent: accentOption.value });
              }}
            >
              {accentOption.label}
            </Button>
          ))}
        </div>
      </div>
      <div>
        <label className="text-sm font-semibold">UI Architecture & Layout</label>
        <div className="mt-2 flex flex-wrap gap-2">
          <Button
            size="sm"
            variant={uiMode === "tactical" ? "default" : "outline"}
            onClick={() => setUiMode("tactical")}
          >
            Tactical Armory (High-Density)
          </Button>
          <Button
            size="sm"
            variant={uiMode === "retro" ? "default" : "outline"}
            onClick={() => setUiMode("retro")}
          >
            Classic Retro (Pip-Boy)
          </Button>
        </div>
        <p className="mt-2 text-xs text-foreground/60">
          Switch between the new high-density Tactical Armory layout and the original Classic Retro Pip-Boy theme.
        </p>
      </div>
      <div>
        <label className="text-sm font-semibold">Color-Blind Preset</label>
        <div className="mt-2 flex flex-wrap gap-2">
          {[
            { value: "none", label: "Default" },
            { value: "deuteranopia", label: "Deuteranopia" },
            { value: "protanopia", label: "Protanopia" },
            { value: "tritanopia", label: "Tritanopia" },
            { value: "high-contrast", label: "High Contrast" }
          ].map((option) => (
            <Button
              key={option.value}
              size="sm"
              variant={colorBlind === option.value ? "default" : "outline"}
              onClick={() => {
                setColorBlind(option.value as typeof colorBlind);
                persistSettings({ colorBlind: option.value });
              }}
            >
              {option.label}
            </Button>
          ))}
        </div>
        <p className="mt-2 text-xs text-foreground/60">
          Adjusts status colors to remain distinct under common color-vision deficiencies.
        </p>
      </div>
      <div className="space-y-4">
        <div>
          <label className="text-sm font-semibold" htmlFor="season-pref">Holiday &amp; Event Flare</label>
          <select
            id="season-pref"
            value={season}
            onChange={(e) => setSeason(e.target.value as SeasonPreference)}
            className="mt-2 w-full rounded-[var(--radius)] border border-border bg-panel px-3 py-2 text-sm text-foreground"
          >
            <option value="auto">Auto (Active FO76 Holiday / Event)</option>
            {SEASONAL_FLARES.map((flare) => (
              <option key={flare.id} value={flare.id}>
                {flare.label}
              </option>
            ))}
            <option value="on">Classic Blood Moon (Always on)</option>
            <option value="off">Off</option>
          </select>
          <p className="mt-2 text-xs text-foreground/60">
            Subtle holiday and seasonal atmosphere flares behind the interface that match active Fallout 76 events without changing core contrast or layout.
          </p>
        </div>

        <div>
          <label className="text-sm font-semibold" htmlFor="season-bg-pref">Season &amp; Event Background (Ultrawide)</label>
          <select
            id="season-bg-pref"
            value={seasonBg}
            onChange={(e) => setSeasonBg(e.target.value as BackgroundPreference)}
            className="mt-2 w-full rounded-[var(--radius)] border border-border bg-panel px-3 py-2 text-sm text-foreground"
          >
            <option value="auto">Auto (Matches Active Season / Event)</option>
            <optgroup label="Fallout 76 Seasons">
              {seasonBgOptions.map((bg) => (
                <option key={bg.id} value={bg.id}>
                  {bg.label}
                </option>
              ))}
            </optgroup>
            <optgroup label="Seasonal Events &amp; Holidays">
              {eventBgOptions.map((bg) => (
                <option key={bg.id} value={bg.id}>
                  {bg.label}
                </option>
              ))}
            </optgroup>
            <option value="off">Off (Hidden)</option>
          </select>
          <p className="mt-2 text-xs text-foreground/60">
            Full-bleed ultrawide official Fallout 76 season and event backdrops. Toggle off anytime here or via the &times; button on the backdrop pill.
          </p>
        </div>
      </div>
      {!canPersist ? (
        <div className="rounded-[var(--radius)] border border-border bg-panel px-4 py-3 text-xs text-foreground/60">
          Sign in to sync settings across devices.
        </div>
      ) : null}
    </div>
  );
}
