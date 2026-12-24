# Melongeddon: Setup and Player Guide

Melongeddon is a single-player tower defense game that runs in the browser. Melons, corn and pumpkins march down the library carpet; you build cannons on the floor beside it and keep them from reaching the far end.

This guide has two parts:

- **[Part 1: Setting it up](#part-1-setting-it-up)**: play it online, install it (Windows app or browser app), run it on your own computer, build it, and publish your own copy.
- **[Part 2: How to play](#part-2-how-to-play)**: the screens, controls, keepers, towers, upgrades, enemies, nights, and strategy.

---

# Part 1: Setting it up

## Option A: Play online (no setup)

If GitHub Pages is switched on for this repo, the game is playable at:

**https://jorthalion.github.io/melongeddon_v1/**

It works in any modern browser on desktop or phone. Your progress (unlocks, best waves, last setup, settings) is saved in that browser. If a night saved on your phone can't be resumed after an update, the title screen says why; your keepers, rooms and achievements are not affected.

> Repo owner: Pages has to be switched on once. In the repo, open **Settings → Pages** and set **Source** to **GitHub Actions**. Then open the **Actions** tab and re-run **Deploy to GitHub Pages** (or push any commit). From then on, every push to `master` rebuilds and republishes the game automatically.

## Option B: Install it

There are two ways to install Melongeddon so it opens like any other app, in its own window, offline.

### Windows app (installer)

1. Open the repo's **[Releases](https://github.com/Jorthalion/melongeddon_v1/releases)** page and download **`Melongeddon-Setup-<version>.exe`** from the latest release (about 110 MB).
2. Run it. Windows may show **"Windows protected your PC"**, because the installer isn't code-signed (signing costs money). Click **More info → Run anyway**.
3. Choose where to install it, and it adds a Start-menu shortcut and a desktop shortcut.

In the app, **F11** toggles fullscreen and the Title screen has a **Quit** button. Closing the window during a night asks before throwing the run away.

To uninstall: **Settings → Apps → Installed apps → Melongeddon → Uninstall**.

> The desktop app keeps its own saves, separate from any browser. Unlocks earned in the browser don't carry over, and vice versa.

> No release yet? The repo owner makes one by pushing a version tag (see [Making a release](#making-a-release)), or you can [build the installer yourself](#building-the-windows-installer).

### Browser app (any device)

The online version can be installed straight from the browser:

| Device | How |
|---|---|
| **Chrome or Edge** (Windows, macOS, Linux, ChromeOS) | Open the game, then click **Install app** on the Title screen, or the install icon at the right end of the address bar |
| **Android** (Chrome) | Open the game, tap **Install app** on the Title screen, or **⋮ → Add to Home screen** |
| **iPhone / iPad** (Safari) | Open the game, tap **Share → Add to Home Screen** |

After the first visit it works with no internet connection, and it updates itself whenever you're online.

## Option C: Run it on your own computer

### 1. Install the tools

You need two free programs:

| Tool | Version | Get it |
|---|---|---|
| **Node.js** | 24 or newer | [nodejs.org](https://nodejs.org) (choose the LTS download) |
| **Git** | any recent | [git-scm.com](https://git-scm.com/downloads) |

On Windows you can install both from a terminal instead:

```powershell
winget install OpenJS.NodeJS.LTS
winget install Git.Git
```

On macOS with Homebrew: `brew install node git`.

Close and reopen your terminal afterwards, then check they work:

```bash
node --version   # should print v24.x or higher
git --version
```

> **Why Node 24?** The game itself only needs a recent Node, but the tests and the balance simulator run TypeScript files directly, which needs Node 23.6 or newer. The GitHub and Netlify builds use Node 24.

### 2. Download the project

```bash
git clone https://github.com/Jorthalion/melongeddon_v1.git
cd melongeddon_v1
```

No Git? On the repo page, click **Code → Download ZIP**, unzip it, and open a terminal in that folder.

### 3. Install the project's packages

```bash
npm install
```

This downloads React, Vite, Tailwind and TypeScript into a `node_modules` folder (about a minute the first time).

### 4. Start the game

```bash
npm run dev
```

Open **http://localhost:5173** in your browser. The page reloads by itself when you change any source file. Press `Ctrl+C` in the terminal to stop it.

## Other commands

| Command | What it does |
|---|---|
| `npm run dev` | Runs the game locally at http://localhost:5173, with live reload |
| `npm run build` | Type-checks, then builds the finished game into `dist/` |
| `npm run preview` | Serves the `dist/` build locally (http://localhost:4173) to check it before publishing |
| `npm test` | Runs the engine tests (about 10 seconds) |
| `npm run typecheck` | Type-checks without building |
| `npm run sim` | Balance simulator: bots play thousands of runs and write `sim-results/report.md` (several minutes; add `-- --seeds 10` for steadier numbers) |
| `npm run package` | Builds, then zips the game into `release/melongeddon-web.zip` for itch.io |
| `npm run app` | Builds, then opens the game as a desktop app (Electron) |
| `npm run installer` | Builds the Windows installer into `release/installer/` (Windows only) |
| `npm run icons` | Redraws the app icons from the melon shapes (needs Python with Pillow) |

## Building the Windows installer

On Windows, after `npm install`:

```bash
npm run installer
```

This builds the game, packages it with Electron, and writes **`release/installer/Melongeddon-Setup-<version>.exe`**. The first run downloads the Electron runtime and the installer tools, which takes a few minutes; later builds are quicker. The version number comes from `version` in `package.json`.

To check the packaged app starts, without opening a window:

```powershell
$env:MELONGEDDON_SMOKE = "1"; .\release\installer\win-unpacked\Melongeddon.exe
```

It prints one line ending in `"ok":true` when the Title screen loaded.

The app's code is in `electron/` (`main.cjs` opens the window; `preload.cjs` gives the page its Quit button), and the installer settings are under `"build"` in `package.json`. Icons come from `build/icon.ico` and `public/icons/`.

## Making a release

The workflow in `.github/workflows/release.yml` builds the installer on GitHub's Windows machines, smoke-tests it, and publishes it as a GitHub Release:

```bash
git tag v0.2.0
git push origin v0.2.0
```

The tag becomes the installer's version. A few minutes later the release appears on the repo's **Releases** page with `Melongeddon-Setup-0.2.0.exe` attached. To get an installer without publishing a release, open **Actions → Build Windows installer → Run workflow**, and download it from the run's **Artifacts**.

## Publishing your own copy

The build uses relative paths, so the `dist/` folder runs from any web address or folder.

- **GitHub Pages** (free): fork or push the repo to your own GitHub account, then set **Settings → Pages → Source** to **GitHub Actions**. The workflow in `.github/workflows/pages.yml` tests, builds and deploys on every push to `main` or `master`. Your copy appears at `https://<your-name>.github.io/<repo-name>/`.
- **Netlify** (free): connect the repo at [app.netlify.com](https://app.netlify.com) (the settings come from `netlify.toml`), or run `npm run build` and drag the `dist/` folder onto [app.netlify.com/drop](https://app.netlify.com/drop).
- **itch.io**: run `npm run package` and follow [itch/ITCH.md](itch/ITCH.md), which has the page settings, description, tags, cover and screenshots ready to paste.

Optional: once you know your final address, change `og:image` in `index.html` to an absolute URL so links shared on social media show the poster.

## Troubleshooting

| Problem | Fix |
|---|---|
| `npm` or `node` is "not recognized" | Node isn't installed, or the terminal was open before you installed it. Reopen the terminal. |
| Windows PowerShell says "running scripts is disabled" | Run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` once, or use `npm.cmd run dev` instead of `npm run dev`. |
| `npm test` or `npm run sim` fails with a syntax error about types | Your Node is older than 23.6. Install Node 24. |
| `npm install` warns about `allow-scripts` | Harmless. Newer npm versions ask before running packages' install scripts; the game runs, tests and builds without approving any. |
| Port 5173 is already in use | Vite picks the next free port and prints it (for example 5174). Open that address instead. |
| A blank page after deploying | Make sure you deployed the contents of `dist/` (from `npm run build`), not the project folder. |
| GitHub Pages workflow fails at "deploy" | Pages isn't switched on yet: **Settings → Pages → Source: GitHub Actions**, then re-run the workflow. |
| `npm run installer` fails with `!include: could not open file` | The project folder's path is too long for the installer tool (Windows' old 260-character limit). Move the project somewhere short, like `C:\melongeddon`, or map a drive letter to it first: `subst M: "C:\long\path\to\melongeddon_v1"`, then `cd M:\` and run the command there (`subst M: /D` removes it). |
| Windows says "Windows protected your PC" when installing | The installer isn't code-signed. Click **More info → Run anyway**. |
| No **Install app** button on the Title screen | Your browser doesn't offer installs (Firefox, Safari on desktop, or an embedded browser), or the game is already installed. On iPhone use **Share → Add to Home Screen**. The button never shows in the desktop app. |
| The installed browser app shows an old version | Open it while online and reload once; the new version is used the next time it starts. |
| You want to reset your progress | Browser: clear the site data for the game's address. Desktop app: delete `%APPDATA%\Melongeddon`. Unlocks, best waves, saved setup and settings are all stored there. |

---

# Part 2: How to play

## The goal

Fruit walk the **carpet** from the entrance on the left to the door at the far end. Each fruit that gets through costs you a **stack** (Karl, the boss, costs 3). Lose all your stacks and the night is over.

Build cannons on the open **floor** beside the carpet: never on the carpet itself, and never on a **bookshelf** (the shelves are part of the room). Every fruit you pop pays **seeds**; spend them on more cannons, fittings and upgrades. Survive all **21 waves** of Midnight, or all **15** of the Overflow or the Siege, to win.

## Getting started

1. **Title screen.**
   - Hover a button (or move to it with the arrow keys) and a card beside the menu says what it does.
   - **Start** (first visit) or **Continue** plays right away with your last setup. The line under it shows what that setup is.
   - **New night** opens Setup, where you pick everything yourself.
   - **How to play** is a quick reference inside the game.
   - **Settings** has sound, music, game speed, reduce motion, "Show tips again" and **Developer mode** (see below). The menus, the night, the last wave, and the win and loss screens each have their own music; turn it off here, or turn off all sound with the speaker button.
   - **Install app** appears when your browser can install the game; **Quit** appears in the desktop app.
2. **Setup (New night)** has two pages.
   - **Who holds the stacks?** Eight faces (keys `1`–`8`). Tap one to see that keeper's one line (the thing you'll feel on wave one) and every tower only they can build, with its cost (the signature first; locked ones show a padlock and the Grand Catalogue room that opens them). Keepers whose room isn't restored yet are grey, with a padlock and the room that opens them; tapping one opens the Grand Catalogue at that room. Under the faces, **N fragments, Grand Catalogue** opens the Catalogue right there. The **Lv** badge is their level (see [Keepers](#keepers)). Press **Next: the night** (`Enter`).
   - **The night**, with your keeper's face in the corner (tap it, or press `Esc`, to change keeper):
     - **Night**: Midnight (night one), The Overflow (night two), The Siege (night three; open once you've won the Overflow), Endless or Acquisitions (draft your towers as you go).
     - **Room**: the map. More unlock as you play. On the Overflow, you choose **late slips** instead (see [Late slips](#late-slips)). The Siege is always in the Courtyard.
     - **Difficulty**: Story, Normal, Melongeddon or Overdue.
     - **Bookmark**: one small perk you've earned (see [Bookmarks](#bookmarks)).
     - **Perks**: only once the keeper has reached level 2: their perk choices, one per row (see [Keeper levels and perks](#keeper-levels-and-perks)).

   Then press **Begin** (`Enter`).
3. **Intro.** A picture of the room, exactly as you will play it. Press **To the carpet** (or **Cover the chute** on the Overflow).
4. **Between waves.** Build cannons, then press **Start wave**.
5. **During a wave.** Keep building if you can afford it. When the wave is cleared you may get a story card or an upgrade pick, then it's back to building.

**Your first night is Mynxi's tutorial.** The first time you press **Start**, Mynxi (the head librarian) talks you through a night on the Stacks. It's made very easy: the fruit are much softer and slower, and you start with extra seeds and stacks. She covers:

- the carpet, your stacks and your seeds;
- building a Damage cannon, then a Control or Support tower;
- the build tabs, her own Card Catalogue (R) and the trick cannons (T);
- starting the wave, game speed and pausing;
- picking an upgrade card;
- the back room (your first upgrade is free) and selling.

Press **Next** when she's just talking. When she asks you to do something, the wave waits until you've done it. After the lessons, **New night** opens on the title screen, and she stays for the rest of the night to point out leaks, Karl, when you can afford her Card Catalogue, and when your seeds are piling up unspent.

Played before? Press **Skip** on her box, or **Skip the guide** on the title screen. If you already had progress from an older version, the tutorial is skipped for you. Play it again any time with **Tutorial** on the title screen.

After the guide, the next waves show short tips. They never sit on the board: on a computer they go in a line under the **Coming up** bar (tap **more** for the whole tip), in the right-hand column on a wide screen, and above the build bar on a phone. On a phone turned on its side, the build bar becomes a column on the left, with the tips at its top, so the board keeps its height. Bring them back any time with **Settings → Show tips again**.

## The screen

- **Header (top):** seeds, stacks, absurdity, game speed (− and +), pause, the menu button (☰), and sound.
- **Board (middle):** the carpet, your cannons and the fruit. Tap the floor to build; tap a cannon to select it.
- **Coming up (a strip over the board):** between waves, what the next wave brings; during a wave, what's still to come.
  - **Chips:** one per group of identical enemies, in the order they walk in: its picture, how many (×6), and small badges for its marks (boss, shell, husk, damp, fast, split, raw, pit, gall, tank, seeds, ↩ chute, drop, box, room, mini). Bosses have a gold crown. Hover or tap a chip for the enemy card: what it is, its health, and what beats it.
  - **Threat pips (1–5):** how hard the wave is against tonight's other waves (Endless: the next ten), from its enemies' health and speed, with an arrow when it's tougher (↑) or a breather (↓) after the last.
  - **Warnings:** up to three on the bar (all of them in a phone's list), each with its own picture, how many, and what beats it: bosses, husks, shells, damp, stone pits, Box Cats, tanks, paratroopers, gall riders, split, raw and fast fruit (corn and geese). Then Up the chute or Borrowers, and short notes for what happens mid-wave (split pumpkins cracking, Parcels dropping corn).
  - **"Your towers don't answer…":** between waves, a gentle line when nothing you've built answers something in the wave (husks and no splash or fire, shells and no Peeler, and so on). It uses the same list as the enemy card's "Beaten by".
  - **Settings › Coming up bar** turns it off.
- **When a night is lost:** the card says which wave ended it, how many stacks it cost, what got through, and whether armour was a factor. If one thing clearly beat you and nothing you had answers it, it suggests one thing to try. If the reasons are mixed, it doesn't guess. If you had no towers, it says so.
- **Footer (bottom):**
  - **Start wave** (between waves) or the wave progress bar (during a wave).
  - **Build tabs:** Damage, Control, Support, your Keeper tab and Trick.
  - **Build bar:** after you build, the same cannon stays picked, so each tap on the floor builds another until you pick something else or run out of seeds; tap a built cannon to open it. Up to five cannons with their damage (and, on wider screens, seconds between shots) and price, so you can compare before you build. Towers that never deal damage say "No damage". Hover a card for its full numbers. On the Keeper tab the box beside the cards shows the picked tower's full numbers too. Pick one, then tap the floor.
  - **Inspector** (when a cannon is selected): its type, stats, its kind's upgrades, **Upgrades** (opens the back room on its kind; once the kind has every upgrade, it says **Fully upgraded** with a **See upgrades** button instead) and **Sell**. Below the stats, **Tonight** shows what it has done this night: damage dealt, fruit popped, and its share of all your damage. A cannon gets credit for its own puddles, fire patches and burrowing worms too. The count starts again each night.
  - **Log line:** what just happened.

## Controls

| Action | Mouse / touch | Keyboard |
|---|---|---|
| Build | Pick a cannon in the build bar, tap the floor | `1`–`5` pick a cannon, then click; or the arrow keys pick a tile and `Enter` builds there (on a tower, it opens it) |
| Switch build tab | Tap the tab | `Q` Damage · `W` Control · `E` Support · `R` Keeper · `T` Trick · `Y` Heavy |
| Select a cannon | Tap it (tap again to deselect) | `Esc` deselects |
| Sell | **Sell** in the inspector (refunds 70% of what you spent on it) | `S` |
| Change what a cannon aims at | **‹ ›** beside "Aims:" in the inspector | `A` (with it selected) |
| Upgrade a kind of cannon (between waves) | The **Back room** (a tab on the right; on a phone, the button beside Start wave), or **Upgrades** in the inspector | `B`, then `1`–`9` |
| Start the next wave | **Start wave** | `Space` |
| Pause | Pause button in the header | `P`, or `Space` during a wave |
| Objection! (the Legal Elf, during a wave) | Gavel button next to Pause | `O` |
| Pause menu | ☰ button | `Esc` (when nothing is selected) |
| Game speed | − / + in the header (0.5×, 1×, 2×, 3×) | `-` / `+` |
| Pick a card choice | Tap it | `1`–`3` (`1`–`4` on Dr. Samodovol's shelves, which hold the Doctor's pick; `1`–`5` with Second Opinion) |
| Press a card's main button | Tap it | `Enter` |
| Checkout card (everything shaping this run) | Library-card button in the header | `C` (`C` or `Esc` closes it) |
| Sound on/off | Speaker button | `M` |

The **pause menu** has **Resume**, **Settings**, **Restart night** and **Leave to title** (both of the last two ask first). On a phone, the system **Back** gesture steps back one screen instead of leaving the game, and opens the pause menu during a night.

## Keepers

Mynxi, Vaelithra and Sir Michael are open from the start. The others open with a [Grand Catalogue](#grand-catalogue) room: the **Legal Elf** with The Mezzanine, **Ooze Clues** with Rare Books, **Dr. Samodovol** with The Archive, **Quackarot** with The Great Hall, and **Asser Mälkki** with The Reading Room.

Each keeper changes your start and has a **signature tower** that only they can build. It's on the **Keeper** tab (`R`), and you can have one on the board at a time. Every keeper but Asser has more keeper towers on the same tab (the Legal Elf has three), and you can have one of each:

- **Mynxi's Reserve Desk** (30 seeds). Locked at first: **restore The Archive** in the Grand Catalogue to open it. It has no shot, and it must be built right beside the carpet. After every wave you survive it banks 8 seeds (the gold tag above it shows how much). Sell it to collect the bank plus the usual refund, or win the night and it pays out on its own. But if a **melon walks past the desk** (comes within about a tile of it), the melon eats the whole bank. Corn and pumpkins leave it alone. Put it beside the last stretch of carpet, behind your cannons, where few melons ever get to. On the Overflow, remember that fruit come up the chute at the door end, so that stretch isn't safe there.
- **Vaelithra's later towers open during the night.** A **fully upgraded tower** is one whose kind has every back-room upgrade bought tonight (kinds with none, and the Copycat, don't count). With **2** of them on the board **Unstoppered** opens, with **4** **the Underlings**, with **6** **the Nexus Spire**. Once open, a tower stays open for the night, even if you sell towers; the next night starts locked again. A locked card shows the count ("2/4 upgraded").
  - **R&D Cauldron, Nightmare:** its potion on a **sleeping**, poisoned fruit sets every poison stack off at once at **1.5×**, once per sleep, and the fruit stays asleep.
  - **Unstoppered, Deep sleep and Fumes:** a fruit that falls asleep in one of her puddles (the Cauldron's or Unstoppered's) sleeps **50% longer**, and a drowsy fruit standing in one takes a **doze hit every second**.
  - **The Underlings** (120): hooded interns throw a light sleeping draught every 3 s at the **drowsiest** fruit in reach (most doze hits, then longest drowsy, then furthest along). A **sleeping** fruit they hit has a **report filed**: it takes **30% more** from her towers for 4 s.
  - **The Nexus Spire** (220): every **15 s** (12 with Overtime) the lights go out and **every drowsy fruit on the board falls asleep** at once (bosses for 0.3 s). Husks, Express Corn on a belt and fruit still resting are left alone. No damage of its own.
  - **Her towers' back-room upgrades**, four each (15, 20, 25 and 30 seeds):
    - **R&D Cauldron:** Virulent (poison stacks to 5), Bigger batch (puddles 25% wider), Night terrors (Nightmare at 2× instead of 1.5×), Shared nightmare (Nightmare gives half its poison stacks, rounded up, to every fruit within a tile).
    - **Unstoppered:** Fast drip, Broad bowl and Thick mix (the Still's), and Heavy fumes (every fruit in one of her puddles gets drowsy, even if nothing has hit it; husks don't).
    - **The Underlings:** Longer commute, Coffee run, Double shift (two interns throw at once, at the two drowsiest fruit), Permanent record (a report lasts until the fruit is popped, 8 s on bosses).
    - **The Nexus Spire:** Overtime (every 12 s), Deep hours (Lights Out's sleep lasts 1.5 s, bosses 0.45; with Deep sleep the longer counts), Mandatory meeting (the wide awake come out of Lights Out drowsy), Closing time (if it puts 8 or more to sleep, the next comes 4 s sooner).
- **Vaelithra's Unstoppered** (110 seeds). Opens on her ladder (above). It's a tipped flask that never shoots. It drips a slow puddle under the fruit in reach, and takes up only its own tile. Selling it pays a flat 35.
- **The Legal Elf's Foot of the Law** (85 seeds): see the table above.
- **The Legal Elf's Honeyed Heel** (75 seeds). A big bare foot dipped in honey. Every few seconds it steps onto the carpet just ahead of the fruit and leaves a **sticky footprint** that lasts 7 seconds (up to three at once). It doesn't slow anything. Anything walking through gets honey on it (a little amber drip on top, and a "sticky" float) and **takes 25% more damage from everything for 4 seconds**, husks included. It does no damage of its own, so put it where your hardest hitters are aiming. Stomp a sticky fruit and it's stuck fast (below).

**The Legal Elf's court: honey, stomp, sentence.** His three towers work as one case:

- **Evidence:** the Honeyed Heel makes a fruit sticky.
- **Arrest:** when the Foot of the Law lands on a **sticky** fruit, it's **stuck fast**: stopped **twice as long** (2.2 s; Karl 0.8 s), with a "stuck fast" float and amber drips off the foot. The honey **spreads** to every fruit under the foot. A plain fruit it stops just says "blocked".
- **Sentence:** the Scales take **20%** of the health of a fruit that's **stopped** (stomped, or standing still for any reason) or **sticky**, instead of 12% (Karl 7% instead of 4%), with a "guilty" float, and a kill from that weighing pays **double the fee** (10). On Strong, between two fruit within 10% health of each other, the Scales weigh the one in court.
- **Billable Steps:** every fruit the Foot stomps pays **1 seed**, up to **3 a stomp** (husks and Karl count).

**Objection!** Once a wave, during the wave, the Legal Elf can press **Objection!** (the gavel button next to Pause, or `O`). Every fruit on the **last three tiles before the door** (measured along its carpet) is **overruled**: thrown **3 tiles back** down the carpet (never past where it came in) and made sticky. Karl and the other bosses are only pushed back **1 tile**, and sticky too. **The fine print** ("Nothing I say is legal advice."): an overruled fruit walks **10% faster for 3 seconds**. It comes back at the start of every wave. With nothing near the door it does nothing and isn't spent ("No grounds for objection."); the button is grey when it's spent or has nothing to hit, and its hover says why. Overruled fruit are sticky, so a Foot of the Law near the door sticks them fast and the Scales pass sentence.
- **Ooze Clues' Copycat** (free, one at a time, and it goes down once a wave: sold, it can't be rebuilt until the wave is over; it sells for nothing). On its own it does nothing. Put it on the floor **right beside** (not on a corner of) a shared tower and it becomes a copy of that tower, back-room upgrades and all:
  - A **Melon, Mortar, Still, Fire or Freeze** copy is **one step harder**: a Melon copy reaches farther, a Mortar copy splashes wider, a Still copy drips a broader puddle sooner, a Fire copy's patch burns longer, a Freeze copy holds longer. It never hits harder than the original.
  - A **Seed Spitter, Shelf Ballista, Long Reader, Shush Bell, Fly Hive, Ink Well, Peeler or Bookworm** copy, or a copy of any **trick cannon** (Boomerang Bookend, Orrery, Paper Plane, Serpent Quill, Rolling Globe), is exact.
  - A **heavy cannon** (Printing Press, Pipe Organ, Brass Telescope) copy hits for **75%** of the original, with the same reach and pace.
  - It never copies a keeper tower (Ooze's own or anyone else's), another Copycat, or a helper (Reading Lamp, Compost Heap).

  If two towers it can copy touch it, it copies the newer one, and a thin gold line shows which. Sell that one and it switches to the other, or goes blank. A fitting you buy later for that kind reaches the copy at the start of the next wave. Its kills count as the Copycat's.

Perks that name a keeper's signature tower ("The Scales take 18%") don't affect the Foot.

| Keeper | Starts with | Perk | Signature tower |
|---|---|---|---|
| **Mynxi**, Head librarian | 12 stacks, 150 seeds | Her first tower of the night costs 40, whatever it is (only the first: sell it and build again, and that costs the full price); her cannons reach farther | **Card Catalogue** (90): long reach; every shot chains into two more fruit. Also **Reserve Desk** (30): see below |
| **Vaelithra**, Potions division | 11 stacks, 120 seeds | Her shots make fruit **drowsy** (see [Slows](#slows-ice-drowsy-daze-and-puddles)). **New kinds cost more, the back room costs less:** the first tower of each kind she places in a night costs 20 seeds more (the second is the normal price, and selling the first doesn't bring the extra back), and her back-room upgrades cost 25, then 15 more per upgrade that kind has (her own four towers: 15, then 5 more) | **R&D Cauldron** (85, so 105 the first time): a potion puddle that slows and poisons. Also **Unstoppered** (110, so 130 the first time): see below |
| **Sir Michael**, Dragon Knight | 11 stacks, 145 seeds, no cannon | Ordinary shots, and he builds big. On the intro, with the board in view, he chooses his **armour** for the night: **Azure Plate** (+3 stacks, 10 fewer seeds), **Dragonscale Mail** (his Hoard starts with 60 and saves 25%, but 2 fewer stacks), **Emberforged Armour** (from level 3: Great towers and the Roost hit 20% harder and leave blue fire, but merging costs 25% more) or **Wyrmrider Harness** (from level 5: the Roost starts as a Whelp, but In the Zone stops at +10%). **The Dragon's Hoard**: a fifth of every seed he spends on ordinary towers and the back room is saved, and pays first for his big things. **Great towers**: tap a tower with another of the same kind right beside it and press **Make Great**: they merge into one Great tower across both tiles, with two and a half times the damage and a quarter more reach. **In the Zone**: every wave he clears without losing a stack, his Great towers, Gate and Roost hit 5% harder, up to 20%. Losing a stack resets it | **Dragonfire Trebuchet** (110): a huge, slow splash that knocks non-boss fruit back one tile (more with Heavier Pumpkins). Also **The Dragon Gate** (300, the Hoard pays first): a gatehouse with a dragon's-head arch, built right beside the carpet. Every few seconds it slams a portcullis on the carpet next to it: nothing gets past for 3 seconds (Karl for 1; husks too), and its crossbows shoot everything held there. And **The Dragon's Roost** (200, the Hoard pays first): a nest with an egg that grows with every wave it stands through: a **Whelp** after 2 (short blue breath), a **Drake** after 5 (a longer burst), and a **Great Dragon** after 9 that strikes the biggest crowd anywhere on the board for 500, shoves everything but Karl back a tile and sets the carpet burning. Between waves, **Feed** it (50) once to grow it a wave faster |
| **Legal Elf**, Legal advisor | 12 stacks, 150 seeds | **Objection!** once a wave: what's on the last three tiles before the door is thrown back and made sticky (see below). His towers work as a court case, and his feet earn seeds | **Scales of Justice** (95): hits the heaviest fruit in reach for a share of its health; kills pay a fee; more from a fruit that's stopped or sticky, and double the fee. Also **Foot of the Law** (85): a giant foot stamps the busiest stretch of carpet in reach every few seconds, for a little damage and a short stop on everything under it, husks included; a sticky fruit stays stopped twice as long; each fruit it stomps pays 1 seed (3 a stomp at most). And **Honeyed Heel** (75): sticky footprints; anything sticky takes 25% more damage, husks included |
| **Ooze Clues**, Astral adventurer | 13 stacks, 140 seeds | The first fruit that leaks each wave is absorbed | **Mimic Chest (Memec)** (100): swallows a nearby fruit whole every few seconds; Karl only loses a big bite. Also **The Copycat** (free): see below |
| **Dr. Samodovol**, The Scholar | 12 stacks, 150 seeds | **The Doctor's pick.** Each shelf shows four cards: the usual three, plus one more marked "Doctor's pick", a real upgrade from further along the shelves (one you'd normally see later) | **History Lectern** (35): no shot, and it helps no cannon. After each wave it looks at how far the fruit got: if any got three-quarters of the way along the carpet (or leaked), the kind that got furthest walks 25% slower next wave, and the Doctor says so ("The corn got furthest. They will be slower."). If none did: "Nothing got far. I have nothing to add." **Two waves after you build it, it publishes**: from then on it notes the furthest kind every wave, however far it got, and **every kind it has ever noted walks 10% slower for the rest of the night** (last wave's kind still gets the full 25%). Also **The Study** (90) and **Archaeological Dig** (60): see below |
| **Quackarot**, Duck of Destiny | 12 stacks, 150 seeds | A duck with spiky anime-hero hair and a lot to say. While his turret stands, its **power-up aura** makes every other tower within three tiles of it fire 15% faster and hit 10% harder (a soft golden flame under each one; the panel says "powered up"). **Training arc:** the speed-up grows by 1% for every wave cleared that night, up to 30%. **Power level:** every kill while a Quack-Liber stands fills a meter (**Power 0/30** by your stacks). When it's full, the turret's next shot is a **FULL POWER!** blast on everything within one and a half times its reach, for 15% of each fruit's full health (Karl and the other bosses 5%) | **Quack-Liber** (95): a two-barrel backpack turret. It charges up and fires glowing orange-gold **ki blasts** that burst over a small area and daze everything they hit for a moment. Each blast also takes **2% of its target's full health** (Karl 1%), so it keeps up with the tough late fruit. Like other cannons it aims at the fruit furthest along unless you change it (see **Targeting**). Also **Anti-Geese Protocol** (60). Every fruit within about two and a half tiles is thrown three tiles back down the carpet (Karl only takes a knock). Tap it to choose **Auto** (goes off by itself when four fruit crowd in, or one gets near the door) or **Manual** (only when you press **Engage**). Then it **recharges for 20 seconds** and can go off again. Also **The Post** (70) and **Instant Quackmission** (50): see below |
| **Asser Mälkki**, Author-Knight | 20 stacks, 100 seeds | **Built to take hits.** Every stack he loses pays 4 seeds (**Material**), and every stack he is missing makes all his towers hit 2% harder, up to +30% (**Sisu**, shown next to his stacks) | **Lion Blade** (90): a sword in a stone that sweeps every fruit right beside it at once. When he loses a stack it swings at once and harder. After each wave it stood through, it puts 2 stacks back |

## Developer mode

For trying everything without earning it first. Open **Settings** (on the title screen or in the pause menu) and press **Developer mode**. The game reloads with:

- every map, bookmark and keeper perk unlocked, and every keeper at level 10 (so every trick cannon is open);
- a blue **DEV** badge next to the game's name;
- a **Dev: +500 seeds** button in the pause menu during a night.

Nothing you do in developer mode counts: wins, best waves, lifetime stats and keeper XP are not saved. Press **Developer mode** again to switch it off; the game reloads with your real progress exactly as it was. A night played in developer mode stays a developer night: on a phone, its **Resume** button only comes back with developer mode on. Your last setup is kept, so if it uses a map you haven't unlocked yet, the game falls back to the Stacks and says so.

## Keeper levels and perks

Every keeper has their own level, from 1 to 10, saved between runs. A keeper earns XP only when you play them:

- **XP for every wave cleared**, in any night, including Endless. Later waves pay more: on Normal, Midnight's wave 1 pays 1 XP and its wave 21 pays 19, so the 21 waves add up to 210 (10 a wave on average). The Overflow and the Siege (15 waves) go from 1 to 19 too, 150 in all. In Endless each wave pays what the same wave of Midnight does, and every wave after the 21st pays 19.
- **+50 XP for winning** Midnight or the Overflow.
- Difficulty scales both: Story ×0.5, Normal ×1, Melongeddon ×1.5, Overdue ×2.
- On the Overflow, [late slips](#late-slips) add more on top.

A Normal Midnight win is worth 260 XP (210 for the waves, 50 for the win). Level 2 takes 100 XP, and each level after costs 30 more than the last, so level 10 (1,980 XP in total) takes roughly 10–20 nights. The end-of-night card shows the XP you earned and your progress.

At levels **2, 4, 6, 8 and 10** a new row of two perks opens on the setup screen. One perk per row is active (the first is picked for you when the row opens). You can swap any open row before any night; perks can't be changed mid-run, and a level reached during a night applies from the next one.

**Mynxi**

| Level | Option A | Option B |
|---|---|---|
| 2 | **Petty Cash**: Start with 30 more seeds. | **Late Returns**: Every kill pays 1 more seed. |
| 4 | **Cross-Reference**: The Card Catalogue chains to one more fruit. | **Long Desk**: The Card Catalogue reaches 20% farther. |
| 6 | **Quiet, Please**: All your cannons hit 8% harder. | **Overdue Notices**: +10 seeds after every wave. |
| 8 | **Card Index**: The Card Catalogue hits 30% harder. | **Reserved Shelf**: The Card Catalogue costs 30 seeds less. (It doesn't stack with her 40-seed first tower.) |
| 10 | **Second Catalogue**: You can build two Card Catalogues. | **Dewey's Decree**: Catalogue chains lose no damage. |

**Vaelithra**

| Level | Option A | Option B |
|---|---|---|
| 2 | **Pocket Money**: Start with 30 more seeds. | **Spare Flask**: Start with two more stacks. |
| 4 | **Slow Simmer**: Cauldron puddles last 50% longer. | **Wide Pot**: Cauldron puddles are 30% wider. |
| 6 | **Cold Hands**: Drowsy lasts 60% longer. | **Potent**: All your cannons hit 8% harder. |
| 8 | **Reduction**: The Cauldron hits 40% harder, puddles too. | **Quick Stir**: The Cauldron fires 25% faster. |
| 10 | **Second Cauldron**: You can build two R&D Cauldrons. | **Philosopher's Tip**: +15 seeds after every wave. |

**Sir Michael**

| Level | Option A | Option B |
|---|---|---|
| 2 | **War Chest**: Start with 20 more seeds. | **Squire**: Start with one more stack. |
| 4 | **Heavier Pumpkins**: Trebuchet knockback is 50% stronger. | **Wide Splat**: Trebuchet splash is 25% wider. |
| 6 | **Patrol Pay**: +6 seeds after every wave. | **Steady Arm**: All your cannons hit 5% harder. |
| 8 | **Siege Crew**: The Trebuchet fires 20% faster. | **Requisition**: The Trebuchet costs 30 seeds less. |
| 10 | **Second Trebuchet**: You can build two Dragonfire Trebuchets. | **Dragon's Tithe**: Every kill pays 1 more seed. |

**Legal Elf**

| Level | Option A | Option B |
|---|---|---|
| 2 | **Signing Bonus**: Start with 30 more seeds. | **Indemnity**: Start with two more stacks. |
| 4 | **Sustained**: Two Objections a wave instead of one. | **Heavy Footed**: The Foot of the Law lands 30% wider. |
| 6 | **Prompt Drop**: Every fifth wave, an extra upgrade pick. One of its cards is always unhinged: much stronger, with a drawback in the fine print. | **Sticky Situation**: The Honeyed Heel keeps 4 prints down at once, and they last 10 s. |
| 8 | **Precedent**: The Scales take 18% of health instead of 12%, and 26% instead of 20% in court. | **Contempt of Court**: Every fruit the Foot of the Law stomps is honeyed too. |
| 10 | **Class Action**: All your cannons hit 12% harder. | **Second Foot**: You can build two Foot of the Law. |

**Prompt Drop's unhinged cards** (only the Legal Elf with Prompt Drop ever sees them; each shelf has two ordinary cards and one unhinged one, marked "unhinged"):

| Card | Boost | Fine print |
|---|---|---|
| **Unhinged Cyberpop** | Every tower hits 40% harder | They stop listening to their aim and shoot whatever's in reach |
| **Billable in Advance** | +60 seeds now | Every kill pays 2 seeds less for the rest of the night |
| **Malpractice Insurance** | +3 stacks | The back room costs 25% more for the rest of the night |
| **Pro Bono** | Every wave cleared puts a stack back | The Scales work for free (no fees) |

Saves keep perks by row and side, so a save from before the rework simply has the new perk in the same place.

**Ooze Clues**

| Level | Option A | Option B |
|---|---|---|
| 2 | **Shiny Finds**: Start with 30 more seeds. | **Thick Skin**: Start with two more stacks. |
| 4 | **Gelatinous**: Absorbs two leaks each wave instead of one. | **Astral Sight**: All your cannons reach 10% farther. |
| 6 | **Snack Budget**: Memec finds 4 more seeds in every meal. | **Treasure Sense**: Every kill pays 1 more seed. |
| 8 | **Big Appetite**: Memec eats 25% faster. | **Long Tongue**: Memec reaches 35% farther. |
| 10 | **Second Mimic**: You can build two Mimic Chests. | **Bottomless**: Absorbs one more leak each wave. |

**Dr. Samodovol**

His Keeper tab has three towers: the History Lectern, the Study and the Archaeological Dig (one of each at a time). None of them shoots.

- **The Study** (90). A writing desk with a green lamp. After each wave it studies **one tower within two and a half tiles**: the one that did the **most damage that wave** (the nearest on a tie). That tower gets a **Study mark**: **+12% damage and +6% reach**. A tower holds **three marks at most**, and the Study gives **one mark a wave**, so it's worth building early, among the cannons you'll keep. Marks show as small gold dots under the tower and in its panel ("Studied 2/3"). They stay when the Study is sold, and go when the tower is. It doesn't mark helpers, other towers with no damage, or the Copycat.
- **Archaeological Dig** (60). A roped-off pit; it **can't be built beside the carpet**. Every **third wave** after you build it, it digs up a **find** (a gold "!" over it). Tap the Dig and choose: **+2 stacks** (up to your most), **+40 seeds**, or a **Study mark** on your best tower tonight (the most damage, with room for a mark; no Study needed). A find waits until you choose it.

| Level | Option A | Option B |
|---|---|---|
| 2 | **Footnote**: The Doctor's pick always comes from the last shelf: the strongest cards. | **Annotated**: Taking the Doctor's pick also pays 20 seeds. |
| 4 | **Cited Edition**: The kind the Lectern noted last wave is 30% slower instead of 25%. | **Midpoint**: The Lectern speaks if a fruit got halfway along the carpet. |
| 6 | **Carried Note**: The Lectern's slow lasts one extra wave. | **Second Opinion**: His shelves show two Doctor's picks. |
| 8 | **Lecture Notes**: The Lectern costs 25 seeds less. | **Close Reading**: Each Doctor's pick he takes makes his cannons fire 4% faster that night (up to three). |
| 10 | **Second Lectern**: You can build two History Lecterns. | (no second choice) |

His perks bend the Doctor's pick and the Lectern. None of them add damage, reach or starting seeds and stacks.

**Quackarot**

His Keeper tab has four towers: the Quack-Liber, the Anti-Geese Protocol, The Post and Instant Quackmission (one of each at a time).

- **The Post** (70). One bad take, and everything on the straight gets ratioed. It must stand on a tile **beside a straight stretch of carpet** (a "straight" runs from one corner to the next). It watches that straight; the orange wash shows which one, with an arrow at the corner where it goes off. When the **front fruit reaches that corner** with **at least one more fruit still on the straight**, every fruit on the straight takes **one big hit** (a speech-bubble shockwave runs down it), 28 damage (44 with Heavy Caliber). It is tuned off the plain cannon shot, so the Melon cannon's own boosts don't change it. It's a direct hit, so a shell takes it and cracks, and a pit takes it in full. One fruit alone, or Karl alone, sets nothing off. After it goes off it waits until fewer than two fruit are left on the straight before it arms again, so a long line gets one blast. Fruit that have already turned the corner are safe. On a tile beside two straights it takes the one further along; **Other straight** in its panel swaps between waves. On the Overflow, chute fruit set it off at the corner they're walking towards.
- **Instant Quackmission** (50). Two feathers to the forehead. It does no damage. Every 4 seconds the fruit **furthest along** in its reach (a melon cannon's) **blinks** (a bright flash and a twinkle over it) and walks **back the way it came for 2.5 seconds**; everything else keeps walking. Husks are steered too, and Karl only turns for 0.6 seconds. A fruit it has just turned can't be turned again for 4 seconds, so nothing is held forever. At the start of the carpet (or the chute's end) a driven fruit just waits. **Rewind combo:** while a fruit walks back it takes **25% more damage** from everything.

| Level | Option A | Option B |
|---|---|---|
| 2 | **Bean Bag**: Start with 30 more seeds. | **Plot Armour**: Start with two more stacks. |
| 4 | **Big Aura**: The Quack-Liber's power-up aura reaches 30% farther. | **Bigger Blasts**: Ki blasts burst 25% wider. |
| 6 | **Quack-hameha**: After each Quack-Liber kill, a charged beam flashes and its aura flares: the towers around it fire 20% faster again for 2 s. | **Ground Pound**: Every fourth ki blast leaves a cracked crater on the carpet for 3 s. Fruit in it crawl. |
| 8 | **Blinded by the Light**: Fruit a ki blast hits take 25% more damage from everything for 2 s. | **Over Nine Thousand Quacks**: Once a night, the first time you drop to 6 stacks or fewer, he goes golden: every tower fires 50% faster for 10 s of fighting, carried over a wave break if it ends first (a golden flash, "POWER LEVEL: ABSURD", and a GOLDEN badge by your stacks). |
| 10 | **Tag Team**: You can build two Quack-Libers. The line between them crackles with energy: fruit crossing it walk 30% slower. | **Focused Ki**: The aura is 25% instead of 15%. |

**Asser Mälkki**

A Finnish fantasy author dropped into a medieval world, knighted for his size and his patience. He takes the hits, writes them down, and gets harder to stop.

- **Material:** every stack he loses pays **4 seeds**. A Karl leak costs 3 stacks, so it pays 12. Borrowers take seeds, not stacks, so they don't feed Material.
- **Sisu:** all his towers hit **2% harder for every stack he is missing**, up to 15 missing stacks (+30%). It's based on what he's missing right now, so **healing lowers it** again: Karl's +2 on a kill, and the Lion Blade's mending. Borrowers don't feed it either.
- **Lion Blade** (90): a great sword in a stone. Each swing hits **every fruit within about a tile and a half**, all for the same damage, so it only works right beside the carpet. No projectile, no slow, no knockback.
  - **Rally:** when he loses a stack, every Lion Blade swings at once and **50% harder**. If nothing is in reach, the rally waits for the next swing. Two leaks before the swing are still one rally.
  - **Mend:** after each wave a blade stood through, it puts **2 stacks back** (never above his maximum). A blade built during that wave doesn't count until the next one.
  - **Back room:** Whetstone (+25% damage), Field Dressing (3 stacks back instead of 2), Battle Scar (a rally swing is +100%).

| Level | Option A | Option B |
|---|---|---|
| 2 | **Thick Skin**: Start with three more stacks. | **Royalty Advance**: Start with 25 more seeds. |
| 4 | **Whetted Edge**: The Lion Blade hits 25% harder. | **Long Arms**: The Lion Blade reaches 20% farther. |
| 6 | **Bitter Ink**: Every lost stack pays 6 seeds instead of 4. | **Hard Lessons**: Sisu counts up to 19 missing stacks instead of 15. |
| 8 | **Second Wind**: Once a night, the first time he drops to 5 stacks or fewer, he gets 5 back. | **Field Notes**: The Lion Blade costs 25 seeds less. |
| 10 | **Second Blade**: You can build two Lion Blades. | **Saga**: Sisu is 3% a missing stack instead of 2%. |

## Towers

### Build tabs

| Tab | Towers |
|---|---|
| **Damage** (`Q`) | Melon cannon, Pumpkin mortar, Seed Spitter, Shelf Ballista, Long Reader |
| **Control** (`W`) | Still, Fire cannon, Freeze cannon, Shush Bell, Fly Hive |
| **Support** (`E`) | Reading Lamp, Ink Well, Peeler, Bookworm, Compost Heap (and the Sump Pump, on the Flooded Basement only) |
| **Keeper** (`R`) | Your keeper's own towers (the Legal Elf has three) |
| **Trick** (`T`) | Boomerang Bookend, Orrery, Paper Plane, Serpent Quill, Rolling Globe: curved shots that pass through fruit. Each opens at a keeper level (below) |
| **Heavy** (`Y`) | Printing Press, Pipe Organ, Brass Telescope: expensive cannons that each do two jobs |

### What each tower does

| Tower | Cost | Role |
|---|---|---|
| Melon cannon | 60 | A heavy shot at whoever is furthest along the carpet. No tricks: its upgrades only make it hit harder, fire faster or reach farther |
| Pumpkin mortar | 75 | Slow lob; the splash hits everyone nearby. A circle on the carpet shows where the shell will land and how far the splash reaches. If the fruit it was thrown at pops first, the shell does nothing (a grey cross) |
| Seed Spitter | 50 | Very fast, tiny seeds, short reach. Great on corn; bounces off shells |
| Shelf Ballista | 80 | A spear that goes through the first four fruit in a straight line (seven with **Through and through**) |
| Long Reader | 95 | Sees the whole board; one huge, slow shot at the toughest fruit |
| Still | 45 | No shot; leaves a slowing puddle on a timer |
| Fire cannon | 70 | Leaves fire on the carpet that burns whoever stands in it. Prefers the front fruit that isn't burning yet |
| Freeze cannon | 65 | Stops fruit cold for a moment. Prefers the front fruit that isn't frozen yet. Back room: **Deeper frost**, **Deep Freeze**, **Black Ice**, **Shrapnel** |
| Shush Bell | 70 | Every few seconds, stuns everything nearby (husked corn only stops for half as long) |
| Fly Hive | 65 | Fruit flies that find targets anywhere on the board. Fast fruit can dodge them ("miss"): corn about one fly in four, more on harder nights; a melon, or anything slowed or stopped, never. Past seven hives, every hive flies 5% less often for each extra one (at most 70% slower) |
| Reading Lamp | 60 | No shot; cannons next to it reach farther and fire faster |
| Ink Well | 55 | Marks fruit so they take 25% more damage from everything |
| Peeler | 60 | Strips shells, husks and damp so other cannons hit normally, and whatever it hits takes 25% more damage for 3 seconds |
| Bookworm | 75 | Burrows into fruit for damage over time: full in pumpkins and Karl, 40% of that in everything else. Goes for pumpkins and Karl first |
| Compost Heap | 70 | No shot; pays seeds at the end of every wave. Back room: **Rich loam** (pays half again as much) and **Fertile ground** (cannons on the 8 tiles around it, corners included, hit 10% harder; two heaps don't add up) |
| Sump Pump | 90 | The Flooded Basement only. No shot; keeps its own tile and the eight round it dry, however high the water gets |
| Boomerang Bookend | 70 | Throws a bookend in a wide loop out to the lead fruit and back; hits everything it passes, once each way |
| Orrery | 80 | Three brass planets circle it nonstop and hit any fruit they sweep through. Put it on a corner so the carpet crosses the orbit twice |
| Paper Plane | 85 | Launches a paper plane that glides for a few seconds in wide, swooping arcs, cutting through fruit each time it passes |
| Serpent Quill | 75 | Flicks a quill that snakes out in a wavy line, well past its target, hitting every fruit it crosses |
| Rolling Globe | 100 | Lobs a globe onto the carpet just ahead of the lead fruit. It lands with a thud and rolls back toward the entrance, hitting everything in its way |

### Targeting

Every cannon that aims picks one fruit from the ones in reach. Select it and the inspector shows **Aims:** with **‹ ›** to change it (or press `A`). It's free, and you can change it any time, during waves too.

| Mode | Aims at |
|---|---|
| **First** | The fruit furthest along the carpet |
| **Last** | The one furthest back |
| **Strongest** / **Weakest** | The most / least health right now |
| **Closest** | The nearest to the cannon |
| **Armoured** | Shelled, husked or damp fruit first, then First |
| **Boss** | Karl, the Matriarch or General Mittens first, then Strongest (the Brass Telescope: a boss, then armour, then the toughest) |
| **First, not affected** | The front fruit that hasn't already got this cannon's effect (not burning for Fire, not frozen for Freeze, not slowed for the Still, not inked, no worm, still armoured for the Peeler, not honeyed, not in poison), then First |

Each cannon starts on the **recommended** mode, the best choice for most nights: **First, not affected** for Fire, Freeze, the Still, the Ink Well, the Bookworm, the Peeler, Honeyed Heel and the R&D Cauldron; **Strongest** for the Long Reader and the Scales of Justice; **Boss** for the Brass Telescope; **First** for the rest. A new cannon of a kind starts on whatever you last set that kind to tonight. Towers that don't aim (the Bell, the Organ, the Lamp, the Orrery, the Lion Blade and so on), the Fly Hive (random) and the Mimic Chest (its own rule) have no option. While a cannon is selected, gold brackets mark the fruit it's aiming at, with a line to it that brightens when it fires.

### Slows: ice, drowsy, daze and puddles

Slowing comes in four kinds, and only ice counts for the ice combos below.

- **Ice (frost).** The Freeze cannon and the Seed Spitter's Cold rind upgrade. It builds the frost meter, freezes fruit solid at three, and sets up shatters, thermal shock and Black Ice.
- **Drowsy (Vaelithra).** Every hit from any of her towers makes a fruit drowsy: half speed for 1.4 seconds (bosses shake it off sooner). The **third hit on a drowsy fruit puts it to sleep**: it stops for a second (Karl and the other bosses 0.3 seconds), then can't nod off again for two seconds. It shows as a lilac tint, heavy eyelids, drifting z's and a moon pip. It never adds frost, so it never freezes anything or sets up an ice combo. **Fire wakes it** (a fire shot or a fire patch ends drowsy and sleep at once). The Shush Bell and the Organ stop a drowsy fruit for their usual time: only her own towers cash in on sleep.
- **Daze.** The Pipe Organ's chord, Barbed Spears and a Quack-Liber ki blast's burst slow what they hit for a moment (a lilac swirl pip). No frost.
- **Puddles.** The Still's and the Cauldron's puddles slow anything standing in them. No frost.

Husks ignore every one of these, except that a husk in a Still puddle still feels most of its slow (80%). When several apply, the strongest wins; they don't multiply.

### Combos: ice, fire, explosions and stings

Status effects build on each other. A burning fruit has flames on it. Small marks under a fruit, each its own shape and colour, show what else it carries, with a number for stacks (hover over it for the details): amber stings, green poison, pink worm, pale blue frost, a lilac moon for drowsy and a lilac swirl for dazed.

**Ice and fire**

- **Frost (0–3).** Only ice adds frost: a Freeze cannon hit adds two and holds the fruit as before, and a Cold rind hit adds one. Other slows aren't ice and add none (see [Slows](#slows-ice-drowsy-daze-and-puddles)). One frost slows to 80%, two to 55%, three freezes it solid (then it drops back to two). The meter drops one 1.2 seconds after the last was added (damp fruit: twice as long). Bosses stop at two; husks never take frost. Three frost also tints the fruit pale blue.
- **Shatter.** The first **splash** on a fruit with two or more frost (a Mortar, Juicy Explosions, Splatter, the Trebuchet, a Quack-Liber ki blast, the Roost's dragonfire) shatters it: that hit does **half again**, its frost goes to zero, and **ice shards** hit every other fruit within a tile for 25% of the hit (40% at three frost). Shards are splash, so pits shrug them off. Any stings, poison or fire on it go off at once. Aimed shots (Melon, Spitter, Ballista, Long Reader, Telescope) never shatter.
- **Thermal shock.** **Ice, then fire:** a Fire cannon shot, or walking into a fire patch, on a frosted fruit thaws it at once and bursts for 60% more ("HISS"). It doesn't bake a raw pumpkin. **Fire, then ice:** a Freeze hit on a burning fruit puts the fire out for 1.5 seconds, even standing in the patch. It's still steaming for those seconds, so a growth bed doesn't heal it either. So put the Freeze cannon earlier on the carpet than the Fire cannon.
- **Wildfire.** A burning fruit that's slowed but not frozen (frost, a daze, drowsy or a slowing puddle) sets a neighbour within about a tile alight every second, for two seconds. Damp fruit and damp rooms halve it; husks catch it first.
- **Explosions** spread a puddle by half (once), make a fire patch burn half again as hard for a second, and Electrified Rounds' spark reaches twice as far to a fruit with frost.

**Afflictions** (damage over time that stacks)

| Affliction | From | Per stack | Most | Lasts |
|---|---|---|---|---|
| Stung | Fly Hive hits | 3 a second | 5 | 3 s |
| Poisoned | each second in a Cauldron puddle | a third of the puddle's damage | 3 | 3 s |
| Burning | fire patches, the Roost's dragonfire, Emberforged blue fire, wildfire | as before | 1 | as before |
| Burrowed | Bookworm | as before | 1 | as before |

Different afflictions add together; the same one adds a stack and refreshes. All of them together do at most 60 a second to one fruit (Ink and Honey still multiply that). Husks and pits take stings in full; damp takes poison in full; a shell keeps stingers out until it cracks.

- **Driven in:** a Seed Spitter seed on a stung fruit adds a stinger (not while a shell is still on).
- **Stinging Flies** (the Hive's upgrade card) adds two stingers to a fruit that's already stung; a sticky (honeyed) fruit takes two per fly.
- **Flammable:** fire on a poisoned fruit burns 50% hotter while the poison lasts; the poison is spent when the fire goes out.
- **Worms follow stingers:** a fruit with three stingers takes the Bookworm's full worm, like a pumpkin.
- **Contagion:** a fruit that dies with three of one affliction passes one of each it carries to every fruit within a tile (fire as a two-second burn; worms don't spread).

**Fittings** in the back room: **Deep Freeze** (Freeze: three frost a hit), **Black Ice** (Freeze: three frost takes 15% more from everything), **Shrapnel** (Freeze: shards fly half as far again), **Wildfire** (Fire: spreads twice as often), **Barbed stingers** (Hive: stingers last 5 s), **Virulent** (Cauldron: poison stacks to five), **Grit** (Spitter: a seed drives in two).

### Heavy cannons

The **Heavy** tab (`Y`) holds three expensive cannons, open to every keeper. They're locked at the start of a night: they open at **wave 6**, or as soon as you have **200 seeds in hand**, whichever comes first, and stay open for the rest of the night. Each one does two jobs at once:

| Tower | Cost | What it does |
|---|---|---|
| **Printing Press** | 200 | Every few seconds a pressed sheet lands on the lead fruit and slides back up the carpet, hitting every fruit along a long stretch once. Everything it touches is **inked**: all your cannons hit it 25% harder for a few seconds. |
| **Pipe Organ** | 220 | Plays a chord that hits **every fruit** in a wide circle and slows them. **Every third chord is a crescendo** that also stops them for a moment (Karl only briefly). A fruit that has just been stopped can't be stopped by another crescendo for 4 seconds, so building lots of organs won't keep fruit frozen. Husks take the damage but ignore the slow and the stop. |
| **Brass Telescope** | 250 | Very long reach and a fast, instant shot that **ignores armour**: shells, husks and damp count for nothing. It aims for Karl first, then armoured fruit, then the toughest. |

Their back-room upgrades: **Broadsheet** (the sheet slides half again as far) and **Wet ink** (ink lasts twice as long) for the Press; **Bigger pipes** (wider circle) and **Crescendo stop** (every second chord is a crescendo) for the Organ; **Long lens** (reach) and **Steady hand** (pace) for the Telescope. Shared upgrade picks follow their type: the Press is a Cannon, the Telescope is Precision, the Organ is Utility (no picks).

### Trick cannons open with keeper levels

The Trick tab starts locked. Each trick cannon opens when the keeper you're playing reaches its level:

| Level | Opens |
|---|---|
| 2 | Boomerang Bookend |
| 3 | Orrery |
| 5 | Paper Plane |
| 7 | Serpent Quill |
| 9 | Rolling Globe |

Every keeper levels on their own, so switching keepers means opening them again. A level reached during a night opens its cannon from the next night. Locked cannons show a lock and the level they need.

### Tower types

Every tower also has a **type**. The type decides which shared upgrades affect it, and each upgrade card says what it affects. The inspector shows a selected tower's type.

| Type | Towers |
|---|---|
| **Cannon** | Melon cannon, Pumpkin mortar, Fire cannon, Freeze cannon, Dragonfire Trebuchet, Printing Press |
| **Precision** | Seed Spitter, Shelf Ballista, Long Reader, Peeler, Boomerang Bookend, Orrery, Paper Plane, Serpent Quill, Rolling Globe, Brass Telescope, Card Catalogue, Scales of Justice |
| **Alchemy** | Still, Ink Well, R&D Cauldron, Unstoppered, the Underlings |
| **Creature** | Fly Hive, Bookworm, Mimic Chest, Copycat |
| **Utility** (no upgrade picks apply) | Shush Bell, Reading Lamp, Compost Heap, History Lectern, The Study, Archaeological Dig, Foot of the Law, Honeyed Heel, Reserve Desk, Pipe Organ |

### Back room (upgrades for a whole kind)

The **Back room** is a tab on the right edge of the board; on a phone it's a button beside **Start wave**, so nothing sits on the carpet, and it opens as a sheet from the bottom so the carpet above stays in view. On a wide screen it has its own column on the right. Open it with the tab, with `B`, or with **Upgrades** in a cannon's inspector (that opens it on the cannon's kind). At the top are the same groups as the build bar (Damage, Control, Support, Trick, Heavy, and Keeper when a keeper tower takes upgrades). Tap one to fold it open and pick a tower kind; a small ×2 under a kind means two are on the floor, and a gold number shows how many upgrades it has. Below are **all** of that kind's upgrades, each with its price.

- **Hover an upgrade to see what it does.** Hover (or focus) an upgrade, bought or not, and a card opens beside the back room: what it does with its real numbers (for example "Each hit adds 3 frost instead of 2"), and any change to the kind's damage, reach, time between shots or pierce, such as "Reach 3.7 tiles → 4.3 tiles". Meanwhile the board draws every tower of that kind's reach now (faint) and with the upgrade (gold, dashed).

- **Each tower names its own reach and pace upgrades.** They do the same thing everywhere (reach farther, cycle faster), but each tower calls them what they are: the Melon's **Longer barrel** and **Oiled breech** (plus its own **Ripe core**: 20% more damage), the Spitter's **Long straw** and **Deep breath**, the Ballista's **Taut string** and **Ratchet winch**, the Orrery's **Wider orbit** and **Spin faster**, the Fly Hive's **Queen bee**, the Shush Bell's **Lighter clapper**, the Organ's **Bellows**, and so on.
- **An upgrade belongs to the kind, not to one tower.** Buy Longer barrel for the Melon cannon and every Melon cannon on the floor reaches farther, and so does every one you build later tonight. A Mimic copying a Melon cannon gets it too.
- **Each kind has its own price.** A kind's first upgrade costs 40 seeds, then 30 more for each upgrade it already has (40, 70, 100…). Upgrading Melon cannons never makes Mortar upgrades dearer.
- **No cap.** Buy every upgrade a kind has, if you can pay for it. Each one can be bought once. When a kind has them all, its towers say **Fully upgraded** when you select one.
- **Between waves only.** You can open the tab and look during a wave; buying waits until it's over.
- **They last the night.** Upgrades aren't part of a tower's price, so selling a tower refunds 70% of what you paid to build it, and its kind keeps the upgrades.

Mynxi's first upgrade of the night costs 15, and the Back-room Key bookmark makes the first upgrade free. While the tab is open, `1`–`9` buy that kind's upgrades and `B` or `Esc` close it. Most keeper towers have no upgrades; the Lion Blade and the Nexus Spire have their own, and the Scales of Justice has **Billable Hours** (Scales fees pay 5 more seeds; 20 in court).

**Last Stand.** On a story night, if one tower is the only tower you've built (sold ones count), it hits **10% harder** and fires **3% faster** for every wave cleared. Build a second tower and it's gone for the rest of the night. Endless doesn't have it.

## Upgrade picks

After waves **1** and **2**, then after every second wave (4, 6, 8 and so on; Midnight also has one after wave 15), you choose one upgrade from three: 7 shelves on a 15-wave night, 11 on Midnight. Each upgrade is small and specific, and its card gives the exact numbers. Dr. Samodovol's shelves show four: the fourth is the Doctor's pick, a real upgrade from further along (see [Keepers](#keepers)). Upgrades last for the whole night.

- **The first two shelves** set your keeper's path with named cards (the table below), and each choice shapes which come next.
- **From the third shelf on**, most cards are **tower picks** for the kinds you've built, most-built first: a kind *hits harder* (+10% damage), *fires faster* (+8%) or *reaches farther* (+7%). Each tower can get **3 shelf upgrades** in a night, all different: its tower picks and its own cannon upgrade (Barbed, Footnotes…) count together, and no pick can be taken twice. A pick only changes that one kind. A tower that does no damage (the Still, the Shush Bell) gets no damage pick, and one that already reaches the whole board gets no reach pick. Keeper towers, room towers and helpers (Reading Lamp, Compost Heap) get none. Each later shelf also has a cannon's own upgrade if you've built that cannon, **one card for a tower you could build but haven't yet** (never a locked one; it says so, and does nothing until you build one), and one named card.

| Upgrade | What it does | Affects |
|---|---|---|
| Rapid Rind | Fire 15% faster | Cannon, Precision |
| Reading Lamp | Reach 0.5 tiles farther (a Still 0.2) | Cannon, Precision |
| Heavy Caliber | +4 damage before each cannon's own multiplier (14 becomes 18), 12% longer between shots | Cannon |
| Juicy Explosions | Every hit bursts: 5 damage to each fruit within 0.8 tiles | Cannon (not the Melon cannon) |
| Knight's Splatter | Every hit chips 6 damage into each fruit within 0.7 tiles | Cannon (not the Melon cannon) |
| Electrified Rounds | Every hit sparks 9 damage into the nearest other fruit within 1.9 tiles (farther with frost) | Cannon (not the Melon cannon) |
| Prize Melons | Melon cannons hit 12% harder | Melon cannon |
| Sticky Pulp / Trial Vial / Distilled Batch | Sticky: puddles slow to 45% speed (was 78%), last 3.2 s (was 1.8) and reach 1.1 tiles (was 0.8). Vial: smaller puddles (0.6 tiles, 2.6 s) at 55% speed. Distilled: 38% speed and 16 damage a second, and chills slow to 48%. Cauldron puddles: Sticky +20% longer, Vial +4 and Distilled +8 damage a second | Alchemy |
| Seed Cache | +30 seeds now (can be taken again) | Seeds |
| Overdue Fines | Every kill pays 3 extra seeds | Seeds |
| Barbed Spears, Footnotes, Stinging Flies, Ink Blot, Interest | Each boosts one tower and is offered only once you've built it. Barbed Spears: Ballistas fire 18% faster, and a spear slows what it goes through to 62% speed for 1.5 s. Footnotes: Long Readers fire 39% faster, and each hit inks for 4 s (+25% damage taken). Stinging Flies: Hives fire 18% faster, and each fly hits a second fruit. Ink Blot: Ink Wells fire 61% faster, marks give +45% instead of +25%, and a marked fruit that pops inks everything within 1.3 tiles. Interest: after each wave, every Compost Heap pays 12 more seeds plus 10% of your unspent seeds (up to 20) | That tower |

### Checkout card

Everything shaping your run is on one library checkout card, stamped **DUE: DAWN**. Open it with the card button in the header (its badge counts what you've checked out) or `C`; on a pick screen, **Your card** opens it so you can check before choosing. At the top are the totals, such as "All cannons +16% damage" or "+10 seeds a wave". Below them: your upgrade cards in the order you took them, your keeper's perks, the bookmark, your keeper's own rule (Sir Michael's armour and Hoard, Asser's Sisu), any late slips in red, and how many back-room fittings you have (tap a tower to see its own). Opening it pauses the wave; closing it puts things back as they were, so if you had paused, you stay paused.

## Enemies

| Fruit | Notes |
|---|---|
| **Melon** | The basic fruit |
| **Corn** | Small and fast; comes in swarms |
| **Pumpkin** | Slow and tough |
| **Karl** | The boss. Leaking him costs 3 stacks; popping him gives back 2 stacks and splashes everything around him. Before a night's last wave he comes as a **mini-boss**: a little smaller, with only 150% more health than a pumpkin. The Matriarch and General Mittens do the same on the Siege |
| **Express Corn** | The Sorting Room only. A corn with a red stamp: on a belt nothing slows or stops it, and the belt carries it at double speed |
| **Parcel** | The Sorting Room only. A pumpkin in brown paper: direct shots do half until splash, fire or a puddle tears the paper; three corn walk out when it pops |
| **Sprout** | The Greenhouse only. A small melon shoot: two seconds in the beds and it grows into a full melon |
| **Creeping Squash** | The Greenhouse only. A pumpkin trailing vines: the carpet behind it heals fruit like a bed for a few seconds |
| **Chimer** | The Bell Tower only. A corn with a little bell: every one still walking makes the clock strike sooner |
| **Gargoyle Gourd** | The Bell Tower only. A stone squash: tougher between strikes, three times as fast while the towers are silent |

### Reading the carpet

Everything on a fruit shows on the fruit itself. **Armour** has its own shapes: a **shell** is thick broken plates (one goes with each chip), a **husk** is a crown of pointed leaves, **damp** is drops of water. Its body takes one coating, for the most important effect (frozen, then burning, frost, poison, ink, honey); everything else shows as particles above it, a mark at its feet or the way it walks.

| What you see | What it means |
|---|---|
| Pale blue frosting at the edges, a little breath puff, a slower bob; frost at its feet | **Frost** (1 or 2 stacks, or a chill): it's slowed |
| Inside a clear **ice block** with icicles; frost spreading under it | **Frozen solid**: it can't move. **Cracks** appear in the last 0.6 s, so you can time a shatter |
| The block bursts, shards fly, "SHATTER", a frost star on the carpet | **Shatter**: an explosion hit a frozen or frosty fruit |
| An orange glow underneath, flames on top, smoke; **char spots** build up; scorch marks behind it | **Burning** |
| A big puff of steam and "HISS" | **Thermal shock**: fire met frost |
| A pulsing green sheen, bubbles (one more per stack), green drips behind it | **Poisoned** |
| Small **stingers** stuck in it (one per stack), a fly or two around it | **Stung** |
| Dark ink splatter that fades, a slow drip | **Inked**: it takes more damage |
| A glossy amber glaze, sticky footprints behind it, a fly | **Honeyed** |
| Bulges moving under the skin, two little holes, a worm popping out | **Burrowed** by the Bookworm |
| Ripples at its feet | Slowed by a **puddle** |
| Stars (the Shush Bell) or music notes (the Organ) circling, rocking in place | **Stunned** |
| Squashed flat, with a dust ring | **Stomped** by the Foot of the Law, or held by the Dragon Gate |
| Turned round to face back, sweating; panicking geese drop feathers | **Walked back** (Instant Quackmission, the Anti-Geese Protocol, the General's scatter) |
| A "!" over its head | **Standing still** (a Gosling leader fell); a fight has its own dust cloud |
| A soft green glow and rising "+" | **Healing** on a bed, a vine, or from a gall |
| Speed lines; a goose stretches its neck forward | **Rallied** by the Matriarch |
| A small gold medal | Carrying **General Mittens' bonus** |
| Cracks, a little juice, a wobble, a **red health bar** | **Badly hurt** (under a quarter of its health) |

**Pips** under a fruit list its timed and stacking effects, most important first, four at most, with the stack count: a **snowflake** (frost, blue like the Freeze cannon), a **star** (stunned), a **flame** (burning), a **drop** (poison, the Cauldron's green), a **stinger** (stings, the Hive's amber), a **worm** (burrowed), an **ink blot** (inked) and a **honeycomb** (sticky). The enemy card's "Right now" lines use the same colours. With **Reduce motion** on, nothing rocks, shakes or circles, but the looks stay: a frozen fruit keeps its block and a walked-back one still faces backwards. On a phone the particles are halved, so the body look and the pips carry the meaning.

### Armour and guards

**Hover over any fruit** (with a mouse) to see its name, its health, what it is (armour, marks like Split's X, its own rules) and what's on it right now (frozen, inked, burning and so on).

Some fruit wear armour. Each kind only shows up on one kind of fruit, and each has its own look on the carpet:

| Armour | Worn by | How to spot it |
|---|---|---|
| **Shell** | Melons | Thick, pale broken plates around the melon |
| **Husk** | Corn | A crown of pointed gold leaves |
| **Damp** | Pumpkins | Blue drops running off the pumpkin |
| **Raw** | Pumpkins | A dashed orange ring |
| **Split** | Pumpkins | A pale X on the pumpkin |
| **Tough** | Pumpkins (late waves) | Nothing: it just has 20–35% more health |

#### Damage kinds

Every hit belongs to one of five kinds, and armour treats each kind differently:

| Kind | Comes from |
|---|---|
| **Direct hit** | Melon, Seed Spitter, Ballista, Long Reader, Fly Hive, Ink Well, Peeler, the Printing Press's sheet, every trick cannon, the keepers' own towers, the hit itself from Mortars, Fire and Freeze cannons, and Electrified Rounds' zap |
| **Splash** | The blast around a Mortar or Dragonfire Trebuchet hit, the Foot of the Law's stomp, the Pipe Organ's chord, Juicy Explosions, Knight's Splatter, and the burst when Karl pops |
| **Fire** | The flames a Fire cannon leaves on the carpet |
| **Puddle** | Puddles that hurt: the Still's with Distilled, and the Cauldron's poison |
| **Bookworm** | The Bookworm burrowing (full in pumpkins and Karl, 40% in the rest) |

#### What each armour blocks

100% means normal damage. "Blocked" means the hit does nothing.

| Armour | Direct hit | Splash | Fire | Puddle | Bookworm | Slows, freezes, stuns |
|---|---|---|---|---|---|---|
| **Shell** (until cracked) | First 3 hits blocked ("chip", "chip", "crack") | First 3 hits blocked | 40% | 40% | 100% | Work normally |
| **Husk** | 50% | 140% | 140% | 100% | 100% | **Immune to nearly all of them**: the Foot of the Law works in full, the Shush Bell at half, the Still's puddles at 80% |
| **Damp** | 115% | 100% | 15% | 100% | 100% | Freezes last 40% longer |
| **Raw** | 100% | 100% | First burn bakes it into "bread" instead of hurting it | 100% | 100% | Work normally |

- **Shell:** the first three hits are wasted, however big they are, but every hit after that does full damage. Many small, fast hits get through sooner than a few big ones. Seed Spitter seeds chip it like any other hit, and with their speed they crack it quickly (no stinger goes in until it cracks). One Mortar blast chips every shell it touches at once.
- **Husk:** "nearly all of them" means Freeze, Barbed Spears, the Organ's daze, a Quack-Liber ki blast's daze, Vaelithra's drowsy, the Cold rind upgrade and the Cauldron's slow. Two work in part: the **Shush Bell** makes a husk stand still for half the usual stop, and a **Still** puddle slows a husk 80% as much as anything else. Three things still work: the Legal Elf's **Foot of the Law** pins husks like anything else, knockback from the Trebuchet still pushes them, and the Ink Well's mark still sticks.
- **Raw:** once baked, the pumpkin crawls at 55% speed for the rest of its walk, but fire can't hurt it any more. Finish it with anything else.
- **Split:** not armour. When popped, it breaks into four small melons with about half a melon's health, which have no armour.

#### Ways around armour

- **The Brass Telescope** (Heavy, 250 seeds) ignores all armour on whatever it shoots: no crack, no reduction, and the shell stays on for everyone else.
- **The Peeler** (Support, 60 seeds) strips shell, husk and damp off whatever it hits, and aims for armoured fruit first. A peeled fruit also takes 25% more damage for 3 seconds (the same mark as the Ink Well's, so the two don't stack). Raw and Split aren't armour, so it leaves those alone.
- **Ink** makes everything hit the marked fruit harder, armour or not.
- **On the Overflow,** all fire does 55% damage on top of these numbers, since the room is flooded.
- **Damp Powder** (a late slip) cuts every kind of damage by 20%, on top of these numbers too.

#### Quick answers

| You see | Bring | Avoid relying on |
|---|---|---|
| Shelled melons | Peeler (one hit takes the whole shell), Mortar (chips many at once), any fast cannon | Seed Spitter, fire alone |
| Husked corn | Mortar, Trebuchet, fire, Peeler, the Foot of the Law | Freeze, Vaelithra's drowsy (the Still and the Shush Bell only in part) |
| Damp pumpkins | Melon, Ballista, Long Reader, Freeze | Fire |
| Raw pumpkins | One touch of fire, then direct hits | Fire alone |
| Split pumpkins | Splash and fast cannons for the four melons | One slow, big hitter |
| Pits (stone melons) | Direct shots: Melon, Ballista, Long Reader, Telescope | Mortar, fire, Still, Cauldron |
| Galls (the small green thing riding behind a pumpkin) | Kill the rider: anything that hits the small fruit a step behind | Shooting only the pumpkin in front |
| Borrowers (running pea pods with a sack of seeds) | Kill the fast, frail corn early | Letting them through because they cost no stack: each one takes 12 seeds |
| Express Corn (red stamp, the Sorting Room) | Slows and hits before or after the belts | Freezing or slowing it on a belt |
| Parcels (brown paper, the Sorting Room) | Mortar, fire or any splash first, then direct shots; something left for the three corn inside | Single shots on the paper |
| Sprouts (the Greenhouse) | Kill them before the first bed, or keep them burning across the beds | Letting them stand in a bed |
| Creeping Squash (the Greenhouse) | Kill it fast, or keep fire on the carpet behind it | Fighting the fruit behind it on its vines |
| Chimers (little bells, the Bell Tower) | Pick them off early | Leaving a crowd of them alive |
| Gargoyle Gourds (stone, the Bell Tower) | Kill it between strikes, or slow it just before one | Counting on your towers during a strike |

## Nights

### Midnight (night one)

Twenty-one waves. You get an upgrade pick after waves 1, 2, 6 and 15. Fruit health climbs slowly through the last six waves (act three): each one brings one new kind of fruit with a crowd behind it, building up to Karl.

- **Pits** are stone melons. Splash, fire and puddles barely touch them; a direct shot cracks them.
- **Galls** ride a step behind a pumpkin and heal it while they live. Shoot the rider, not the front.
- **Borrowers** are fast, frail corn. One that reaches the door costs no stack, but it takes 12 seeds.

After wave 20, a card warns you the finale is next: Karl, with borrowers ahead of him.

Winning Midnight offers **Continue to the Overflow** on the victory screen. It opens the setup screen with the Overflow chosen and your keeper kept, so you can take late slips first.

### The Overflow (night two)

Fifteen waves on a flooded map with a **returns chute** at the far end of the carpet. It's night two, so every fruit has **40% more health** than on Midnight, and you start with 45 extra seeds.

**The chute:** from wave 6, some fruit come **up the chute**. They appear past the far end and walk the carpet backwards; one that reaches the entrance costs a stack. A **CHUTE** marker shows that end of the carpet and glows when the current or next wave uses it. The last two waves also send an extra shelled melon up the chute for every 25 **absurdity** you've built (you gain absurdity for every kill), and the final wave sends Karl up the chute.

Fire is weaker on the wet floor. Keep cannons covering **both ends** of the carpet.

#### Late slips

Before the Overflow you can take up to **three late slips** on the setup screen. Each one makes the night harder and raises the keeper XP it pays (bonuses add, so three slips can mean up to +75%). They are optional, and your picks are remembered for next time.

| Slip | What gets harder | XP |
|---|---|---|
| **Heavy Returns** | The chute opens on wave 3, not 6: waves 3–5 each send 5 shelled melons up it. | +15% |
| **Damp Powder** | All your towers deal 20% less damage. | +25% |
| **No Refunds** | Selling a tower gives no seeds back. | +10% |
| **Short Shelf** | Start with 4 fewer stacks. | +20% |
| **Karl Is Early** | An extra Karl joins wave 8. | +25% |

The end-of-night card shows the bonus with your XP.

Winning the Overflow offers **Continue to the Siege** on the victory screen (`Enter` does the same).

### The Siege (night three)

Fifteen waves on its own map, **the Courtyard**, and **no fruit at all**: geese and military cats attack the library from the back courtyard. The Siege opens on the setup screen once you have **won the Overflow** at least once (until then it shows a padlock: "Win the Overflow first"). Every keeper can play it, and you start with **60 extra seeds**. Upgrade picks come after waves 1, 2 and 6, as on the Overflow, and a card warns you before the last wave: *"Both of them, at once. They still hate each other."* Winning pays fragments like the Overflow (the difficulty's win, +1). After it, the victory screen offers **Set up Endless**.

**The Courtyard** is a big map (22 × 14): flagstones, a hedge maze along the walls, six statues and a dry fountain in the middle, with the library's carpet runner laid across it to the back door. The carpet is 46 tiles with rounded turns and **two 45° stretches** (nothing can be built on the tiles a diagonal half-covers). Hedges, statues and the fountain block building, like bookshelves. Two **chalk targets** on the carpet, one on the climb beside the fountain and one on the long drop on the right, are where **paratroopers** land; a target glows before a wave that uses it.

**Act one (waves 1–5) is geese:**

| Enemy | What it does | The answer |
|---|---|---|
| **Honker** (a white goose) | The first time it's hit it **HONKS**: every tower within a tile and a half **skips its next shot**. Once per goose | Spread your towers out; a long-reach tower further back isn't bothered |
| **Gosling Line** (small, yellow, quick) | Comes in **lines of five** behind a **leader** (a little bigger, with a red flag). Kill the leader and the rest of its line **stand still for 2 seconds** | Aim for the front: a Long Reader, a Scales, or anything that picks the lead goose, then splash the stopped line |
| **The Matriarch** (boss, wave 5) | A big goose with a gold crest. Every 6 seconds she **honks for a rally**: every goose on the board walks **50% faster for 3 seconds** (speed lines behind them). A leak costs 3 stacks. Pushes and stops work on her the way they do on Karl | Kill her escort first or the rally carries it past you; slow her with freeze, the Driver or the Gourd Gate |

**Act two (waves 6–10) is cats:**

| Enemy | What it does | The answer |
|---|---|---|
| **Private Whiskers** (a tabby in a helmet) | **Nine Lives**: the first time it would die it gets back up with **30% of its health** (an "8" pops up). Once only; damage past what killed it doesn't carry over. One hit from full health worth **130% of its health** (both lives at once) kills it outright | Plenty of shots, or one huge one: a Long Reader, the Telescope, the Bombard |
| **Box Cat** (a cardboard box with ears) | **Can't be aimed at** while it's in its box. **Splash, fire, a puddle, or a Reading Lamp's light** knocks the box off, and then it's an ordinary cat (no Nine Lives). Towers that work on an area (Still, Pipe Organ, Shush Bell, Foot of the Law, Lion Blade, Honeyed Heel, Harvest Bombard, Anti-Geese Protocol, and the lobbing R&D Cauldron and Quack-Liber) see it anyway | A Reading Lamp beside the carpet, a mortar, a fire cannon or a Still |
| **Paratrooper** (a cat with a pack) | Doesn't come in at the entrance. A chalk target glows for **3 seconds**, then the cats **float down on parachutes** and walk on from there, halfway along | Keep a tower on each target. A one-time tip shows the first drop |
| **Cardboard Tank** | Slow and tough. Its **front is armoured**: a hit from a tower it is walking **toward** does **half**; a hit from behind does the full amount. Splash is judged from where the shot lands. A leak costs **2 stacks** | Towers that see it after it has passed them: build some at the back of a stretch |
| **General Mittens** (boss, wave 10) | A grey cat in a peaked cap. While she's alive **every cat has 25% more health** (a gold star shows it), the ones already on the carpet too. When she dies every cat **loses the bonus and scatters**: it walks back for 2 seconds. A leak costs 3 stacks | Kill her early, while the cats are bunched up behind her |

The Matriarch and General Mittens each pay **+2 stacks** when they fall, like Karl.

**Act three (waves 11–15) is both, and the feud matters.** Geese and cats hate each other. If a goose and a cat come within **half a tile** of each other they **stop and fight for 2 seconds**: both stand still and each loses **10% of its max health** (a dust cloud with feathers and fur). Each pair fights once. Bosses never stop to fight, but their minions do. The act's waves send geese and cats close together on purpose: geese walk faster, so a goose behind a cat catches it up. Let them meet before your towers do. Wave 14 is paratroopers and tanks; wave 15 is **both bosses** at once, with goslings and box cats.

**Quackarot's payoff.** The **Anti-Geese Protocol** finally means it: against geese its throw goes **twice as far** (six tiles), and a goose it throws **panics** and walks back **two more tiles**. Cats are thrown the usual three tiles. Bosses still only take the knock.

### Endless

No last wave. Waves keep coming and keep getting tougher, Karl arrives every fifth wave, and you get an upgrade pick after waves 1, 2, 4 and 6, then every third wave. Your best Endless wave is saved separately.

### Acquisitions

A separate mode: pick **Acquisitions** as the Night on Setup. It's Midnight's 21 waves in any open room, without the story. You start with only the **Melon cannon** and your keeper's **signature tower**; every other build card says **Draft** and can't be placed yet.

After each of the first 20 waves you take a tower and an upgrade from a **draft**, in either order: it offers two new towers and two upgrades, and you take one of each. A tower you draft is yours for the rest of the night. Don't like the towers? **New towers** (or `R`) deals two others: twice a night for free, then for 30 seeds, 50, 70 and so on (each one 20 more). The upgrade cards stay as they are. Unlocks still count: trick cannons need your keeper's level, heavy cannons turn up once the Heavy tab would open, Vaelithra's later towers once she has fully upgraded enough towers, and the Sump Pump only in the Flooded Basement. The back room only sells upgrades for towers in your lineup. When no tower is left to draft, the draft is three upgrades and you take one.

Dr. Samodovol still gets the **Doctor's pick**, and the Legal Elf's **Prompt Drop** comes after the draft. A win counts like any other won story night.

**Meridian Nexus: Division 17** is a room only Acquisitions has, always open there (22 × 14). It opens in three stages, all on one carpet with one way in:

- **Waves 1–5: the Main Office.** The fruit come in at the security door in the Office's west wall and walk 26 tiles to the exit.
- **After wave 5: the Records Archive opens** (narrow aisles between filing cabinets). The way in moves out to the Archive's far door: 41 tiles.
- **After wave 10: the Experimental Potion Lab opens** (round the vats). The fruit now come in from the west wall: 54 tiles.

Each opening happens between waves and adds building space. Towers you already have stay where they are, with their upgrades, and the Office carpet stays at the end of the route, so they keep working. A closed section is taped off ("Authorized personnel only") and can't be built on; the log warns a wave before it opens. Fruit have 50% more health.

## Rooms (maps)

Some rooms have a second layout. On Setup, the room's card has a **Layout A · classic / Layout B · bigger** switch under it. Layout B opens with its room, and a win on it counts as a win on that room.

| Room | What's different | Unlock |
|---|---|---|
| The Stacks | The original carpet | Always open |
| The Annex | The carpet folds back on itself, so one cannon can cover two stretches | Always open |
| The Mezzanine | A balcony across the top, the floor across the bottom, an open middle. **Layout B** (pick it under the room's card): a bigger room (22 × 14) whose carpet runs along the balcony, down the far side and back, then coils in to a door in the middle; fruit have 60% more health | Restore The Mezzanine |
| Rare Books | A spiral to a door in the middle; fruit have 25% more health | Restore Rare Books |
| The Archive | Dark: cannons have 20% less reach unless a Reading Lamp reaches them. **Layout B** (pick it under the room's card): a bigger room (22 × 14), still dark, with a long walk in and then four tight switchbacks between the cabinets to the vault; a tower in a gap between two runs, by a Reading Lamp, hits the same fruit again and again; fruit have 20% more health | Restore The Archive |
| The Great Hall | **Big map** (22 × 14). One very long carpet snaking up and down the hall; fruit have 20% more health | Restore The Great Hall |
| The Reading Room | **Big map** (22 × 14). Three long lanes between the tables, so a cannon between two lanes covers both; fruit have 40% more health | Restore The Reading Room |
| The Sorting Room | **Big map** (22 × 14), 42 tiles of carpet up and down three long columns. The columns are **return belts** (dark rubber with amber arrows) that carry fruit **60% faster** the way the carpet runs; anything walking back against a belt (the Reverse Driver's fruit) goes slower. Fruit are quick here, so they have 20% less health | Restore The Sorting Room |
| The Rotunda | A round room (18 × 12) with **more than one door**. Two carpets, from the **north** and **west** doors, meet at a **brass compass** set in the carpet (the round desk stands on the floor beside it) and run on together to the exit. From wave 11 the **back stairs** by the east wall open as a third, much shorter way in: their carpet joins the last climb up to the exit, so late waves press hard on the exit end (boarded up until then; the log warns two waves ahead). Each group in a wave takes the next door in turn, and bosses always use the north door. A **lamp** lights over the door the next fruit use, and the Coming up chips show each group's door (N, W, S). A tower in the pocket between the north carpet and the trunk watches both meeting points. Fruit have 10% less health | Restore The Rotunda |
| The Hall of Doors | A long entrance hall (20 × 12) with **one way in and three ways out**. Fruit come in by the west door (and, from wave 8, a **service lift** too), walk to the **signpost** in the middle, then split up. Each group takes the **Reading Room** (north) or the **Kitchens** (south) in turn; bosses always take the **Restricted Section** (east, the longest way). What a fruit costs when it gets out depends on the door: the **Reading Room** costs a stack, the **Kitchens** take **10 seeds** (a stack if you have fewer), and the **Restricted Section** costs **double stacks**. **Turn the signpost** between waves (tap it, or press **X**) to shut one exit for the next wave: its door shows CLOSED and its fruit take the next open one. The Restricted Section can't be shut when a boss is coming, and the sign resets after every wave. A lamp lights over the exit the next fruit take, and the Coming up chips show each group's exit as a small coloured door (green: Reading Room, grey: Kitchens, red: Restricted Section). The ring of tiles round the signpost covers every branch. Fruit have 30% less health | Restore The Hall of Doors |
| The Compact Stacks | A storeroom (20 × 12) of **rolling shelving**. Two bays of shelves each have three aisles (top, middle, bottom), and only one aisle per bay is open: that's where the carpet runs, from the west door up into Bay A, across the corridor between the bays, through Bay B and out of the east door. **Between waves, turn one crank** (tap the brass wheel under a bay, or press **[** for Bay A and **]** for Bay B) to roll that bay's shelves and open its next aisle, which changes the fruit's path. One crank a break. Hovering a wheel shows the new carpet as a ghost, the path length now and after, and any **carpet-side tower** (Dragon Gate, the Post, Reserve Desk) that would lose its carpet: such a tower **goes idle** (dimmed, "No carpet") until carpet is beside it again; it's never moved or sold for you. Nothing can be built in a bay or on a tile a crank could roll carpet over. The corridor between the bays reaches the ends of both. Both bays start on the middle aisle every night. Fruit have 30% less health | Restore The Compact Stacks |
| The Flooded Basement | A cellar (18 × 12) where a **burst pipe floods the floor during each wave**. Fruit come in down the cellar stairs (top right) and leave by the coal chute (bottom left). The floor has **three heights**: dark **low** flagstones along the carpet in the middle of the room (the carpet and every tile touching it), lighter **middle** flags one step back, and a few wooden **high** pallets in the corners and along the walls, at least two tiles from the carpet. The **water gauge** on the north wall shows the level. Once a quarter of a wave's fruit have come in, the water reaches **level 1** and the low floor floods; at 60% it reaches **level 2** (deeper, same rules). Near the very end of a few waves (95% of the way in) it reaches **level 3** and the **middle floor floods too**: on Melongeddon and Overdue **every 10th wave and the night's last**, on Normal **only the last**, and never on Story. The Coming up bar marks those waves with a water drop ("Floods the middle floor"), so you can put down Sump Pumps first. The water drains at the end of each wave. **Fruit in water walk 30% slower** (bosses 15%). **A tower standing in water doesn't act**: no shots, auras, lamp light or pay; it's drawn half under water, tagged "waterlogged", and starts again the moment its tile is dry (it's never damaged, sold or moved). In water, **fire fizzles** (fire patches go out and burning fruit stop burning; the Fire cannon's hit still lands), a **Freeze hit freezes the water** round the fruit for 3 seconds and every fruit on the ice is held fast (bosses for half a second; fire melts it), **puddles spread 50% wider**, and the **Electric spark jumps 50% farther** between two fruit both in water. The **Sump Pump** (Support tab, this room only) keeps its tile and the eight round it dry. Fruit have 40% less health | Restore The Flooded Basement |
| The Cloister | **Big map** (22 × 14). The carpet comes in from the west, runs **round the courtyard twice** (clockwise), then crosses the middle and leaves by the east door: about 77 tiles. Towers inside the ring reach both laps and the crossing. **The shortcut:** at the end of the first lap, **fast fruit** (corn, geese) and **any fruit nobody has hit yet** cut straight across to the door and skip the second lap (about 49 tiles). Bosses never do. So touch every fruit on the first lap, or the second lap is wasted. A "shortcut!" tag shows when one cuts across. Fruit have three times their usual health | Restore The Cloister |
| The Greenhouse | **Big map** (22 × 14), a 48-tile winding walk with a **diagonal garden path** through the middle. **Growth beds** (soil with green shoots) heal a hurt fruit **5% of its health every second** it stands in one, **unless it's burning** (or just doused by ice, still steaming). The air is damp: burning does **45% less**. Fruit have 15% less health | Restore The Greenhouse |
| The Bell Tower | **Big map** (22 × 14), 46 tiles of carpet: up a long flight of **stairs**, a **V-shaped dip** under the bell (two diagonals, like a bell rope), and down again. Going up is slow (blue treads, 70% pace), coming down is fast (orange treads, 140%). **The clock strikes** every 24 seconds of a wave (a countdown shows from 3): every tower stops for 2.5 seconds; shots already flying still land. Fruit have 10% less health | Restore The Bell Tower |

On the big maps the whole room still fits on screen, so towers and fruit are drawn about a third smaller.

The three newest rooms (the Sorting Room, the Greenhouse and the Bell Tower) have a **rounded carpet**: one band with soft corners instead of square tiles. The Greenhouse and the Bell Tower also have **diagonal stretches**. A diagonal half-covers the tiles either side of it (the **verge**): you can't build there ("Too close to the carpet"), but a tower on the next tile out counts as beside the carpet.

### Each room's own fruit

The Sorting Room, the Greenhouse and the Bell Tower each have two fruit of their own, mixed into the ordinary waves on that room only. From **wave 4**, every 4th plain corn is the room's common fruit (every 4th plain melon on the Flooded Basement, every 4th plain pumpkin on the Compact Stacks). From **wave 10**, the first plain pumpkin of a wave is its elite (the first two in act three). Fruit that already have a shell, husk or other mark, Karl, and anything up the chute are never swapped. **Story** nights get the commons but never the elites. The first time each one comes out, the log says so, and a tip explains the room's two.

**The Sorting Room**

- **Express Corn** (a corn stamped in red ink). While it's on a belt, nothing slows or stops it: freezes, chills, stuns, puddles, honey and the Reverse Driver all slide off, and the belt carries it at **double speed** instead of 60% faster. Off the belt it's an ordinary corn. *Answer:* slow it and hit it before or after the belts, not on them.
- **Parcel** (a pumpkin wrapped in brown paper and string). While it's wrapped, **direct shots do half**. Any splash, burn or puddle damage tears the paper off at once, and then it's a normal pumpkin. When it pops, **three corn** walk on from where it stood; they pay no seeds. *Answer:* fire, a mortar or any splash first, then single shots, and keep some damage after it for what's inside.

**The Greenhouse**

- **Sprout** (a small green melon shoot). If it spends **2 seconds in total** in the growth beds (or on a squash's vines) it **grows into a full melon** at the same share of its health, and walks at melon speed. A burning sprout doesn't grow, the same rule that stops beds healing. *Answer:* kill it before the first bed, or keep it burning across the beds (hard here, since the damp weakens fire).
- **Creeping Squash** (a pumpkin trailing vines). Every 1.5 seconds it leaves a **vine** on the carpet tile it's on, and for 6 seconds that tile heals every fruit like a growth bed (not while they burn). Vines don't go on a real bed or on another vine. Fire on a vine, a fire patch or a burning fruit standing on it, kills it at once, and when the squash dies its vines wither within a second. *Answer:* kill it quickly, or keep fire on the carpet behind it.

**The Bell Tower**

- **Chimer** (a corn with a little brass bell). Every Chimer still walking makes the **clock run 25% faster**, up to twice as fast with four or more, so the strike comes sooner. The countdown still shows 3 seconds before it strikes. *Answer:* pick them off early: they're frail corn, but they come in numbers.
- **Gargoyle Gourd** (a grey stone squash with stubby wings). Between strikes it walks at pumpkin speed and takes **25% less damage**. While the clock silences your towers it **wakes up and moves three times as fast** (glowing faintly). The stairs still apply: slow going up, fast coming down. *Answer:* kill it between strikes, or slow it right before one.
**The Compact Stacks**

- **Bookworm Gourd** (a green segmented gourd in little spectacles). Pumpkin health, a little slower. Inside a bay it's **burrowed in the books**: only area damage reaches it (splash, mortars and other lobs, fire, puddles, the Organ's chord), and aimed towers ignore it until it's back out. One that **walks out of a bay alive jams that bay's crank** for the next break ("Jammed: a bookworm in the works").
- **Bookworm Queen** (bigger, with a little crown; late waves). Burrows the same way. When she pops she leaves a **cocoon**: after 4 seconds **two Bookworm Gourds** hatch from it, unless any splash or fire reaches it first.

**The Flooded Basement**

- **Water Melon** (a dark green melon in a snorkel). On a flooded tile it walks **30% faster** instead of slower. On dry ground it's an ordinary melon. *Answer:* hit it before the water rises, or freeze the water under it.
- **Drain Gourd** (a grey gourd with a pipe plug; late waves). If one **gets through** (or is still standing when the wave ends), the water **can't drain**: the low floor stays flooded through the break and the next wave **starts at level 1** ("A Drain Gourd's plugged the drain"; the Coming up bar says "Starts flooded"). *Answer:* pop every one, and the low ground is dry again for the next break.

## Difficulty

| Level | Fruit health | Fruit speed |
|---|---|---|
| Story | 0.75× | 0.9× |
| Normal | 1× | 1× |
| Melongeddon | 1× on the first wave, climbing to 4× on the last | 1.12× |
| Overdue | 1.2× on the first wave, climbing to 4.5× on the last | 1.15× |

On Melongeddon and Overdue the extra health builds slowly at first and piles up late: the first third of a night is about as tough as it used to be, and the last few waves are much tougher. Halfway through a Midnight night, Melongeddon fruit have about 1.75× health and Overdue about 2×.

Harder levels change only the fruit; your towers, seeds and upgrades work the same on every level.

Two rooms ease off a little more on the lower levels. On Story, the Greenhouse sends a quarter fewer fruit in its crowds from wave 9, and the Siege's animals walk at 80% of their Story speed. On Normal, the Siege sends 15% fewer from wave 6.

## Bookmarks

Bookmarks are permanent unlocks you earn across runs. Equip one at a time on the setup screen.

| Bookmark | Effect | How to unlock |
|---|---|---|
| Seed Fund | +30 starting seeds | Restore The Mezzanine |
| Spare Stack | +2 stacks | Restore Rare Books |
| Back-room Key | Your first back-room upgrade each night is free | Restore The Great Hall |
| Bulk Order | Every cannon costs 5 less | Restore The Archive |
| Late Fees | +1 seed per kill | Restore The Reading Room |

## Grand Catalogue

**Anything locked opens it.** A locked keeper, room, bookmark, keeper tower or appearance option says which room unlocks it and how many fragments you have against its cost ("Restore The Archive in the Grand Catalogue (7 of 10 fragments)"). Tap it (or **Open the Catalogue** under it) and the Catalogue opens over whatever screen you're on, scrolled to that room, with the locked thing highlighted. During a night it holds the board still while it's open; what you restore then opens from your next night. `Esc` or **Back** closes it.

The library is in pieces. You put it back together with **Catalogue Fragments**, and every room you restore opens something for good: a map, a keeper, a bookmark, a keeper tower, or a cosmetic. Open **Grand Catalogue** from the title menu (or the **fragments** link under the keepers on Setup). The header shows your fragments, rooms restored and shelves restored.

**Earning fragments** (shown on the end card, with a breakdown):

| | Fragments |
|---|---|
| Win a story night | Story 1, Normal 2, Melongeddon 3, Overdue 4 |
| Win the Overflow | +1 on top |
| Win the Siege | +1 on top |
| Pop Karl | +1 (once a night) |
| Lose a story night after clearing wave 10 | 1 |
| Endless | 1 for every 10 waves |
| An achievement | its tier: 1, 2 or 3, paid once |

**Rooms** (the **Rooms** tab, in any order you like). A room you can afford has a gold **Restore** button; it asks once, then lights up and lists what it unlocked.

| Room | Cost | Unlocks |
|---|---|---|
| The Stacks | free (open from the start) | The Stacks and The Annex maps; Mynxi, Vaelithra, Sir Michael |
| The Mezzanine | 3 | The Mezzanine map; the Legal Elf; Seed Fund |
| Rare Books | 6 | Rare Books map; Ooze Clues; Spare Stack |
| The Archive | 10 | The Archive map; Dr. Samodovol; Bulk Order; Mynxi's Reserve Desk |
| The Great Hall | 15 | The Great Hall map; Quackarot; Back-room Key |
| The Reading Room | 20 | The Reading Room map; Asser Mälkki; Late Fees |
| The Sorting Room | 14 | The Sorting Room map |
| The Greenhouse | 18 | The Greenhouse map |
| The Bell Tower | 24 | The Bell Tower map |
| The Bindery | 12 | Carpet colours and keeper-card frames |
| The Restricted Section | 30 | A gilded title screen and the Archivist's frame |

The Overflow, Endless and every difficulty are always open. **Locked keepers** show dimmed on Setup with the room that opens them. Cosmetics are chosen in Settings under **Appearance**, once you have one; they never change play.

**Shelves** (the **Shelves** tab): every achievement is a book spine on one of six bookcases, coloured and titled once you've earned it, a dusty gap until then. Tap one to read it, see what it pays and how close you are. Finish a bookcase and its lamp lights. Achievements are checked when a night ends, won or lost, and the end card lists any shelves that night restored.

If you played before the Catalogue existed, nothing is lost: on the first load every room with something you had already unlocked (a map, a bookmark, a keeper tower, or any keeper you've played) is restored for free, and achievements you'd already earned pay their fragments.

**Circulation Desk** (8)

- **First Night**: Win any story night.
- **Librarian**: Win a night on Normal or harder.
- **Melongeddon Survivor**: Win a night on Melongeddon or harder.
- **Overdue**: Win a night on Overdue.
- **The Chute Holds**: Win the Overflow.
- **Endless Reader**: Reach wave 20 in Endless.
- **The Long Night**: Reach wave 30 in Endless.
- **Karl's Nightmare**: Pop Karl on Melongeddon or harder.

**Staff Room** (15)

- **Mynxi's Favourite**: Win a story night as Mynxi.
- **Cauldron Keeper**: Win a story night as Vaelithra.
- **Knight of the Stacks**: Win a story night as Sir Michael.
- **By the Book**: Win a story night as the Legal Elf.
- **Ooze and Order**: Win a story night as Ooze Clues.
- **Scholar's Victory**: Win a story night as Dr. Samodovol.
- **Duck in the Library**: Win a story night as Quackarot.
- **Sisu**: Win a story night as Asser Mälkki.
- **Full Staff**: Win with every keeper.
- **The Librarian's Pet**: Win 10 nights as the same keeper.
- **Full Armoury**: Win as Sir Michael once in each armour.
- **Well Read**: As Dr. Samodovol, win a night taking the Doctor's pick at least 3 times.
- **Off the Shelf**: As Dr. Samodovol, win a night without taking a single Doctor's pick.
- **Power Level: Absurd**: As Quackarot, win a night after going golden (Over Nine Thousand Quacks).
- **Unbroken**: As Asser, win a night after Sisu reached its cap.
- **Field Dressing**: As Asser, have the Lion Blade mend 20 stacks in one night.

**Reference** (10)

- **Minimalist**: Win a story night building 5 or fewer towers (sold ones count).
- **No Signature**: Win a story night without building any of your keeper's own towers.
- **Signature Only**: Win a story night building nothing but your keeper's own towers and Melon cannons.
- **Seed Hoarder**: Win a story night with 500 or more seeds in hand.
- **Stack Saver**: Win a story night without losing a stack (or having one absorbed).
- **Overflow Master**: Win the Overflow without losing a stack to the chute.
- **Back Room Ban**: Win a story night without buying a fitting.
- **Still Standing**: Win a story night after dropping to 1 stack.
- **Chaos Librarian**: Win the Overflow with three late slips on (the most the desk will stamp).
- **Perfect Night**: Win on Melongeddon or harder with no stack lost, nothing absorbed and no tower sold.

**The Workshop** (14)

- **Ki-mail**: The Quack-Liber's ki blasts get 100 kills, across all nights.
- **Chain Reaction**: One Card Catalogue shot kills 3 fruit.
- **Knockback King**: The Dragonfire Trebuchet moves 30 fruit in one night.
- **Slow Cooker**: Have 10 fruit slowed at the same moment.
- **Justice Served**: The Scales of Justice land the kill on Karl.
- **Mimic Feast**: The Mimic Chest swallows 30 fruit in one night.
- **Stonecutter**: Kill 20 pits with direct hits, across all nights.
- **Nothing Borrowed**: Win Midnight with no borrower reaching the door on the last wave.
- **Return to Sender**: Kill 30 Express Corn while they're on a belt, across all nights.
- **Opened by Mistake**: Kill a Parcel before its wrapping comes off.
- **Weeded**: Win the Greenhouse without a single Sprout growing into a melon.
- **Pruned**: Kill 10 Creeping Squash, across all nights.
- **Quiet Hours**: Win the Bell Tower with no strike hurried 3 s or more by Chimers. (Each Chimer alive gains the clock a quarter of a second a second, so one left walking for 12 s, or two for 6 s, is too long.)
- **Caught Napping**: Kill a Gargoyle Gourd while the clock is silencing your towers.

**Atlas Room** (13)

- **Map Explorer**: Win a night on every room you can pick.
- **Difficulty Tour**: Win a night on every difficulty.
- **Produce Massacre**: 1,000 kills across all nights.
- **Compost Heap**: 10,000 kills across all nights.
- **Fragment Collector**: Earn 10 fragments in total.
- **Restorer**: Restore your first room, other than The Stacks.
- **Archivist**: Restore every room.

The Atlas Room's **Courtyard** set, for the Siege:

- **The Siege Holds**: Win the Siege.
- **Siege Breaker**: Win the Siege on Melongeddon or harder.
- **Let Them Fight**: 25 goose-and-cat fights in one night.
- **Protocol Engaged**: The Anti-Geese Protocol throws 10 geese in one night.
- **Out of the Box**: Knock the box off all 13 Box Cats in one Siege.
- **Only One Life**: Kill a Private Whiskers with a single hit before Nine Lives can trigger.


**Restricted Section** (3)

Three secret shelves. They show "???" until you earn them.

## Strategy tips

- **Build early.** Spend your starting seeds before wave 1; seeds in your pocket don't pop fruit.
- **Corners are gold.** A cannon on the inside of a bend covers two stretches of carpet.
- **Mix your tabs.** Damage pops fruit, Control slows them so damage has time to work, and Support makes everything else better. A Freeze or Still in front of a Mortar is a classic pair.
- **Read the guards.** Shelled melons laugh at Seed Spitters; husked corn ignores slows; damp pumpkins don't burn. One Peeler fixes all three.
- **Use your keeper's tower.** Place Memec's Mimic Chest right next to the carpet, the History Lectern anywhere safe (it only watches), the Doctor's Study among the cannons you'll keep, and the Card Catalogue where its long reach covers the most carpet.
- **Pick upgrades that match your towers.** The small tag beside each card's name says what it reaches ("Cannons", "Puddles", "The ledger"): Heavy Caliber does nothing for a board of Fly Hives.
- **Save for Karl.** He has a lot of health and costs 3 stacks if he gets through. A Long Reader or Bookworm helps.
- **On the Overflow, guard both ends.** Put at least one cannon and a Peeler near the chute before wave 6.
- **Speed up quiet waves.** Use `+` for 2× or 3× when a wave is under control, and `P` to pause and think.

Good luck. The produce does not send condolences.
