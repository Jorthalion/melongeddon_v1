// Which track plays when, and how tracks fade, loop and pause. No DOM and no Web Audio: audio.ts supplies
// the decks (media elements), so tests can drive this with fake ones.
import { endlessKarlWave, type Phase } from "./rules.ts";

export type Track = "menu" | "night" | "finale" | "victory" | "defeat";

/** In public/music (relative URLs, like the sprites). A replaced track needs a new file name: sw.js keeps them by name. */
export const TRACK_FILES: Record<Track, string> = {
  menu: "music/midnight-library.mp3",
  night: "music/midnight-library-keepers.mp3",
  finale: "music/last-orders.mp3",
  victory: "music/returned-on-time.mp3",
  defeat: "music/overdue.mp3",
};

/** Where the run is, for the finale: the wave on the board and how many the night has (0 in Endless). */
export interface RunAt {
  wave: number;
  waveCount: number;
}

/**
 * Menus, Setup and the intro share one track; the night has its own from first prep. Last Orders takes over
 * from the card before the last wave through that wave (in Endless, the waves Karl comes on), and Victory and
 * Defeat each have their own.
 */
export function trackFor(phase: Phase, run?: RunAt): Track {
  if (phase === "victory") return "victory";
  if (phase === "defeat") return "defeat";
  if (phase === "consequence") return "finale";
  if (phase === "combat" && run && isFinaleWave(run)) return "finale";
  return phase === "prep" || phase === "combat" || phase === "upgrade" ? "night" : "menu";
}

function isFinaleWave({ wave, waveCount }: RunAt) {
  return waveCount > 0 ? wave >= waveCount : endlessKarlWave(wave);
}

// Seconds.
export const CROSSFADE = 2;
export const LOOP_FADE = 3;
export const OFF_FADE = 0.2;
export const RETRY_AFTER = 30;

export interface Deck {
  /** Load a track and play it from `at` seconds. */
  start(track: Track, at: number): void;
  resume(): void;
  pause(): void;
  level(v: number): void;
  time(): number;
  /** 0 until it is known. */
  duration(): number;
  ended(): boolean;
  failed(): boolean;
}

interface Slot {
  deck: Deck;
  track: Track | null;
  /** Fade position, 0 to 1; the deck hears the equal-power curve of it. */
  fade: number;
  playing: boolean;
  /** The end of a track whose next loop has already started: never brought back. */
  tail: boolean;
}

export interface MusicState {
  track: Track;
  /** False when muted or the music setting is off: fades out, then pauses in place. */
  on: boolean;
  /** Tab hidden: pauses at once and picks up where it was. */
  hidden: boolean;
}

export class MusicMixer {
  private slots: Slot[];
  private current: Slot | null = null;
  private menuAt = 0;
  /** The on/off fade, over everything. */
  private gain = 0;
  private clock = 0;
  private retryAt: Partial<Record<Track, number>> = {};
  /** True while the wanted track can't be played: audio.ts plays the harpsichord loop instead. */
  fallback = false;

  constructor(decks: Deck[]) {
    this.slots = decks.map((deck) => ({ deck, track: null, fade: 0, playing: false, tail: false }));
  }

  /** After a user gesture: play again anything the browser refused to start without one. */
  kick() {
    for (const s of this.slots) if (s.track && s.playing && !s.deck.ended()) s.deck.resume();
  }

  tick(dt: number, want: MusicState) {
    // A late tick (a slow phone, a tab coming back) must not jump a fade.
    const step = Math.min(dt, 0.25);
    this.clock += dt;
    if (want.hidden) {
      this.hold();
      return;
    }
    const was = this.gain;
    this.gain = approach(this.gain, want.on ? 1 : 0, step / OFF_FADE);
    if (!want.on && this.gain === 0) {
      if (was !== 0) for (const s of this.slots) this.apply(s);
      this.hold();
      return;
    }
    if (want.on) {
      for (const s of this.slots) {
        if (!s.track || s.playing) continue;
        s.playing = true;
        if (!s.deck.ended()) s.deck.resume();
      }
      this.choose(want.track);
    }
    for (const s of this.slots) {
      if (!s.track) continue;
      s.fade = approach(s.fade, s === this.current ? 1 : 0, step / (s.tail ? LOOP_FADE : CROSSFADE));
      if (s !== this.current && s.fade === 0) this.free(s);
      else this.apply(s);
    }
  }

  private choose(track: Track) {
    const cur = this.current;
    if (cur?.track && cur.deck.failed()) {
      this.retryAt[cur.track] = this.clock + RETRY_AFTER;
      this.free(cur);
      this.current = null;
    }
    if (this.current?.track !== track) {
      if ((this.retryAt[track] ?? 0) > this.clock) {
        this.current = null; // anything else playing fades out
        this.fallback = true;
        return;
      }
      const back = this.slots.find((s) => s.track === track && !s.tail && !s.deck.failed() && !s.deck.ended());
      if (back) this.current = back;
      else this.begin(track, track === "menu" ? this.menuAt : 0);
    } else {
      const { deck } = this.current;
      const len = deck.duration();
      if (deck.ended() || (len > LOOP_FADE * 2 && deck.time() >= len - LOOP_FADE)) {
        this.current.tail = true;
        this.begin(track, 0);
      }
    }
    this.fallback = false;
  }

  private begin(track: Track, at: number) {
    const others = this.slots.filter((s) => s !== this.current);
    const slot = others.find((s) => !s.track) ?? others.reduce((a, b) => (a.fade <= b.fade ? a : b));
    this.free(slot);
    slot.track = track;
    slot.playing = true;
    slot.deck.start(track, at);
    this.current = slot;
  }

  private free(s: Slot) {
    if (s.track === "menu" && !s.tail && !s.deck.failed()) this.menuAt = s.deck.ended() ? 0 : s.deck.time();
    s.track = null;
    s.fade = 0;
    s.tail = false;
    s.deck.level(0);
    if (s.playing) s.deck.pause();
    s.playing = false;
  }

  private hold() {
    for (const s of this.slots) {
      if (s.playing) s.deck.pause();
      s.playing = false;
    }
  }

  private apply(s: Slot) {
    s.deck.level(Math.sin((s.fade * Math.PI) / 2) * this.gain);
  }
}

function approach(v: number, to: number, by: number) {
  return v < to ? Math.min(to, v + by) : Math.max(to, v - by);
}
