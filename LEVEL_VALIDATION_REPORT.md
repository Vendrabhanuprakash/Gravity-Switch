# Level Validation Report — Gravity Switch (100-Level Campaign)

Generated automatically by `npx tsx scripts/verify-levels.ts` on **2026-12-26T12:05:03.627Z**.

## Summary
- **Total Levels:** 100 (Max Stars: 300, Total Crystals: 327)
- **Geometry Checks Passed:** 100/100
- **Full 60Hz Physics + Active Mechanics Solved:** 100/100
- **Tight Par-Time Flags (`clear > 0.9 * par`):** 0
- **Unresolved Levels Requiring Review:** 0

## Chapter Breakdown
| Chapter | Range | Geometry | 60Hz Solved | Tight Par | Crystals | Primary Mechanic |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| Ch I · Research Laboratory | 1–10 | 10/10 | 10/10 | 0 | 37 | Core Flipping |
| Ch II · Industrial Reactor | 11–20 | 10/10 | 10/10 | 0 | 50 | Hazards & Lifts |
| Ch III · Power Distribution | 21–30 | 10/10 | 10/10 | 0 | 30 | Gravity Batteries |
| Ch IV · Polarity Laboratory | 31–40 | 10/10 | 10/10 | 0 | 30 | Polarity Gates |
| Ch V · Mechanical Assembly | 41–50 | 10/10 | 10/10 | 0 | 30 | Crates & Doors |
| Ch VI · Magnetic Foundry | 51–60 | 10/10 | 10/10 | 0 | 30 | Gravity Zones |
| Ch VII · Quantum Transit | 61–70 | 10/10 | 10/10 | 0 | 30 | Paired Portals |
| Ch VIII · Orbital Observatory | 71–80 | 10/10 | 10/10 | 0 | 30 | Momentum Mix |
| Ch IX · Containment Failure | 81–90 | 10/10 | 10/10 | 0 | 30 | Emergency Trial |
| Ch X · Singularity Core | 91–100 | 10/10 | 10/10 | 0 | 30 | Final Mastery |

## Unresolved / Needs Review
None — all 100 levels passed both structural geometry checks and automated 60Hz solvability simulation.

## Honest Testing Note
Automated 60Hz simulation verifies deterministic physics reachability using the shared `src/game/mechanics.ts` module (gravity flipping, moving platforms, spikes, lasers, barriers, crushers, batteries/recharge nodes, polarity gates, crates/switches/doors, gravity zones, paired portals, and checkpoints). It does **not** replace human playtesting for pacing, visual clarity, or mobile thumb ergonomics.
