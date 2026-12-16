# Roadmap

Started 2026-12-12. Before this the roadmap lived in conversation; everything on it up to groups, the UI restyle and bx-monitor is done and on `main`.

## Next

- **Mapping, part 2: a map panel in the web client.** The server sends the same grid the `map` command draws, as data, and the client shows it in the sidebar. Part 1, the `map` command, is built and on `main` (2026-12-12). Part 2 is built and on `main` (2026-12-12): a `Room.Map` frame and a fogged SVG map in the sidebar. Left open: no map on phone-width screens; a door that resets by itself is not redrawn until the next move; hover hints do nothing on touch.
- **Expanded areas.** Part 1, the Village hub, is built and on `main` (2026-12-12): 21 rooms, an outfitter, two closed gates, an undertown for levels 1 to 3. Part 2, the Drowned Fen, is built and on `main` (2026-12-12): 15 rooms south of the Black Tarn for levels 9 to 12, a fowler's hut, a locked crypt and a level 14 boss. Open from it: nothing new for classes to learn above level 7; the thief and mage are well behind on the Abbot; the fowler's gaff matches a rare drop. Added 2026-12-12 at Rob's request. The world is 35 rooms in three areas (the Village, Greywood, the Barrows) for levels 1 to 8. Scope (Rob, 2026-12-12): a little of both, more rooms in the existing areas and new areas beyond level 8. Stock DikuMUD and CircleMUD areas are the reference for size and shape, not for content. Order (Rob, 2026-12-12): grow the Village into a proper hub first, then a new area past the Barrows.
- **Town services that need new game rules.** Added 2026-12-12 at Rob's request, left out of the Village hub piece: a bank, class guilds and training, potions, and doors that lock. Each is its own piece. Potions and doors with keys are built and on `main` (2026-12-12). Still to do: the bank and guilds, only if Rob wants the rule changes they imply (gold lost on death; skills by practice). Open from the doors review: keys are kept for good and a dropped key lies until a restart or reload, so a key gate is passed once per character.
- **Areas beyond the Village's north and east gates.** The hub builds both gates closed. North is built and on `main` (2026-12-14): the Broken Bridge (9 rooms, levels 3 to 6, the Wreckmaster), the Stag Road (11 rooms, 6 to 9, the Road Captain), Harrowdown (12 rooms, 10 to 13, Old Greyback) and the Stagshorn (13 rooms, 14 to 17, the Stag Lord at 18 behind a locked hall). The north gate now stands open. The world is 108 rooms in eight areas. Open: no quest opens the crossing; the rope is just a room; the east gate is still barred; nothing aggressive may wander, so Harrowdown's wolves do not roam; the Stagshorn's last tier and boss are hard alone (see the design note) and nothing new is learned above level 9; the sluice cannot be closed.

- **Abilities above level 7, for all four classes.** Built on branch `abilities-9` (2026-12-12): stone skin (mage), gouge (thief), rescue (warrior), cure all (cleric), all at level 9. Abbot at level 12: mage 54%, thief 57%. Open: rescue and cure all are untested in real group play; nothing new above level 9.

## Open, not yet chosen

- **Abilities above level 9, earned by quests.** Added 2026-12-15 at Rob's request; mapped out. Levels 11 and 14 are built, taught by the old campaigner in the Leaning Stag; 17 is not. Three quests in a chain at levels 11, 14 and 17, the same quests for everyone, each teaching the ability of the character's class:

  | Level | Warrior | Thief | Mage | Cleric |
  |---|---|---|---|---|
  | 11 | cleave | riposte | frostbite | smite |
  | 14 | battle cry | vanish | mirror image | sanctuary |
  | 17 | last stand | envenom | disintegrate | deathward |

  Open for Rob: whether the third quest comes before the Stag Lord or is the Stag Lord.

Carried over from the review of the rest, boss, abilities and groups work:

- Mage mana: damage spells made cheaper (missile 4, bolt 8, fireball 12), on `main` 2026-12-12. The level 5 mage is now the best class in the two hard level 5 fights.
- Any two characters kill the Barrow King nearly every time from level 6.
- A leader cannot put out a group member who is in another room.
- `cast cure s` means cure light on someone whose name starts with S; cure serious needs `cast serious`.
- Group list columns drift with three-digit hit points.
- A thief can sneak and rest at once.
- Second attack can land on a second monster when the first swing kills.

## Set aside

- Telnet listener with GMCP (set aside 2026-12-11).
