# Sector Command

A 3D sci-fi Age-of-Empires-style skirmish where you are the supreme ruler. You don't click single units. You give orders to **1 Governor** (base & economy) and **3 Commanders** (armies), and they carry them out.

**Play:** https://nasoteisoy.github.io/sector-command/

## How to play
- **Governor bar (crown):** Boom (economy), Turtle (bunkers/turrets), Tech (rush tiers), War (factories pump units).
- **Commander cards 1/2/3:** tap a card, then pick an order: Rush, Raid, Hold, Push, Counter.
- With a commander selected, **tap the map** to plant its flag (target or waypoint). The crossed-out flag clears it.
- **Star** on a card makes new units go to that commander first.
- Tap one of your units to select its commander.
- Camera: 1-finger drag to pan, pinch to zoom and rotate. Desktop: drag to pan, right-drag to rotate, wheel to zoom, WASD/QE.
- Destroy the red HQ to win.

## Unit triangle
Troopers beat Mechs, Mechs beat Raiders, Raiders beat Troopers (and workers). Siege Cannons wreck turrets, bunkers and HQs but die to Raiders.
Tier I: Troopers and Raiders. Tier II: Mechs and Turrets. Tier III: Siege and +20% upgrades.

## Tech
Plain ES modules, no build step. three.js r169 vendored in `vendor/` (MIT). Particles (`js/particles.js`) and procedural sound (`js/audio.js`) are reused from the shared parts library.
