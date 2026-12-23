import { type ArmourId, type MapId } from "@/game/engine";
import { BRASS } from "@/components/brass";
import { RoomPicture } from "@/components/RoomPicture";
import { ArmourIntro } from "@/components/ArmourIntro";

/** One line under each room's name on the intro screen. */
export const ROOM_JOKE: Partial<Record<MapId, string>> = {
  stacks: "The library is closed. The melons have a reservation.",
  annex: "The carpet folded. Nobody told the corn.",
  mezzanine: "The balcony creaks. The melons like the view.",
  rarebooks: "Please do not touch the first editions. The pumpkins did not read the sign.",
  archive: "Somebody turned the lights off. Somebody round and green.",
  greathall: "The hall is very long. So is the queue.",
  readingroom: "Silence in the reading room. The melons are whispering anyway.",
  sorting: "Everything returned tonight goes on the belt. Everything.",
  greenhouse: "The fruit are home. They feel much better here.",
  rotunda: "Every door in the room is a way in. The fruit have noticed.",
  halldoors: "Three ways out of the hall, and the fruit want all of them.",
  compact: "The shelves roll. The carpet follows. The bookworms jam the works.",
  basement: "Fix the burst pipe. Well, mostly.",
  loop: "Round the courtyard twice. The quick ones cut across the grass.",
  belltower: "The clock strikes on the hour. The hour is whenever it likes.",
  overflow: "The chute is open. The returns have opinions.",
  meridian: "Division 17 is closed for the weekend. The fruit have visitor badges.",
  courtyard: "The geese want the courtyard. The cats want the geese out of it.",
};

/** The Siege's intro line (night three has its own poster: "Night three", "The Siege"). */
export const SIEGE_JOKE = "The fruit were a distraction. The geese have a plan. The cats have a bigger one.";


/**
 * The intro: the real board, the room's name, and the button onto the carpet. With `armours`
 * (Sir Michael), the armour cards replace the whole screen (see ArmourIntro).
 */
export function RoomScreen({
  map,
  kicker,
  title,
  joke,
  action,
  onAction,
  onBack,
  backLabel = "Back to setup",
  armours,
}: {
  map: MapId;
  kicker: string;
  title: string;
  joke: string;
  action: string;
  onAction: () => void;
  onBack: () => void;
  /** The guided first night has no Setup to go back to, so its poster says "Back to title". */
  backLabel?: string;
  armours?: { isOpen: (armour: ArmourId) => boolean; onWear: (armour: ArmourId) => void };
}) {
  if (armours)
    return <ArmourIntro map={map} title={title} kicker={kicker} isOpen={armours.isOpen} onWear={armours.onWear} onBack={onBack} />;
  return (
    <div data-brass className={`b-intro ${BRASS.rail} absolute inset-0 z-20`}>
      <RoomPicture map={map} />
      <div className="b-intro-board b-case">
        <p className="text-xs tracking-[0.18em] text-gold uppercase">{kicker}</p>
        <h1 className="mt-1 font-display text-4xl leading-tight font-semibold tiny:text-2xl">{title}</h1>
        <p className="mt-2 text-sm leading-snug text-muted">{joke}</p>
        <button type="button" className={`${BRASS.buttonGold} mt-4 min-h-12 w-full max-w-xs px-3 text-lg font-semibold tiny:mt-3`} onClick={onAction}>
          {action}
        </button>
        <button type="button" className={`${BRASS.button} mt-2 min-h-11 w-full max-w-xs px-3 text-sm`} onClick={onBack}>
          {backLabel}
        </button>
      </div>
    </div>
  );
}
