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

## Structure

- `index.html` — screens (title / build / result / pause) + canvas stage
- `style.css` — responsive 16:9 stage, scales to any desktop window
- `game.js` — all game code: data (schools/talismans/ladder), combat core
  (startup/active/recovery frames, block & chip, parry window, armor,
  crits, lifesteal), habit-adaptive AI, rendering, HUD
- `test/smoke.js` — headless smoke test (DOM/Canvas stubs, drives full
  fights). Run with `node test/smoke.js`; log lands in `test/smoke.log`.

## Design rulings

- Simultaneous double-KO is ruled a loss for the challenger (you climb the
  ladder; the ladder does not climb you).
- A landed light attack opens a short chain window; whiffed lights reset it.
- Blocking negates most damage but heavies/specials deal 25% chip — no
  turtle wins.

## Known polish backlog (post-skeleton)

- Round timer to fully rule out passive stalls.
- Balance pass: frame-perfect heavy-spam is currently strong vs the top of
  the ladder; AI punishment for heavy habits may need a stronger lever.
- Sound effects / music, hit-stop tuning, more arenas.
