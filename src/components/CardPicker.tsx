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
import { useRef, type CSSProperties, type ReactNode } from "react";
import { RotateCw, Sparkles, Weight, Zap, type LucideIcon } from "lucide-react";
import { offersReplay, victoryAction } from "@/game/keys";
import { loseLine, winLine } from "@/game/keeperVoice";
import { tone } from "@/game/audio";
import { DefeatReasons } from "@/components/DefeatReasons";
import { Dialog } from "@/components/Dialog";
import { NewUnlocks } from "@/components/Bookmarks";
import { NightRewards } from "@/components/GrandCatalogue";
import { XpSummary } from "@/components/KeeperLevels";
import { BRASS } from "@/components/brass";
import { KEEPERS, keeperPortrait } from "@/components/keeperCards";
import { stampPick } from "@/components/pickStamp";
import { TowerIcon } from "@/components/TowerIcon";
import { asset } from "@/lib/asset";
import { nightAndRoom, type GameApi } from "@/components/ui";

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
  const upgrade = hudPhase === "upgrade";
  const count = hud.draftOffer.length + hud.offer.length;
  // Up to four cards stand in one row where there's width; five make two rows of three.
  const cols = count > 4 ? 3 : Math.max(1, count);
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
    <div data-brass className={`absolute inset-0 flex items-center justify-center bg-ink/75 p-4 phoneland:p-2 ${dense ? "tiny:p-2" : ""}`} inert={hud.menu != null || hud.checkout}>
      <Dialog
        key={hudPhase + half}
        labelledBy="card-title"
        className={upgrade ? "b-shelf max-h-full w-full max-w-md overflow-auto p-4 outline-none sm:p-5 phoneland:p-2.5" : `b-case max-h-full w-full overflow-x-hidden overflow-y-auto p-4 outline-none sm:p-5 phoneland:p-2.5 ${hudPhase === "consequence" ? "max-w-md" : "max-w-md sm:max-w-3xl"}`}
      >
        {upgrade ? (
          <div style={{ "--cols": cols } as CSSProperties}>
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <h2 id="card-title" className={`font-display text-xl font-semibold text-gold sm:text-3xl phoneland:text-xl ${dense ? "tiny:text-lg" : ""}`}>{hud.night === "draft" ? "Acquisitions" : "Between the waves"}</h2>
              {/* Acquisitions: new tower cards, free at first, then for a rising price (R). */}
              {hud.night === "draft" && hud.draftOffer.length ? (
                <RerollButton api={api} onGesture={onGesture} />
              ) : null}
              {/* Check what's already checked out before choosing (C). */}
              <button
                type="button"
                className={`${BRASS.button} shrink-0 px-3 py-1 text-sm touch:min-h-11 phoneland:-my-1`}
                title="Your checkout card (C)"
                onClick={() => {
                  onGesture();
                  api.openCheckout();
                }}
              >
                Your card
              </button>
            </div>
            <p className={`mt-1 text-sm text-muted phoneland:mt-0 phoneland:text-xs ${dense ? "tiny:text-xs" : ""}`}>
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
            <div className="b-offer mt-4 phoneland:mt-2" data-many={count > 3 ? "" : undefined}>
              {/* Acquisitions: tower cards first. Taking one adds it to the lineup for the rest of the run. */}
              {hud.draftOffer.map((kind, i) => (
                <PickCard
                  key={kind}
                  id={kind}
                  index={i}
                  art={<TowerIcon kind={kind} />}
                  name={TOWERS[kind].name}
                  tag={<span className="b-pick-tag border border-[#6fa8c6] text-[#a5d4ea]">New tower</span>}
                  scope={`${TOWERS[kind].role} · ${TYPE_INFO[TOWER_TYPE[kind]].name} · ${TOWERS[kind].cost === 0 ? "Free" : `${TOWERS[kind].cost} seeds`}`}
                  blurb={TOWERS[kind].blurb}
                  dense={dense}
                  onClick={() => {
                    if (again()) return;
                    onGesture();
                    tone(420, 0.09, "triangle", 0.04);
                    stampPick(i, () => api.draftTower(kind));
                  }}
                />
              ))}
              {hud.offer.map((u, i) => {
                const id = u.id as UpgradeId;
                const own = isKeeperUpgrade(hud.hero, id);
                const index = i + hud.draftOffer.length;
                return (
                  <PickCard
                    key={u.id}
                    id={id}
                    index={index}
                    own={own}
                    art={
                      <>
                        <UpgradeMark id={id} />
                        {own ? <img src={KEEPERS.find((k) => k.id === hud.hero)?.portrait} alt="" className="b-pick-face" /> : null}
                      </>
                    }
                    name={u.name}
                    tag={own ? <span className="b-pick-tag">{KEEPER_NAMES[hud.hero ?? "mynxi"].short}'s own</span> : null}
                    scope={UPGRADE_SCOPE[id]}
                    blurb={u.blurb}
                    dense={dense}
                    onClick={() => {
                      if (hud.night === "draft" && again()) return;
                      onGesture();
                      tone(360, 0.09, "triangle", 0.04);
                      stampPick(index, () => api.pickUpgrade(id));
                    }}
                  >
                    {/* The Legal Elf's Prompt Drop: a joke with teeth. */}
                    {UNHINGED.includes(id) ? (
                      <span className="pointer-events-none absolute right-2.5 bottom-1.5 rounded-sm border border-[#e86a8a]/70 bg-ink px-1 font-display text-[0.75rem] text-[#f29ab0] italic">
                        unhinged
                      </span>
                    ) : null}
                    {/* Dr. Samodovol's extra book: a real upgrade from further along the shelves, marked as his. */}
                    {hud.pickCards.includes(id) ? (
                      <span className="pointer-events-none absolute right-2.5 bottom-1.5 rounded-sm border border-gold/60 bg-ink px-1 font-display text-[0.75rem] text-gold italic">
                        Doctor's pick
                      </span>
                    ) : null}
                  </PickCard>
                );
              })}
            </div>
          </div>
        ) : null}

        {hudPhase === "consequence" ? (
          <>
            <p className="text-xs tracking-wide text-gold uppercase">The last wave</p>
            <h2 id="card-title" className="mt-1 font-display text-3xl leading-tight font-semibold tiny:text-2xl">{hud.waveName}</h2>
            <p className="mt-3 text-[0.9375rem] leading-snug text-muted tiny:mt-1.5">{hud.blurb}</p>
            <button
              type="button"
              className={`${BRASS.buttonGold} mt-4 min-h-12 w-full px-4 py-2 text-lg font-semibold tiny:mt-2.5 tiny:min-h-11`}
              onClick={() => {
                onGesture();
                api.prepareFinale();
              }}
            >
              Get ready first <span data-keycap className="ml-1 hidden text-xs font-normal opacity-70 sm:inline">Enter</span>
            </button>
            <button
              type="button"
              className={`${BRASS.button} mt-2 min-h-11 w-full px-4 py-2 text-sm`}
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
            won
            title={hud.night === "overflow" ? "The chute holds." : hud.night === "siege" ? "The courtyard holds." : hud.map === "meridian" ? "Division 17 holds." : "The stacks hold."}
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
              ...(offersReplay(hud.night) ? [{ label: "Play again", run: api.restartNight }] : []),
              { label: "Change setup", run: api.reset },
              { label: "Title", run: api.toTitle },
            ]}
            onGesture={onGesture}
          />
        ) : null}

        {hudPhase === "defeat" ? (
          <EndCard
            title="The carpet won."
            why={<DefeatReasons api={api} />}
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

/** The end of a night, won or lost: the keeper, what happened, what it earned, and what's next. */
function EndCard({
  won = false,
  title,
  body,
  why,
  action,
  onAction,
  unlocks = [],
  maps = [],
  more,
  hud,
  onGesture,
}: {
  won?: boolean;
  title: string;
  body: string;
  /** Lost: what the record shows beat them. */
  why?: ReactNode;
  action: string;
  onAction: () => void;
  unlocks?: BookmarkId[];
  maps?: MapId[];
  /** Secondary buttons under the main one. */
  more: Array<{ label: string; run: () => void }>;
  hud: Hud;
  onGesture: () => void;
}) {
  const keeper = KEEPERS.find((k) => k.id === (hud.hero ?? "mynxi"))!;
  return (
    <div className="b-end" data-won={won ? "" : undefined}>
      {/* The keeper at the end of their night: lit by the lamp, or left in the dark. */}
      <img src={keeperPortrait(keeper, hud.keepers[keeper.id].xp)} alt="" className="b-end-art" />
      <div className="b-end-text min-w-0">
        <p className="text-xs tracking-[0.18em] text-gold uppercase">{nightAndRoom(hud)}</p>
        <h2 id="card-title" role="status" className="mt-0.5 font-display text-3xl leading-tight font-semibold sm:text-4xl tiny:text-2xl phoneland:text-xl">{title}</h2>
        {/* On a phone held sideways only a few lines show at once: what beat you comes first there. */}
        <div className="flex flex-col phoneland:flex-col-reverse">
          <p className="mt-2 text-[0.9375rem] leading-snug text-muted">{body}</p>
          {why}
        </div>
        <XpSummary hud={hud} />
        <NewUnlocks ids={unlocks} maps={maps} />
        <NightRewards hud={hud} />
      </div>
      {/* Always in reach: pinned to the foot of the card on a phone, under the portrait on one held sideways. */}
      <div className="b-end-actions b-foot">
        <button type="button" data-autofocus className={`${BRASS.buttonGold} min-h-12 w-full px-4 py-2 text-lg leading-tight font-semibold tiny:min-h-11 phoneland:px-1 phoneland:text-base`} onClick={onAction}>
          {action}
          <span data-keycap className="ml-2 hidden text-xs font-normal opacity-70 sm:inline">Enter</span>
        </button>
        <div className={`mt-2 grid gap-2 ${more.length === 3 ? "grid-cols-3" : "grid-cols-2"}`}>
          {more.map((b) => (
            <button
              key={b.label}
              type="button"
              className={`${BRASS.button} min-h-11 px-1.5 py-1.5 text-sm leading-tight`}
              onClick={() => {
                onGesture();
                b.run();
              }}
            >
              {b.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/** One choice on the picker: its picture under a lamp, its name, what it's for and what it does. */
function PickCard({
  id,
  index,
  art,
  name,
  tag,
  scope,
  blurb,
  own = false,
  dense,
  onClick,
  children,
}: {
  id: string;
  index: number;
  art: ReactNode;
  name: string;
  tag?: ReactNode;
  scope: string;
  blurb: string;
  /** The playing keeper's own card. */
  own?: boolean;
  dense: boolean;
  onClick: () => void;
  /** A tag in the bottom corner. */
  children?: ReactNode;
}) {
  return (
    <button type="button" data-pick={index} data-card={id} data-own={own ? "" : undefined} className="b-pick outline-none" onClick={onClick}>
      <span className="b-pick-art">{art}</span>
      <span className="min-w-0 flex-1">
        <span className="block pr-5 font-display text-lg leading-tight font-semibold sm:pr-0 phoneland:text-base">{name}</span>
        <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
          {tag}
          <span className="text-[0.8125rem] leading-snug font-semibold text-gold phoneland:text-xs">{scope}</span>
        </span>
        <span className={`mt-1 block text-sm leading-snug phoneland:text-[0.8125rem] ${dense ? "tiny:text-xs" : ""}`}>{blurb}</span>
      </span>
      {/* The hotkey: a keycap in the corner, so it doesn't read as a step number. */}
      <kbd data-keycap className="b-pick-key hidden min-w-[1.25rem] rounded-[4px] border border-b-2 border-line bg-ink px-1 text-center font-sans text-[0.6875rem] leading-4 text-muted sm:block">
        {index + 1}
      </kbd>
      {children}
    </button>
  );
}

/** Paintings for upgrades that aren't one tower's; the rest have a drawn mark. */
const UPGRADE_PAINTED: Partial<Record<UpgradeId, string>> = {
  fines: asset("sprites/cat-header.webp"),
  lamp: asset("sprites/lamp.webp"),
  juicy: asset("sprites/melon.webp"),
  seeds: asset("sprites/shot-seed.webp"),
  vial: asset("sprites/sig-flask.webp"),
  distill: asset("sprites/sig-cauldron.webp"),
  rapid: asset("sprites/upgrade-rapid.webp"),
  sticky: asset("sprites/upgrade-sticky.webp"),
  electric: asset("sprites/upgrade-electric.webp"),
  caliber: asset("sprites/upgrade-caliber.webp"),
  splatter: asset("sprites/upgrade-splatter.webp"),
};

/** A drawn mark for upgrades that aren't one tower's and have no painting yet. */
const UPGRADE_GLYPH: Partial<Record<UpgradeId, LucideIcon>> = {
  electric: Zap,
  caliber: Weight,
  splatter: Sparkles,
};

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
      className={`ml-auto inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#6fa8c6]/70 px-2 py-0.5 text-sm text-[#a5d4ea] hover:border-brass touch:min-h-11 ${short ? "opacity-50" : ""}`}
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

/** An upgrade's picture: its tower's when it belongs to one, else its own painting, else a drawn mark. */
function UpgradeMark({ id }: { id: UpgradeId }) {
  const kind = isTowerPick(id)
    ? pickParts(id).kind
    : UPGRADE_KIND[id] ?? (Object.keys(CANNON_UPGRADES) as TowerKind[]).find((k) => CANNON_UPGRADES[k] === id);
  if (kind) return <TowerIcon kind={kind} />;
  const painted = UPGRADE_PAINTED[id];
  if (painted) return <img src={painted} alt="" />;
  const Glyph = UPGRADE_GLYPH[id] ?? Sparkles;
  return (
    <span className="b-pick-glyph" aria-hidden="true">
      <Glyph strokeWidth={1.5} />
    </span>
  );
}
