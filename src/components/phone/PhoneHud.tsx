import { MarkIcon } from "@/components/marks";
import { otherFlags, otherNotes, warningsFor } from "@/game/warnings";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Crosshair, Gavel, IdCard, Menu, Pause, Play, TriangleAlert, Wrench, X, ZoomIn, ZoomOut } from "lucide-react";
import { BOARDS, CANNON, GUIDE_HOLDS, TARGET_HINT, TARGET_LABEL, TOWERS, groupOf, groupsFor, tabKinds, towerReadout } from "@/game/engine";
import { chipsFor } from "@/game/chips";
import { COUNTERS } from "@/game/counters";
import { withoutKeys } from "@/game/lessons";
import { describeEnemy, fruitFromGroup } from "@/game/enemyInfo";
import { enemySpriteSrc } from "@/game/draw";
import { tone } from "@/game/audio";
import { ChipPicture, WAVEBAR_EVENT, badges, WarningText, unansweredIn, waveBarOn } from "@/components/ComingUpBar";
import { checkoutCount } from "@/components/CheckoutCard";
import { EnemyCardBody } from "@/components/EnemyCard";
import { CardStat, DigButtons, InspectorNumbers, SHORT_NAME, TowerButtons, WaterGauge, cardState, describeStats } from "@/components/GameHUD";
import { SeedIcon, StackIcon } from "@/components/brass";
import { PHONE, PhoneButton, PhonePanel, PhoneTab, PhoneTowerCard } from "@/components/phone/kit";
import type { GameApi } from "@/components/ui";

/**
 * The phone's controls, arranged round the board and never on it: held sideways, a rail on each side; held upright,
 * strips above and below. Both are made of the same parts. MelonGame gives the board exactly the space between them.
 */
export interface PhoneHudProps {
  api: GameApi;
  onGesture: () => void;
  zoomed: boolean;
  onZoom: () => void;
  /** Whether the coming-up list is open in the build area. */
  waveOpen: boolean;
  setWaveOpen: (open: boolean) => void;
}

const live = (api: GameApi) => api.world.hud.phase === "prep" || api.world.hud.phase === "combat";

/** Seeds, stacks and the keeper's own readouts. */
function Purse({ api, stacked = false }: { api: GameApi; stacked?: boolean }) {
  const hud = api.world.hud;
  const note = (text: string, tone = "text-[#8fbcf2]") => (
    <span key={text} className={`font-semibold whitespace-nowrap ${PHONE.small} ${tone}`}>
      {text}
    </span>
  );
  return (
    <div className={`flex min-w-0 ${stacked ? "flex-wrap gap-x-2.5 gap-y-0.5" : "flex-wrap items-center gap-x-2.5"}`}>
      <span className="flex items-center gap-1">
        <SeedIcon className="b-seed size-4" />
        <span className={`text-lg leading-tight ${PHONE.number}`}>{hud.seeds}</span>
      </span>
      <span className="flex items-center gap-1">
        <StackIcon className="size-4 text-flesh" />
        <span className={`text-lg leading-tight ${PHONE.number}`}>
          {hud.lives}/{hud.maxLives}
        </span>
      </span>
      {hud.golden > 0 ? note(`GOLDEN ${Math.ceil(hud.golden)}s`, "text-[#ffd65a]") : null}
      {hud.sisu > 0 ? note(`Sisu +${hud.sisu}%`) : null}
      {hud.hero === "quack" && CANNON.quackKiNeed > 0 ? note(`Power ${hud.ki}/${CANNON.quackKiNeed}`, "text-[#f3ce78]") : null}
      {hud.hero === "michael" ? note(`Hoard ${Math.floor(hud.hoard)}`) : null}
      {hud.hero === "michael" && hud.zone > 0 ? note(`Zone +${Math.round(hud.zone * 100)}%`) : null}
      {hud.map === "basement" ? <WaterGauge level={hud.water} plugged={hud.plugged} /> : null}
    </div>
  );
}

/**
 * Between waves, the button that starts one; during one, how far it has got. `why` (upright, where the message line
 * gives way to Mynxi): pressed while a lesson holds it, it says why just above itself for a few seconds.
 */
function WaveButton({ api, onGesture, why = false, className = "" }: { api: GameApi; onGesture: () => void; why?: boolean; className?: string }) {
  const hud = api.world.hud;
  const [said, setSaid] = useState<{ text: string; step: string } | null>(null);
  useEffect(() => {
    if (!said) return;
    const t = window.setTimeout(() => setSaid(null), 5000);
    return () => window.clearTimeout(t);
  }, [said]);
  if (hud.phase === "prep") {
    const held = hud.guide != null && GUIDE_HOLDS.includes(hud.guide);
    const button = (
      <PhoneButton
        look={held ? "plain" : "gold"}
        aria-disabled={held}
        data-start-wave
        className={`text-base ${held ? "text-muted" : ""} ${why ? "w-full" : className}`}
        onClick={() => {
          onGesture();
          if (!held) tone(320, 0.08, "triangle", 0.04);
          api.startWave();
          if (held && why) setSaid({ text: withoutKeys(hud.log), step: hud.guide ?? "" });
        }}
      >
        {hud.night !== "endless" && hud.waveCount && hud.wave === hud.waveCount ? "Start the last wave" : `Start wave ${hud.wave}`}
      </PhoneButton>
    );
    if (!why) return button;
    return (
      <div className={`relative flex min-w-0 ${className}`}>
        {button}
        <div role="status" className="pointer-events-none absolute inset-x-0 bottom-full z-10 pb-1">
          {held && said && said.step === hud.guide ? (
            <PhonePanel data-held-why className="px-2 py-1.5 text-center text-sm leading-snug text-parchment">
              {said.text}
            </PhonePanel>
          ) : null}
        </div>
      </div>
    );
  }
  const done = hud.waveSize ? Math.min(100, ((hud.waveSize - hud.left) / hud.waveSize) * 100) : 0;
  return (
    <PhonePanel className={`flex min-h-11 min-w-0 flex-col justify-center px-2 ${className}`}>
      <p className="flex flex-wrap items-baseline justify-between gap-x-2">
        <span className={`text-sm leading-tight whitespace-nowrap ${PHONE.number}`}>{hud.waveCount ? `Wave ${Math.min(hud.wave, hud.waveCount)}/${hud.waveCount}` : `Wave ${hud.wave}`}</span>
        {live(api) ? <span className={`whitespace-nowrap ${PHONE.small}`}>{hud.paused ? "Paused" : `${hud.left} left`}</span> : null}
      </p>
      <span className="mt-1 block h-1 overflow-hidden rounded-full bg-panel-2">
        <span className="block h-full b-fill" style={{ width: `${done}%` }} />
      </span>
    </PhonePanel>
  );
}

/** Esc closes what's open here first, before the game hears it and opens the menu. */
function useEscape(close: (() => void) | null) {
  const latest = useRef(close);
  latest.current = close;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || !latest.current || document.querySelector("[role=dialog]")) return;
      e.preventDefault();
      e.stopPropagation();
      latest.current();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);
}

/** What's coming, looked at again a few times a second while a wave runs. Null when switched off in Settings. */
function useComingUp(api: GameApi) {
  const [on, setOn] = useState(waveBarOn);
  const [, setTick] = useState(0);
  const phase = api.world.hud.phase;
  useEffect(() => {
    const sync = () => setOn(waveBarOn());
    window.addEventListener(WAVEBAR_EVENT, sync);
    return () => window.removeEventListener(WAVEBAR_EVENT, sync);
  }, []);
  useEffect(() => {
    if (phase !== "combat") return;
    const t = window.setInterval(() => setTick((n) => n + 1), 400);
    return () => window.clearInterval(t);
  }, [phase]);
  if (!on || !live(api)) return null;
  const preview = api.comingUp();
  return { preview, chips: chipsFor(preview.groups), missing: unansweredIn(api, preview), warnings: warningsFor(preview.groups) };
}

const Threat = ({ pips }: { pips: number }) => (
  <span className="mt-0.5 flex gap-0.5" aria-hidden="true">
    {[1, 2, 3, 4, 5].map((n) => (
      <span key={n} className={`h-2.5 w-1 rounded-sm ${n <= pips ? (pips >= 4 ? "bg-flesh" : "bg-gold") : "bg-panel-2"}`} />
    ))}
  </span>
);

/** One button for the whole coming-up bar: the first few kinds and how hard it is. It opens the list in the build area. */
function ComingUp({ api, onGesture, waveOpen, setWaveOpen, show, rail = false, className = "" }: PhoneHudProps & { show: number; rail?: boolean; className?: string }) {
  const up = useComingUp(api);
  if (!up) return null;
  const { preview, chips, missing, warnings } = up;
  const between = api.world.hud.phase !== "combat";
  const warn = missing.length + preview.flags.length > 0;
  return (
    <PhoneButton
      look={waveOpen ? "on" : "plain"}
      aria-expanded={waveOpen}
      label={`${between ? `Next, wave ${preview.index + 1}` : "Still to come"}: ${chips.map((g) => `${g.count} ${describeEnemy(fruitFromGroup(g), api.world).name}`).join(", ") || "nothing"}.${warnings.length ? ` Watch for ${warnings.map((w) => w.words.toLowerCase()).join(", ")}.` : ""} Threat ${preview.pips} of 5.`}
      data-coming-up
      className={`min-w-0 overflow-hidden px-1.5 ${className}`}
      onClick={() => {
        onGesture();
        if (!waveOpen) api.dismissSelection();
        setWaveOpen(!waveOpen);
      }}
    >
      <span className={`shrink-0 text-left text-gold ${PHONE.small}`}>
        {between ? "Next" : rail ? "Left" : "Coming"}
        {rail ? <Threat pips={preview.pips} /> : null}
      </span>
      {chips.slice(0, show).map((g, i) => {
        const src = enemySpriteSrc(g);
        return (
          <span key={i} className="flex shrink-0 items-center">
            <span className="block size-6">
              <ChipPicture key={src} src={src} kind={g.kind} />
            </span>
            <span className={PHONE.small}>{g.count}</span>
          </span>
        );
      })}
      {chips.length > show && !(rail && (warn || warnings.length > 0)) ? <span className={`shrink-0 text-muted ${PHONE.small}`}>+{chips.length - show}</span> : null}
      <span className="ml-auto flex shrink-0 items-center gap-0.5" aria-hidden="true">
        {/* On the rail there's room for one: the unanswered triangle, else the first warning's own mark. */}
        {warnings.slice(0, rail ? (missing.length ? 0 : 1) : 2).map((w) => (
          <MarkIcon key={w.id} id={w.id} className="size-3.5 text-[#f2a0a8]" />
        ))}
        {(rail ? missing.length || (warn && !warnings.length) : warn) ? <TriangleAlert className="mr-0.5 size-3.5 text-[#f2c86a]" /> : null}
        {rail ? null : <Threat pips={preview.pips} />}
      </span>
    </PhoneButton>
  );
}

/** The coming-up list, in the build area: warnings first, then every kind; tap one for its card. */
function WaveList({ api, onGesture, onClose }: { api: GameApi; onGesture: () => void; onClose: () => void }) {
  useEscape(onClose);
  const up = useComingUp(api);
  const [open, setOpen] = useState<number | null>(null);
  if (!up) return null;
  const { preview, chips, missing, warnings } = up;
  const between = api.world.hud.phase !== "combat";
  return (
    <PhonePanel data-phone-wave-list className="flex min-h-0 flex-1 flex-col">
      <div className="flex shrink-0 items-center pl-2">
        <p className={`min-w-0 flex-1 truncate text-sm ${PHONE.heading}`}>{between ? `Wave ${preview.index + 1}` : "Still to come"}</p>
        <CloseButton onClick={() => (onGesture(), onClose())} />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-2">
        {preview.name ? <p className={`text-muted ${PHONE.small}`}>{preview.name}</p> : null}
        {warnings.length ? (
          <ul data-warnings className="mt-1 flex flex-col gap-0.5" aria-label="Watch for">
            {warnings.map((w) => (
              <li key={w.id} className={`flex items-start gap-1 text-[#f2a0a8] ${PHONE.small}`}>
                <WarningText w={w} said={missing.some((id) => id === w.id)} />
              </li>
            ))}
          </ul>
        ) : null}
        {otherFlags(preview.flags).map((f) => (
          <p key={f} className={`mt-1 font-semibold text-[#f2a0a8] ${PHONE.small}`}>
            {f}
          </p>
        ))}
        {missing.length ? (
          <p className={`mt-1 text-[#f2c86a] ${PHONE.small}`} role="status">
            Your towers don't answer {missing.map((id) => COUNTERS[id].label).join(", ")}: bring {missing.map((id) => COUNTERS[id].beats).join("; ")}.
          </p>
        ) : null}
        <ul className="mt-1.5 flex flex-col gap-1" aria-label="Enemies coming">
          {chips.map((g, i) => {
            const src = enemySpriteSrc(g);
            const info = describeEnemy(fruitFromGroup(g), api.world);
            return (
              <li key={i}>
                <PhoneButton aria-expanded={open === i} look={open === i ? "on" : "plain"} className="w-full justify-start px-1.5 text-left" onClick={() => setOpen(open === i ? null : i)}>
                  <span className="block size-7 shrink-0">
                    <ChipPicture key={src} src={src} kind={g.kind} />
                  </span>
                  <span className={`min-w-0 flex-1 ${PHONE.small}`}>
                    {g.count} × {info.name}
                    {badges(g).map((m) => (
                      <span key={m.text} className="mr-1.5 inline-flex items-center gap-0.5" style={{ color: m.tone }}>
                        <MarkIcon id={m.id} className="size-3" />
                        {m.text}
                      </span>
                    ))}
                  </span>
                </PhoneButton>
                {open === i ? (
                  <div className="px-1 py-1.5 [&_p]:flex-wrap">
                    <EnemyCardBody info={info} preview />
                  </div>
                ) : null}
              </li>
            );
          })}
          {!chips.length ? <li className={`text-muted ${PHONE.small}`}>Nothing left to come.</li> : null}
        </ul>
        {otherNotes(preview.notes).map((n) => (
          <p key={n} className={`mt-1 text-muted ${PHONE.small}`}>
            {n}
          </p>
        ))}
      </div>
    </PhonePanel>
  );
}

const CloseButton = ({ onClick }: { onClick: () => void }) => (
  <button type="button" aria-label="Close" className="grid size-11 shrink-0 place-items-center text-muted" onClick={onClick}>
    <X className="size-5" aria-hidden="true" />
  </button>
);

function PauseButton({ api, onGesture, className = "" }: PartProps) {
  const paused = api.world.hud.paused;
  return (
    <PhoneButton
      look={paused ? "on" : "plain"}
      label={paused ? "Resume" : "Pause"}
      className={className}
      onClick={() => {
        onGesture();
        api.togglePause();
      }}
    >
      {paused ? <Play className="size-5" /> : <Pause className="size-5" />}
    </PhoneButton>
  );
}
type PartProps = { api: GameApi; onGesture: () => void; className?: string };

/** Steps the speed round: ½× → 1× → 2× → 3× → ½×. */
function SpeedButton({ api, onGesture, className = "" }: PartProps) {
  const hud = api.world.hud;
  return (
    <PhoneButton
      label={`Game speed ${hud.speed}×, tap to change`}
      className={className}
      onClick={() => {
        onGesture();
        if (hud.speed >= 3) for (let i = 0; i < 4 && api.world.hud.speed > 0.5; i++) api.nudgeSpeed(-1);
        else api.nudgeSpeed(1);
      }}
    >
      {hud.speed === 0.5 ? "½×" : `${hud.speed}×`}
    </PhoneButton>
  );
}

function MenuButton({ api, onGesture, className = "" }: PartProps) {
  // The end cards have their own way on.
  if (api.world.hud.phase === "victory" || api.world.hud.phase === "defeat") return null;
  return (
    <PhoneButton
      label="Menu"
      aria-haspopup="dialog"
      className={className}
      onClick={() => {
        onGesture();
        api.openMenu();
      }}
    >
      <Menu className="size-5" />
    </PhoneButton>
  );
}

function CardButton({ api, onGesture, className = "" }: PartProps) {
  const n = checkoutCount(api);
  return (
    <PhoneButton
      label={`Checkout card, ${n} item${n === 1 ? "" : "s"}`}
      aria-haspopup="dialog"
      className={className}
      onClick={() => {
        onGesture();
        api.openCheckout();
      }}
    >
      <IdCard className="size-5" aria-hidden="true" />
      {n ? <span className="text-xs text-gold">{n}</span> : null}
    </PhoneButton>
  );
}

function BackRoomButton({ api, onGesture, icon = true, className = "" }: PartProps & { icon?: boolean }) {
  return (
    <PhoneButton
      look="gilt"
      label="Back room"
      data-backroom-button
      title="Back room: upgrade every tower of a kind"
      className={`px-1 ${className}`}
      onClick={() => {
        onGesture();
        tone(200, 0.06, "triangle", 0.03);
        api.openShop();
      }}
    >
      {icon ? <Wrench className="size-4 shrink-0" aria-hidden="true" /> : null}
      <span className={PHONE.small}>Back room</span>
    </PhoneButton>
  );
}

function ZoomButton({ zoomed, onZoom, className = "" }: { zoomed: boolean; onZoom: () => void; className?: string }) {
  return (
    <PhoneButton look={zoomed ? "on" : "plain"} label={zoomed ? "Show the whole board" : "Zoom the board in"} aria-pressed={zoomed} data-zoom className={className} onClick={onZoom}>
      {zoomed ? <ZoomOut className="size-5" aria-hidden="true" /> : <ZoomIn className="size-5" aria-hidden="true" />}
    </PhoneButton>
  );
}

/** The Legal Elf's Objection!: gold when there's something to throw back. */
function Objection({ api, onGesture, className = "" }: PartProps) {
  const hud = api.world.hud;
  if (hud.hero !== "elf") return null;
  const why = hud.phase === "combat" ? hud.objectionWhy : "Objections are for during a wave.";
  return (
    <PhoneButton
      look={why ? "plain" : "gold"}
      label={why ? `Objection! ${why}` : `Objection! ${hud.objections} left this wave`}
      aria-disabled={Boolean(why)}
      data-objection
      className={className}
      onClick={() => {
        onGesture();
        api.objection();
      }}
    >
      <Gavel className="size-5" />
      {hud.objections > 1 && hud.phase === "combat" ? <span className="text-xs">×{hud.objections}</span> : null}
    </PhoneButton>
  );
}

/** The six build tabs and the open one's towers; a selected tower or the coming-up list takes their place. */
function BuildArea(props: PhoneHudProps & { side: boolean }) {
  const { api, onGesture, waveOpen, setWaveOpen, side } = props;
  const hud = api.world.hud;
  const selected = hud.selected == null ? null : api.world.towers.find((t) => t.id === hud.selected);
  const kinds = tabKinds(groupOf(hud.build), hud.map);
  // Picking a tower on the board closes the list behind it.
  useEffect(() => {
    if (hud.selected != null) setWaveOpen(false);
  }, [hud.selected, setWaveOpen]);
  if (selected) return <Inspector key={selected.id} api={api} onGesture={onGesture} side={side} />;
  if (waveOpen && live(api)) return <WaveList api={api} onGesture={onGesture} onClose={() => setWaveOpen(false)} />;
  return (
    <>
      <div role="tablist" aria-label="Cannon type" className={`grid shrink-0 gap-1 ${side ? "grid-cols-2" : "grid-cols-6"}`}>
        {groupsFor(hud.hero).map((g) => {
          const on = groupOf(hud.build).id === g.id;
          return (
            <PhoneTab
              key={g.id}
              on={on}
              name={g.name}
              onClick={() => {
                onGesture();
                api.dismissSelection();
                if (!on) api.chooseBuild(g.kinds[0]);
              }}
            />
          );
        })}
      </div>
      {hud.phase === "prep" && hud.digFinds > 0 && api.world.towers.some((t) => t.kind === "dig") ? (
        <PhonePanel className="phone-actions flex shrink-0 flex-wrap items-center gap-1 p-1">
          <span className={`font-semibold text-gold ${PHONE.small}`}>Dig find:</span>
          <DigButtons api={api} onGesture={onGesture} />
        </PhonePanel>
      ) : null}
      <div
        data-phone-cards
        className={side ? "grid min-h-0 flex-1 auto-rows-min grid-cols-2 content-start gap-1 overflow-y-auto overscroll-contain" : "grid min-h-0 flex-1 gap-1"}
        style={side ? undefined : { gridTemplateColumns: `repeat(${Math.max(5, kinds.length)}, minmax(0, 1fr))` }}
      >
        {kinds.map((id, slot) => {
          const card = cardState(api, id, slot, onGesture);
          return (
            <PhoneTowerCard
              key={id}
              kind={id}
              name={SHORT_NAME[id]}
              stat={side ? undefined : <CardStat kind={id} read={card.read} short />}
              price={typeof card.label === "string" ? card.label.replace("upgraded", "upg.") : card.label}
              on={card.on}
              dim={card.dim}
              locked={card.locked}
              title={card.title}
              onClick={card.pick}
            />
          );
        })}
      </div>
    </>
  );
}

/** The selected tower, in the build area's place: what it aims at, its upgrades and Sell first, then its numbers. */
function Inspector({ api, onGesture, side }: { api: GameApi; onGesture: () => void; side: boolean }) {
  const hud = api.world.hud;
  const [aiming, setAiming] = useState(false);
  useEscape(aiming ? () => setAiming(false) : null);
  const tower = api.world.towers.find((t) => t.id === hud.selected);
  if (!tower) return null;
  const aim = api.targetOf(tower.id);
  const read = api.statsOf(tower.id) ?? towerReadout(hud.hero, tower.kind, tower.mods, hud.upgrades);
  const name = `${tower.great ? "Great " : ""}${TOWERS[tower.kind].name}`;
  const aimButton = aim ? (
    <PhoneButton aria-haspopup="listbox" aria-expanded={aiming} label={`Aims at: ${TARGET_LABEL[aim.mode]}`} className={`px-2 ${side ? "w-full" : "max-w-[9rem] min-w-0"}`} onClick={() => (onGesture(), setAiming(!aiming))}>
      <Crosshair className="size-4 shrink-0 text-gold" aria-hidden="true" />
      <span className="min-w-0 truncate">{TARGET_LABEL[aim.mode]}</span>
    </PhoneButton>
  ) : null;
  return (
    <PhonePanel data-phone-inspector className="flex min-h-0 flex-1 flex-col">
      <div className="flex shrink-0 items-center gap-1 pl-2">
        <p className={`min-w-0 flex-1 text-sm leading-tight ${side ? "[overflow-wrap:anywhere]" : "truncate"} ${PHONE.heading}`}>{aiming ? "Aims at" : name}</p>
        {side || aiming ? null : aimButton}
        <CloseButton onClick={() => (onGesture(), aiming ? setAiming(false) : api.dismissSelection())} />
      </div>
      {aiming && aim ? (
        <div role="listbox" aria-label="What it aims at" className={`grid min-h-0 flex-1 content-start gap-1 overflow-y-auto overscroll-contain px-1.5 pb-1.5 ${side ? "" : "grid-cols-3"}`}>
          {aim.modes.map((mode) => (
            <PhoneButton
              key={mode}
              role="option"
              aria-selected={mode === aim.mode}
              look={mode === aim.mode ? "on" : "plain"}
              title={TARGET_HINT[mode]}
              className="px-1"
              onClick={() => {
                onGesture();
                api.setTarget(mode);
                setAiming(false);
              }}
            >
              <span className={PHONE.small}>
                {TARGET_LABEL[mode]}
                {mode === aim.recommended ? <span className="block text-gold">best</span> : null}
              </span>
            </PhoneButton>
          ))}
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto overscroll-contain px-1.5 pb-1.5">
          <div className={`phone-actions flex shrink-0 flex-wrap gap-1.5 ${side ? "flex-col" : ""}`}>
            {side ? aimButton : null}
            <TowerButtons api={api} onGesture={onGesture} tower={tower} column />
          </div>
          <InspectorNumbers api={api} tower={tower} read={read} column={side} wrap />
        </div>
      )}
    </PhonePanel>
  );
}

/** The last thing the game said, or the picked tower's numbers when there's room for both. */
function Log({ api, lines, stats = false }: { api: GameApi; lines: string; stats?: boolean }) {
  const hud = api.world.hud;
  const said = (
    <p className={lines} role="status">
      {/* The narrow rail: he is the keeper on screen, so his name isn't worth a line. */}
      {stats ? hud.log.replace(/^Legal Elf: /, "") : hud.log}
    </p>
  );
  if (!stats) return <div className={`min-h-0 overflow-hidden ${PHONE.small}`}>{said}</div>;
  // The box takes the room that's left; the note in it stops at a whole line (brass.css) and scrolls.
  return (
    <div className={`b-note-box min-h-0 flex-1 ${PHONE.small}`}>
      <div className={`overflow-y-auto overscroll-contain ${PHONE.note} b-note-rail`}>
        {said}
        {live(api) ? <p className="text-muted">{describeStats(hud.build, api.previewStats(hud.build))}</p> : null}
      </div>
    </div>
  );
}

const PAD = "max(0.375rem, env(safe-area-inset-";

/** Sideways, by the left thumb: money, the wave, and the night's controls. */
export function PhoneLeftRail(props: PhoneHudProps & { width: number; tips: ReactNode }) {
  const { api, onGesture, zoomed, onZoom, width } = props;
  const p = { api, onGesture };
  const on = live(api);
  // The Legal Elf has one more row of buttons: everything sits closer, so his message still gets its lines.
  const tight = api.world.hud.hero === "elf";
  return (
    <aside
      aria-label="Night"
      data-board-controls
      data-brass
      data-phone-rail="left"
      className={`flex min-h-0 shrink-0 flex-col ${tight ? "gap-0.5" : "gap-1"} overflow-x-hidden overflow-y-auto ${PHONE.rail}`}
      style={{ width: `calc(${width}px + env(safe-area-inset-left))`, paddingLeft: `calc(0.25rem + env(safe-area-inset-left))`, paddingRight: "0.25rem", paddingTop: `${PAD}top))`, paddingBottom: `${PAD}bottom))` }}
    >
      <PhonePanel className={`shrink-0 px-2 ${tight ? "" : "py-1"}`}>
        <Purse api={api} stacked />
      </PhonePanel>
      <WaveButton {...p} className="shrink-0" />
      {on ? <ComingUp {...props} show={1} rail className="shrink-0" /> : null}
      <div className={`grid shrink-0 grid-cols-2 ${tight ? "gap-x-1 gap-y-0.5" : "gap-1"}`}>
        {on ? <PauseButton {...p} /> : null}
        {on ? <SpeedButton {...p} /> : null}
        <MenuButton {...p} />
        <CardButton {...p} />
        {on ? <BackRoomButton {...p} icon={width > 110} /> : null}
        {on ? <ZoomButton zoomed={zoomed} onZoom={onZoom} /> : null}
        {/* A waiting tip shares the Objection's row, so the message line under them stays on the screen. */}
        <Objection {...p} className="col-span-2 [&:has(+[data-tip-dock]:not(:empty))]:col-span-1" />
        {props.tips}
      </div>
      <Log api={api} lines="text-parchment" stats />
    </aside>
  );
}

/** Sideways, by the right thumb: everything to do with towers. */
export function PhoneRightRail(props: PhoneHudProps & { width: number }) {
  return (
    <aside
      aria-label="Build"
      data-board-controls
      data-brass
      data-phone-rail="right"
      className={`flex min-h-0 shrink-0 flex-col gap-1 ${PHONE.rail}`}
      style={{ width: `calc(${props.width}px + env(safe-area-inset-right))`, paddingRight: `calc(0.25rem + env(safe-area-inset-right))`, paddingLeft: "0.25rem", paddingTop: `${PAD}top))`, paddingBottom: `${PAD}bottom))` }}
    >
      {live(props.api) ? <BuildArea {...props} side /> : null}
    </aside>
  );
}

/** Upright: how tall the first row is (without the notch), so a card can open under it and leave Menu in reach. */
export const PHONE_TOP_ROW = "3.25rem";

/** Upright, over the wall above the board. `lesson`: Mynxi is talking, so the coming-up row gives her its place. */
export function PhoneTop(props: PhoneHudProps & { lesson: boolean }) {
  const { api, onGesture } = props;
  const p = { api, onGesture };
  const on = live(api);
  return (
    <header data-board-controls data-brass data-phone-top className="relative z-10 flex shrink-0 flex-col gap-1 px-2 pb-1" style={{ paddingTop: `${PAD}top))` }}>
      <div className="flex items-stretch gap-1.5">
        <PhonePanel className="flex min-h-11 min-w-0 flex-1 items-center px-2">
          <Purse api={api} />
        </PhonePanel>
        {on ? <Objection {...p} /> : null}
        {on ? <PauseButton {...p} /> : null}
        {on ? <SpeedButton {...p} /> : null}
        <MenuButton {...p} />
      </div>
      {on && !props.lesson ? <ComingUp {...props} show={4} className="w-full" /> : null}
    </header>
  );
}

/** Upright, over the floor below the board. */
export function PhoneBottom(props: PhoneHudProps & { lesson: boolean; tips: ReactNode }) {
  const { api, onGesture, zoomed, onZoom } = props;
  const p = { api, onGesture };
  return (
    <footer data-board-controls data-brass data-phone-bottom className="relative z-10 flex shrink-0 flex-col gap-1.5 px-2 pt-1" style={{ paddingBottom: `${PAD}bottom))` }}>
      {props.tips}
      <div className="flex items-stretch gap-1.5">
        <CardButton {...p} />
        <BackRoomButton {...p} className="w-[4.25rem]" />
        <WaveButton {...p} why className="flex-1" />
        <ZoomButton zoomed={zoomed} onZoom={onZoom} />
      </div>
      {/* One height for tabs and cards, a tower's panel or the coming-up list, so the board never moves when they swap. */}
      <div className="flex h-[8.25rem] flex-col gap-1">
        <BuildArea {...props} side={false} />
      </div>
      {props.lesson ? null : (
        <PhonePanel className="px-2 py-0.5">
          <Log api={api} lines="line-clamp-2 h-[2lh] text-parchment" />
        </PhonePanel>
      )}
    </footer>
  );
}
