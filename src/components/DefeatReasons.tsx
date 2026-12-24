import { Lightbulb } from "lucide-react";
import { ChipPicture } from "@/components/ComingUpBar";
import { MarkIcon } from "@/components/marks";
import type { GameApi } from "@/components/ui";
import { defeatReasons } from "@/game/defeat";
import { enemySpriteSrc } from "@/game/draw";
import { siegeOfLeak } from "@/game/leaks";

const SHOWN = 4;

/** The defeat card's "What got through": what the last wave's record shows, and one thing to try if it points one way. */
export function DefeatReasons({ api }: { api: GameApi }) {
  const world = api.world;
  const why = defeatReasons(world, world.hud.dropWave.every((d) => api.dropCovered(d)));
  if (!why) return null;
  const more = why.through.slice(SHOWN).reduce((n, r) => n + r.count, 0);
  return (
    <section data-defeat-reasons aria-labelledby="defeat-why" className="mt-2.5 rounded-lg border border-line/70 bg-panel/60 px-2.5 py-2 text-sm leading-snug text-parchment">
      <h3 id="defeat-why" className="font-semibold text-gold">
        What got through
      </h3>
      <p>
        Wave {why.wave}
        {why.waveName ? `, ${why.waveName},` : ""} cost you {why.lost} stack{why.lost === 1 ? "" : "s"}
        {why.lostTonight > why.lost ? ` (${why.lostTonight} all night)` : ""}.
      </p>
      <ul className="mt-1 flex flex-wrap gap-x-3 gap-y-1">
        {why.through.slice(0, SHOWN).map((r) => {
          const src = enemySpriteSrc({ ...r.leak, siege: siegeOfLeak(r.leak) });
          return (
            <li key={r.name} className="flex items-center gap-1">
              <span className="block size-5 shrink-0">
                <ChipPicture key={src} src={src} kind={r.leak.kind} />
              </span>
              {r.count} × {r.name}
            </li>
          );
        })}
        {more ? <li className="text-muted">and {more} more</li> : null}
      </ul>
      {why.armour ? (
        <p className="mt-1.5 flex gap-1.5">
          <MarkIcon id="shell" className="mt-0.5 size-3.5 text-gold" />
          <span>{why.armour}</span>
        </p>
      ) : null}
      {why.advice ? (
        <p className="mt-1.5 flex gap-1.5 font-semibold">
          <Lightbulb className="mt-0.5 size-3.5 shrink-0 text-gold" aria-hidden="true" />
          <span>{why.advice}</span>
        </p>
      ) : null}
    </section>
  );
}
