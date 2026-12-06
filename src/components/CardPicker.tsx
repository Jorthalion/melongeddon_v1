import {
  CANNON_UPGRADES,
  UPGRADE_KIND,
  KEEPER_NAMES,
  TOWERS,
  TOWER_TYPE,
  TYPE_INFO,
  UPGRADE_SCOPE,
  UNHINGED,
  DRAFT,
  rerollPrice,
  isKeeperUpgrade,
  isTowerPick,
  nextBeat,
  nightLength,
  pickParts,
  type BookmarkId,
  type Hud,
  type MapId,
  type TowerKind,
  type UpgradeId,
  type World,
} from "@/game/engine";
import { useRef } from "react";
import { BookOpen, RotateCw, Droplet, Droplets, Flame, FlaskConical, FlaskRound, Lamp, Package, Sparkles, Weight, Zap, type LucideIcon } from "lucide-react";
import { victoryAction } from "@/game/keys";
import { loseLine, winLine } from "@/game/keeperVoice";
import { tone } from "@/game/audio";
import { Dialog } from "@/components/Dialog";
import { NewUnlocks } from "@/components/Bookmarks";
import { NightRewards } from "@/components/GrandCatalogue";
import { XpSummary } from "@/components/KeeperLevels";
import { TowerIcon } from "@/components/TowerIcon";
import type { GameApi } from "@/components/ui";

/**
 * The modal card over the board between waves: upgrade pick, the finale warning,
 * and victory or defeat.
 */
export function CardOverlay({
  hudPhase,
  api,
  onGesture,
}: {
  hudPhase: World["hud"]["phase"];
  api: GameApi;
  onGesture: () => void;
}) {
  const hud = api.world.hud;
  // Acquisitions: which half of the draft is left (the dialog is a new one once a card is taken).
  const half = hudPhase === "upgrade" && hud.night === "draft" ? (hud.draftOffer.length && hud.offer.length ? "both" : hud.draftOffer.length ? "tower" : "upgrade") : "";
  // An Acquisitions draft with more than three cards (two towers, two upgrades, maybe the Doctor's pick):
  // on a short screen the cards drop their pictures and sit two to a row where there's width, so all fit.
  const dense = hudPhase === "upgrade" && hud.night === "draft" && hud.draftOffer.length + hud.offer.length > 3;
  // A double click takes one card, not the one that moves under the pointer after it.
  const lastPick = useRef(0);
  const again = () => {
    const now = performance.now();
    const soon = now - lastPick.current < 350;
    if (!soon) lastPick.current = now;
    return soon;
  };
  return (
    // While the pause menu sits on top, the card underneath is inert: one modal dialog at a time.
    <div className={`absolute inset-0 flex items-center justify-center bg-ink/75 p-4 phoneland:p-2 ${dense ? "tiny:p-2" : ""}`} inert={hud.menu != null || hud.checkout}>
      <Dialog key={hudPhase + half} labelledBy="card-title" className={`max-h-full w-full max-w-md overflow-auto rounded-xl border border-line bg-panel p-5 outline-none phoneland:max-w-3xl phoneland:p-3 ${dense ? "short:p-4 sm:short:max-w-3xl tiny:p-3" : ""}`}>
        {hudPhase === "upgrade" ? (
          <>
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <h2 id="card-title" className={`font-display text-2xl font-semibold phoneland:text-xl ${dense ? "tiny:text-lg" : ""}`}>{hud.night === "draft" ? "Acquisitions" : "Between the waves"}</h2>
              {/* Acquisitions: new tower cards, free at first, then for a rising price (R). */}
              {hud.night === "draft" && hud.draftOffer.length ? (
                <RerollButton api={api} onGesture={onGesture} />
              ) : null}
              {/* Check what's already checked out before choosing (C). */}
              <button
                type="button"
                className="shrink-0 text-sm text-gold underline decoration-gold/50 underline-offset-2 hover:decoration-gold touch:-my-3 touch:min-h-11 touch:px-2"
                title="Your checkout card (C)"
                onClick={() => {
                  onGesture();
                  api.openCheckout();
                }}
              >
                Your card
              </button>
            </div>
            <p className={`mt-1 text-sm text-muted ${dense ? "tiny:text-xs" : ""}`}>
              {hud.offer.some((u) => UNHINGED.includes(u.id as UpgradeId))
                ? "Prompt Drop: an extra pick. One card is unhinged. Read the fine print."
                : hud.night === "draft"
                ? half === "both"
                  ? `Take a new tower${DRAFT.both ? " and" : ", or"} an upgrade. ${hud.drafted.length} towers so far.`
                  : half === "tower"
                  ? `Take a new tower for the lineup. ${hud.drafted.length} towers so far.`
                  : `Take an upgrade. ${hud.drafted.length} towers so far.`
                : lastShelf(hud) && hud.night === "midnight"
                ? "The last shelf. The fruit after this is not just thicker."
                : lastShelf(hud) && hud.night === "overflow"
                ? "The last shelf. Then the meter starts spending."
                : lastShelf(hud) && hud.night === "siege"
                ? "The last shelf. Then they come together."
                : lastShelf(hud)
                  ? "The last shelf. Then the last waves."
                  : hud.upgrades.length >= 2
                  ? "Small and specific. Another shelf comes in two waves."
                  : hud.branch
                    ? "The last pick opened this shelf. It lasts the rest of the run."
                    : `${KEEPER_NAMES[hud.hero ?? "mynxi"].short} picks first. It lasts the rest of the run.`}
            </p>
            {/* A phone on its side: the choices side by side, so none is cut off below the fold. */}
            <div className={`mt-4 flex flex-col gap-2 phoneland:mt-2 phoneland:grid ${dense ? "short:mt-3 sm:short:grid sm:short:grid-cols-2 phoneland:grid-cols-2 tiny:mt-2 tiny:gap-1.5" : "phoneland:grid-cols-3"}`}>
              {/* Acquisitions: tower cards first. Taking one adds it to the lineup for the rest of the run. */}
              {hud.draftOffer.map((kind, i) => (
                <button
                  key={kind}
                  type="button"
                  className={`relative flex min-h-[4.5rem] items-center gap-3 rounded-xl border border-[#6fa8c6] bg-panel-2 py-3 pr-9 pl-3 text-left phoneland:items-start phoneland:py-2 phoneland:pr-3 ${dense ? "short:min-h-0 short:py-2 tiny:py-1.5" : ""} outline-none hover:border-[#c6a15a] focus-visible:border-[#c6a15a] focus-visible:ring-1 focus-visible:ring-[#c6a15a]`}
                  onClick={() => {
                    if (again()) return;
                    onGesture();
                    tone(420, 0.09, "triangle", 0.04);
                    api.draftTower(kind);
                  }}
                >
                  <span className={`shrink-0 phoneland:hidden ${dense ? "short:hidden" : ""}`}>
                    <TowerIcon kind={kind} className="size-10" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                      <span className="font-semibold">{TOWERS[kind].name}</span>
                      <span className="text-xs font-semibold text-[#8fc3dd]">New tower</span>
                      <span className="rounded-full border border-line/70 px-1.5 text-[0.6875rem] leading-4 text-muted">
                        {TOWERS[kind].role} · {TYPE_INFO[TOWER_TYPE[kind]].name} · {TOWERS[kind].cost === 0 ? "Free" : `${TOWERS[kind].cost} seeds`}
                      </span>
                    </span>
                    <span className={`mt-1 block text-sm text-muted ${dense ? "short:mt-0.5 short:leading-snug tiny:text-xs" : ""}`}>{TOWERS[kind].blurb}</span>
                  </span>
                  <kbd data-keycap className="absolute top-2 right-2 hidden min-w-[1.25rem] rounded-[4px] border border-b-2 border-line bg-ink/40 px-1 text-center font-sans text-[0.625rem] leading-4 text-muted sm:block">
                    {i + 1}
                  </kbd>
                </button>
              ))}
              {hud.offer.map((u, i) => {
                const id = u.id as UpgradeId;
                const own = isKeeperUpgrade(hud.hero, id);
                return (
                  <button
                    key={u.id}
                    type="button"
                    className={`relative flex min-h-[4.5rem] items-center gap-3 rounded-xl border bg-panel-2 py-3 pr-9 pl-3 text-left phoneland:items-start phoneland:py-2 phoneland:pr-3 ${dense ? "short:min-h-0 short:py-2 tiny:py-1.5" : ""} outline-none hover:border-[#c6a15a] focus-visible:border-[#c6a15a] focus-visible:ring-1 focus-visible:ring-[#c6a15a] ${own ? "border-[#c6a15a]" : "border-line"}`}
                    onClick={() => {
                      if (hud.night === "draft" && again()) return;
                      onGesture();
                      tone(360, 0.09, "triangle", 0.04);
                      api.pickUpgrade(id);
                    }}
                  >
                    <span className={`shrink-0 phoneland:hidden ${dense ? "short:hidden" : ""}`}>
                      <UpgradeMark id={id} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                        <span className="font-semibold">{u.name}</span>
                        {own ? (
                          <span className="text-xs font-semibold text-gold">{KEEPER_NAMES[hud.hero ?? "mynxi"].short}'s</span>
                        ) : null}
                        <span className="rounded-full border border-line/70 px-1.5 text-[0.6875rem] leading-4 text-muted">{UPGRADE_SCOPE[id]}</span>
                      </span>
                      <span className={`mt-1 block text-sm text-muted ${dense ? "short:mt-0.5 short:leading-snug tiny:text-xs" : ""}`}>{u.blurb}</span>
                    </span>
                    {/* The hotkey: a keycap in the corner, so it doesn't read as a step number. */}
                    <kbd data-keycap className="absolute top-2 right-2 hidden min-w-[1.25rem] rounded-[4px] border border-b-2 border-line bg-ink/40 px-1 text-center font-sans text-[0.625rem] leading-4 text-muted sm:block">
                      {i + 1 + hud.draftOffer.length}
                    </kbd>
                    {/* Dr. Samodovol's extra book: a real upgrade from further along the shelves, marked as his. */}
                    {/* The Legal Elf's Prompt Drop: a joke with teeth. */}
                    {UNHINGED.includes(id) ? (
                      <span className="pointer-events-none absolute bottom-1.5 right-2.5 rounded-sm border border-[#e86a8a]/70 bg-ink/50 px-1 font-display text-[0.625rem] text-[#f29ab0] italic">
                        unhinged
                      </span>
                    ) : null}
                    {hud.pickCards.includes(id) ? (
                      <span className="pointer-events-none absolute bottom-1.5 right-2.5 rounded-sm border border-gold/60 bg-ink/50 px-1 font-display text-[0.625rem] text-gold italic">
                        Doctor's pick
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </>
        ) : null}

        {hudPhase === "consequence" ? (
          <>
            <p className="text-xs tracking-wide text-gold uppercase">The last wave</p>
            <h2 id="card-title" className="mt-1 font-display text-2xl font-semibold">{hud.waveName}</h2>
            <p className="mt-3 text-sm text-muted">{hud.blurb}</p>
            <button
              type="button"
              className="mt-4 min-h-11 w-full rounded-xl bg-flesh px-4 py-3 font-semibold text-parchment"
              onClick={() => {
                onGesture();
                api.prepareFinale();
              }}
            >
              Get ready first <span data-keycap className="ml-1 hidden text-xs font-normal opacity-70 sm:inline">Enter</span>
            </button>
            <button
              type="button"
              className="mt-2 min-h-11 w-full rounded-xl border border-line px-4 py-2 text-sm text-muted"
              onClick={() => {
                onGesture();
                api.startWave();
              }}
            >
              Face it now
            </button>
          </>
        ) : null}

        {hudPhase === "victory" ? (
          <EndCard
            title={hud.night === "overflow" ? "The chute holds." : hud.night === "siege" ? "The courtyard holds." : "The stacks hold."}
            body={`${hud.blurb}${hud.night === "overflow" ? ` Absurdity ${hud.absurdity}.` : ""} ${winLine(hud.hero ?? "mynxi", hud.map, hud.lives >= hud.maxLives)}`}
            action={victoryAction(hud.night)}

            unlocks={hud.newUnlocks}
            maps={hud.newMaps}
            hud={hud}
            onAction={() => {
              onGesture();
              if (hud.night === "midnight") api.continueOverflow();
              else if (hud.night === "overflow") api.continueSiege();
              else if (hud.night === "siege") api.tryEndless();
              else api.restartNight();
            }}
            more={[
              ...(hud.night === "endless" ? [] : [{ label: "Play again", run: api.restartNight }]),
              { label: "Change setup", run: api.reset },
              { label: "Title", run: api.toTitle },
            ]}
            onGesture={onGesture}
          />
        ) : null}

        {hudPhase === "defeat" ? (
          <EndCard
            title="The carpet won."
            body={
              hud.night === "endless"
                ? `You held ${hud.wave - 1} wave${hud.wave === 2 ? "" : "s"}. Your endless best is ${hud.endlessBest}. ${loseLine(hud.hero ?? "mynxi", hud.map)}`
                : // This night's waves, then the record (hud.best is across every night).
                  `You held ${hud.wave - 1} wave${hud.wave === 2 ? "" : "s"}. Your best is ${hud.best}. ${loseLine(hud.hero ?? "mynxi", hud.map)}`
            }
            action="Try again"
            unlocks={hud.newUnlocks}
            maps={hud.newMaps}
            hud={hud}
            onAction={() => {
              onGesture();
              api.restartNight();
            }}
            more={[
              { label: "Change setup", run: api.reset },
              { label: "Title", run: api.toTitle },
            ]}
            onGesture={onGesture}
          />
        ) : null}
      </Dialog>
    </div>
  );
}

function EndCard({
  title,
  body,
  action,
  onAction,
  unlocks = [],
  maps = [],
  more = [],
  hud,
  onGesture,
}: {
  title: string;
  body: string;
  action: string;
  onAction: () => void;
  unlocks?: BookmarkId[];
  maps?: MapId[];
  /** Secondary buttons under the main one. */
  more?: Array<{ label: string; run: () => void }>;
  /** For the XP earned this run. */
  hud?: Hud;
  onGesture: () => void;
}) {
  return (
    <>
      <h2 id="card-title" role="status" className="font-display text-2xl font-semibold">{title}</h2>
      <p className="mt-2 text-sm text-muted">{body}</p>
      {hud ? <XpSummary hud={hud} /> : null}
      <NewUnlocks ids={unlocks} maps={maps} />
      {hud ? <NightRewards hud={hud} /> : null}
      <button
        type="button"
        data-autofocus
        className="mt-4 min-h-11 w-full rounded-xl bg-rind px-4 py-3 font-semibold text-ink"
        onClick={onAction}
      >
        {action}
        <span data-keycap className="ml-2 hidden text-xs font-normal opacity-70 sm:inline">Enter</span>
      </button>
      {more.length ? (
        <div className={`mt-2 grid gap-2 ${more.length === 3 ? "grid-cols-3" : "grid-cols-2"}`}>
          {more.map((b) => (
            <button
              key={b.label}
              type="button"
              className="min-h-11 rounded-xl border border-line px-2 py-2 text-sm"
              onClick={() => {
                onGesture();
                b.run();
              }}
            >
              {b.label}
            </button>
          ))}
        </div>
      ) : null}
    </>
  );
}

/** A drawn mark for upgrades that aren't one tower's: same 40px slot as the tower icon. */
const UPGRADE_GLYPH: Partial<Record<UpgradeId, LucideIcon>> = {
  juicy: Droplets,
  rapid: Flame,
  seeds: Package,
  sticky: Droplet,
  electric: Zap,
  fines: BookOpen,
  caliber: Weight,
  lamp: Lamp,
  splatter: Sparkles,
  vial: FlaskRound,
  distill: FlaskConical,
};

/** Every upgrade row's 40px mark: its tower's picture when it belongs to one, otherwise a drawn mark. */
/** Is this the night's last shelf (no other shelf before its last wave)? Endless never has one. */
/**
 * Acquisitions: new tower cards. The first DRAFT.freeRerolls a run are free, then each costs more
 * (rerollPrice). Short of seeds, it stays in view but says what it costs.
 */
function RerollButton({ api, onGesture }: { api: GameApi; onGesture: () => void }) {
  const hud = api.world.hud;
  const price = rerollPrice(hud.draftRerolls ?? 0);
  const free = Math.max(0, DRAFT.freeRerolls - (hud.draftRerolls ?? 0));
  const short = hud.seeds < price;
  return (
    <button
      type="button"
      aria-disabled={short}
      title={short ? `New tower cards cost ${price} seeds (R)` : price ? `New tower cards for ${price} seeds; the next ones cost more (R)` : `New tower cards, free: ${free} free left tonight (R)`}
      className={`ml-auto inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#6fa8c6]/70 px-2 py-0.5 text-sm text-[#8fc3dd] hover:border-[#c6a15a] touch:min-h-9 ${short ? "opacity-50" : ""}`}
      onClick={() => {
        onGesture();
        if (short) return;
        tone(300, 0.07, "triangle", 0.04);
        api.rerollDraft();
      }}
    >
      <RotateCw className="size-3.5" aria-hidden />
      New towers
      <span className="text-xs text-parchment">{price ? `${price} seeds` : `${free} free`}</span>
    </button>
  );
}

function lastShelf(hud: Hud) {
  const length = nightLength(hud.night);
  if (!length) return false;
  // On the pick screen hud.wave is already the next wave (cleared + 1).
  for (let c = hud.wave; c < length; c++) if (nextBeat(c, hud.night) === "upgrade") return false;
  return true;
}

function UpgradeMark({ id }: { id: UpgradeId }) {
  const kind = isTowerPick(id)
    ? pickParts(id).kind
    : UPGRADE_KIND[id] ?? (Object.keys(CANNON_UPGRADES) as TowerKind[]).find((k) => CANNON_UPGRADES[k] === id);
  if (kind) return <TowerIcon kind={kind} className="size-10 shrink-0" />;
  const Glyph = UPGRADE_GLYPH[id] ?? Sparkles;
  return (
    <span className="grid size-10 shrink-0 place-items-center rounded-lg border border-line/70 bg-ink/40 text-gold" aria-hidden="true">
      <Glyph className="size-5" strokeWidth={1.75} />
    </span>
  );
}
