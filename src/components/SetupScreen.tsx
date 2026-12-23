import { Lock, Star } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import {
  BOARDS,
  DIFFICULTIES,
  KEEPER_TOWERS,
  MAP_GOALS,
  PERK_LEVELS,
  PICKABLE_MAPS,
  DRAFT_MAPS,
  TEST_MAPS,
  baseMap,
  layoutsOf,
  TOWER_GOALS,
  TOWERS,
  activePerks,
  levelFor,
  roomFor,
  unlockNote,
  type HeroId,
  type Hud,
  type Difficulty,
} from "@/game/engine";
import { FragmentIcon } from "@/components/GrandCatalogue";
import { tone } from "@/game/audio";
import { coarsePointer } from "@/lib/inputMode";
import { BookmarkPicker } from "@/components/Bookmarks";
import { LevelBadge, PerkPicker } from "@/components/KeeperLevels";
import { SlipPicker } from "@/components/LateSlips";
import { MapPreview } from "@/components/MapPreview";
import { BRASS, Price, SeedIcon, StackIcon, TowerArt } from "@/components/brass";
import { KEEPERS, keeperPortrait } from "@/components/keeperCards";
import { KEEPER_SHEETS } from "@/game/keeperSheets";
import { type GameApi } from "@/components/ui";
import { UnlockLink, openCatalogue } from "@/components/catalogueLink";

/**
 * New night, in two pages. "Who": eight faces and the chosen keeper's one line and every tower only they can build.
 * "The night": night, room (or late slips), difficulty, bookmark, and perks once the keeper has any.
 */
export function SetupScreen({
  api,
  onGesture,
}: {
  api: GameApi;
  onGesture: () => void;
}) {
  const hud = api.world.hud;
  const page = hud.setupPage === "night" && hud.hero ? "night" : "who";
  return (
    <div data-brass className="b-flat absolute inset-0 flex flex-col">
      {page === "who" ? <WhoPage api={api} onGesture={onGesture} /> : <NightPage api={api} onGesture={onGesture} />}
    </div>
  );
}

/** Phones: a page opens with the chosen keeper or room in view (the list can be longer than the screen). */
function useChosenInView(selector: string) {
  const page = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (coarsePointer()) page.current?.querySelector(selector)?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [selector]);
  return page;
}

const label = "text-xs tracking-[0.18em] text-gold uppercase";

/** Page one: pick the person. */
function WhoPage({ api, onGesture }: { api: GameApi; onGesture: () => void }) {
  const hud = api.world.hud;
  const keeper = hud.hero;
  const chosen = KEEPERS.find((k) => k.id === keeper) ?? null;
  const page = useChosenInView('.b-face[aria-checked="true"]');
  const towers = chosen ? KEEPER_TOWERS[chosen.id] : [];
  // A locked keeper was tapped (or its number pressed): the engine says which room opens them.
  const lockNote = hud.log.includes("is locked. Restore") ? hud.log : "";
  return (
    <>
      <div ref={page} className="relative min-h-0 flex-1 overflow-y-auto px-4 pt-4 pb-4 sm:pt-6 tiny:pt-2">
        <div className="mx-auto w-full max-w-5xl">
          <p className="text-xs tracking-[0.28em] text-gold uppercase tiny:hidden">New night</p>
          <h1 className="mt-1 font-display text-3xl leading-tight font-semibold sm:text-4xl tiny:mt-0 tiny:text-xl">Who holds the stacks?</h1>
          <p className="mt-1 max-w-xl text-base text-muted tiny:mt-0 tiny:text-sm phoneland:hidden">Pick the person first. The carpet can wait one screen.</p>

          {/* The portraits, hung along a rail. Nothing is laid over a face: numbers, locks and levels sit below it. */}
          <div className="b-rail b-gallery mt-4 tiny:mt-2 grid grid-cols-4 gap-2 p-2 sm:grid-cols-8 sm:p-2.5" role="radiogroup" aria-label="Keeper">
            {KEEPERS.map((hero, i) => {
              const on = keeper === hero.id;
              const locked = hud.lockedKeepers.includes(hero.id);
              const room = locked ? roomFor("keeper", hero.id) : null;
              return (
                <button
                  key={hero.id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  aria-disabled={locked}
                  aria-label={locked ? `${hero.name} ${hero.title}, locked: restore ${room?.name}` : `${hero.name} ${hero.title}, ${hero.role}`}
                  data-frame={hud.cosmetics.frame}
                  data-locked={locked ? "" : undefined}
                  className="b-face"
                  onClick={() => {
                    onGesture();
                    // A soft, low "locked" tone, and the Grand Catalogue opens at the room that unlocks them.
                    tone(locked ? 140 : hero.toneHz, 0.08, locked ? "sine" : "triangle", locked ? 0.03 : 0.04);
                    api.pickKeeper(hero.id);
                    if (locked && room) openCatalogue({ room: room.id, reward: { kind: "keeper", id: hero.id } });
                  }}
                >
                  {/* Their own colours: the hair and the clothes are the difference. */}
                  <img src={keeperPortrait(hero, hud.keepers[hero.id].xp)} alt="" className="b-face-art" />
                  <span className="flex min-w-0 flex-1 flex-col items-center px-0.5 pt-1.5 pb-1.5 text-center">
                    <span className={`font-display text-[0.8125rem] leading-tight font-semibold tracking-tight text-balance max-[359px]:text-xs max-[359px]:tracking-[-0.06em] sm:max-md:text-xs sm:max-md:tracking-tighter ${on ? "text-gold" : ""}`}>{hero.name}</span>
                    <span className="mt-0.5 hidden font-display text-xs leading-tight text-balance text-muted italic md:block">{hero.title}</span>
                    <span className="mt-auto flex flex-wrap items-center justify-center gap-1 pt-1">
                      <kbd data-keycap className="hidden rounded border border-line bg-ink px-1 font-sans text-[0.6875rem] leading-4 text-muted sm:block">{i + 1}</kbd>
                      {locked ? <Lock className="size-3.5 text-gold" aria-hidden="true" /> : <LevelBadge hud={hud} hero={hero.id} />}
                    </span>
                    {room ? (
                      <span className="mt-0.5 text-[0.6875rem] leading-tight text-balance text-gold underline decoration-gold/40 underline-offset-2">{room.name}</span>
                    ) : null}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="mt-1 flex flex-wrap items-center justify-between gap-x-3">
            <p className="text-sm text-flesh" role="status">
              {lockNote}
            </p>
            {/* Locked keepers point somewhere: the Grand Catalogue, over Setup. */}
            <button type="button" className="b-inset min-h-8 text-sm text-gold underline decoration-gold/50 underline-offset-2 hover:decoration-gold touch:min-h-11" onClick={() => openCatalogue()}>
              <FragmentIcon className="mr-1 h-4" />
              {hud.fragments} fragment{hud.fragments === 1 ? "" : "s"}, Grand Catalogue
            </button>
          </div>

          {/* The chosen keeper: their portrait, who they are, the one thing you'll feel on wave one, and their own tower. */}
          <div className={`${BRASS.panel} mt-2 min-h-[8.5rem] p-3 sm:p-4`} aria-live="polite">
            {chosen ? (
              <div className="b-sitter">
                <img src={keeperPortrait(chosen, hud.keepers[chosen.id].xp)} alt="" className="b-sitter-art" />
                <div className="b-sitter-name min-w-0">
                  <p className="font-display text-2xl leading-tight font-semibold sm:text-3xl">
                    {chosen.name} <span className="font-normal text-muted italic">{chosen.title}</span>
                  </p>
                  <p className="mt-1 text-xs tracking-[0.16em] text-gold uppercase">{chosen.role}</p>
                </div>
                <div className="b-sitter-text min-w-0">
                  <p className="text-lg leading-snug">{chosen.line}</p>
                  <p className="mt-1 text-sm text-muted italic">{chosen.flavor}</p>
                  <KeeperSheet hud={hud} hero={chosen.id} />
                </div>
                {/* Every tower only this keeper can build: the signature first, then the rest of the Keeper tab. */}
                <div className="b-sitter-towers">
                  <p className={label}>{towers.length > 1 ? `${chosen.name}'s towers` : `${chosen.name}'s tower`}</p>
                  <ul className="mt-1.5 grid gap-2 md:grid-cols-2">
                    {towers.map((kind, i) => {
                      const goal = hud.lockedTowers.includes(kind) ? TOWER_GOALS[kind]?.goal : undefined;
                      return (
                        <li key={kind} className="b-flat flex items-start gap-2.5 rounded-lg p-2">
                          <TowerArt kind={kind} lit={!goal} locked={goal != null} className="h-14 w-16 shrink-0 p-1" />
                          <div className="min-w-0 flex-1 text-sm">
                            <p className="flex flex-wrap items-baseline gap-x-2">
                              <span className="font-semibold text-gold">{TOWERS[kind].name}</span>
                              <Price price={TOWERS[kind].cost || "Free"} lit={!goal} />
                              {i === 0 ? <span className="text-xs text-muted">signature</span> : null}
                            </p>
                            <p className="mt-0.5 leading-snug text-muted">{TOWERS[kind].blurb}</p>
                            {goal ? (
                              <UnlockLink hud={hud} reward={{ kind: "tower", id: kind }} className="mt-0.5" onGesture={onGesture} />
                            ) : null}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              </div>
            ) : (
              <p className="text-sm text-muted">Tap a face to see what each keeper brings.</p>
            )}
          </div>
        </div>
      </div>
      <Footer
        reason={keeper ? "" : "Pick a keeper."}
        back={() => api.backToTitle()}
        next={{
          text: "Next: the night",
          ready: keeper != null,
          go: () => api.setupPage("night"),
        }}
        onGesture={onGesture}
      />
    </>
  );
}

/** Page two: when, where and how hard. */
function NightPage({ api, onGesture }: { api: GameApi; onGesture: () => void }) {
  const hud = api.world.hud;
  const keeper = hud.hero!;
  const chosen = KEEPERS.find((k) => k.id === keeper)!;
  const page = useChosenInView('.b-plan[aria-pressed="true"]');
  const hard = hud.difficulty === "hard" || hud.difficulty === "overdue";
  const hasPerks = levelFor(hud.keepers[keeper].xp) >= PERK_LEVELS[0];
  return (
    <>
      <div ref={page} className="relative min-h-0 flex-1 overflow-y-auto px-4 pt-4 pb-4 sm:pt-6 tiny:pt-2">
        <div className="mx-auto w-full max-w-5xl">
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-xs tracking-[0.28em] text-gold uppercase tiny:hidden">New night</p>
              <h1 className="mt-1 font-display text-3xl leading-tight font-semibold sm:text-4xl tiny:mt-0 tiny:text-xl">The night</h1>
              <p className="mt-1 max-w-xl text-base text-muted tiny:mt-0 tiny:text-sm">
                {hud.night === "overflow"
                  ? "The first night is over. The returns came back."
                  : hud.night === "siege"
                    ? "Night three. No fruit: geese and cats, and they hate each other."
                  : hud.night === "endless"
                    ? `No last wave. Your best: ${hud.endlessBest} wave${hud.endlessBest === 1 ? "" : "s"}.`
                  : hud.night === "draft"
                    ? "Acquisitions: 21 waves with the Melon cannon and your keeper's own tower. After every wave, draft a new tower and an upgrade."
                    : "Pick the room. The carpet does not care."}
              </p>
            </div>
            {/* The chosen face, small, in the corner. Tap to change. */}
            <button
              type="button"
              title="Change keeper (Esc)"
              className="flex shrink-0 flex-col items-center gap-1 tiny:flex-row tiny:gap-2"
              onClick={() => {
                onGesture();
                api.setupPage("who");
              }}
            >
              <img
                src={keeperPortrait(chosen, hud.keepers[chosen.id].xp)}
                alt=""
                className="size-14 rounded-lg border border-brass object-cover object-[center_18%] sm:size-16 tiny:size-11"
              />
              <span className="flex flex-col items-center leading-tight">
                <span className="text-xs font-semibold text-gold">{chosen.name}</span>
                <span className="text-xs text-muted underline">Change</span>
              </span>
            </button>
          </div>

          {/* Night */}
          <div className="mt-4 sm:mt-5">
            <p className={label}>Night</p>
            <div className="b-seg mt-1.5 grid-cols-3 sm:max-w-2xl sm:grid-cols-5" role="radiogroup" aria-label="Night">
              {(
                [
                  ["midnight", "Midnight"],
                  ["overflow", "The Overflow"],
                  ["siege", "The Siege"],
                  ["endless", "Endless"],
                  ["draft", "Acquisitions"],
                ] as const
              ).map(([id, text]) => {
                const on = hud.night === id;
                const locked = id === "siege" && !hud.siegeOpen;
                return (
                  <button
                    key={id}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    aria-disabled={locked}
                    title={locked ? "Win the Overflow first." : undefined}
                    className={`${on ? BRASS.tabOn : BRASS.tab} min-h-11 px-1.5 py-2 text-sm leading-tight font-semibold ${locked ? "cursor-not-allowed" : on ? "" : "text-parchment"}`}
                    onClick={() => {
                      onGesture();
                      api.chooseNight(id);
                    }}
                  >
                    <span className="inline-flex items-center gap-1">
                      {locked ? <Lock className="size-3.5 shrink-0" aria-hidden="true" /> : null}
                      {text}
                    </span>
                  </button>
                );
              })}
            </div>
            {!hud.siegeOpen ? <p className="mt-1 text-xs text-muted">The Siege: win the Overflow first.</p> : null}
          </div>

          {/* Room, or the Overflow's late slips, or the Siege's own courtyard */}
          {hud.night === "overflow" ? (
            <div className="mt-5">
              <SlipPicker api={api} onGesture={onGesture} />
            </div>
          ) : hud.night === "siege" ? (
            <div className="mt-5">
              <p className={label}>Room</p>
              <div className="b-plan b-plan-row mt-1.5 max-w-xl">
                <MapPreview map="courtyard" className="b-plan-art aspect-[16/10] w-36 shrink-0 sm:w-48" />
                <span className="min-w-0 self-center">
                  <span className="block font-display text-lg leading-tight font-semibold text-gold">{BOARDS.courtyard.name}</span>
                  <span className="mt-0.5 block text-[0.8125rem] leading-snug text-muted">{BOARDS.courtyard.blurb}</span>
                </span>
              </div>
            </div>
          ) : (

            <div className="mt-5">
              <p className={label}>Room</p>
              {/* Phones: one row that scrolls sideways. Wider screens: a grid. */}
              <div className="b-rail b-gallery-row -mx-4 mt-1.5 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 py-3 sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-3">
                {/* Acquisitions adds its own rooms (Meridian Nexus), always open. */}
                {(hud.night === "draft" ? [...PICKABLE_MAPS, ...DRAFT_MAPS] : PICKABLE_MAPS).map((id) => {
                  // A room with a layout B shows whichever layout is picked (A until B is chosen).
                  const layouts = layoutsOf(id);
                  const shown = layouts.includes(hud.map) ? hud.map : id;
                  const board = BOARDS[shown];
                  const on = baseMap(hud.map) === id;
                  const locked = !hud.maps.includes(id) && !DRAFT_MAPS.includes(id);
                  return (
                    <div key={id} data-look={id === "meridian" ? "corporate" : undefined} data-brass={id === "meridian" ? "" : undefined} className="flex w-44 shrink-0 snap-start flex-col sm:w-auto">
                    <button
                      type="button"
                      aria-pressed={on}
                      aria-disabled={locked}
                      title={locked ? `Locked. ${MAP_GOALS[id]?.goal ?? ""}` : board.blurb}
                      data-locked={locked ? "" : undefined}
                      className="b-plan flex-1"
                      onClick={() => {
                        if (locked) {
                          // Locked: the Catalogue opens at the room that unlocks it.
                          const room = roomFor("map", id);
                          if (room) openCatalogue({ room: room.id, reward: { kind: "map", id } });
                          return;
                        }
                        onGesture();
                        tone(210, 0.05, "triangle", 0.03);
                        api.chooseMap(shown);
                      }}
                    >
                      <span className="relative block">
                        <MapPreview map={shown} className="b-plan-art aspect-[16/10] w-full" />
                        {locked ? (
                          <span className="b-boss b-boss-mid">
                            <Lock aria-hidden="true" />
                          </span>
                        ) : null}
                      </span>
                      <span className={`mt-2 block px-1 font-display text-base leading-tight font-semibold ${on ? "text-gold" : ""}`}>{board.name}</span>
                      <span className="mt-1 block px-1 pb-1 text-[0.8125rem] leading-snug text-muted">
                        {locked ? (
                          (() => {
                            // Short on the card (every locked room says it), the full line on hover.
                            const note = unlockNote("map", id, hud.rooms, hud.fragments);
                            const short = note
                              ? note.ready
                                ? `Locked: ${note.room.name} is ready to restore.`
                                : `Locked: ${note.room.name}, ${hud.fragments}/${note.room.cost} fragments.`
                              : `Locked. ${MAP_GOALS[id]?.goal ?? ""}`;
                            return (
                              <span title={note ? `${note.text} Tap to open the Catalogue.` : undefined}>
                                {short}{" "}
                                <span className="font-semibold text-gold underline decoration-gold/50 underline-offset-2">Open</span>
                              </span>
                            );
                          })()
                        ) : (
                          board.blurb
                        )}
                      </span>
                    </button>
                    {/* Layout A or B: a room with a second layout can be played either way. */}
                    {layouts.length > 1 && !locked ? (
                      <div className="b-seg mt-1 grid-cols-2 text-xs" role="radiogroup" aria-label={`${BOARDS[id].name} layout`}>
                        {layouts.map((layout, i) => {
                          const picked = on && shown === layout;
                          return (
                            <button
                              key={layout}
                              type="button"
                              role="radio"
                              aria-checked={picked}
                              title={BOARDS[layout].blurb}
                              className={`${picked ? BRASS.tabOn : BRASS.tab} min-h-8 px-1 py-1 leading-tight font-semibold touch:min-h-11`}
                              onClick={() => {
                                onGesture();
                                tone(230, 0.05, "triangle", 0.03);
                                api.chooseMap(layout);
                              }}
                            >
                              {i === 0 ? "Layout A · classic" : "Layout B · bigger"}
                            </button>
                          );
                        })}
                      </div>
                    ) : null}
                    </div>
                  );
                })}
              </div>
              {/* Developer mode only: test rooms (new versions of rooms) that aren't in the game yet. */}
              {hud.dev && TEST_MAPS.length ? (
                <>
                  <p className={`${label} mt-4`}>Test rooms (dev only)</p>
                  <div className="b-rail b-gallery-row -mx-4 mt-1.5 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 py-3 sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-3">
                    {TEST_MAPS.map((id) => {
                      const board = BOARDS[id];
                      const on = hud.map === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          aria-pressed={on}
                          title={board.blurb}
                          className="b-plan w-44 shrink-0 snap-start border-dashed sm:w-auto"
                          onClick={() => {
                            onGesture();
                            tone(210, 0.05, "triangle", 0.03);
                            api.chooseMap(id);
                          }}
                        >
                          <MapPreview map={id} className="b-plan-art aspect-[22/14] w-full" />
                          <span className="mt-2 block px-1 font-display text-base leading-tight font-semibold">{board.name}</span>
                          <span className="mt-1 block px-1 pb-1 text-[0.8125rem] leading-snug text-muted">{board.blurb}</span>
                        </button>
                      );
                    })}
                  </div>
                </>
              ) : null}
            </div>
          )}

          {/* Difficulty */}
          <div className="mt-5">
            <p className={label}>Difficulty</p>
            <div className="b-seg mt-1.5 grid-cols-4 sm:max-w-xl" role="radiogroup" aria-label="Difficulty">
              {DIFFICULTIES.map((d) => {
                const on = hud.difficulty === d.id;
                const menace = d.id === "hard" || d.id === "overdue";
                return (
                  <button
                    key={d.id}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    data-menace={menace ? "" : undefined}
                    className={`${on ? BRASS.tabOn : BRASS.tab} min-h-11 px-0.5 py-2 text-xs font-semibold tracking-tight sm:px-2 sm:text-sm sm:tracking-normal ${on ? "" : "text-parchment"}`}
                    onClick={() => {
                      onGesture();
                      api.setDifficulty(d.id as Difficulty);
                    }}
                  >
                    {d.name}
                  </button>
                );
              })}
            </div>
            <p className={`mt-1.5 text-sm ${hard ? "text-flesh" : "text-muted"}`}>
              {hud.difficulty === "hard" ? "Thicker fruit. They do not stroll. They arrive." : DIFFICULTIES.find((d) => d.id === hud.difficulty)?.blurb}
            </p>
          </div>

          {/* Bookmark */}
          <div className="mt-5">
            <BookmarkPicker api={api} onGesture={onGesture} />
          </div>

          {/* Perks: only once this keeper has reached level 2 and has one to choose. */}
          {hasPerks ? (
            <div className="mt-5">
              <PerkPicker api={api} onGesture={onGesture} />
            </div>
          ) : null}
        </div>
      </div>
      <Footer
        reason=""
        back={() => api.setupPage("who")}
        next={{
          text: "Begin",
          ready: true,
          go: () => {
            tone(280, 0.1, "triangle", 0.05);
            api.chooseHero(keeper);
          },
        }}
        onGesture={onGesture}
      />
    </>
  );
}

/** Pinned footer: Back on the left, the main button on the right, and why it's off. */
function Footer({
  reason,
  back,
  next,
  onGesture,
}: {
  reason: string;
  back: () => void;
  next: { text: string; ready: boolean; go: () => void };
  onGesture: () => void;
}) {
  return (
    <div className="b-foot relative shrink-0 border-t px-4 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] tiny:pt-1.5 tiny:pb-[max(0.375rem,env(safe-area-inset-bottom))]">
      <div className="mx-auto w-full max-w-5xl">
        {reason ? (
          <p className="mb-2 text-center text-sm text-flesh" role="status">
            {reason}
          </p>
        ) : null}
        <div className="flex gap-3">
          <button
            type="button"
            className={`${BRASS.button} min-h-12 shrink-0 px-5 text-lg tiny:min-h-11`}
            onClick={() => {
              onGesture();
              back();
            }}
          >
            Back
          </button>
          <button
            type="button"
            disabled={!next.ready}
            className={`${BRASS.buttonGold} min-h-12 flex-1 text-lg font-semibold tiny:min-h-11`}
            onClick={() => {
              if (!next.ready) return;
              onGesture();
              next.go();
            }}
          >
            {next.text}
            <span data-keycap className="ml-2 hidden text-xs font-normal opacity-70 sm:inline">Enter</span>
          </button>
        </div>
      </div>
    </div>
  );
}

/** How hard each keeper is to play well: a colour, and how many of four pips are lit. */
const DIFFICULTY_LOOK = {
  Easy: { tone: "text-[#7fc98f]", fill: "bg-[#7fc98f]", pips: 1 },
  Medium: { tone: "text-gold", fill: "bg-gold", pips: 2 },
  Advanced: { tone: "text-[#e8a35a]", fill: "bg-[#e8a35a]", pips: 3 },
  Expert: { tone: "text-flesh", fill: "bg-flesh", pips: 4 },
} as const;

/** One stat on the keeper sheet: an icon or meter, the value, and a small label under it. */
function SheetStat({ icon, value, label, title }: { icon: ReactNode; value: ReactNode; label: string; title?: string }) {
  return (
    <div title={title} className="b-flat flex min-w-0 items-center gap-2 rounded-lg px-2.5 py-1.5">
      <span className="grid size-5 shrink-0 place-items-center" aria-hidden="true">
        {icon}
      </span>
      <span className="min-w-0 leading-tight">
        <span className="block truncate text-sm font-semibold text-parchment">{value}</span>
        <span className="block text-[0.6875rem] tracking-[0.1em] text-muted uppercase">{label}</span>
      </span>
    </div>
  );
}

/** The keeper sheet: what they start with, how forgiving they are, how they play, who they suit, and their perks. */
function KeeperSheet({ hud, hero }: { hud: Hud; hero: HeroId }) {
  const sheet = KEEPER_SHEETS[hero];
  const rec = hud.keepers[hero];
  const level = levelFor(rec.xp);
  const perks = activePerks(hero, rec);
  const next = PERK_LEVELS.find((at) => at > level);
  const diff = DIFFICULTY_LOOK[sheet.difficulty];
  return (
    <div className="mt-2.5">
      <div className="grid grid-cols-2 gap-1.5 md:grid-cols-4">
        <SheetStat
          icon={<StackIcon className="size-4 text-flesh" />}
          value={sheet.stacks}
          label="Stacks"
          title="Stacks: your lives. A fruit that reaches the door costs one."
        />
        <SheetStat icon={<SeedIcon className="b-seed size-4" />} value={sheet.seeds} label="Seeds" title="Seeds to build with at the start of the night." />
        <SheetStat
          icon={
            <span className="flex h-3.5 items-end gap-[2px]">
              {[0, 1, 2, 3].map((i) => (
                <span key={i} className={`w-[3px] rounded-sm ${i < diff.pips ? diff.fill : "bg-line"}`} style={{ height: `${6 + i * 2.5}px` }} />
              ))}
            </span>
          }
          value={<span className={diff.tone}>{sheet.difficulty}</span>}
          label="Difficulty"
          title="How hard this keeper is to play well: Easy, Medium, Advanced or Expert."
        />
        <SheetStat icon={<Star className="size-4 text-gold" />} value={`Level ${level}`} label="Keeper" title="Keeper level: every night you play gives this keeper XP. Each new level opens a perk, and some open new towers." />
      </div>
      <p className={`${label} mt-2.5`}>How they play</p>
      <ul className="mt-1 flex list-disc flex-col gap-0.5 pl-5 text-sm leading-snug marker:text-gold/70">
        {sheet.rules.map((r) => (
          <li key={r}>{r}</li>
        ))}
      </ul>
      <p className="mt-1.5 text-sm text-muted">
        <span className="font-semibold text-parchment">Good for:</span> {sheet.suits}
      </p>
      <p className="mt-1.5 text-sm text-muted">
        <span className="font-semibold text-parchment">Perks:</span>{" "}
        {perks.length ? perks.map((p) => p.name).join(", ") : "none yet"}
        {next ? ` · the next opens at level ${next}` : " · all five open"}
        {perks.length ? " (choose them on the next page)" : ""}
      </p>
    </div>
  );
}
