/**
 * Sound effects are synthesized with Web Audio; the music is MP3s in public/music (music.ts says which plays when).
 * - tone(): small UI blips.
 * - playSfx(): game cues raised by the engine (world.sfx).
 * - setMusicPhase(): follows the game's phase. If a track can't be loaded, a quiet procedural harpsichord
 *   loop plays instead; combat adds a bass pulse to it.
 */
import type { Sfx, TowerKind } from "./engine.ts";
import { MusicMixer, TRACK_FILES, trackFor, type Deck, type RunAt, type Track } from "./music.ts";
import type { Phase } from "./rules.ts";
import { load, save } from "../lib/storage.ts";

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let sfxBus: GainNode | null = null;
let musicBus: GainNode | null = null;
let noise: AudioBuffer | null = null;

let muted = load("melongeddon:muted") === "1";
let musicOn = load("melongeddon:music") !== "0";

export function isMuted() {
  return muted;
}

export function setMuted(next: boolean) {
  muted = next;
  save("melongeddon:muted", next ? "1" : "0");
  if (master && ctx) master.gain.setTargetAtTime(next ? 0 : 1, ctx.currentTime, 0.03);
}

export function isMusicOn() {
  return musicOn;
}

export function setMusicOn(next: boolean) {
  musicOn = next;
  save("melongeddon:music", next ? "1" : "0");
  if (musicBus && ctx) musicBus.gain.setTargetAtTime(musicLevel(), ctx.currentTime, 0.2);
}

const MUSIC_LEVEL = 0.55;
/** How loud the music plays while the pause menu is open, as a share of its usual level. */
export const PAUSE_DUCK = 0.4;
let ducked = false;

function musicLevel() {
  return musicOn ? MUSIC_LEVEL * (ducked ? PAUSE_DUCK : 1) : 0;
}

/** Quiets the music while the pause menu is open (same track, same place), and brings it back after. */
export function setMusicDucked(next: boolean) {
  if (next === ducked) return;
  ducked = next;
  if (musicBus && ctx) musicBus.gain.setTargetAtTime(musicLevel(), ctx.currentTime, 0.25);
}

export function unlockAudio() {
  if (typeof window === "undefined") return;
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return;
  if (!ctx) {
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 1;
    master.connect(ctx.destination);
    sfxBus = ctx.createGain();
    sfxBus.gain.value = 0.9;
    sfxBus.connect(master);
    musicBus = ctx.createGain();
    musicBus.gain.value = musicLevel();
    musicBus.connect(master);
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === "suspended") void ctx.resume();
  startMusic();
  mixer?.kick();
}

const ready = () => ctx && ctx.state === "running" && !muted;

// ---------- building blocks ----------

interface Voice {
  freq: number;
  to?: number;
  dur: number;
  type?: OscillatorType;
  gain?: number;
  at?: number;
  attack?: number;
  bus?: GainNode | null;
}

function voice({ freq, to, dur, type = "triangle", gain = 0.05, at = 0, attack = 0.004, bus = sfxBus }: Voice) {
  if (!ctx || !bus) return;
  const t = ctx.currentTime + at;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (to) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g);
  g.connect(bus);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function hiss({ dur, gain = 0.05, at = 0, filter = "lowpass", freq = 900, q = 0.8, to }: {
  dur: number;
  gain?: number;
  at?: number;
  filter?: BiquadFilterType;
  freq?: number;
  q?: number;
  to?: number;
}) {
  if (!ctx || !sfxBus || !noise) return;
  const t = ctx.currentTime + at;
  const src = ctx.createBufferSource();
  src.buffer = noise;
  src.playbackRate.value = 0.8 + Math.random() * 0.4;
  const f = ctx.createBiquadFilter();
  f.type = filter;
  f.frequency.setValueAtTime(freq, t);
  if (to) f.frequency.exponentialRampToValueAtTime(to, t + dur);
  f.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f);
  f.connect(g);
  g.connect(sfxBus);
  src.start(t, Math.random() * 0.5);
  src.stop(t + dur + 0.02);
}

const vary = (n: number, spread = 0.08) => n * (1 + (Math.random() * 2 - 1) * spread);

/** UI blip (buttons, menus). */
export function tone(freq: number, dur = 0.08, type: OscillatorType = "square", gain = 0.04) {
  if (!ready()) return;
  voice({ freq, dur, type, gain });
}

// ---------- game cues ----------

const lastPlayed = new Map<string, number>();
/** Minimum seconds between two plays of the same cue, so a big wave stays listenable. */
const GAP: Record<string, number> = { fire: 0.07, pop: 0.045, leak: 0.12, build: 0.05, sell: 0.05 };

function throttled(key: string, gap: number) {
  if (!ctx) return true;
  const now = ctx.currentTime;
  if (now - (lastPlayed.get(key) ?? -1) < gap) return true;
  lastPlayed.set(key, now);
  return false;
}

function fire(kind: TowerKind | undefined) {
  if (throttled(`fire:${kind}`, GAP.fire)) return;
  switch (kind) {
    case "mortar":
    case "trebuchet":
      voice({ freq: vary(130), to: 45, dur: 0.22, type: "sine", gain: 0.09 });
      hiss({ dur: 0.12, gain: 0.04, freq: 500 });
      break;
    case "quackliber":
      // A ki blast: a quick rising charge, then the release.
      voice({ freq: vary(260, 0.05), to: 780, dur: 0.12, type: "sine", gain: 0.035 });
      voice({ freq: vary(520, 0.05), to: 160, dur: 0.14, type: "triangle", gain: 0.04, at: 0.11 });
      hiss({ dur: 0.1, gain: 0.03, freq: 1600, to: 600, at: 0.11 });
      break;
    case "pamphlet":
      // A soft "fwump" as the Post goes off down the straight.
      voice({ freq: vary(180), to: 60, dur: 0.18, type: "sine", gain: 0.08 });
      hiss({ dur: 0.16, gain: 0.05, freq: 900, to: 200 });
      break;
    case "driver":
      // Instant Quackmission: a quick bright blink, there and gone.
      voice({ freq: vary(1320, 0.05), to: 1980, dur: 0.06, type: "sine", gain: 0.03 });
      voice({ freq: vary(1980, 0.05), to: 990, dur: 0.08, type: "sine", gain: 0.025, at: 0.06 });
      break;
    case "fire":
      hiss({ dur: 0.22, gain: 0.05, filter: "bandpass", freq: 1400, to: 500, q: 1.2 });
      break;
    case "freeze":
      voice({ freq: vary(1700, 0.04), to: 1100, dur: 0.14, type: "sine", gain: 0.025 });
      voice({ freq: vary(2550, 0.04), dur: 0.1, type: "sine", gain: 0.012, at: 0.02 });
      break;
    case "still":
    case "lantern":
    case "compost":
      break;
    case "spitter":
      voice({ freq: vary(900, 0.12), to: 500, dur: 0.035, type: "square", gain: 0.012 });
      break;
    case "ballista":
      voice({ freq: vary(220), to: 110, dur: 0.18, type: "sawtooth", gain: 0.03 });
      hiss({ dur: 0.14, gain: 0.04, filter: "bandpass", freq: 2200, to: 800, q: 2 });
      break;
    case "reader":
    case "scales":
      hiss({ dur: 0.09, gain: 0.08, filter: "highpass", freq: 1500 });
      voice({ freq: 1400, to: 300, dur: 0.18, type: "triangle", gain: 0.04 });
      break;
    case "honey":
      voice({ freq: 180, to: 90, dur: 0.22, type: "sine", gain: 0.06 });
      hiss({ dur: 0.12, gain: 0.03, freq: 500, to: 200 });
      break;
    case "stomp":
      voice({ freq: 70, to: 38, dur: 0.32, type: "sine", gain: 0.12 });
      hiss({ dur: 0.18, gain: 0.07, freq: 400, to: 120 });
      break;
    case "press":
      hiss({ dur: 0.22, gain: 0.07, freq: 900, to: 300 });
      voice({ freq: 140, to: 90, dur: 0.15, type: "square", gain: 0.03 });
      break;
    case "organ":
      [262, 330, 392].forEach((f) => voice({ freq: f, dur: 0.7, type: "sawtooth", gain: 0.012, attack: 0.04 }));
      break;
    case "scope":
      voice({ freq: 1800, to: 900, dur: 0.12, type: "triangle", gain: 0.04 });
      hiss({ dur: 0.06, gain: 0.05, filter: "highpass", freq: 2500 });
      break;
    case "bell":
      [1046, 1568, 2093].forEach((f, i) => voice({ freq: f, dur: 1.1 - i * 0.3, type: "sine", gain: 0.03 - i * 0.008 }));
      break;
    case "hive":
      voice({ freq: vary(190, 0.1), dur: 0.12, type: "sawtooth", gain: 0.008 });
      break;
    case "ink":
    case "cauldron":
      voice({ freq: vary(300), to: 120, dur: 0.1, type: "sine", gain: 0.05 });
      break;
    case "peeler":
      hiss({ dur: 0.08, gain: 0.04, filter: "bandpass", freq: 3000, to: 1500, q: 3 });
      break;
    case "bookworm":
    case "mimic":
      voice({ freq: vary(160), to: 240, dur: 0.12, type: "triangle", gain: 0.03 });
      break;
    default:
      voice({ freq: vary(190), to: 75, dur: 0.1, type: "sine", gain: 0.06 });
      hiss({ dur: 0.05, gain: 0.02, freq: 1200 });
  }
}

export function playSfx(cue: Sfx) {
  if (!ready()) return;
  switch (cue.kind) {
    case "fire":
      fire(cue.tower);
      break;
    case "pop":
      if (throttled("pop", GAP.pop)) return;
      hiss({ dur: 0.08, gain: 0.06, freq: vary(1000, 0.2), to: 300 });
      voice({ freq: vary(420, 0.15), to: 140, dur: 0.07, type: "triangle", gain: 0.035 });
      break;
    case "bossPop":
      hiss({ dur: 0.5, gain: 0.12, freq: 900, to: 120 });
      voice({ freq: 160, to: 40, dur: 0.6, type: "sine", gain: 0.14 });
      [523, 659, 784].forEach((f, i) => voice({ freq: f, dur: 0.3, gain: 0.04, at: 0.25 + i * 0.09 }));
      break;
    case "leak":
      if (throttled("leak", GAP.leak)) return;
      voice({ freq: 110, to: 55, dur: 0.3, type: "square", gain: 0.035 });
      voice({ freq: 116, to: 58, dur: 0.3, type: "square", gain: 0.025 });
      break;
    case "build":
      if (throttled("build", GAP.build)) return;
      hiss({ dur: 0.04, gain: 0.05, filter: "bandpass", freq: 1800, q: 3 });
      voice({ freq: 330, dur: 0.08, gain: 0.05 });
      voice({ freq: 495, dur: 0.1, gain: 0.04, at: 0.06 });
      break;
    case "sell":
      if (throttled("sell", GAP.sell)) return;
      voice({ freq: 1320, dur: 0.08, type: "sine", gain: 0.035 });
      voice({ freq: 990, dur: 0.12, type: "sine", gain: 0.035, at: 0.07 });
      break;
    case "wave":
      voice({ freq: 196, dur: 0.28, type: "sawtooth", gain: 0.025, attack: 0.03 });
      voice({ freq: 294, dur: 0.45, type: "sawtooth", gain: 0.025, attack: 0.03, at: 0.22 });
      break;
    case "boss":
      [147, 139, 98].forEach((f, i) => voice({ freq: f, dur: 0.5, type: "sawtooth", gain: 0.035, attack: 0.04, at: i * 0.32 }));
      voice({ freq: 55, dur: 1.4, type: "sine", gain: 0.1, attack: 0.1 });
      break;
    case "clear":
      [392, 494, 587].forEach((f, i) => voice({ freq: f, dur: 0.22, gain: 0.045, at: i * 0.08 }));
      break;
    case "rumble":
      // Rolling shelves: a heavy low rumble with a grinding hiss.
      voice({ freq: 55, to: 42, dur: 0.6, type: "sawtooth", gain: 0.05, attack: 0.05 });
      hiss({ dur: 0.5, gain: 0.04, freq: 300, to: 160 });
      break;
    case "creak":
      // The signpost swings round: a low wooden creak and a knock.
      voice({ freq: 140, to: 95, dur: 0.32, type: "sawtooth", gain: 0.03, attack: 0.02 });
      voice({ freq: 70, dur: 0.12, type: "triangle", gain: 0.05, at: 0.3 });
      break;
    case "objection":
      // A gavel crack: a sharp wooden knock, a second one, and a low thud under them.
      hiss({ dur: 0.05, gain: 0.12, filter: "bandpass", freq: 2400, q: 2 });
      voice({ freq: 220, to: 110, dur: 0.09, type: "triangle", gain: 0.09 });
      hiss({ dur: 0.05, gain: 0.1, filter: "bandpass", freq: 2200, q: 2, at: 0.16 });
      voice({ freq: 200, to: 100, dur: 0.1, type: "triangle", gain: 0.08, at: 0.16 });
      voice({ freq: 70, dur: 0.3, type: "sine", gain: 0.1, at: 0.02 });
      break;
    case "golden":
      // Powering up: a long rising roar under a bright chord.
      voice({ freq: 110, to: 440, dur: 1.1, type: "sawtooth", gain: 0.04, attack: 0.05 });
      [523, 659, 784, 1047].forEach((f, i) => voice({ freq: f, dur: 0.4, gain: 0.035, at: 0.5 + i * 0.07 }));
      hiss({ dur: 0.9, gain: 0.05, freq: 600, to: 2400 });
      break;
    case "victory":
      [392, 494, 587, 784].forEach((f, i) => voice({ freq: f, dur: i === 3 ? 0.9 : 0.25, gain: 0.05, at: i * 0.14 }));
      voice({ freq: 196, dur: 1.2, type: "sine", gain: 0.06, at: 0.42 });
      break;
    case "defeat":
      [294, 277, 233, 147].forEach((f, i) => voice({ freq: f, dur: i === 3 ? 1.1 : 0.32, gain: 0.05, at: i * 0.22 }));
      break;
  }
}

// ---------- music ----------

/** How loud the tracks play (they average about -18 dB on their own; the cues peak at about 0.1). */
const TRACK_LEVEL = 0.22;

let phase: Phase = "coldopen";
let run: RunAt | undefined;
let mixer: MusicMixer | null = null;
let lastTick = 0;

const trackUrls = new Map<Track, Promise<string>>();

/**
 * A track's URL for a media element: the whole file as a blob (5 MB, still compressed). Streaming by byte ranges
 * breaks under the service worker: Chrome drops a track whose ranges come partly from the network and partly
 * from the worker's saved copy. The desktop app plays its file directly.
 */
function trackUrl(track: Track): Promise<string> {
  let url = trackUrls.get(track);
  if (!url) {
    url =
      location.protocol === "file:"
        ? Promise.resolve(TRACK_FILES[track])
        : fetch(TRACK_FILES[track]).then(async (r) => {
            if (!r.ok) throw new Error(`music: ${r.status}`);
            return URL.createObjectURL(await r.blob());
          });
    trackUrls.set(track, url);
    url.catch(() => trackUrls.delete(track)); // a later try fetches again
  }
  return url;
}

/** One media element. It decodes as it plays: a track decoded whole would take 75 MB. */
function makeDeck(): Deck {
  const el = new Audio();
  el.preload = "none";
  // Web Audio plays silence for a file:// element (the desktop app), so there the element's own volume is used.
  // Elsewhere a gain node is, because iPhones ignore an element's volume.
  let gain: GainNode | null = null;
  if (ctx && master && location.protocol !== "file:") {
    gain = ctx.createGain();
    gain.gain.value = 0;
    ctx.createMediaElementSource(el).connect(gain);
    gain.connect(master);
  } else el.volume = 0;
  let failed = false;
  let heard = 0;
  /** Counts starts, so a track that loads late can tell it is no longer wanted. */
  let run = 0;
  /** Where to begin once the track has loaded; null when it has. */
  let pending: number | null = null;
  let wanted = false;
  const play = () => {
    wanted = true;
    if (pending !== null) return;
    const mine = run;
    void el.play().catch((e: unknown) => {
      // Refused without a gesture (kick() tries again) or cut short by a pause: not a broken track.
      const name = (e as { name?: string } | null)?.name;
      if (mine === run && name !== "NotAllowedError" && name !== "AbortError") failed = true;
    });
  };
  el.addEventListener("error", () => {
    if (pending === null) failed = true;
  });
  return {
    start(track: Track, at: number) {
      run += 1;
      const mine = run;
      failed = false;
      pending = at;
      wanted = true;
      el.pause();
      trackUrl(track).then(
        (url) => {
          if (mine !== run) return;
          pending = null;
          el.src = url;
          if (at > 0) el.currentTime = at;
          if (wanted) play();
        },
        () => {
          if (mine === run) failed = true;
        },
      );
    },
    resume: play,
    pause() {
      wanted = false;
      el.pause();
    },
    level(v: number) {
      if (v === heard) return;
      heard = v;
      if (gain && ctx) gain.gain.setTargetAtTime(v * TRACK_LEVEL, ctx.currentTime, 0.03);
      else el.volume = v * TRACK_LEVEL;
    },
    time: () => pending ?? el.currentTime,
    duration: () => (pending === null && Number.isFinite(el.duration) ? el.duration : 0),
    ended: () => pending === null && el.ended,
    failed: () => failed,
  };
}

function tickMusic() {
  if (!ctx || !mixer) return;
  const now = performance.now();
  const dt = (now - lastTick) / 1000;
  lastTick = now;
  mixer.tick(dt, { track: trackFor(phase, run), on: musicOn && !muted && ctx.state === "running", hidden: document.hidden });
  scheduleLoop();
}

// The fallback loop.
let timer: ReturnType<typeof setInterval> | null = null;
let nextNote = 0;
let step = 0;

// D minor, four bars: i – VI – III – VII, played as a harpsichord-ish arpeggio.
const CHORDS = [
  [146.83, 174.61, 220.0, 293.66], // Dm
  [116.54, 146.83, 174.61, 233.08], // Bb
  [130.81, 174.61, 220.0, 261.63], // F/C
  [130.81, 164.81, 196.0, 261.63], // C
];
const PATTERN = [0, 2, 1, 3, 2, 1, 3, 2];
const EIGHTH = 60 / 84 / 2;

export function setMusicPhase(next: Phase, at?: RunAt) {
  phase = next;
  run = at;
}

function startMusic() {
  if (timer || !ctx) return;
  nextNote = ctx.currentTime + 0.1;
  // Three: a loop's end and its restart can still be fading when the track changes.
  mixer = new MusicMixer([makeDeck(), makeDeck(), makeDeck()]);
  lastTick = performance.now();
  timer = setInterval(tickMusic, 60);
  document.addEventListener("visibilitychange", tickMusic);
}

function scheduleLoop() {
  if (!ctx || !musicBus || ctx.state !== "running") return;
  // Re-sync after the tab was hidden instead of firing a burst of late notes.
  if (nextNote < ctx.currentTime - 0.2) nextNote = ctx.currentTime + 0.05;
  while (nextNote < ctx.currentTime + 0.25) {
    if (mixer?.fallback && musicOn && !muted && !document.hidden) playStep(step, nextNote - ctx.currentTime);
    nextNote += EIGHTH;
    step = (step + 1) % (CHORDS.length * PATTERN.length);
  }
}

function playStep(s: number, at: number) {
  const chord = CHORDS[Math.floor(s / PATTERN.length)];
  const beat = s % PATTERN.length;
  const note = chord[PATTERN[beat]] * 2;
  voice({ freq: note, dur: 0.5, type: "triangle", gain: 0.03, at, bus: musicBus });
  voice({ freq: note * 2, dur: 0.18, type: "sine", gain: 0.006, at, bus: musicBus });
  if (beat === 0) {
    voice({ freq: chord[0] / 2, dur: EIGHTH * 8, type: "sine", gain: 0.035, attack: 0.3, at, bus: musicBus });
  }
  if (phase === "combat" && beat % 2 === 0) {
    voice({ freq: chord[0] / 2, to: chord[0] / 2.6, dur: 0.16, type: "square", gain: 0.012, at, bus: musicBus });
  }
}
