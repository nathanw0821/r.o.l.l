"use client";

import * as React from "react";
import Link from "next/link";
import { Image as ImageIcon, SlidersHorizontal, X } from "lucide-react";
import { useThemeSettings } from "@/components/theme-provider";
import {
  SEASONAL_FLARES,
  SEASON_BACKGROUNDS,
  getFlareMeta,
  resolveSeasonAttribute,
  resolveSeasonBackground,
  type BackgroundPreference,
  type SeasonPreference,
} from "@/lib/season";

const SEASON_BG_OPTIONS = SEASON_BACKGROUNDS.filter((b) => b.group === "season");
const EVENT_BG_OPTIONS = SEASON_BACKGROUNDS.filter((b) => b.group === "event");

/**
 * Full-bleed ultrawide seasonal/event backdrop with an adaptive readability scrim
 * and an on-element control pill (1-click Hide + quick switcher popover).
 */
export default function SeasonalBackdrop() {
  const { season, setSeason, seasonBg, setSeasonBg } = useThemeSettings();
  const [mounted, setMounted] = React.useState(false);
  const [menuOpen, setMenuOpen] = React.useState(false);
  const wrapRef = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  React.useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    const onPointerDown = (e: PointerEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onPointerDown);
    };
  }, [menuOpen]);

  if (!mounted) return null;

  const activeFlareId = resolveSeasonAttribute(season);
  const bg = resolveSeasonBackground(seasonBg, activeFlareId);
  if (!bg) return null;

  const activeFlare = getFlareMeta(activeFlareId);

  return (
    <>
      <div className="seasonal-backdrop" aria-hidden="true">
        <img
          src={bg.src}
          alt=""
          loading="lazy"
          decoding="async"
          className="seasonal-backdrop__img"
          style={bg.objectPosition ? { objectPosition: bg.objectPosition } : undefined}
        />
        <div className="seasonal-backdrop__scrim" />
      </div>

      <div
        ref={wrapRef}
        className="fixed bottom-3 left-3 md:left-auto md:bottom-[1.4rem] md:right-[9.5rem] z-30 font-mono flex flex-col items-start md:items-end gap-2"
      >
        {menuOpen ? (
          <div
            role="dialog"
            aria-label="Season background & event flare controls"
            className="w-72 max-w-[calc(100vw-1.5rem)] rounded-lg border border-border bg-panel p-3 shadow-2xl space-y-2.5 text-xs"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-3xs uppercase tracking-wider font-bold text-accent">
                Backdrop &amp; Seasonal Flare
              </span>
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                aria-label="Close backdrop switcher"
                className="p-0.5 rounded text-foreground/60 hover:text-foreground cursor-pointer"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>

            <div className="space-y-1">
              <label htmlFor="backdrop-pill-bg" className="block text-3xs uppercase tracking-wider text-foreground/60">
                Background
              </label>
              <select
                id="backdrop-pill-bg"
                value={seasonBg}
                onChange={(e) => setSeasonBg(e.target.value as BackgroundPreference)}
                className="w-full rounded border border-border bg-background/80 px-2 py-1.5 text-xs text-foreground"
              >
                <option value="auto">Auto (Matches Active Season / Event)</option>
                <optgroup label="Seasons">
                  {SEASON_BG_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Events &amp; Holidays">
                  {EVENT_BG_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </optgroup>
                <option value="off">Off (Hidden)</option>
              </select>
            </div>

            <div className="space-y-1">
              <label htmlFor="backdrop-pill-flare" className="block text-3xs uppercase tracking-wider text-foreground/60">
                Holiday &amp; Event Flare
              </label>
              <select
                id="backdrop-pill-flare"
                value={season}
                onChange={(e) => setSeason(e.target.value as SeasonPreference)}
                className="w-full rounded border border-border bg-background/80 px-2 py-1.5 text-xs text-foreground"
              >
                <option value="auto">Auto (Live FO76 Calendar)</option>
                {SEASONAL_FLARES.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.label}
                  </option>
                ))}
                <option value="off">Off</option>
              </select>
            </div>

            <div className="flex items-center justify-between pt-1 border-t border-border/40 text-2xs">
              <Link
                href="/overview/appearance"
                onClick={() => setMenuOpen(false)}
                className="text-accent hover:underline"
              >
                All Appearance Settings
              </Link>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  setSeasonBg("off");
                }}
                className="text-foreground/70 hover:text-foreground cursor-pointer"
              >
                Hide backdrop
              </button>
            </div>
          </div>
        ) : null}

        <div className="inline-flex items-center rounded-full border border-border bg-panel shadow-lg text-xs text-foreground">
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-expanded={menuOpen}
            aria-label={`Change seasonal background (${bg.shortLabel})`}
            className="inline-flex min-h-9 items-center gap-1.5 pl-3 pr-2 py-1.5 rounded-l-full hover:bg-background/40 transition-colors cursor-pointer"
          >
            <ImageIcon className="h-3.5 w-3.5 text-accent shrink-0" aria-hidden="true" />
            <span className="font-bold truncate max-w-[8.5rem] sm:max-w-[11rem]">
              {bg.shortLabel}
              {activeFlare && seasonBg === "auto" ? ` · ${activeFlare.shortLabel}` : ""}
            </span>
            <SlidersHorizontal className="h-3.5 w-3.5 text-foreground/70 shrink-0" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => {
              setMenuOpen(false);
              setSeasonBg("off");
            }}
            aria-label="Hide seasonal background"
            title="Hide background (re-enable anytime in Appearance)"
            className="inline-flex min-h-9 min-w-9 items-center justify-center px-2 py-1.5 rounded-r-full border-l border-border text-foreground/75 hover:text-foreground hover:bg-background/50 transition-colors cursor-pointer"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </>
  );
}
