# STEEL DOCTRINE — Weapon-School Build Fighter

A 2D arena fighting game for **OpenGame Game Jam #1** (Fighting track), built
from scratch during the jam window. Pure HTML5 Canvas + vanilla JavaScript:
no engine, no external assets, no network calls, no API keys. Open
`index.html` in any desktop browser and play — first frame is immediate.

## How to play

1. **Forge your build** — pick 1 of 4 weapon schools and exactly 2 of 8
   talismans. The build changes how you fight, not just your numbers:
   - **Katana · Iai Storm** — 3-hit light chain, dashing iaido special.
   - **Warhammer · Mountain Breaker** — armored heavies that win trades,
     guard-crushing chip damage.
   - **Twin Daggers · Twin Fangs** — double jump, crits, 5-hit shadow flurry.
   - **Spear · Sky Piercer** — longest reach, falling-star dive special.
   - Talismans: lifesteal, execution damage, air dash for every school,
     meter gain, damage reduction, and more.
2. **Climb the ladder** — 5 duelists, each with their own school, personality
   and difficulty. They *study your habits across the whole run*: spam light
   attacks and they start parrying; hide behind block and they answer with
   guard-crushing heavies; jump constantly and they anti-air you. The HUD
   tells you what the ladder has noticed — adapt your build and your habits.

## Controls (desktop keyboard)

| Key | Action |
| --- | --- |
| A/D or ←/→ | Move |
| W / ↑ / Space | Jump (daggers: double jump) |
| J | Light attack (chains on hit) |
| K | Heavy attack |
| L / S / ↓ | Block — tap just before impact to **parry** |
| Shift | Dash (air dash with Feather Fall talisman) |
| U | Special (full meter) |
| P / Esc | Pause |
| M | Mute / unmute |
| Enter | Confirm (title / build screens) |

## Structure

- `index.html` — screens (title / build / result / pause) + canvas stage
- `style.css` — responsive 16:9 stage, scales to any desktop window
- `game.js` — all game code: data (schools/talismans/ladder), combat core
  (startup/active/recovery frames, block & chip, parry window, armor,
  crits, lifesteal), habit-adaptive AI, rendering, HUD
- `test/smoke.js` — headless smoke test, 34 checks (DOM/Canvas stubs, drives
  full fights). Run with `node test/smoke.js`; log lands in `test/smoke.log`.
- `test/balance.js` — scripted-strategy balance probe vs the ladder
  (`node test/balance.js [school] [runs] [strategy]`).
- Sound is synthesized WebAudio (SFX + taiko pulse), started on first input;
  no audio assets. Each rung has its own arena palette.

## Design rulings

- Simultaneous double-KO is ruled a loss for the challenger (you climb the
  ladder; the ladder does not climb you).
- A landed light attack opens a short chain window; whiffed lights reset it.
- Blocking negates most damage but heavies/specials deal 25% chip — no
  turtle wins.
- Each duel has a 99-second clock; on timeout the higher HP fraction wins
  and a tie is ruled a challenger loss, so passive stalls cannot hang a run.

- Facing locks during a swing — crossing behind an attacker dodges it.
  Parry needs a fresh guard press; holding block through blockstun does not
  re-arm it. Dash has a short cooldown; the dagger flurry cannot teleport
  across the whole arena.
- Duelists decide block/parry once per incoming attack (after a reaction
  delay), punish whiffed swings, and anti-air habitual jumpers.
