import { test } from "node:test";
import assert from "node:assert/strict";
import { statSync } from "node:fs";
import { endlessKarlWave, endlessWave } from "../src/game/rules.ts";
import { CROSSFADE, MusicMixer, RETRY_AFTER, TRACK_FILES, trackFor, type Deck, type Track } from "../src/game/music.ts";

const broken = new Set<Track>();

class Fake implements Deck {
  track: Track | null = null;
  at = 0;
  vol = 0;
  on = false;
  bad = false;
  starts = 0;
  start(track: Track, at: number) {
    this.track = track;
    this.at = at;
    this.on = true;
    this.bad = broken.has(track);
    this.starts += 1;
  }
  resume() {
    this.on = true;
  }
  pause() {
    this.on = false;
  }
  level(v: number) {
    this.vol = v;
  }
  time() {
    return this.at;
  }
  duration() {
    return 60;
  }
  ended() {
    return this.at >= 60;
  }
  failed() {
    return this.bad;
  }
}

function rig() {
  broken.clear();
  const decks = [new Fake(), new Fake(), new Fake()];
  const mixer = new MusicMixer(decks);
  const state = { track: "menu" as Track, on: true, hidden: false };
  const run = (seconds: number, each = () => {}) => {
    for (let i = 0; i < Math.round(seconds * 20); i++) {
      for (const d of decks) if (d.on) d.at = Math.min(60, d.at + 0.05);
      mixer.tick(0.05, state);
      each();
    }
  };
  const starts = () => decks.reduce((s, d) => s + d.starts, 0);
  return { decks, mixer, state, run, starts, live: () => decks.filter((d) => d.on) };
}

test("the night's phases get the night track, the menus the menu track, the end cards their own", () => {
  for (const p of ["prep", "combat", "upgrade"] as const) assert.equal(trackFor(p, { wave: 3, waveCount: 21 }), "night");
  for (const p of ["coldopen", "select", "poster"] as const) assert.equal(trackFor(p), "menu");
  assert.equal(trackFor("victory"), "victory");
  assert.equal(trackFor("defeat"), "defeat");
  for (const f of Object.values(TRACK_FILES)) assert.ok(statSync(`public/${f}`).size > 1e6, f);
});

test("Last Orders plays from the card before the last wave through that wave", () => {
  assert.equal(trackFor("consequence", { wave: 20, waveCount: 21 }), "finale");
  assert.equal(trackFor("combat", { wave: 21, waveCount: 21 }), "finale");
  assert.equal(trackFor("combat", { wave: 15, waveCount: 15 }), "finale");
  // The wave before (Karl's mini-boss), and the prep and pick screens around it, keep the night track.
  assert.equal(trackFor("combat", { wave: 20, waveCount: 21 }), "night");
  assert.equal(trackFor("prep", { wave: 21, waveCount: 21 }), "night");
  assert.equal(trackFor("upgrade", { wave: 21, waveCount: 21 }), "night");
});

test("in Endless, Last Orders plays on the waves Karl comes on", () => {
  for (let n = 1; n <= 60; n++) {
    const karl = endlessWave(n - 1).spawns.some((s) => s.kind === "karl");
    assert.equal(endlessKarlWave(n), karl, `wave ${n}`);
    assert.equal(trackFor("combat", { wave: n, waveCount: 0 }), karl ? "finale" : "night", `wave ${n}`);
  }
  assert.equal(trackFor("prep", { wave: 10, waveCount: 0 }), "night");
});

test("a track change crossfades, then leaves one deck playing at full level", () => {
  const r = rig();
  r.run(3);
  r.state.track = "night";
  r.run(CROSSFADE / 2);
  assert.equal(r.live().length, 2);
  assert.ok(Math.abs(r.live().reduce((s, d) => s + d.vol ** 2, 0) - 1) < 0.15, "equal power");
  r.run(CROSSFADE);
  assert.deepEqual(r.live().map((d) => [d.track, d.vol]), [["night", 1]]);
});

test("the menu track resumes where it was; a new night starts its track over", () => {
  const r = rig();
  r.run(10);
  r.state.track = "night";
  r.run(20);
  r.state.track = "menu";
  r.run(5);
  assert.ok(Math.abs(r.live()[0].at - 17) < 1, `menu at ${r.live()[0].at}`);
  r.state.track = "night";
  r.run(5);
  assert.ok(r.live()[0].at < 6, `night at ${r.live()[0].at}`);
});

test("it loops by fading its end into its start, and never overlaps more than two decks", () => {
  const r = rig();
  let most = 0;
  let quietest = 1;
  r.run(3);
  r.run(200, () => {
    most = Math.max(most, r.live().length);
    quietest = Math.min(quietest, Math.max(...r.live().map((d) => d.vol)));
  });
  assert.equal(most, 2);
  assert.ok(quietest > 0.6, `dips to ${quietest}`);
  assert.equal(r.starts(), 4);
});

test("flipping back during a crossfade reuses the fading deck instead of piling up", () => {
  const r = rig();
  r.run(3);
  r.state.track = "night";
  r.run(1);
  for (let i = 0; i < 40; i++) {
    r.state.track = i % 2 ? "night" : "menu";
    r.run(0.1);
  }
  assert.equal(r.starts(), 2);
});

test("off or muted fades out and pauses in place; on again resumes without a restart", () => {
  const r = rig();
  r.run(5);
  r.state.on = false;
  r.run(1);
  assert.equal(r.live().length, 0);
  assert.ok(r.decks.every((d) => d.vol === 0));
  r.state.on = true;
  r.run(3);
  assert.deepEqual(r.live().map((d) => [d.starts, d.vol]), [[1, 1]]);
});

test("nothing loads while music is off", () => {
  const r = rig();
  r.state.on = false;
  r.run(5);
  assert.equal(r.starts(), 0);
});

test("a hidden tab pauses at once and resumes where it was", () => {
  const r = rig();
  r.run(5);
  const at = r.live()[0].at;
  r.state.hidden = true;
  r.run(30);
  assert.equal(r.live().length, 0);
  r.state.hidden = false;
  r.run(1);
  assert.ok(Math.abs(r.live()[0].at - at) < 1.2);
});

test("a track that won't load falls back, is retried after a wait, and recovers", () => {
  const r = rig();
  broken.add("menu");
  r.run(RETRY_AFTER / 2);
  assert.equal(r.mixer.fallback, true);
  assert.equal(r.starts(), 1, "waits before trying again");
  broken.clear();
  r.run(RETRY_AFTER);
  assert.equal(r.mixer.fallback, false);
  assert.equal(r.live().length, 1);
});
