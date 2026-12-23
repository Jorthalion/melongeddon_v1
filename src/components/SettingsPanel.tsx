import { useState } from "react";
import { CARD_FRAMES, CARPET_COLOURS, SPEEDS, openCosmetics, writeDev, type CardFrame, type CarpetColour } from "@/game/engine";
import { HOTKEY_HELP } from "@/components/hotkeys";
import { CHUTE_TIP_KEY, COMBO_TIP_KEYS, NATIVE_TIP_KEYS, SIEGE_TIP_KEYS, TUTORIAL_KEY } from "@/components/TutorialHint";
import { save } from "@/lib/storage";
import { UI_SIZES, applyUiSize, readUiSize, writeUiSize, type UiSize } from "@/lib/layout";
import { BRASS } from "@/components/brass";
import { UnlockLink } from "@/components/catalogueLink";
import { setWaveBar, waveBarOn } from "@/components/ComingUpBar";
import { MenuButton, type GameApi } from "@/components/ui";

/** One Settings panel for the Title and the pause menu. */
export function SettingsPanel({
  api,
  muted,
  music,
  onMute,
  onMusic,
  onGesture,
}: {
  api: GameApi;
  muted: boolean;
  music: boolean;
  onMute: () => void;
  onMusic: () => void;
  onGesture: () => void;
}) {
  const [tipsReset, setTipsReset] = useState(false);
  const [waveBar, setWaveBarUi] = useState(waveBarOn);
  const [uiSize, setUiSize] = useState<UiSize>(() => readUiSize(typeof localStorage === "undefined" ? null : localStorage));
  const speed = api.world.hud.speed;
  const reduced = api.world.reduced;
  const label = "mb-1 text-xs tracking-[0.18em] text-gold uppercase";
  const group = `${BRASS.panel} flex min-w-0 flex-col gap-2 p-2.5`;
  const seg = (on: boolean) => `${on ? BRASS.tabOn : BRASS.tab} min-h-10 text-sm font-semibold touch:min-h-11 ${on ? "" : "text-parchment"}`;
  return (
    // Two boards of switches: how it plays, then how it looks and the rest. Side by side where there's width.
    <div className="grid items-start gap-2.5 text-center sm:grid-cols-2">
      <div className={group}>
        <div className="grid gap-2 sm:grid-cols-2">
          <MenuButton on={!muted} onClick={onMute}>{muted ? "Sound: off" : "Sound: on"}</MenuButton>
          <MenuButton on={music} onClick={onMusic}>{music ? "Music: on" : "Music: off"}</MenuButton>
        </div>
        <div>
          <p className={label}>Game speed</p>
          <div className="b-seg grid-cols-4" role="radiogroup" aria-label="Game speed">
            {SPEEDS.map((v) => (
              <button
                key={v}
                type="button"
                role="radio"
                aria-checked={speed === v}
                className={seg(speed === v)}
                onClick={() => {
                  onGesture();
                  api.setSpeed(v);
                }}
              >
                {v}×
              </button>
            ))}
          </div>
        </div>
        <div>
          <p className={label}>Interface size</p>
          <div className="b-seg grid-cols-4" role="radiogroup" aria-label="Interface size">
            {UI_SIZES.map((s) => (
              <button
                key={s.id}
                type="button"
                role="radio"
                aria-checked={uiSize === s.id}
                title={s.id === "auto" ? "Grows with big screens" : undefined}
                className={seg(uiSize === s.id)}
                onClick={() => {
                  onGesture();
                  setUiSize(s.id);
                  writeUiSize(typeof localStorage === "undefined" ? null : localStorage, s.id);
                  applyUiSize(s.id);
                }}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>
        <MenuButton
          on={waveBar}
          onClick={() => {
            onGesture();
            setWaveBar(!waveBar);
            setWaveBarUi(!waveBar);
          }}
        >
          {waveBar ? "Coming up bar: on" : "Coming up bar: off"}
        </MenuButton>
        <MenuButton
          on={reduced}
          onClick={() => {
            onGesture();
            api.setReduced(!reduced);
          }}
        >
          {reduced ? "Reduce motion: on" : "Reduce motion: off"}
        </MenuButton>
      </div>
      <div className={group}>
        <Appearance api={api} onGesture={onGesture} label={label} seg={seg} />
        <MenuButton
          onClick={() => {
            onGesture();
            save(TUTORIAL_KEY, "");
            save(CHUTE_TIP_KEY, "");
            for (const key of Object.values(NATIVE_TIP_KEYS)) save(key, "");
            for (const key of Object.values(COMBO_TIP_KEYS)) save(key, "");
            for (const key of Object.values(SIEGE_TIP_KEYS)) save(key, "");

            setTipsReset(true);
          }}
        >
          Show tips again
        </MenuButton>
        {tipsReset ? (
          <p className="text-xs text-gold" role="status">
            Tips will show on your next night.
          </p>
        ) : null}
        <MenuButton
          on={api.world.hud.dev}
          onClick={() => {
            onGesture();
            writeDev(!api.world.hud.dev);
            window.location.reload();
          }}
        >
          {api.world.hud.dev ? "Developer mode: on" : "Developer mode: off"}
        </MenuButton>
        <p className="-mt-1 text-xs text-muted">
          Unlocks every map, bookmark and perk to try. Your real progress is kept and nothing you do counts toward it. Reloads the game.
        </p>
        <p className="text-xs text-muted">Keys: {HOTKEY_HELP}</p>
      </div>
    </div>
  );
}

const CARPET_SWATCH: Record<CarpetColour, string> = { crimson: "conic-gradient(#8d2a32, #7a4fd0, #1f7f86, #b88a1e, #8d2a32)", red: "#8d2a32", blue: "#2f4fa8", green: "#1f7a4a", black: "#26262c" };
const CARPET_NAME: Record<CarpetColour, string> = { crimson: "Room", red: "Crimson", blue: "Blue", green: "Green", black: "Black" };
const FRAME_NAME: Record<CardFrame, string> = { plain: "Plain", gold: "Gold", ink: "Ink", archivist: "Archivist" };

/** Grand Catalogue cosmetics: only once The Bindery or The Restricted Section is restored. Never changes play. */
function Appearance({ api, onGesture, label, seg }: { api: GameApi; onGesture: () => void; label: string; seg: (on: boolean) => string }) {
  const hud = api.world.hud;
  const open = openCosmetics(hud.rooms);
  if (!open.length)
    return (
      <div className="border-b border-line pb-2.5">
        <p className="text-xs tracking-[0.18em] text-gold uppercase">Appearance</p>
        <p className="mt-1 text-xs text-muted">Carpet colours and keeper-card frames.</p>
        <UnlockLink hud={hud} reward={{ kind: "cosmetic", id: "carpets" }} className="mt-1 justify-center" onGesture={onGesture} />
      </div>
    );
  const frames = CARD_FRAMES.filter((f) => (f === "archivist" ? open.includes("archivist") : f === "plain" || open.includes("frames")));
  return (
    <div className="flex flex-col gap-2 border-b border-line pb-2.5">
      <p className="font-display text-base leading-tight font-semibold">Appearance</p>
      {open.includes("carpets") ? (
        <div>
          <p className={label}>Carpet</p>
          <div className="b-seg grid-cols-5" role="radiogroup" aria-label="Carpet colour">
            {CARPET_COLOURS.map((c) => (
              <button
                key={c}
                type="button"
                role="radio"
                aria-checked={hud.cosmetics.carpet === c}
                className={`${seg(hud.cosmetics.carpet === c)} flex min-h-11 flex-col items-center justify-center gap-0.5`}
                onClick={() => {
                  onGesture();
                  api.setCosmetics({ carpet: c });
                }}
              >
                <span className="size-3 rounded-full border border-parchment/50" style={{ background: CARPET_SWATCH[c] }} aria-hidden="true" />
                <span className="text-xs">{CARPET_NAME[c]}</span>
              </button>
            ))}
          </div>
        </div>
      ) : null}
      {frames.length > 1 ? (
        <div>
          <p className={label}>Keeper-card frame</p>
          <div className="b-seg" style={{ gridTemplateColumns: `repeat(${frames.length}, minmax(0, 1fr))` }} role="radiogroup" aria-label="Keeper-card frame">
            {frames.map((f) => (
              <button
                key={f}
                type="button"
                role="radio"
                aria-checked={hud.cosmetics.frame === f}
                className={seg(hud.cosmetics.frame === f)}
                onClick={() => {
                  onGesture();
                  api.setCosmetics({ frame: f });
                }}
              >
                {FRAME_NAME[f]}
              </button>
            ))}
          </div>
        </div>
      ) : null}
      {open.includes("gilded") ? (
        <MenuButton
          on={hud.cosmetics.gilded}
          onClick={() => {
            onGesture();
            api.setCosmetics({ gilded: !hud.cosmetics.gilded });
          }}
        >
          {hud.cosmetics.gilded ? "Gilded title: on" : "Gilded title: off"}
        </MenuButton>
      ) : null}
    </div>
  );
}
