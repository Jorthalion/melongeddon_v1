# Music prompts: the screens that should sound different

**In the game today:** five Suno instrumentals in `public/music`.

| Track | File | Plays on |
|---|---|---|
| Midnight Library | `midnight-library.mp3` | Title, How to play, Settings, Grand Catalogue, Setup, the Intro |
| Midnight Library Keepers | `midnight-library-keepers.mp3` | The night, from the first prep, on every night and every room |
| Last Orders | `last-orders.mp3` | The card before a night's last wave, and that wave. In Endless, the waves Karl comes on |
| Returned on Time | `returned-on-time.mp3` | The Victory card |
| Overdue | `overdue.mp3` | The Defeat card |

`src/game/music.ts` (`trackFor`) picks the track from the game's phase and crossfades between them. **Still to make:** every night sounds alike. The Overflow (a flooded basement) and the Siege (geese and cats in the courtyard) have their own maps, enemies and art, but share Midnight's music. The Grand Catalogue and Endless could have their own too (tracks 4 to 7 below).

The Title, Setup and the Intro are fine on Midnight Library. The pause menu doesn't need a track: it already plays the current one at 40%.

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
| 1 | **Last Orders** (the finale, **in the game**) | `last-orders.mp3` | The card before the last wave ("Face it") and the whole last wave, on Midnight, the Overflow and the Siege. In Endless, the waves Karl comes with | 2–3 min, loops | Boss battle theme, driving and urgent, 150 bpm, pounding timpani and low brass, frantic harpsichord ostinato, racing staccato strings, a heavy pipe organ on the downbeats, choir chanting rising underneath, the night's melody played big and in a minor key, relentless, a dreadful giant melon rolling in, seamless loop, no fade-out ending |
| 2 | **Returned on Time** (victory, **in the game**) | `returned-on-time.mp3` | The Victory card | 1–2 min, loops | Triumphant then cosy, opens with a bright brass and harpsichord fanfare on the main melody, then settles into a warm, gentle major-key waltz, celesta and music box twinkling, strings swelling, relief and pride, the library is safe till morning, a candle-lit celebration, soft ending that can loop |
| 3 | **Overdue** (defeat, **in the game**) | `overdue.mp3` | The Defeat card | 1–2 min, loops | Melancholy and wry, slow, a lone out-of-tune music box winding down, sighing cello, sparse harpsichord in a minor key, a few comic low bassoon notes, soft rain, a quiet, sad-but-funny defeat, not tragic, hopeful last bars that lead into trying again, seamless loop |
| 4 | **The Overflow** (night two) | `the-overflow.mp3` | The whole Overflow night (and its Intro), up to the last wave | 3–4 min, loops | Underwater-tinged tower defence theme, mid-tempo 110 bpm, dripping pizzicato, glassy marimba and celesta like water droplets, pipes clanking as percussion, a deep wobbling bass, muffled echoing harpsichord as if from a flooded cellar, slow rising tension, damp, eerie and a little playful, seamless loop, no fade-out ending |
| 5 | **The Siege** (night three) | `the-siege.mp3` | The whole Siege night (and its Intro), up to the last wave | 3–4 min, loops | Medieval siege march, 120 bpm, war drums and snare rolls, bold horns and trumpets, a harpsichord playing a mock-heroic battle theme, comic honks from a bass clarinet (the geese), sneaky pizzicato (the cats), banners in the courtyard at night, militant but silly, seamless loop, no fade-out ending |
| 6 | **The Grand Catalogue** | `grand-catalogue.mp3` | The Grand Catalogue card (from the Title or Setup) | 2–3 min, loops | Slow, wistful and wonder-filled, 70 bpm, a music box and celesta carrying a gentle lullaby version of the main melody, soft harp arpeggios, warm string pads, distant choir, dust in lamplight, restoring old rooms and shelves one by one, peaceful and nostalgic, seamless loop |
| 7 | **Endless** (optional) | `the-long-night.mp3` | Endless and Acquisitions nights | 4–5 min, loops | Hypnotic, building tower defence theme, 128 bpm, a repeating harpsichord arpeggio that keeps adding layers, ticking clock percussion, pulsing low strings, choir swells every few bars, steady and endless, the night that never ends, long seamless loop, no fade-out ending |

**Next:** the Overflow and the Siege, so each night sounds like its own place.

---

## Wiring (for the rest)

`trackFor(phase, run)` in `src/game/music.ts` already plays Last Orders, Returned on Time and Overdue. For the rest, it also needs the night (and whether the Catalogue is open):

- `poster` / `prep` / `combat` / `upgrade` on the Overflow → The Overflow; on the Siege → The Siege; Endless and Acquisitions → The Long Night. The last wave keeps Last Orders.
- The Grand Catalogue card open → The Grand Catalogue.

Each new track is one entry in `TRACK_FILES` plus its rule, so they can arrive one at a time.
