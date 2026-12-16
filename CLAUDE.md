# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

A DikuMUD-style text MUD in BoxLang on BoxExpress, backed by MySQL and played in the browser over a websocket. `README.md` is the reference for setup, settings, player commands, the area file format and the wire protocol; read the relevant section before changing any of those, and update it with the change.

## Commands

```bash
./start.sh                             # run the server on MUD_PORT (4000)
boxlang run-tests.bxs                  # every spec, about 2 minutes
boxlang run-tests.bxs LoginSpec        # one bundle from tests/specs/
boxlang scripts/admin.bxs grant Bob    # also: revoke Bob, list
```

- Run everything from the project root: BoxLang finds modules, `.boxlang.json` and `.env` relative to the current directory.
- The test runner needs MySQL. Specs create and use `boxlang_mud_test`, never the game's database.
- There is no build or lint step.
- Do not edit engine, area or help files while the full suite is running; specs read them from disk.
- In the game, an admin's `reload` re-reads area and help files. Engine changes need a restart, or `MUD_RELOAD_ON_CHANGE=true`.

## Architecture

**Boot.** `services/Bootstrap.bx` is the composition root. It loads settings, runs migrations, loads the world, and builds the `Game` and the BoxExpress app.

**One game thread.** `engine/Game.bx` ticks every 100 ms: drain the event queue, run at most one command per player, run timed pulses, flush output. Only this thread may touch the world, sessions or characters, so there are no locks. Any other thread, including websocket callbacks, may only call `game.enqueue()`. Never block in a tick: database work, password hashing and file loading run on other executors, and their callbacks return through the queue. Durations are counted in ticks (10 a second; a combat round is 20), not clock time.

**A typed line** goes through `Game.playLine`: `Aliases` expands the player's own words, `Phrases` rewrites plain English using `help/phrases.json`, `CommandParser` finds the verb, and `Commands.run` dispatches it. While logging in, lines go to `Login` instead. The parser takes the first verb in table order that the typed word is a prefix of, so **add new verbs at the end of `defaultVerbs()`**, or existing abbreviations change meaning. A new command needs an entry in that table, a case in `Commands.run`, a page in `help/help.json` and a row in the README table.

**Subsystems.** `Combat`, `Items`, `Spells`, `Skills`, `Quests`, `Shops`, `Groups`, `Doors` and `Levels` are instances owned by `Game` and reached through its getters (`game.getCombat()`). `Commands`, `Looks`, `Gear`, `Targets`, `Classes`, `Login`, `Aliases` and `Admin` are static helpers that take `game` and `sess`. Use `Targets` to match what a player typed to a thing. All randomness goes through `Dice`, so specs can script it.

**Output.** `sess.send()` buffers text and `sess.sendData()` buffers structured frames; both go out as one frame at the end of the tick. `engine/Panels.bx` builds what the page shows beside the story; every few ticks `Game.tellPanels` sends the ones that changed. A button carries the line it sends, built with `Targets::handle`, so the client holds no rules: a new thing to click is added there, not in `public/`. The engine knows a connection only by `id`, `address`, `send()` and `close()`.

**Persistence.** The database is not live state. `PlayerStore` reads a character at login and writes snapshots later. Schema changes are new numbered files in `migrations/`, applied at startup. A failed file is not rolled back, and statements are split on semicolons that end a line.

**World.** `engine/World.bx` loads and validates every `areas/*/area.json`, and refuses to start on a mistake. Ids are global as `area:id`; an id without a prefix means the same area. Room ids, item ids and quest ids are saved with characters, so renaming one needs a migration (see `010_rename_fen_rooms.sql`). Abilities taught by quests name the quest in `engine/Classes.bx`.

## Specs

Most specs drive a real `Game` by hand through `tests/helpers/MudHarness.bx`, which uses fake connections, an in-memory store and the small areas in `tests/fixtures/areas/good`. With the harness in `h`, `h.create( "c1", "Bob" )` makes a character, `h.type( conn, "look" )` sends a line and ticks, and `h.mud` is the `Game`. Combat, regen, respawn and wander pulses are off unless the spec sets them. Queue dice with `h.rolls.push( ... )`; when none are queued each die gives 10, or its top face if smaller.

To edit fixture areas in a spec, use `TempAreas::copy()` and clean up with `TempAreas::remove()`. Never call `directoryDelete` on a path that might be empty: `directoryDelete( "", true )` wipes the current directory and follows the symlinks in `boxlang_modules/`.

## Writing areas

The area specs enforce rules that loading does not:

- A room's description names every way out, and no direction that is not one, including "up" and "down".
- A room's description never mentions a monster, which may be dead.
- Rooms lie on one grid: every exit has its reverse, and no two rooms share a place.
- Item keywords must not clash with, or be a prefix of, those of other things a player may carry.
- Shops do not sell what monsters drop.
- Every area has at least three quests, one of them for its boss, and some quest opens at every level from 1 to 19.
- A new area is named in the README.

Quest text is printed as `<giver> says, "..."`, so write it as speech. Monster strengths are pinned in the road specs because they were settled by simulation; do not change them casually.

## BoxLang traps

- Never name a variable after a scope (`url`, `form`, `session`, `request`). A session is `sess`.
- Inside a closure, `arguments` is the closure's own. Copy what you need to a local first (`var game = arguments.game`).
- A variable cannot share a name with an import, whatever the case (`var combat` after `import engine.Combat`). The file does not compile, and a spec run then ends with a stack trace and no totals.
- An unqualified call can resolve to a built-in function instead of a class's own method of the same name.
- Regex strings have no backslash escapes to double: write `"\s"`, not `"\\s"`.
- Use `char( 10 )`, not `chr( 10 )`.
- `==` on strings ignores case; the code uses `compare( a, b ) == 0` where case matters.
- The code relies on `bx-compat-cfml` (a NULL column reads as `""`), which is installed globally in development and by the Dockerfile in production.
- SQL here is MySQL.

## Conventions

- Tabs, and spaces inside parentheses. Comments explain why, in plain sentences.
- Work on a branch and merge to `main` with `--no-ff`.
- `docs/roadmap.md` lists what is next and known gaps; update it when you finish or find something. `docs/superpowers/` holds design notes and is gitignored.

## Production

`production/deploy.sh` runs from a separate deployment folder, not from this checkout. It deploys what is on GitHub's `main`: builds the image, runs the specs in it, dumps the database, then replaces the container, which disconnects every player. Any new top-level directory the game needs must be added to the `Dockerfile`'s `COPY` lines. Deploy only when asked.
