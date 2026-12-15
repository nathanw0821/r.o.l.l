# R.O.L.L. Project Whiteboard & Scratchpad

<!-- Repo-native coordination board (Nathan & AGY). Spec §6a: Zero cross-pollination. -->

## Current Live State & Deployment
- **Live Deployment**: `5302cdad` live on Cloudflare Workers (CI green).
- **Staged Local Commits**: `587f532c` + Patch 72 `"World Pets"` (`1.7.28.16`) builder/legendaries/perks/card-ribbon fixes + security remediation (`69b31734`, **0** `npm audit` vulnerabilities: `next@16.5.2`, `@opennextjs/cloudflare@1.21.0`, `wrangler@4.173.1`, `fflate` xlsx codec) + ultrawide FO76 season & event backgrounds (`s27-world-pets-holiday` Christmas-hat art + 14 official Steam assets), 10 calendar-driven festive flares, on-element backdrop toggle, and 2027 Preview calendar/roadmap. Quality gates `npm run release:check`, `npm run patch:check`, and `npm run build:cf` passing green.
- **Verification Rule**: Verify test suite and CI before every live push (`npm run release:check`).

## Active & Upcoming Focus Areas
1. **Weapon Attachments Cleanup**: 6-phase cleanup plan for receiver and attachment logic.
2. **Pip-Boy In-Game Verification**: 3 readings pending in rifle receivers ESM.
3. **Builder & Armor Refits**: Base card receiver integration, unique gear audit.
4. **Patch 72 ("World Pets", `1.7.28.16`) Sync**: Builder, 150 legendary effects (4★ `Retaliator's`, elemental weapon/armor renames & expansions), all 268 perk cards + 32 regenerated card PNGs/WebPs (Patch 72 `Nerd Rage!` & Patch 70 rebalances), Hellcat PA set curve, Bolstering 1–5pc curves, and World Pets companion buffs verified against live Steam game binaries (2026-12-15).

## Scratchpad
- (Scratch space for local experiments, formulas, or temporary notes)
