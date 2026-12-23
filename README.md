# boxlang-mud

A classic text MUD in the DikuMUD tradition, written in [BoxLang](https://boxlang.io)
on [BoxExpress](https://github.com/robertz/boxlang-express). You play it in a
browser: a page with the story, a map and buttons talks to the server
over a websocket. Every button sends a line that can also be typed.

You can create a character, learn the ropes in the village of Stagbridge,
with a smith, an outfitter, a temple that sells potions and an undertown
down its well (levels 1 to 3), and in Hollin Vale (levels 1 to 4), the
farms off the south road where people still live and the mill has a hob
in it. Talk to other players, fight, loot, level up, and then try your
luck in the Greywood beyond the south gate, in the
Barrows beyond that (levels 5 to 8), and in the Drowned Fen south of the
Barrows' black tarn (levels 9 to 12, with a locked crypt at the end of
it). North of the village the river took the bridge: the Broken Bridge
(levels 3 to 6) is the near bank, a ferry rope, and the scavengers
breaking up what is left on the far side. Past them the Stag Road
(levels 6 to 9) runs through outlaw country to Harrowdown (levels 10 to
13), a hill village whose people are still standing on the green, and
on up to the Stagshorn (levels 14 to 17), the mountain hold that sent
the flood down, with a locked hall at the top of it. A door in its weir
house leads out over the lake to Overwater, a small safe city on stilts
that lost its water to that flood, with a vault, a job board and an
outfitter; above it stand the Glass Heights (levels 17 to 20), a mountain
where somebody is making a mirror that looks back. From the ferry
landing the Stag Water (levels 5 to 8) follows the river to Kingsmouth, a
city with a market, shops, a vault, a job board and people to talk to,
where every street is safe; past its sea-gate lies a silted harbour
(levels 14 to 17), and whoever has shut the sluice can open it again.
Under the city, by a hatch in the Bell Buoy, is the Undercrown (levels 8
to 12): drains, a thieves' market, a mint that should have stopped, and
a locked door beneath the throne. East of the village is the road the reeve closed: the Tithe Fields (levels 3 to 6), farms
whose people all got up and walked the same way; the Smoulder (levels 6
to 9), a wood the charcoal burners keep full of smoke; the Grey Strand
(levels 10 to 13), where the farmers are raking salt, and where a stair
in Kingsmouth's sea wall comes out among the rock pools; and the Crown
Light (levels 16 to 19), the lighthouse they were looking at, with a
hard fight behind a locked door at the top. West, behind a locked door in
the temple, is the road the dead are carried along: the Lych Way (levels
12 to 14), where they are walking back; Vesper (levels 14 to 16), a town
where it is always evening and the dead pay a toll; the Long Dusk (levels
16 to 18), the plain where they wait; and the Threshold (levels 18 to
20), the last house there is, with a fight at the end of it that takes a
group. The sexton in the Drowned Fen has the key.

Between the roads lie the wilds, where more comes at you and now and
then something worth wearing drops. The first is the High Moor (levels
12 to 15), above the Barrows: its two doors onto the road west take the
same key. The gentlest is the Chalk Downs (levels 2 to 5), between Hollin
Vale, the Tithe Fields and the Smoulder, where only the foxes on the
burnt side come at you. The Windward Hills (levels 7 to 10) lie between
the Stag Road's toll house and the back of Kingsmouth's sail-loft, and
half of what lives there attacks. The largest is the Wildwood (levels 15
to 18), from behind Harrowdown's shearing shed to a door in Vesper's
wall that takes the lych key, with a charcoal-burner's hut in the middle
of it. Quit, and you come back where you left off.

## Requirements

- BoxLang 1.19 or later
- BoxExpress 0.2.34 or later, and the `bx-mysql` module
- MySQL 8
- [CommandBox](https://www.ortussolutions.com/products/commandbox) (`box`), to install TestBox and modules

## Setup

Install the modules into the project (BoxLang finds them relative to the
directory it is started from):

```bash
box install boxlang-express --local
install-bx-module bx-mysql --local
git clone --depth 1 --branch v0.6.0 https://github.com/robertz/bx-monitor.git boxlang_modules/bx-monitor
box install
```

Create the database. The tables are created by migrations the first time
the server starts.

```sql
CREATE DATABASE boxlang_mud;
```

Copy `.env.example` to `.env` and fill in the database settings:

| Setting | Default | |
|---|---|---|
| `MUD_ENV` | `production` | `development` shows error details |
| `MUD_PORT` | `4000` | HTTP and websocket port |
| `MUD_TELNET_PORT` | `0` | Port for telnet and MUD clients; `0` for none. See [Telnet](#telnet) |
| `MUD_RELOAD_ON_CHANGE` | `false` | `true` restarts the server when a `.bx` or `.bxs` file is saved; for development only |
| `MUD_TRUST_PROXY` | `0` | How many reverse proxies are in front; `1` behind one. See [Limits by address](#limits-by-address) |
| `MUD_MAX_CONNECTS_PER_MINUTE` | `20` | Connections one address may open a minute; `0` for no limit |
| `MUD_MAX_CONNECTIONS` | `5` | Connections one address may hold open; `0` for no limit |
| `MUD_MAX_FAILED_LOGINS` | `5` | Wrong passwords from one address in 10 minutes; `0` for no limit |
| `MUD_MAX_FAILED_LOGINS_PER_CHARACTER` | `10` | Wrong passwords for one character in 10 minutes, from any address; `0` for no limit |
| `MUD_MAX_NEW_CHARACTERS` | `3` | Characters one address may create an hour; `0` for no limit |
| `MUD_DB_HOST` | `127.0.0.1` | |
| `MUD_DB_PORT` | `3306` | |
| `MUD_DB_NAME` | `boxlang_mud` | |
| `MUD_DB_USER` | `root` | For anything but local play, a user with rights on this database only |
| `MUD_DB_PASSWORD` | | |

## Run

```bash
./start.sh
```

Then open http://localhost:4000. Stopping the server (Ctrl-C or `SIGTERM`)
saves every player before it closes their connections.

The server does not terminate TLS. Put it behind a reverse proxy for
anything but local play; the client switches to `wss:` on its own.

### Telnet

Set `MUD_TELNET_PORT` (4001, say) and the same game can be played with
`telnet localhost 4001` or a MUD client such as Mudlet, by the same
characters and beside players on the page. A client that tells the
server how wide it is gets its text broken between words, and one that
speaks GMCP gets the data under [Wire protocol](#wire-protocol).

**Telnet is not encrypted**: anyone on the way can read what is typed,
passwords included. The limits by address hold here too, counted by the
address that connects, since telnet has no header for a proxy to name
the real one. Behind a proxy or a container port that hides addresses,
all telnet players would share one set of limits.

In production nothing listens for telnet. A Cloudflare tunnel's public
hostname carries only web traffic, so it would need a port published
from the container and open to the internet.

### Limits by address

One address can open only so many connections a minute, hold only so
many open, get only so many passwords wrong, and create only so many
characters. Past the first the socket is refused with a 429; past the
others the player is told why and disconnected. A character that has
lost its link does not count as a connection. The counts are kept in
memory, so a restart clears them.

Wrong passwords are also counted by character, from any address: ten in
10 minutes (`MUD_MAX_FAILED_LOGINS_PER_CHARACTER`) shut that character
to new logins until the window passes, even with the right password.
Someone else can therefore lock you out for a while, but not put you
out of the game if you are already playing.

**Behind a reverse proxy, set `MUD_TRUST_PROXY=1`** (the number of
proxies in front) and have the proxy send `X-Forwarded-For`. Without
it every player appears to come from the proxy's address and they
share one set of limits: the sixth player could not connect. Leave it
at `0` when nothing is in front, or a client could claim any address.
With a proxy in front, let only the proxy reach the game's port: a
client that connects to it directly can still claim any address.

An IPv6 address is counted by its network (the first 64 bits), since a
client is usually given a whole network to pick addresses from.

## Playing

| Command | |
|---|---|
| `north` `east` `south` `west` `up` `down` | Move. `n`, `e`, `s`, `w`, `u`, `d` work too. |
| `look`, `look at <thing>` | Look at the room, or at someone or something in it, something you have, something for sale, or a door. |
| `say <text>` or `'<text>` | Talk to the room. |
| `emote <what you do>` or `:<what you do>` (`me`) | Show the room what you do: `emote waves` is seen as "Bob waves." `wave`, `nod`, `smile` and a dozen more work on their own. |
| `tell <player> <text>` (`t`) | Talk to one player, wherever they are. |
| `reply <text>` (`rep`) | Answer whoever last told you something. |
| `gossip <text>` (`gos`, `shout`) | Talk to everyone in the game. Say, emotes, tells, gossip and group talk each have a colour. |
| `who` | See who is online, with their titles and renown. |
| `help`, `help <word>` | List the commands, or read about one. |
| `alias <name> <text>`, `alias`, `unalias <name>` | Your own short words for things you type often, saved with your character. |
| `save` | Save your character. |
| `kill <target>` or `hit <target>` | Attack a monster in the room, by any word of its name. |
| `consider <target>` (`con`) | Judge a monster against your level before you fight it. |
| `flee` | Run from a fight. It works three times in four, and avoids rooms with aggressive monsters when it can. |
| `get <item>`, `get all` | Pick something up. `get <item> corpse` and `get all corpse` loot a corpse; `loot` empties every corpse here. `get all <thing>` takes all of a kind. |
| `drop <item>`, `drop 3 <things>`, `drop all`, `drop all <thing>` | Put something down. What nobody picks up is gone in half an hour. |
| `inventory` (`i`) | What you are carrying and your gold. You can carry 20 different things, and up to 20 of one kind count as one. |
| `equipment` (`eq`) | What you are wearing and wielding. |
| `wield <item>` | Fight with a weapon you are carrying. |
| `wear <item>`, `hold <item>`, `wear all` | Put on a piece of armour, take something in your off hand, or put on whatever fits. You can wear one necklace, and a ring on each hand. |
| `remove <item>`, `remove all` | Take off something you are using. |
| `look in corpse` | See what a corpse holds. |
| `score` (`sc`) | Your level, hit points, armour class, damage, experience, renown and gold. |
| `list`, `buy <item>`, `buy 5 <things>` | In a shop: see what is for sale, with its price and its damage or armour, and buy one or several. |
| `compare <item>`, `compare <item> with <item>` | Set something for sale here, or something you carry, beside what you are using, or beside another thing. |
| `sell <item>`, `sell 3 <things>`, `sell all <thing>`, `sell loot`, `value <item>` | In a shop: sell something you carry for half its worth, so many or all of a kind, or every trophy at once, or ask what it would fetch. `sell loot` leaves gear and potions, and keeps what an unfinished quest asks for. |
| `talk [someone]`, `accept` | With someone who has work for you (`look` says who): hear the quest, take it, and come back to be paid. Some people only talk. |
| `quests` | The quests and the job you have taken, wherever you are, by the area and name of whoever gave each one. |
| `vault`, `deposit <item>`, `deposit 100 gold`, `withdraw <item>` | With the vault-keeper in Kingsmouth, or the knot-wife in Overwater, who share one vault: see what you have left there, leave things or gold, and take them back. Forty places, up to 20 of a kind in each. |
| `jobs`, `jobs new` | With the clerk in Kingsmouth's Guildhall or the crier in Overwater's moot house: take a job near your level, be paid for it, or change it. The board sends nobody past a locked door unless they carry a key that will not break in it. One is paid a day, counted from midnight UTC. Anywhere else, see how far along it is. |
| `pet <animal>` | Pet a tame animal. |
| `skills` | The skills of your class, and the level each is learned at. |
| `cleave` | Warrior, in a fight, once taught: a blow at everything fighting you. |
| `battle cry` | Warrior, in a fight, once taught: you and your group in the room hit more easily and harder for thirty seconds, once a minute. |
| `envenom` | Thief, out of a fight, once taught: poison your weapon; the next blow to land leaves it in the monster. |
| `vanish` | Thief, in a fight, once taught: leave it without fail, sneaking, once every two minutes. |
| `kick`, `bash`, `rescue <player>` | Warrior, in a fight: an extra attack, knock your opponent down for two rounds, or take the monsters off a group member. |
| `cast <spell> [target]` | Mage or cleric: cast a spell. The name may be shortened and needs no quotes. |
| `spells`, `affects` | The spells of your class with their level and cost; what is at work on you, and on the monster you are fighting. The web page shows the same beside your hit points and mana. |
| `backstab <target>`, `circle`, `gouge`, `sneak` | Thief: open a fight with a dagger in the back, stab again mid-fight, blind your opponent, or move unseen. |
| `train`, `train <ability>`, `train forget <ability>` | With the master of your class's guild: see what a lesson would improve, spend one, or take one back. Anywhere else, hear where your guild is. |
| `quaff <potion>` | Drink a potion you carry: red for hit points, blue for mana. Takes as long as a spell. |
| `open`, `close`, `unlock`, `lock <door>` | Work a door, named by its direction or by what it is. Locked doors need their key. |
| `rest`, `stand` | Sit down to mend twice as fast, and get up again. |
| `travel`, `travel <place>` | At a waystone: see the others you have walked to and the fares, or go to one. Anywhere else, hear which you have found. |
| `deaths` | How often you have died, and to what, worst first. Only you see it. `score` gives the total. |
| `home`, `home set` | Hear where you wake after dying, or, at a waystone, make it there. It is the temple until you choose. |
| `recall` | Go home at once by the chip of waystone everyone carries, once every half hour of play. Not in a fight, and it takes you alone. |
| `wake` | At level 20, where a boss has just been killed: wake its harder form. Anywhere else, list the woken and which you have beaten. |
| `marks`, `marks <thing>`, `marks perk <perk>` | At level 20 a job board pays a guild mark with each job. With the archivist in Kingsmouth's archive: see what marks buy, buy a ring or a title, or give back a perk of renown to choose again. Anywhere else, count them. |
| `map` (`m`) | Draw the visited rooms around you, up to three rooms away. |
| `follow <player>`, `group [player]`, `gtell <text>` (`gt`) | Walk after another player; as leader, take a follower into your group or list it; talk to the group. |
| `renown`, `renown <perk>`, `renown forget <perk>` | At level 20: see your rank and the perks, choose one, or give one up for 500 gold. |
| `title`, `title <word>`, `title none` | See the titles quests have earned you, wear one, or go without. |
| `describe <text>`, `describe`, `describe clear` | Write what others see when they look at you, up to 500 characters; see it; or take it away. |
| `quit` | Leave. Must be typed in full. Not while fighting. |

Fights follow DikuMUD rules: each side rolls a d20 against the other's
armour class every two seconds, and damage is dice: `1d4` bare-handed,
or your weapon's. Each piece of armour lowers your armour class from 10.
A dead monster leaves a corpse with its loot, which crumbles after three
minutes.

A new character starts with a plain weapon in hand, 15 gold and a line
pointing to the outfitter: a dagger for a thief, a cleaver for a
warrior, a walking stick for a mage or cleric.

A new character chooses a class, for good. A warrior gains 1d6+6 hit
points and 1d2 mana a level and may use anything that is not another class's own; a thief gains 1d6+4
and 1d4, and may not use shields or heavy gear (a pot lid is nobody's
idea of a shield, and anyone may hold one). Each skill has a level:
kick 1, bash 3, second attack 6 and rescue 9 for a warrior; backstab 1,
sneak 1, circle 3, dodge 7 and gouge 9 for a thief. Second attack and dodge need no
typing: one round in five a warrior swings twice, and a thief avoids
fifteen blows in a hundred that would have landed, or forty when two or more
monsters are fighting them. After a skill other than sneak your next command waits (eight
seconds for circle, six for kick or a failed bash, four for backstab,
which does one more times the dagger's damage from a thief who is sneaking,
two for a bash that works), and runs when the wait is over; up to five commands
are kept. `look` and `get` never wait. Rescue turns every monster attacking a group member on the
warrior and costs two seconds. Gouge, when it lands, makes each of a
monster's next four blows go wide three times in four; it costs two
seconds, and the monster then guards its eyes for four rounds. At level 11 the old
campaigner in the Leaning Stag sets a quest that teaches one more
ability: cleave for a warrior (a blow at everything fighting them, when there
are two or more, then four seconds' wait), riposte for a thief (a free
blow after every dodge and a third of the blows that miss), frostbite for a mage and smite for a cleric.
At level 14 his second quest teaches battle cry, vanish, mirror image or
sanctuary. At level 17 his last teaches last stand (a blow that should kill a
warrior leaves 1 hit point, and six seconds in which nothing can finish
them), envenom, disintegrate or deathward. A last stand or a broken
deathward cheats death once; neither works again for ten minutes.
An aggressive monster attacks whoever walks into its room at
once, unless they sneak past it. It gets one look at a sneaking thief, with
one chance in four of seeing them; if it misses, they stay hidden from it until
one of them leaves the room or the thief attacks or sits down to rest.
Characters made before
there were classes are warriors.

At levels 5, 10, 15 and 20 a character earns a lesson, to spend with the
master of their class's guild. Lessons cost 100, 350, 900 and 1800 gold,
and each improves one ability they already know. Taking a lesson back is
free once and 500 gold after that, and one taken back need not be paid for
again. The guilds are the Drill Yard (warriors) and the Reading Room
(mages), either side of the North Gate, the Chapter Room (clerics), north
of the Temple, and the Dry Cistern (thieves), west of the Old Cistern under
the village. Each class has six abilities to choose from and four lessons.

Each class has gear only it can use, in four steps from a beginner's to the
last areas': a weapon, something for the body and something for the off hand.
The guild's master sells the first and third steps, and monsters drop the
second and fourth. Warriors have swords, plate and spiked shields, and
thieves daggers, leathers and charms, both easier to hit with. Mages have
staves, robes and books, for spell damage, and clerics maces, vestments and
holy symbols, for healing. Some of the books, robes and symbols also make
every spell cost 1 mana less.
`score` adds up what your gear gives.

A warrior may improve kick (every four seconds), bash (a miss costs three
seconds), second attack (30 rounds in a hundred), cleave (3 easier to hit),
battle cry (forty-five seconds) and last stand (ten seconds, and again
after five minutes). A mage may improve magic missile (3 mana), armor (3
better), fireball (9 mana), stone skin (half as much again), frostbite
(four blows) and mirror image (four images). A cleric may improve cure
light (6 mana), bless (2 better), cure serious (13 mana), cure all (1d8
more each), sanctuary (thirty seconds) and deathward (half the hit points).
A thief may improve sneak (unseen nine times in ten),
circle (three times the dagger's damage), dodge (25 blows in a hundred, or
50 in a crowd), gouge (five blows), riposte (three misses in five) and
vanish (once a minute).

A mage starts with 16 hit points and 24 mana and gains 1d4+2 and 1d6+3
a level; a cleric starts with 18 and 20 and gains 1d6+3 and 1d4+3
(warriors and thieves start with 20 and 10). A mage wears no shield or
heavy gear; a cleric may, but not a warrior's weapons. Spells: magic
missile 1, armor 2, lightning bolt 5, fireball 7 (every monster in
the room) and stone skin 9 (takes damage in the mage's place, as much
as the mage's level and five more) for a mage; cure light 1, bless 2,
word of recall 4, cure serious 6 and cure all 9 (a cure light for
every hurt member of the group in the room) for a cleric. The level 11
spells are frostbite, 2d8 plus the level and the next two blows the
monster lands halved, and smite, 2d6 plus half the level. The level 14 spells
are mirror image, three images that each take one whole blow (not castable in a fight; it and
stone skin end each other), and sanctuary, which halves every blow on one
player for twenty seconds, once a minute. The level 17 spells are
disintegrate, 6d8 plus the level, and deathward, which for five minutes
turns a killing blow into a quarter of the hit points. A spell always works, costs mana,
and costs four seconds like a skill. Armor, bless, stone skin and mirror image last five minutes,
run down only while the character is in the game, and are saved with it.

Out of a fight, hit points and mana come back a tenth at a time every
half minute. In a safe room (the village inn and temple, the
woodcutter's hut in the Greywood, the pedlar's camp in the Barrows,
the fowler's hut and the abbey's warming-house in the Drowned Fen, the green and the farm kitchen in
Hollin Vale, and one room in each area on the
north and east roads but the first, and in each on the road west, the lock-keeper's cottage on the Stag Water,
the charcoal-burner's hut in the Wildwood,
every street of Kingsmouth and Overwater, the sea stair between Kingsmouth and the Grey Strand, the tosher's nook beneath the
one and the climbers' hut above the other)
they come back twice as fast, nothing can be attacked, and aggressive
monsters neither attack nor wander in.
Some monsters roam a few rooms from where they live. `rest` speeds it
up (a fifth, or a third in a safe room) until you `stand`, walk or
fight; the first blow against someone resting always lands.

Players can travel and fight together. `follow <player>` walks you after
them; the one followed is the leader and takes followers into the group
with `group <player>` (`group` alone lists it, `gtell` talks to it). A
kill's experience and gold are split among everyone who fought and
their group-mates in the room (one who only stood by must be within
three levels of the best who fought), and a monster with several
players on it picks one to hit each round. None of this is saved.

Kills earn experience, shared as above. A
monster below your level is worth a tenth less for each level, and
nothing at ten below. Level 2 takes 100, level 3 takes 300, and so on
up to level 20. Each level improves your aim and adds hit points and
mana. Dying costs a tenth of what you have earned within your current
level.

Level 20 is the last. Experience past it fills ranks of renown, 2000 for
the first and 500 more for each after it, without end. Every other rank
up to the tenth brings a perk of the player's choosing, from the list in
`engine/Renown.bx`. A rank is worked out from experience and is never
lost: dying costs a tenth of the way to the next.

A character of level 20 can also wake the bosses. Kill one, type `wake`
where it fell, and a harder form of it gets up: level 20 whatever it was,
with a trick of its own. There are 21, from the Rat King to the Prior,
and `wake` anywhere else lists them, easiest first. Each is meant for one
character to beat about half the time in the gear of those below it, and
two comfortably. A win leaves a piece of gear made for the winner's
class, better than anything sold or dropped: across the 21, three rising
sets of weapon, body, off hand, neck and two rings, and a last weapon,
body and off hand. The piece cannot be sold and falls to dust if dropped,
and the same boss gives it again only to someone who no longer has it. A
character may win against one woken boss a day; a lost fight does not
count. Helpers of level 20 who have not won that day take a piece too; anyone else in the fight takes nothing from it, not gold or experience.

At level 20 a job board also pays a guild mark with each job. The
archivist in Kingsmouth takes them (`marks`) for a ring, for titles, and
for a perk of renown given back to be chosen again without the gold.

Some monsters carry gold, and most of what monsters drop can be sold to
the smith in the village, who also sells arms and armour, or to the
outfitter, who sells cheap armour for a new character. The acolyte in
the temple sells potions. Dying costs
no gold.
You cannot walk out of a fight, only `flee`. Dying sends you to the
temple with 1 hp; hp and mp come back slowly when you are not fighting,
and monsters return a few minutes after they are killed.

Commands can be shortened to any prefix; the first match in the verb table
wins, so `l` is `look` and `sa` is `say`.

Plainer English works too: `pick up the silver ring`, `go north`,
`attack the second rat`, `loot it`. A thing can be named by several
words, by its place (`second rat` or `2.rat`), or as `it`, meaning the
last thing you named. These other ways of saying a command are listed in
`help/phrases.json` and at the foot of each command's help.

If your connection drops, your character stands where it was for a
minute, or until the fight it is in is over, and can still be hurt. Log
in again and you are back in it.

The web client reconnects by itself. At login it is given a token, which
it keeps for as long as the tab is open, and which gets the character
back without the password for half an hour after the connection is lost
and twelve hours after the password was typed. Quitting, changing the
password, being booted or logging in somewhere else ends it. Tokens are
kept in memory, so after a restart everyone types a password again.

Each connection that closes is logged with who it was, how long it was
open and why: `idle timeout (1006)` is a player whose computer went to
sleep or whose network vanished, since the server gives up on a
connection that has not answered it for a minute.

### The page

Beside the story are the map, who and what is here, and tabs for your
pack, gear, quests and what has been said. A room you have been in wears a
badge for what is kept there: `!` someone with work for you, `?` someone
waiting for work you have finished, `x` where the work of a quest you
have taken is, `$` a shop, `G` your guild, `V` a
vault, `J` a job board, `W` a waystone. On the map, click a room next
to you to walk there or a door beside you to open or close it, drag to
look around, and use the wheel or the buttons to zoom; ways with no room
to click, such as up and down, are buttons on it. Under the story are
your bars, the monster you are fighting, and what you can do at this
moment. A line drains above those buttons while your next command has to
wait, and one that cannot be used again yet counts down. Where there is a
shop, a tab lists what it sells, to buy or compare. A phone has no map or
tabs: it shows the story, the bars, the exits and those buttons, and the
name of everyone and everything here, to press for what can be done with
it, or for what is for sale.

## Building and running the world

Some characters are admins. Only the command line can make one, and it
takes effect at the character's next login:

```bash
boxlang scripts/admin.bxs grant Bob
```

`revoke Bob` takes it away and `list` shows who has it. Admins have
six more commands, which do not exist for anyone else:

| Command | |
|---|---|
| `reload` | Read the area files and help file again and swap them into the running game. Typed in full. |
| `goto <room id>`, `goto <player>` | Go straight there. Room ids look like `village:square`. |
| `where` | Every character and the room it is in. |
| `stat`, `stat <monster or player>` | The insides of the room, or of something in it. |
| `boot <player>` | Save a player and close their connection. |
| `undescribe <player>` | Take away the description of a player who is in the game. |

`reload` checks everything first. A mistake in a file is reported and
the running world is left as it was. When it succeeds, monsters and
the ground are reset, fights end, and players stay where they stand, or
move to the start room if theirs is gone. What they carry is untouched.
Doors go back to how the area file has them.

In an area file an item may have a `value` in gold, a whole number;
without one no shop will buy it. An item with a value cannot also
reappear on the floor through a reset, since that would be gold for
nothing. A monster may carry `"gold": "2d6"`. One with
`"shop": { "sells": [ "cap", "greywood:jerkin" ] }` keeps a shop: it
cannot be attacked or be aggressive, a room holds only one, and
everything it sells needs a value of 2 or more. It pays half an item's
value for anything a player brings, so price what monsters drop with
that in mind.

An item with `"classes": [ "warrior", "cleric" ]` can be worn or wielded
only by those classes, and `"hit"`, `"spell"`, `"heal"` and `"mana"` on a weapon
or a piece of armour (1 to 20) make its user's blows land more easily, their
spells do more damage, their cures mend more and their spells cost less.
`"life"` and `"mind"` lend that many hit points and mana while worn, and each
point of `"rest"` brings strength back a tenth faster out of a fight.
Armour with one of these may leave out `"ac"`. The slots are `head`, `neck`,
`body`, `legs`, `feet`, `hands`, `finger` (a ring, one on each hand, never two
of a kind) and `shield`, the off hand. Jewellery gives no armour, which a
character has enough of from the rest. A weapon with `"dagger": true` can be used to
backstab or circle.

The area new characters start in may have `"kit": { "gold": 15, "gear":
{ "thief": [ "dagger" ] }, "says": "The outfitter is north." }`: the gold
every new character gets, the items for each class, worn or wielded from
the start, and a line shown once on arrival. An item in a kit cannot have
a value, and its class must be able to use it.

A monster or an item may have a `description`, which `look at` shows;
without one it shows the `long` line.

An area with `"wilds": true` is a wilds: ground between the roads to
roam and fight in. It needs only one quest and may not have a boss; its
monsters wander, mostly attack on sight and often stand two to a room,
and each kind may drop a piece of gear a few times in a hundred. Every
other rule for an area still holds.

A monster with `"pet": "Its tail thumps twice."` is tame: `pet` shows
that text to whoever pets it, and does nothing else. It cannot also be
aggressive.

A monster with `"talks": [ "Fresh eels!" ]` is someone to talk to: `talk`
gives one of the lines, unless they have a quest or news for that player.
One with `"marks"` takes guild marks: `{ "sells": [ { "item", "price" } ],
"titles": [ { "name", "price" } ], "perk": price }`, where every price is
in marks, each item is `"bound"`, and `perk` is what it costs to give a
perk of renown back. One with `"vault": true` keeps the vault, and one with `"board": true`
keeps a job board. None of them can be fought or be aggressive, and the
last two cannot wander. The board sends players after any monster that is
aggressive, is not a boss and has at least two in the world.

`help/phrases.json` holds `moves` (words like `go` that take a
direction), `phrases` (what a player may `say` and the command it
`means`, with `*` for the words in between, as in `pick * up`) and
`hints` (what to answer to a word that is no command). A phrase must
mean a real command and cannot be a word that is already short for one.

An item of type `potion` has `"hp"` or `"mp"` (or both) as dice, which
`quaff` gives back.

A room may have `"doors": { "west": { "name": "the oak door",
"keywords": [ "door", "oak" ], "closed": true, "locked": true,
"key": "tombkey" } }`. Give a door from one side only; the room beyond
must have the exit straight back, and it shares the door. `locked`
needs `closed` and a `key`, which is an item. The room the door is
declared in is its outside, where the key is needed; from the other
side it locks and unlocks by a latch, so nobody is shut in. With
`"keeps": true` the lock keeps the key: it breaks when the door is
unlocked, as every boss's does. Doors
return to this state when monsters respawn. One that began locked and
whose key is kept does so whoever is there, and they are told it swings
shut: everyone meant to pass has the key. Any other waits until no player
is in either room.

A room may have `"after": [ { "quest": "crownlight:putitout",
"description": "..." } ]`: how it reads to a character who has finished
that quest. The last in the list that applies wins, and nobody else sees
it. Each must name the ways out, as the first description does.

A safe room may have `"waystone": true`: `travel` goes between it and any
other waystone the player has visited, for 3 gold a room of the walk, or
free to the temple and to the one the player has made their home. Players type the area's
name, so no area should have two.

A room with `"plaque": true` has a plaque to look at, which lists the ten
monsters that have killed the most players, and names no player.

A room with `"safe": true` is a safe room; a reset cannot put an
aggressive monster in one. A monster with `"wander": 2` may stray up to
two rooms from the room its reset puts it in (at most 10), one step at
a time: one chance in four every half minute while it is not fighting.
It never leaves its own area, respawn counts it at its home wherever it
has got to, and a shopkeeper cannot wander. An aggressive one enters no
safe room, nor one where two aggressive monsters already are, and while
wanderers from elsewhere make two or more in a room no aggressive monster
respawns there. `"arrives"`
and `"leaves"` give it its own words for coming and going, with a `*`
in the second for the direction.

Monsters that have died come back together, every three minutes. One with
`"boss": true` misses the first of those, so it stays away for three
minutes at least and six at most.

A monster with `"trains": "thief"` is the master of that class's guild:
`train` works with them, and they cannot be fought. It cannot be
aggressive or wander.

A monster may have a `"sweep": { "every": 2, "damage": "6d10+14", "says":
"It spins." }`: every second round of a fight, in place of its usual
blow, the room is told what it `says` and everyone there is struck at,
fighting or not, unless they are sneaking.

Besides a sweep, a monster may `mend` (`every`, `heals`, `says`: it heals
that much as well as striking), `rage` (`below`, `damage`, `says`: under
that many hit points in a hundred it strikes with these dice), `leech`
(`every`, `damage`, `says`: one blow that heals it by what it takes),
`ward` (`every`, `rounds`, `says`: for so many rounds it takes half of
every blow), `flurry` (`every`, `blows`, `says`: several blows at once)
or `daze` (`every`, `ticks`, `says`: whoever it is fighting can give no
command that takes time for that long, though they go on trading blows).

A boss may have a `"woken"` form, which a character of level 20 can wake
where the boss has been killed. It needs a `step` (its place among the
woken, easiest first, and no two the same), a `name`, `long`,
`description`, what the room is told when it `rises`, `hp`, `ac`,
`damage`, `xp`, `gold`, any tricks, and `drops`: one item for each class.
It is always level 20 and aggressive, carries nothing else, and lies down
again when nobody is left in the room. Its boss does not come back while
it is up. Its id is the boss's with `.woken` after it.

An item with `"bound": true` belongs to whoever won it: it must have no
value, and it falls to dust when dropped. What a woken boss drops must be
bound and for one class.

An area may list `"quests"`. Each has an `id`, a `name`, the `giver` (a
monster), what the giver says as the `offer` and when it is `done`, one
`goal` and a `reward`:

```json
{ "id": "rats", "name": "Rats in the well", "giver": "acolyte",
  "offer": "Go down and thin them out.", "done": "Bless you.",
  "goal": { "kill": "gutterrat", "count": 5 },
  "reward": { "xp": 60, "gold": 10, "item": "redpotion" } }
```

The goal is `kill` (a monster) or `fetch` (an item, which is handed
over), with a `count` of 1 if none is given. `"also": [ "lookout" ]` beside
`kill` lists other monsters whose deaths count too. `"level": 3` keeps a quest
from anyone lower, `"title": "the Ratcatcher"` (at most 30 characters) is
what finishing it entitles a player to be called, and `"after": "rats"` until that quest is finished.
`"news": { "village:verger": "All quiet." }` is what each person named says,
from then on, to a character who has finished the quest, when they `talk`
and there is no work to offer.
Someone with news of several quests speaks of the one with the highest level.
A quest's `after` may be someone else's quest; the giver should then have
`talks` that say what they are waiting for. A giver offers its quests in the order listed, its own area's before any
another area's file gives it, one at a time (one
already taken comes before any new offer; and another area's quest goes
first when it is for a higher level than the giver's own next one), and each character can do
each once. Whoever gives a quest cannot be attacked,
and so cannot be aggressive or wander; what is fetched cannot be
something a shop sells. A monster, item or quest of another area is
named in full (`greywood:chief`). Progress is saved by the quest's id,
so renaming a quest starts everyone on it afresh. A skill or spell in
`engine/Classes.bx` with a `quest` is taught by finishing it, so renaming
that one takes the ability away.

`help/names.json` lists names a new character may not take: `whole`
words, and words that may not appear anywhere `within` a name. Added to
those are command names, words the game reads as something else, and
anyone in the world there is only one of (a name not starting with "a"
or "an": `the Rat King` forbids Ratking). A character who already has a
name keeps it.

`reload` reads `area.json`, `help.json`, `phrases.json` and `names.json` again, and builds every room
afresh. With BoxLang's default settings (`trustedCache` off) that also
picks up a changed or new room class: BoxLang recompiles a `.bx` file
that has changed when it is next used. With `trustedCache` on, a
changed class needs a restart. The engine itself is not reloaded; when
working on it, set `MUD_RELOAD_ON_CHANGE=true` and the server restarts
whenever a `.bx` file is saved.

## Tests

```bash
boxlang run-tests.bxs              # everything
boxlang run-tests.bxs LoginSpec    # one bundle
```

The specs need MySQL and use their own `boxlang_mud_test` database, which
they create.

## How it works

- **One game thread.** Websocket callbacks only put events on a queue. A
  single thread ticks every 100 ms: it drains the queue, runs at most one
  command per player, runs timed pulses, then sends each player's output
  as one frame. Nothing else touches the world, so there are no locks.
- **The database is not live state.** Players are read at login and
  written, with what they carry, from snapshots (on `save`, quit, a lost connection, a five-minute
  autosave and shutdown), on a separate thread that reports back through
  the same queue.
- **The world is files.** Each directory under `areas/` has an `area.json`
  listing its rooms, its monsters (`mobs`), its things (`items`) and
  where both appear (`resets`). A room can name a BoxLang class in the same directory
  that extends `engine.Room` and overrides `onEnter`, `onLeave` or
  `onTick`; see `areas/village/Fountain.bx`.
- **The engine does not know what a player connects with.** It talks to
  anything with an `id`, an `address`, `send()` and `close()`:
  `WsConnection` for the page, `TelnetConnection` for telnet, which turns
  the same frames into text and GMCP on two threads of its own.

```
server.bxs      boot
services/       settings, database, migrations, player store, passwords
engine/         game loop, sessions, login, commands, combat, items, levels, world, protocol
areas/          area data and room classes
public/         the web client
migrations/     numbered SQL files
tests/          TestBox specs
```

## Wire protocol

Every websocket frame, in both directions, is a JSON array of
`{ "t": type, "d": data }`.

Server to client:

| `t` | `d` |
|---|---|
| `text` | A string with ANSI colour codes |
| `prompt` | The prompt string |
| `input` | `{ "mask": true }` to hide typing (passwords), `false` to show it |
| `Char.Vitals` | `{ "hp", "maxhp", "mp", "maxmp" }` |
| `Char.Status` | `{ "level", "xp", "tnl", "span" }`: experience still needed for the next level, and the size of the current level. At level 20 both are for the next rank of renown, and `"renown"` is the rank |
| `Room.Info` | `{ "id", "name", "area", "exits" }` |
| `Room.Map` | `{ "rooms": [ { "x", "y", "seen", "here", "name", "up", "down", "marks": [ { "kind", "text" } ] } ], "links": [ { "x", "y", "way", "fog", "door" } ], "away": [ { "x", "y", "way", "area" } ] }`: the character's level of the area, laid out around them at 0,0. An unseen room is an outline with no name. A link runs `east` or `south` from its `x`,`y`; `fog` means one end is unseen; `door` is `""`, `"open"` or `"closed"`. `away` is a way into another area. `marks` are a seen room's points of interest, most pressing first: `kind` is `ready` or `quest` (only while whoever lives there has a quest for this character to hand in or to take), `task` (what lives or lies there is still wanted by a quest the character has taken; `text` is the quest's name and what is wanted), `guild` (the character's own), `shop`, `vault`, `board`, `waystone` or `safe`, and `text` is a line to show. They go by who lives in the room, alive or not. Sent on entering the game, on every move, after a reload, when a door beside the character opens or closes, and when a mark changes. |
| `Char.Affects` | `[ { "name", "seconds", "amount", "counts", "left" } ]`: what is at work on the character. A row with `left` is shown as it is and not counted down. |
| `Session.Resume` | `{ "token", "seconds" }`: what to send back in `hello` to pick the character up again, and for how long it is good. An empty token means log in. |
| `Char.Name` | `{ "name", "class" }` |
| `Room.Here` | `[ { "kind", "name", "state", "news", "buttons" } ]`: who and what is in the room. `kind` is `person`, `monster`, `player` or `thing`; `news` is `offer` or `ready` for someone with a quest, or `""`. |
| `Char.Foe` | `{ "name", "percent", "others" }`: the monster being fought and the health it has left, with `{ "name", "percent" }` for each other monster fighting you, or `{}` |
| `Char.Items` | `{ "gold", "pack": [ { "name", "count", "about", "description", "buttons" } ], "gear": [ { "place", "name", "about", "description", "buttons" } ] }` |
| `Char.Quests` | `[ { "area", "name", "goal", "so", "count", "back" } ]`: quests in order of `area` (where to go back to) and giver, then the job in hand; `back` is who to return to |
| `Char.Actions` | `[ { "label", "line", "mana", "after" } ]`: what the character can do now without naming a target. `after` names the affect that has to wear off first, or is `""`. |
| `Room.Shop` | `{ "keeper", "goods": [ { "name", "price", "about", "description", "buttons" } ] }`: what is for sale here, or `{}` |
| `Char.Wait` | `{ "ms" }`: how long the next command has to wait, sent when a skill, spell or potion sets it |
| `Comm.Chat` | `{ "kind", "text" }`: something said, which is also sent as `text`. `kind` is `say`, `emote`, `tell`, `gossip` or `group`. |

`buttons` is a list of `{ "label", "line" }`, where `line` is the command to
send. The frames from `Char.Name` to `Room.Shop` are sent on entering the
game and then when they change, at most about three times a second.

Client to server:

| `t` | `d` |
|---|---|
| `hello` | `{ "client", "version", "supports": [ ... ] }`, sent first |
| `cmd` | One typed line |

Every frame but `text`, `prompt` and `input` is sent only to a client that lists it in
`supports`. A frame from the client may be at most 4096 bytes.

Over telnet the same data goes as GMCP (option 201), one message to a
frame, under the same names: `Char.Vitals {"hp":20,...}`. The client asks
with `Core.Supports.Set`, `Add` and `Remove`; `Char` covers all of Char's
and `Char.Vitals` only that one. `Session.Resume` is not offered: logging
in again picks up a character that lost its link. `Core.Ping` is answered,
a prompt ends with `IAC GA`, and the width comes from NAWS.

## Not built yet

Scrolls, monsters that cast, and editing the world from inside the game.
