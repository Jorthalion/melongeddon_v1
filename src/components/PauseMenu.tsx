import { useState } from "react";
import { DEV_SEEDS } from "@/game/engine";
import { Dialog } from "@/components/Dialog";
import { SettingsPanel } from "@/components/SettingsPanel";
import { MenuButton, nightAndRoom, type GameApi } from "@/components/ui";

/** Resume / Settings / Restart night / Leave to title. Restart and Leave ask first. */
export function PauseMenu({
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
  const hud = api.world.hud;
  const [confirm, setConfirm] = useState<"restart" | "leave" | null>(null);
  const view = hud.menu === "settings" ? "settings" : confirm ?? "pause";
  const wave = hud.waveCount ? `Wave ${Math.min(hud.wave, hud.waveCount)} of ${hud.waveCount}` : `Wave ${hud.wave}`;

  return (
    <div data-brass className="absolute inset-0 z-40 grid place-items-center bg-ink/80 p-4 backdrop-blur-[2px] tiny:p-2">
      <Dialog
        key={view}
        labelledBy="pause-title"
        className={`b-case b-still max-h-full w-full overflow-x-hidden overflow-y-auto px-4 pt-5 text-center outline-none tiny:pt-3 ${view === "settings" ? "max-w-xs pb-0 sm:max-w-2xl" : "max-w-xs pb-5 tiny:pb-3 phoneland:max-w-lg"}`}
      >
        {view === "pause" ? (
          <>
            <p id="pause-title" className="font-display text-2xl leading-tight font-semibold text-gold">Paused</p>
            <p className="mt-1 text-sm text-muted">
              {nightAndRoom(hud)} · {wave}
            </p>
            {/* How far into the night this is. */}
            {hud.waveCount ? (
              <div className="mx-auto mt-2 h-1.5 max-w-40 overflow-hidden rounded-full bg-deep" aria-hidden="true">
                <div className="b-fill h-full rounded-full" style={{ width: `${Math.min(100, (hud.wave / hud.waveCount) * 100)}%` }} />
              </div>
            ) : null}
            <div className="mt-4 flex flex-col gap-2.5 tiny:mt-3 phoneland:grid phoneland:grid-cols-2">
              <MenuButton gold onClick={() => { onGesture(); api.closeMenu(); }}>
                Resume
                <span data-keycap className="ml-2 hidden font-sans text-xs font-normal tracking-normal opacity-80 sm:inline">Esc</span>
              </MenuButton>
              <MenuButton onClick={() => { onGesture(); api.menuSettings(true); }}>Settings</MenuButton>
              {hud.dev && (hud.phase === "prep" || hud.phase === "combat") ? (
                <MenuButton onClick={() => { onGesture(); api.devSeeds(); }}>Dev: +{DEV_SEEDS} seeds</MenuButton>
              ) : null}
              <MenuButton onClick={() => { onGesture(); setConfirm("restart"); }}>Restart night</MenuButton>
              <MenuButton onClick={() => { onGesture(); setConfirm("leave"); }}>Leave to title</MenuButton>
            </div>
          </>
        ) : null}

        {view === "restart" || view === "leave" ? (
          <>
            <p id="pause-title" className="font-display text-2xl leading-tight font-semibold text-gold">
              {view === "restart" ? "Restart from wave 1?" : "Leave to the title?"}
            </p>
            <p className="mt-2 text-sm">This run's progress is lost. Your setup is kept.</p>
            <div className="mt-4 flex flex-col gap-2.5">
              <MenuButton onClick={() => { onGesture(); setConfirm(null); }}>
                Keep playing
              </MenuButton>
              <MenuButton
                gold
                onClick={() => {
                  onGesture();
                  if (view === "restart") api.restartNight();
                  else api.toTitle();
                }}
              >
                {view === "restart" ? "Restart night" : "Leave to title"}
              </MenuButton>
            </div>
          </>
        ) : null}

        {view === "settings" ? (
          <>
            <p id="pause-title" className="font-display text-2xl leading-tight font-semibold text-gold">Settings</p>
            <div className="mt-3">
              <SettingsPanel api={api} muted={muted} music={music} onMute={onMute} onMusic={onMusic} onGesture={onGesture} />
            </div>
            {/* Pinned to the bottom of the scrolling panel, so the way out is in view on a short screen. */}
            <div className="b-foot sticky bottom-0 -mx-4 mt-3 border-t px-4 pt-3 pb-4 tiny:pt-2 tiny:pb-2">
              <MenuButton onClick={() => { onGesture(); api.menuSettings(false); }}>Back</MenuButton>
            </div>
          </>
        ) : null}
      </Dialog>
    </div>
  );
}
