import { Check } from "lucide-react";
import { MAX_SLIPS, SLIPS, createWorld, slipXp } from "@/game/engine";
import { tone } from "@/game/audio";

/** Setup, the Overflow: take up to three late slips. Harder night, more keeper XP. */
export function SlipPicker({ api, onGesture }: { api: ReturnType<typeof createWorld>; onGesture: () => void }) {
  const hud = api.world.hud;
  const taken = hud.slips;
  const full = taken.length >= MAX_SLIPS;
  const bonus = Math.round(slipXp(taken) * 100);
  const label = "text-xs tracking-[0.18em] text-gold uppercase";
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <p className={label}>Late slips</p>
        <p className="text-xs text-muted">
          {taken.length}/{MAX_SLIPS} taken{bonus ? ` · +${bonus}% XP` : ""}
        </p>
      </div>
      <div className="mt-1.5 grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-3" role="group" aria-label="Late slips">
        {SLIPS.map((s) => {
          const on = taken.includes(s.id);
          const blocked = !on && full;
          return (
            <button
              key={s.id}
              type="button"
              aria-pressed={on}
              aria-disabled={blocked}
              title={blocked ? `Three slips at most. ${s.blurb}` : s.blurb}
              data-locked={blocked ? "" : undefined}
              className="b-choice flex min-h-12 items-start gap-2 px-2.5 py-1.5 text-left"
              onClick={() => {
                if (blocked) return;
                onGesture();
                tone(on ? 260 : 340, 0.06, "triangle", 0.03);
                api.toggleSlip(s.id);
              }}
            >
              <span
                className={`mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-[4px] border ${on ? "border-brass text-gold" : "border-line"}`}
                aria-hidden="true"
              >
                {on ? <Check className="size-3" /> : null}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-2">
                  <span className="text-[0.8125rem] leading-tight font-semibold">{s.name}</span>
                  <span className="shrink-0 text-xs font-semibold text-gold">+{Math.round(s.xp * 100)}% XP</span>
                </span>
                <span className="mt-0.5 block text-xs leading-snug text-muted">{s.blurb}</span>
              </span>
            </button>
          );
        })}
      </div>
      <p className="mt-1.5 text-sm text-muted">Optional. Each slip makes tonight harder and pays your keeper more XP.</p>
    </div>
  );
}
