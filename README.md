# Stick Scrap

A browser stick-figure platform brawler. Grab whatever weapon drops, knock everyone else off the platforms, and be the last stick standing. First to 5 rounds wins the match.

Play: https://erdtheturd.github.io/stick-scrap/

## Modes

- **Play vs Computer**: you against two computer sticks.
- **2 Players, One Keyboard**: Player 1 and Player 2 on the same keyboard.
- **Create Online Room / Join Online Room**: share a 4-letter room code. Up to 4 players. The host can let computers fill empty spots.

## Controls

**Player 1 (and solo / online)**

- A / D move, W jumps (Up also jumps in solo and online play). One jump in the air; `/god-mode` unlocks unlimited air jumps for that fighter.
- Mouse aims (solo and online). In the 2-player keyboard mode, shots go the way you face; hold W without moving to aim up.
- F, Space, or click to shoot, or punch if you have no weapon.
- Walk over a dropped weapon to pick it up.

**Player 2 (same keyboard)**

- Left / Right move, Up jump (one jump in the air; `/god-mode` unlocks unlimited for that fighter).
- / , Enter, or Right Shift to shoot or punch.
- Shots go the way you face; hold Up without moving to aim up.

**Other**

- Esc returns to the menu or leaves a room.
- M mutes sound.
- `/` opens a local command box (WASD). Where `/` is a fire key (arrow scheme or Player 2), double-tap `/`, or use Ctrl+`/`. Try `/god-mode`.

After 40 seconds in a round, water rises from the bottom so rounds can't stall.

Every few fight rounds, a Stick Fight–style **Stats** podium appears: colored blocks for each player and loud factoids (kills, falls, shots fired, weapons grabbed, wins). It shows in local and online play, then carries everyone into the next fight without awarding a round.

## Run locally

```bash
python3 -m http.server 8765
```

Open `http://127.0.0.1:8765/`. No build step. `.nojekyll` keeps `vendor/` served as-is.

## Online

Rooms use Supabase Realtime channels named `stick-scrap:` plus the room code, on the erd-games-multiplayer project. The host runs the match and sends snapshots; guests send their inputs. No game tables.

## Credits

- @supabase/supabase-js, MIT. See `vendor/supabase.LICENSE`.
