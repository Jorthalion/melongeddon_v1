# Music prompts: the screens that should sound different

**In the game today:** two Suno instrumentals in `public/music`.

| Track | File | Plays on |
|---|---|---|
| Midnight Library | `midnight-library.mp3` | Title, How to play, Settings, Grand Catalogue, Setup, the Intro, Victory, Defeat |
| Midnight Library Keepers | `midnight-library-keepers.mp3` | The whole night, from the first prep to the last wave, on every night and every room |

`src/game/music.ts` (`trackFor`) picks the track from the game's phase and crossfades between them. That leaves three gaps:

1. **A win and a loss sound the same as the title screen.** Victory and Defeat use the menu track, so the end of a night has no payoff.
2. **The finale sounds like wave 3.** Karl's last wave plays the same loop as the rest of the night.
3. **Every night sounds alike.** The Overflow (a flooded basement) and the Siege (geese and cats in the courtyard) have their own maps, enemies and art, but share Midnight's music.

The Title, Setup and the Intro are fine on Midnight Library. The pause menu doesn't need a track: it should duck the music it's on (code, no prompt).

---

## How to make them

The two tracks were made in **Suno**, instrumental. To keep the new ones in the same voice:

- **Start from the existing track.** Use Suno's **Cover** (or **Persona**) on `Midnight Library Keepers` for the night tracks, and on `Midnight Library` for the end cards and the Catalogue. That keeps the same instruments and melody, and the prompts below change the mood. If you'd rather start fresh, the style text works on its own.
- **Instrumental on**, lyrics box: `[Instrumental]`.
- **Paste this at the end of every style box** (it's the shared sound):

> dark cosy gothic library, harpsichord, pizzicato strings, warm cello, music box, soft choir pads, candlelit, whimsical but eerie, instrumental, no vocals

- **Loops:** the game loops each track with a 3 s fade, so a track that **ends where it started** (same key, same energy, no big final chord) loops best. Add `seamless loop, no fade-out ending` for the looping tracks.
- **Send back** the MP3 (or WAV) with the name in the File column. A replaced track needs a new file name, because the offline cache keeps tracks by name.

---

## The tracks, most needed first

| # | Track | File | Plays on | Length | Style box (then the shared line) |
|---|---|---|---|---|---|
| 1 | **Last Orders** (the finale) | `last-orders.mp3` | The card before the last wave ("Face it") and the whole last wave, on Midnight, the Overflow and the Siege. In Endless, the waves Karl comes with | 2–3 min, loops | Boss battle theme, driving and urgent, 150 bpm, pounding timpani and low brass, frantic harpsichord ostinato, racing staccato strings, a heavy pipe organ on the downbeats, choir chanting rising underneath, the night's melody played big and in a minor key, relentless, a dreadful giant melon rolling in, seamless loop, no fade-out ending |
| 2 | **Returned on Time** (victory) | `returned-on-time.mp3` | The Victory card | 1–2 min, loops | Triumphant then cosy, opens with a bright brass and harpsichord fanfare on the main melody, then settles into a warm, gentle major-key waltz, celesta and music box twinkling, strings swelling, relief and pride, the library is safe till morning, a candle-lit celebration, soft ending that can loop |
| 3 | **Overdue** (defeat) | `overdue.mp3` | The Defeat card | 1–2 min, loops | Melancholy and wry, slow, a lone out-of-tune music box winding down, sighing cello, sparse harpsichord in a minor key, a few comic low bassoon notes, soft rain, a quiet, sad-but-funny defeat, not tragic, hopeful last bars that lead into trying again, seamless loop |
| 4 | **The Overflow** (night two) | `the-overflow.mp3` | The whole Overflow night (and its Intro), up to the last wave | 3–4 min, loops | Underwater-tinged tower defence theme, mid-tempo 110 bpm, dripping pizzicato, glassy marimba and celesta like water droplets, pipes clanking as percussion, a deep wobbling bass, muffled echoing harpsichord as if from a flooded cellar, slow rising tension, damp, eerie and a little playful, seamless loop, no fade-out ending |
| 5 | **The Siege** (night three) | `the-siege.mp3` | The whole Siege night (and its Intro), up to the last wave | 3–4 min, loops | Medieval siege march, 120 bpm, war drums and snare rolls, bold horns and trumpets, a harpsichord playing a mock-heroic battle theme, comic honks from a bass clarinet (the geese), sneaky pizzicato (the cats), banners in the courtyard at night, militant but silly, seamless loop, no fade-out ending |
| 6 | **The Grand Catalogue** | `grand-catalogue.mp3` | The Grand Catalogue card (from the Title or Setup) | 2–3 min, loops | Slow, wistful and wonder-filled, 70 bpm, a music box and celesta carrying a gentle lullaby version of the main melody, soft harp arpeggios, warm string pads, distant choir, dust in lamplight, restoring old rooms and shelves one by one, peaceful and nostalgic, seamless loop |
| 7 | **Endless** (optional) | `the-long-night.mp3` | Endless and Acquisitions nights | 4–5 min, loops | Hypnotic, building tower defence theme, 128 bpm, a repeating harpsichord arpeggio that keeps adding layers, ticking clock percussion, pulsing low strings, choir swells every few bars, steady and endless, the night that never ends, long seamless loop, no fade-out ending |

**If you only make three:** Last Orders, Returned on Time and Overdue. They change how every night ends, on every map.

---

## Wiring (for when they arrive)

`trackFor(phase)` grows to `trackFor(phase, night, isLastWave)`:

- `victory` → Returned on Time; `defeat` → Overdue.
- `consequence`, and `combat` on the last wave (or an Endless Karl wave) → Last Orders.
- `poster` / `prep` / `combat` / `upgrade` on the Overflow → The Overflow; on the Siege → The Siege; Endless and Acquisitions → The Long Night (or Keepers until it exists).
- The Grand Catalogue card open → The Grand Catalogue.
- The pause menu: same track, about half volume.

A track that isn't there yet falls back to today's two, so they can arrive one at a time.
