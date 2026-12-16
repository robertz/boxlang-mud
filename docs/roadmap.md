# Roadmap

Started 2026-12-12. Before this the roadmap lived in conversation; everything on it up to groups, the UI restyle and bx-monitor is done and on `main`.

## Next

- **Mapping, part 2: a map panel in the web client.** The server sends the same grid the `map` command draws, as data, and the client shows it in the sidebar. Part 1, the `map` command, is built and on `main` (2026-12-12). Part 2 is built and on `main` (2026-12-12): a `Room.Map` frame and a fogged SVG map in the sidebar. Left open: no map on phone-width screens; a door that resets by itself is not redrawn until the next move; hover hints do nothing on touch.
- **Expanded areas.** Part 1, the Village hub, is built and on `main` (2026-12-12): 21 rooms, an outfitter, two closed gates, an undertown for levels 1 to 3. Part 2, the Drowned Fen, is built and on `main` (2026-12-12): 15 rooms south of the Black Tarn for levels 9 to 12, a fowler's hut, a locked crypt and a level 14 boss. Open from it: the fowler's gaff matches a rare drop. Added 2026-12-12 at Rob's request. Scope (Rob, 2026-12-12): a little of both, more rooms in the existing areas and new areas beyond level 8. Stock DikuMUD and CircleMUD areas are the reference for size and shape, not for content. Order (Rob, 2026-12-12): grow the Village into a proper hub first, then a new area past the Barrows.
- **Town services that need new game rules.** Added 2026-12-12 at Rob's request, left out of the Village hub piece: a bank, class guilds and training, potions, and doors that lock. Each is its own piece. Potions and doors with keys are built and on `main` (2026-12-12). Still to do: the bank, only if Rob wants gold lost on death; and guilds, built 2026-12-16 (branch `guilds`): a room and a master for each class in Stagbridge, and four lessons over a career, at levels 5, 10, 15 and 20, each improving one of six abilities. Open from the doors review: keys are kept for good and a dropped key lies until a restart or reload, so a key gate is passed once per character.
- **Areas beyond the Village's north and east gates.** The hub builds both gates closed. North is built and on `main` (2026-12-14): the Broken Bridge (9 rooms, levels 3 to 6, the Wreckmaster), the Stag Road (11 rooms, 6 to 9, the Road Captain), Harrowdown (12 rooms, 10 to 13, Old Greyback) and the Stagshorn (13 rooms, 14 to 17, the Stag Lord at 18 behind a locked hall). The north gate now stands open. East is built (2026-12-15): the Tithe Fields (9 rooms, levels 3 to 6, the Harvest King), the Smoulder (11 rooms, 6 to 9, the Master Collier), the Grey Strand (12 rooms, 10 to 13, the Salt Widow) and the Crown Light (13 rooms, 16 to 19, the Lampwright at 20 behind a locked door). The east gate now stands open. That made 153 rooms in twelve areas. Every area has at least three quests, one for its boss. Open: no quest opens the crossing; the rope is just a room; putting out the Light changes nothing in the world; the Stagshorn's last tier and boss are hard alone (see the design note); the sluice cannot be closed.

- **The road west of the Village.** Built 2026-12-16: the Lych Way (11 rooms, levels 12 to 14, the Last Bearer), Vesper (12 rooms, 14 to 16, the Tollmaster), the Long Dusk (12 rooms, 16 to 18, the Uncrowned King at 19) and the Threshold (13 rooms, 18 to 20, the Prior). The way in is a locked door in the temple; the sexton in the Fen always has the key, and the verger sends you there at level 12. The Prior is made for a group: every other round he strikes everyone in the room (added 2026-12-16). Retuned the same day for characters with guild lessons: in the simulation nobody beat him alone; with every lesson pairs averaged 15 fights in 100 (but a warrior and a mage 70 to 83) and threes 95; with none, pairs 3 and threes 57. Quests can now carry `news`, what people say to whoever has finished one. The world is 201 rooms in sixteen areas. Open: The King has no connection to the Lampwright, who has his crown.

- **Abilities above level 7, for all four classes.** Built on branch `abilities-9` (2026-12-12): stone skin (mage), gouge (thief), rescue (warrior), cure all (cleric), all at level 9. Abbot at level 12: mage 54%, thief 57%. Open: rescue and cure all are untested in real group play.

- **A description of your own character.** Added 2026-12-16 at Rob's request: a player can write a short description of their character, about 500 characters at most. Built the same day as `describe`. An admin can clear one with `undescribe`.

## Open, not yet chosen

Carried over from the review of the rest, boss, abilities and groups work:

- Mage mana: damage spells made cheaper (missile 4, bolt 8, fireball 12), on `main` 2026-12-12. The level 5 mage is now the best class in the two hard level 5 fights.
- The late bosses are easy alone for all but thieves: with no lessons a warrior or cleric beats the Last Bearer, the Tollmaster, the Stag Lord, the Uncrowned King and the Lampwright 80 to 95 times in 100; with all four lessons every class but the thief 96 to 98, the thief 78. Rob chose to leave them alone for now (2026-12-16).
- Any two characters kill the Barrow King nearly every time from level 6.
- The Stag Lord falls to a simulated warrior and cleric of level 14 in 97 fights of 100.
- The thief is still the weakest alone against the last bosses: 40 fights in 100 against the Stag Lord, 20 against the Lampwright, and 12 to 35 against the Last Bearer, the Tollmaster and the Uncrowned King, where the better dodge against a crowd (2026-12-16) does not help.

## Set aside

- Telnet listener with GMCP (set aside 2026-12-11).
